from typing import Optional

from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from models import User


class UserRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def get_by_email(self, email: str) -> Optional[User]:
        result = await self.session.exec(select(User).where(User.email == email))
        return result.first()

    async def get_by_id(self, user_id: int) -> Optional[User]:
        result = await self.session.exec(select(User).where(User.id == user_id))
        return result.first()

    async def list_all(self) -> list[User]:
        result = await self.session.exec(select(User).order_by(User.created_at.asc()))
        return list(result.all())

    async def count_all(self) -> int:
        users = await self.list_all()
        return len(users)

    async def create(self, email: str, password_hash: str, role: str) -> User:
        user = User(email=email, password_hash=password_hash, role=role)
        self.session.add(user)
        await self.session.commit()
        await self.session.refresh(user)
        return user

    async def update_role(self, user: User, role: str) -> User:
        user.role = role
        self.session.add(user)
        await self.session.commit()
        await self.session.refresh(user)
        return user
