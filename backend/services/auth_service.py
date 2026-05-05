import os
import uuid
from datetime import datetime
from typing import Any

from fastapi import HTTPException
from sqlmodel.ext.asyncio.session import AsyncSession

from auth import (
    ACCESS_TOKEN_EXPIRE_MINUTES,
    create_access_token,
    create_refresh_token,
    credentials_exception,
    decode_refresh_token,
    get_password_hash,
    refresh_expires_at,
    token_hash,
    verify_password,
)
from models import RefreshSession, User
from repositories.refresh_sessions import RefreshSessionRepository
from repositories.users import UserRepository


class AuthService:
    def __init__(self, session: AsyncSession):
        self.session = session
        self.users = UserRepository(session)
        self.refresh_sessions = RefreshSessionRepository(session)

    async def register(self, email: str, password: str) -> dict[str, Any]:
        existing_user = await self.users.get_by_email(email)
        if existing_user:
            raise HTTPException(status_code=400, detail="Email already registered")

        role = await self._pick_initial_role(email)
        user = await self.users.create(email, get_password_hash(password), role=role)
        return await self._issue_token_pair(user)

    async def login(self, email: str, password: str) -> dict[str, Any]:
        user = await self.users.get_by_email(email)
        if not user or not verify_password(password, user.password_hash):
            raise HTTPException(status_code=401, detail="Invalid credentials")

        return await self._issue_token_pair(user)

    async def refresh(self, refresh_token: str) -> dict[str, Any]:
        payload = decode_refresh_token(refresh_token)
        refresh_session = await self.refresh_sessions.get_by_jti(payload["jti"])
        if not self._is_refresh_session_usable(refresh_session, refresh_token):
            raise credentials_exception("Refresh session is no longer valid")

        user = await self.users.get_by_email(payload["sub"])
        if not user:
            raise credentials_exception()

        next_jti = str(uuid.uuid4())
        await self.refresh_sessions.revoke(refresh_session, replaced_by_jti=next_jti)
        return await self._issue_token_pair(user, refresh_jti=next_jti)

    async def logout(self, refresh_token: str) -> dict[str, bool]:
        payload = decode_refresh_token(refresh_token)
        refresh_session = await self.refresh_sessions.get_by_jti(payload["jti"])
        if refresh_session and refresh_session.revoked_at is None:
            await self.refresh_sessions.revoke(refresh_session)
        return {"logged_out": True}

    async def _issue_token_pair(
        self,
        user: User,
        refresh_jti: str | None = None,
    ) -> dict[str, Any]:
        jti = refresh_jti or str(uuid.uuid4())
        refresh_expiration = refresh_expires_at()
        access_token = create_access_token({
            "sub": user.email,
            "role": user.role,
            "user_id": user.id,
        })
        refresh_token = create_refresh_token(user.email, jti, refresh_expiration)
        await self.refresh_sessions.create(
            user_id=user.id,
            jti=jti,
            token_hash=token_hash(refresh_token),
            expires_at=refresh_expiration,
        )

        return {
            "token": access_token,
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "bearer",
            "expires_in": ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            "refresh_expires_at": refresh_expiration,
            "user": self.serialize_user(user),
        }

    @staticmethod
    def serialize_user(user: User) -> dict[str, Any]:
        return {
            "id": user.id,
            "email": user.email,
            "role": user.role,
            "created_at": user.created_at,
        }

    async def _pick_initial_role(self, email: str) -> str:
        admin_emails = {
            item.strip().lower()
            for item in os.getenv("ADMIN_EMAILS", "").split(",")
            if item.strip()
        }
        if email.lower() in admin_emails:
            return "admin"
        return "admin" if await self.users.count_all() == 0 else "user"

    @staticmethod
    def _is_refresh_session_usable(
        refresh_session: RefreshSession | None,
        refresh_token: str,
    ) -> bool:
        if not refresh_session:
            return False
        if refresh_session.revoked_at is not None:
            return False
        if refresh_session.expires_at <= datetime.utcnow():
            return False
        return refresh_session.token_hash == token_hash(refresh_token)
