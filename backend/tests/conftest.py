import asyncio
from pathlib import Path
from typing import AsyncIterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession

import main
from database import get_session
from services.storage import LocalObjectStorage


@pytest.fixture()
def test_upload_dir(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir()
    monkeypatch.setattr(main, "UPLOAD_DIR", str(upload_dir))
    monkeypatch.setattr(main, "object_storage", LocalObjectStorage(str(upload_dir)))
    return upload_dir


@pytest.fixture()
def client(
    tmp_path: Path,
    test_upload_dir: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> TestClient:
    db_path = tmp_path / "test.db"
    engine = create_async_engine(f"sqlite+aiosqlite:///{db_path}", future=True)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async def prepare_database() -> None:
        async with engine.begin() as conn:
            await conn.run_sync(SQLModel.metadata.create_all)

    async def override_get_session() -> AsyncIterator[AsyncSession]:
        async with async_session() as session:
            yield session

    async def skip_runtime_database_startup() -> None:
        return None

    asyncio.run(prepare_database())
    monkeypatch.setattr(main, "init_db", skip_runtime_database_startup)
    main.app.dependency_overrides[get_session] = override_get_session

    with TestClient(main.app) as test_client:
        yield test_client

    main.app.dependency_overrides.clear()
    asyncio.run(engine.dispose())


@pytest.fixture()
def auth_headers(client: TestClient) -> dict[str, str]:
    response = client.post(
        "/auth/register",
        json={"email": "owner@example.com", "password": "secret"},
    )
    token = response.json()["token"]
    return {"Authorization": f"Bearer {token}"}
