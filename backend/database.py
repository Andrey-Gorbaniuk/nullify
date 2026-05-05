import asyncio
import os

from sqlalchemy import inspect
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlmodel import SQLModel
from sqlmodel.ext.asyncio.session import AsyncSession


DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql+asyncpg://nullify:nullify_password@db:5432/nullify_db",
)
SQL_ECHO = os.getenv("SQL_ECHO", "false").lower() == "true"

engine = create_async_engine(DATABASE_URL, echo=SQL_ECHO, future=True)


def ensure_processed_image_columns(connection) -> None:
    inspector = inspect(connection)
    if "processedimage" not in inspector.get_table_names():
        return

    existing_columns = {
        column["name"] for column in inspector.get_columns("processedimage")
    }
    columns = {
        "title": "VARCHAR",
        "storage_key": "VARCHAR",
        "content_type": "VARCHAR",
        "file_size_bytes": "INTEGER NOT NULL DEFAULT 0",
    }

    for column_name, column_type in columns.items():
        if column_name not in existing_columns:
            connection.exec_driver_sql(
                f"ALTER TABLE processedimage ADD COLUMN {column_name} {column_type}"
            )


def ensure_user_columns(connection) -> None:
    inspector = inspect(connection)
    if "user" not in inspector.get_table_names():
        return

    existing_columns = {
        column["name"] for column in inspector.get_columns("user")
    }
    columns = {
        "role": "VARCHAR NOT NULL DEFAULT 'user'",
    }

    for column_name, column_type in columns.items():
        if column_name not in existing_columns:
            connection.exec_driver_sql(
                f'ALTER TABLE "user" ADD COLUMN {column_name} {column_type}'
            )


async def init_db():
    retries = 10
    while retries > 0:
        try:
            async with engine.begin() as conn:
                await conn.run_sync(SQLModel.metadata.create_all)
                await conn.run_sync(ensure_user_columns)
                await conn.run_sync(ensure_processed_image_columns)
            print("--- Database initialized successfully! ---")
            break
        except Exception as exc:
            print(f"--- Database not ready yet ({exc}). Retrying in 2 seconds... ---")
            retries -= 1
            await asyncio.sleep(2)
            if retries == 0:
                print("--- Error: Could not connect to database after multiple attempts ---")
                raise


async def get_session():
    async_session = sessionmaker(
        engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )
    async with async_session() as session:
        yield session
