from types import SimpleNamespace

from fastapi.testclient import TestClient

import main
from services.privacy_api import PwnedPasswordsClient, PrivacyApiError


def test_pwned_passwords_parser_finds_matching_suffix() -> None:
    response_text = "ABCDEF:4\n123456:12\n"

    assert PwnedPasswordsClient._find_suffix_count(response_text, "123456") == 12
    assert PwnedPasswordsClient._find_suffix_count(response_text, "000000") == 0


def test_password_risk_endpoint_returns_normalized_provider_response(
    client: TestClient,
    monkeypatch,
) -> None:
    async def fake_check_password(password: str):
        assert password == "password123"
        return SimpleNamespace(
            exposed_count=42,
            checked_prefix="CBFDA",
            provider="Fake Privacy Provider",
        )

    monkeypatch.setattr(main.privacy_client, "check_password", fake_check_password)

    response = client.post(
        "/integrations/password-risk",
        json={"password": "password123"},
    )

    assert response.status_code == 200
    assert response.json() == {
        "exposed_count": 42,
        "is_exposed": True,
        "checked_prefix": "CBFDA",
        "provider": "Fake Privacy Provider",
    }


def test_password_risk_endpoint_handles_external_api_failure(
    client: TestClient,
    monkeypatch,
) -> None:
    async def fake_check_password(password: str):
        raise PrivacyApiError("provider down")

    monkeypatch.setattr(main.privacy_client, "check_password", fake_check_password)

    response = client.post(
        "/integrations/password-risk",
        json={"password": "password123"},
    )

    assert response.status_code == 503
    assert response.json()["detail"] == "External privacy API is unavailable"
