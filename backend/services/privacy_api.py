import asyncio
import hashlib
import os
import time
from dataclasses import dataclass

import httpx


class PrivacyApiError(Exception):
    pass


@dataclass
class PasswordExposureResult:
    exposed_count: int
    checked_prefix: str
    provider: str


class PwnedPasswordsClient:
    def __init__(
        self,
        base_url: str | None = None,
        timeout_seconds: float | None = None,
        retries: int | None = None,
        min_interval_seconds: float | None = None,
    ) -> None:
        self.base_url = base_url or os.getenv(
            "PWNED_PASSWORDS_API_URL",
            "https://api.pwnedpasswords.com/range",
        )
        self.timeout_seconds = timeout_seconds or float(
            os.getenv("EXTERNAL_API_TIMEOUT_SECONDS", "4")
        )
        self.retries = retries if retries is not None else int(
            os.getenv("EXTERNAL_API_RETRIES", "2")
        )
        self.min_interval_seconds = min_interval_seconds or float(
            os.getenv("EXTERNAL_API_MIN_INTERVAL_SECONDS", "0.2")
        )
        self._last_request_at = 0.0

    async def check_password(self, password: str) -> PasswordExposureResult:
        sha1_hash = hashlib.sha1(password.encode("utf-8")).hexdigest().upper()
        prefix = sha1_hash[:5]
        suffix = sha1_hash[5:]

        body = await self._fetch_range(prefix)
        exposed_count = self._find_suffix_count(body, suffix)

        return PasswordExposureResult(
            exposed_count=exposed_count,
            checked_prefix=prefix,
            provider="Have I Been Pwned Pwned Passwords",
        )

    async def _fetch_range(self, prefix: str) -> str:
        url = f"{self.base_url.rstrip('/')}/{prefix}"
        headers = {"Add-Padding": "true", "User-Agent": "Nullify-Lab4"}

        for attempt in range(self.retries + 1):
            await self._respect_rate_limit()
            try:
                async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                    response = await client.get(url, headers=headers)
                    response.raise_for_status()
                    return response.text
            except (httpx.HTTPError, httpx.TimeoutException) as exc:
                if attempt >= self.retries:
                    raise PrivacyApiError("External privacy API is unavailable") from exc
                await asyncio.sleep(0.2 * (attempt + 1))

        raise PrivacyApiError("External privacy API is unavailable")

    async def _respect_rate_limit(self) -> None:
        elapsed = time.monotonic() - self._last_request_at
        if elapsed < self.min_interval_seconds:
            await asyncio.sleep(self.min_interval_seconds - elapsed)
        self._last_request_at = time.monotonic()

    @staticmethod
    def _find_suffix_count(response_text: str, target_suffix: str) -> int:
        for line in response_text.splitlines():
            suffix, _, count = line.partition(":")
            if suffix == target_suffix:
                return int(count)
        return 0


privacy_client = PwnedPasswordsClient()
