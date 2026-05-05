import os
import uuid
from datetime import datetime
from pathlib import Path
from typing import Literal, Optional

from fastapi import Depends, FastAPI, File, HTTPException, Query, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sqlalchemy import func, or_
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from auth import (
    decode_access_token,
    get_current_user,
    require_roles,
)
from database import get_session, init_db
from models import ProcessedImage, User
from repositories.users import UserRepository
from services.auth_service import AuthService
from services.cv_processor import process_image_stub
from services.privacy_api import PrivacyApiError, privacy_client
from services.storage import (
    allowed_content_types,
    build_object_storage,
    copy_upload_with_limit,
    validate_upload_type,
)
from services.user_admin_service import UserAdminService

app = FastAPI(title="Nullify API")


class AuthPayload(BaseModel):
    email: str = Field(min_length=3)
    password: str = Field(min_length=1)


class RefreshTokenPayload(BaseModel):
    refresh_token: str = Field(min_length=1)


class PasswordRiskPayload(BaseModel):
    password: str = Field(min_length=1, max_length=256)


class GalleryImageUpdate(BaseModel):
    title: str = Field(min_length=1, max_length=120)


class UserRoleUpdatePayload(BaseModel):
    role: Literal["user", "admin"]


class GalleryResponse(BaseModel):
    items: list[ProcessedImage]
    total: int
    page: int
    page_size: int
    pages: int


class UserSummary(BaseModel):
    id: int
    email: str
    role: Literal["user", "admin"]
    created_at: datetime


cors_origins_raw = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:3000,http://localhost:5173,http://localhost",
)
origins = [origin.strip() for origin in cors_origins_raw.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)
object_storage = build_object_storage(UPLOAD_DIR)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")

PUBLIC_BASE_URL = os.getenv("PUBLIC_BASE_URL", "http://localhost:3000")


@app.on_event("startup")
async def on_startup():
    await init_db()


@app.get("/health")
async def healthcheck():
    return {"status": "ok"}


@app.get("/robots.txt", response_class=Response)
async def robots_txt():
    body = (
        "User-agent: *\n"
        "Allow: /\n"
        "Disallow: /auth\n"
        "Disallow: /dashboard\n"
        f"Sitemap: {PUBLIC_BASE_URL.rstrip('/')}/sitemap.xml\n"
    )
    return Response(content=body, media_type="text/plain")


@app.get("/sitemap.xml", response_class=Response)
async def sitemap_xml():
    base_url = PUBLIC_BASE_URL.rstrip("/")
    body = f"""<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>{base_url}/</loc>
    <priority>1.0</priority>
  </url>
</urlset>
"""
    return Response(content=body, media_type="application/xml")


async def get_optional_user(
    request: Request,
    session: AsyncSession = Depends(get_session),
) -> Optional[User]:
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        return None

    token = auth_header.split(" ")[1]
    try:
        payload = decode_access_token(token)
    except HTTPException:
        return None

    return await UserRepository(session).get_by_email(payload["sub"])


async def get_auth_service(
    session: AsyncSession = Depends(get_session),
) -> AuthService:
    return AuthService(session)


async def get_user_admin_service(
    session: AsyncSession = Depends(get_session),
) -> UserAdminService:
    return UserAdminService(session)


def sanitize_upload_filename(filename: Optional[str]) -> str:
    safe_filename = (filename or "").replace("\\", "/").split("/")[-1].strip()
    if not safe_filename or safe_filename in {".", ".."}:
        raise HTTPException(status_code=400, detail="Invalid filename")
    return safe_filename


def build_temp_filename(safe_filename: str) -> str:
    return f"{uuid.uuid4().hex}_{safe_filename}"


async def get_owned_gallery_image(
    image_id: int,
    session: AsyncSession,
    current_user: User,
) -> ProcessedImage:
    statement = select(ProcessedImage).where(
        ProcessedImage.id == image_id,
        ProcessedImage.user_id == current_user.id,
    )
    result = await session.exec(statement)
    image = result.first()
    if not image:
        raise HTTPException(status_code=404, detail="Gallery item was not found")
    return image


def resolve_storage_key(image: ProcessedImage) -> str:
    if image.storage_key:
        return image.storage_key
    return image.processed_file_path.rstrip("/").split("/")[-1]


@app.post("/auth/register")
async def register(
    user_data: AuthPayload,
    auth_service: AuthService = Depends(get_auth_service),
):
    return await auth_service.register(user_data.email, user_data.password)


@app.post("/auth/login")
async def login(
    user_data: AuthPayload,
    auth_service: AuthService = Depends(get_auth_service),
):
    return await auth_service.login(user_data.email, user_data.password)


@app.get("/auth/me")
async def get_me(current_user: User = Depends(get_current_user)):
    return AuthService.serialize_user(current_user)


@app.post("/auth/refresh")
async def refresh_session(
    payload: RefreshTokenPayload,
    auth_service: AuthService = Depends(get_auth_service),
):
    return await auth_service.refresh(payload.refresh_token)


@app.post("/auth/logout")
async def logout(
    payload: RefreshTokenPayload,
    auth_service: AuthService = Depends(get_auth_service),
):
    return await auth_service.logout(payload.refresh_token)


@app.get("/admin/users", response_model=list[UserSummary])
async def list_users(
    user_admin_service: UserAdminService = Depends(get_user_admin_service),
    current_user: User = Depends(require_roles("admin")),
):
    return await user_admin_service.list_users()


@app.patch("/admin/users/{user_id}/role", response_model=UserSummary)
async def update_user_role(
    user_id: int,
    payload: UserRoleUpdatePayload,
    user_admin_service: UserAdminService = Depends(get_user_admin_service),
    current_user: User = Depends(require_roles("admin")),
):
    return await user_admin_service.update_role(
        user_id,
        payload.role,
        current_user.id,
    )


@app.post("/process")
async def process_image(
    file: UploadFile = File(...),
    session: AsyncSession = Depends(get_session),
    current_user: Optional[User] = Depends(get_optional_user),
):
    safe_filename = sanitize_upload_filename(file.filename)
    content_type = validate_upload_type(file)
    temp_filename = build_temp_filename(safe_filename)

    file_location = Path(UPLOAD_DIR) / temp_filename
    copy_upload_with_limit(file, file_location)

    processed_filename = process_image_stub(str(file_location), UPLOAD_DIR, temp_filename)

    if not processed_filename:
        raise HTTPException(status_code=500, detail="Image processing failed")

    processed_path = Path(UPLOAD_DIR) / processed_filename
    if not processed_path.exists():
        raise HTTPException(status_code=500, detail="Processed file was not created")

    stored_object = object_storage.put_file(processed_path, processed_filename, content_type)
    processed_url = stored_object.url

    if current_user:
        db_image = ProcessedImage(
            user_id=current_user.id,
            original_filename=safe_filename,
            title=Path(safe_filename).stem,
            processed_file_path=processed_url,
            storage_key=stored_object.key,
            content_type=stored_object.content_type,
            file_size_bytes=stored_object.size_bytes,
        )
        session.add(db_image)
        await session.commit()
        await session.refresh(db_image)
        return {
            "url": processed_url,
            "image_id": db_image.id,
            "download_url": f"/gallery/{db_image.id}/download",
        }

    return {"url": processed_url}


@app.post("/integrations/password-risk")
async def check_password_risk(payload: PasswordRiskPayload):
    try:
        result = await privacy_client.check_password(payload.password)
    except PrivacyApiError as exc:
        raise HTTPException(
            status_code=503,
            detail="External privacy API is unavailable",
        ) from exc

    return {
        "exposed_count": result.exposed_count,
        "is_exposed": result.exposed_count > 0,
        "checked_prefix": result.checked_prefix,
        "provider": result.provider,
    }


@app.get("/gallery", response_model=GalleryResponse)
async def get_gallery(
    search: Optional[str] = Query(default=None, max_length=120),
    content_type: Optional[str] = Query(default=None, max_length=80),
    created_from: Optional[datetime] = None,
    created_to: Optional[datetime] = None,
    sort_by: Literal["created_at", "original_filename", "title", "file_size_bytes"] = "created_at",
    sort_order: Literal["asc", "desc"] = "desc",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(require_roles("user", "admin")),
):
    filters = [ProcessedImage.user_id == current_user.id]
    if search:
        term = f"%{search.strip()}%"
        filters.append(
            or_(
                ProcessedImage.original_filename.ilike(term),
                ProcessedImage.title.ilike(term),
            )
        )
    if content_type:
        normalized_content_type = content_type.lower()
        if normalized_content_type not in allowed_content_types():
            raise HTTPException(status_code=422, detail="Unsupported content type filter")
        filters.append(ProcessedImage.content_type == normalized_content_type)
    if created_from:
        filters.append(ProcessedImage.created_at >= created_from)
    if created_to:
        filters.append(ProcessedImage.created_at <= created_to)

    sort_columns = {
        "created_at": ProcessedImage.created_at,
        "original_filename": ProcessedImage.original_filename,
        "title": ProcessedImage.title,
        "file_size_bytes": ProcessedImage.file_size_bytes,
    }
    sort_column = sort_columns[sort_by]
    if sort_order == "desc":
        sort_column = sort_column.desc()

    total_statement = select(func.count(ProcessedImage.id)).where(*filters)
    total_result = await session.exec(total_statement)
    total = total_result.one()

    statement = (
        select(ProcessedImage)
        .where(*filters)
        .order_by(sort_column)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    result = await session.exec(statement)
    items = result.all()

    pages = max(1, (total + page_size - 1) // page_size)
    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size,
        "pages": pages,
    }


@app.get("/gallery/{image_id}", response_model=ProcessedImage)
async def get_gallery_item(
    image_id: int,
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(require_roles("user", "admin")),
):
    return await get_owned_gallery_image(image_id, session, current_user)


@app.patch("/gallery/{image_id}", response_model=ProcessedImage)
async def update_gallery_item(
    image_id: int,
    payload: GalleryImageUpdate,
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(require_roles("user", "admin")),
):
    image = await get_owned_gallery_image(image_id, session, current_user)
    image.title = payload.title.strip()
    session.add(image)
    await session.commit()
    await session.refresh(image)
    return image


@app.delete("/gallery/{image_id}")
async def delete_gallery_item(
    image_id: int,
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(require_roles("user", "admin")),
):
    image = await get_owned_gallery_image(image_id, session, current_user)
    object_storage.delete(resolve_storage_key(image))
    await session.delete(image)
    await session.commit()
    return {"deleted": True, "id": image_id}


@app.get("/gallery/{image_id}/download")
async def download_gallery_item(
    image_id: int,
    session: AsyncSession = Depends(get_session),
    current_user: User = Depends(require_roles("user", "admin")),
):
    image = await get_owned_gallery_image(image_id, session, current_user)
    download_name = f"nullify_{image.original_filename}"
    return object_storage.download_response(
        resolve_storage_key(image),
        download_name,
        image.content_type,
    )
