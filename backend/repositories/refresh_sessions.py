from datetime import datetime
from typing import Optional

from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession

from models import RefreshSession


class RefreshSessionRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def create(
        self,
        user_id: int,
        jti: str,
        token_hash: str,
        expires_at: datetime,
    ) -> RefreshSession:
        refresh_session = RefreshSession(
            user_id=user_id,
            jti=jti,
            token_hash=token_hash,
            expires_at=expires_at,
        )
        self.session.add(refresh_session)
        await self.session.commit()
        await self.session.refresh(refresh_session)
        return refresh_session

    async def get_by_jti(self, jti: str) -> Optional[RefreshSession]:
        result = await self.session.exec(
            select(RefreshSession).where(RefreshSession.jti == jti)
        )
        return result.first()

    async def revoke(
        self,
        refresh_session: RefreshSession,
        replaced_by_jti: Optional[str] = None,
    ) -> RefreshSession:
        refresh_session.revoked_at = datetime.utcnow()
        refresh_session.replaced_by_jti = replaced_by_jti
        self.session.add(refresh_session)
        await self.session.commit()
        await self.session.refresh(refresh_session)
        return refresh_session
