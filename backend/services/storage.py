import os
import shutil
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

from fastapi import HTTPException, UploadFile
from fastapi.responses import FileResponse, RedirectResponse, Response


DEFAULT_ALLOWED_IMAGE_TYPES = "image/jpeg,image/png,image/webp"


class StorageError(Exception):
    pass


@dataclass(frozen=True)
class StoredObject:
    key: str
    url: str
    size_bytes: int
    content_type: Optional[str]


def allowed_content_types() -> set[str]:
    raw_value = os.getenv("ALLOWED_UPLOAD_TYPES", DEFAULT_ALLOWED_IMAGE_TYPES)
    return {item.strip().lower() for item in raw_value.split(",") if item.strip()}


def max_upload_size_bytes() -> int:
    return int(os.getenv("MAX_UPLOAD_SIZE_BYTES", str(10 * 1024 * 1024)))


def validate_upload_type(file: UploadFile) -> str:
    content_type = (file.content_type or "").lower()
    if content_type not in allowed_content_types():
        raise HTTPException(status_code=415, detail="Unsupported file type")
    return content_type


def copy_upload_with_limit(file: UploadFile, destination: Path) -> int:
    size = 0
    max_size = max_upload_size_bytes()

    with destination.open("wb") as buffer:
        while True:
            chunk = file.file.read(1024 * 1024)
            if not chunk:
                break
            size += len(chunk)
            if size > max_size:
                buffer.close()
                destination.unlink(missing_ok=True)
                raise HTTPException(status_code=413, detail="File is too large")
            buffer.write(chunk)

    return size


class LocalObjectStorage:
    def __init__(self, root_dir: str, public_prefix: str = "/uploads"):
        self.root_dir = Path(root_dir)
        self.public_prefix = public_prefix.rstrip("/")
        self.root_dir.mkdir(parents=True, exist_ok=True)

    def put_file(self, source_path: Path, key: str, content_type: Optional[str]) -> StoredObject:
        destination = self.root_dir / key
        destination.parent.mkdir(parents=True, exist_ok=True)
        if source_path.resolve() != destination.resolve():
            shutil.copyfile(source_path, destination)

        return StoredObject(
            key=key,
            url=f"{self.public_prefix}/{key}",
            size_bytes=destination.stat().st_size,
            content_type=content_type,
        )

    def delete(self, key: str) -> None:
        (self.root_dir / key).unlink(missing_ok=True)

    def download_response(
        self,
        key: str,
        download_name: str,
        media_type: Optional[str],
    ) -> Response:
        path = self.root_dir / key
        if not path.exists():
            raise HTTPException(status_code=404, detail="Stored file was not found")

        return FileResponse(
            path,
            media_type=media_type or "application/octet-stream",
            filename=download_name,
        )


class S3ObjectStorage:
    def __init__(self):
        try:
            import boto3
        except ImportError as exc:
            raise StorageError("boto3 is required for S3 object storage") from exc

        self.bucket = os.environ["S3_BUCKET"]
        self.client = boto3.client(
            "s3",
            endpoint_url=os.getenv("S3_ENDPOINT_URL") or None,
            aws_access_key_id=os.getenv("S3_ACCESS_KEY_ID") or None,
            aws_secret_access_key=os.getenv("S3_SECRET_ACCESS_KEY") or None,
            region_name=os.getenv("S3_REGION") or None,
        )

    def put_file(self, source_path: Path, key: str, content_type: Optional[str]) -> StoredObject:
        extra_args = {"ContentType": content_type} if content_type else None
        self.client.upload_file(
            str(source_path),
            self.bucket,
            key,
            ExtraArgs=extra_args or {},
        )
        return StoredObject(
            key=key,
            url=f"s3://{self.bucket}/{key}",
            size_bytes=source_path.stat().st_size,
            content_type=content_type,
        )

    def delete(self, key: str) -> None:
        self.client.delete_object(Bucket=self.bucket, Key=key)

    def download_response(
        self,
        key: str,
        download_name: str,
        media_type: Optional[str],
    ) -> Response:
        url = self.client.generate_presigned_url(
            "get_object",
            Params={
                "Bucket": self.bucket,
                "Key": key,
                "ResponseContentDisposition": f'attachment; filename="{download_name}"',
                "ResponseContentType": media_type or "application/octet-stream",
            },
            ExpiresIn=int(os.getenv("S3_PRESIGNED_URL_TTL_SECONDS", "300")),
        )
        return RedirectResponse(url=url, status_code=302)


def build_object_storage(upload_dir: str):
    backend = os.getenv("OBJECT_STORAGE_BACKEND", "local").lower()
    if backend == "s3":
        return S3ObjectStorage()
    if backend != "local":
        raise StorageError(f"Unsupported object storage backend: {backend}")
    return LocalObjectStorage(upload_dir)
