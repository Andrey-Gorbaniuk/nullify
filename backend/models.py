from datetime import datetime
from typing import List, Optional

from sqlmodel import Field, Relationship, SQLModel


class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    email: str = Field(unique=True, index=True)
    password_hash: str
    role: str = Field(default="user", index=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)

    images: List["ProcessedImage"] = Relationship(back_populates="user")
    refresh_sessions: List["RefreshSession"] = Relationship(back_populates="user")


class ProcessedImage(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: Optional[int] = Field(default=None, foreign_key="user.id")
    original_filename: str
    title: Optional[str] = Field(default=None, index=True)
    processed_file_path: str
    storage_key: Optional[str] = Field(default=None, index=True)
    content_type: Optional[str] = Field(default=None, index=True)
    file_size_bytes: int = Field(default=0)
    created_at: datetime = Field(default_factory=datetime.utcnow)

    user: Optional[User] = Relationship(back_populates="images")


class RefreshSession(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    jti: str = Field(unique=True, index=True)
    token_hash: str = Field(unique=True, index=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    expires_at: datetime
    revoked_at: Optional[datetime] = Field(default=None, index=True)
    replaced_by_jti: Optional[str] = Field(default=None, index=True)

    user: Optional[User] = Relationship(back_populates="refresh_sessions")
