from typing import Any

from fastapi import HTTPException
from sqlmodel.ext.asyncio.session import AsyncSession

from repositories.users import UserRepository


class UserAdminService:
    def __init__(self, session: AsyncSession):
        self.users = UserRepository(session)

    async def list_users(self) -> list[dict[str, Any]]:
        users = await self.users.list_all()
        return [self.serialize_user(user) for user in users]

    async def update_role(
        self,
        target_user_id: int,
        role: str,
        current_user_id: int,
    ) -> dict[str, Any]:
        target_user = await self.users.get_by_id(target_user_id)
        if not target_user:
            raise HTTPException(status_code=404, detail="User was not found")

        if target_user.id == current_user_id and role != "admin":
            raise HTTPException(
                status_code=400,
                detail="Admin cannot remove their own admin role",
            )

        updated_user = await self.users.update_role(target_user, role)
        return self.serialize_user(updated_user)

    @staticmethod
    def serialize_user(user) -> dict[str, Any]:
        return {
            "id": user.id,
            "email": user.email,
            "role": user.role,
            "created_at": user.created_at,
        }
