from fastapi.testclient import TestClient


def test_healthcheck_returns_ok(client: TestClient) -> None:
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_robots_and_sitemap_are_available(client: TestClient) -> None:
    robots_response = client.get("/robots.txt")
    sitemap_response = client.get("/sitemap.xml")

    assert robots_response.status_code == 200
    assert "Disallow: /dashboard" in robots_response.text
    assert sitemap_response.status_code == 200
    assert "<urlset" in sitemap_response.text


def test_register_returns_token_and_user(client: TestClient) -> None:
    response = client.post(
        "/auth/register",
        json={"email": "user@example.com", "password": "secret"},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["token"]
    assert payload["access_token"] == payload["token"]
    assert payload["refresh_token"]
    assert payload["token_type"] == "bearer"
    assert payload["expires_in"] > 0
    assert payload["user"]["email"] == "user@example.com"
    assert payload["user"]["role"] == "admin"
    assert "password_hash" not in payload["user"]


def test_register_rejects_duplicate_email(client: TestClient) -> None:
    payload = {"email": "user@example.com", "password": "secret"}

    assert client.post("/auth/register", json=payload).status_code == 200
    response = client.post("/auth/register", json=payload)

    assert response.status_code == 400
    assert response.json()["detail"] == "Email already registered"


def test_login_rejects_invalid_password(client: TestClient) -> None:
    client.post(
        "/auth/register",
        json={"email": "user@example.com", "password": "secret"},
    )

    response = client.post(
        "/auth/login",
        json={"email": "user@example.com", "password": "wrong"},
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid credentials"


def test_auth_me_returns_current_user(client: TestClient) -> None:
    register_response = client.post(
        "/auth/register",
        json={"email": "user@example.com", "password": "secret"},
    )
    token = register_response.json()["access_token"]

    response = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 200
    assert response.json()["email"] == "user@example.com"
    assert response.json()["role"] == "admin"


def test_refresh_rotates_refresh_token_and_rejects_reuse(client: TestClient) -> None:
    register_response = client.post(
        "/auth/register",
        json={"email": "user@example.com", "password": "secret"},
    )
    first_refresh_token = register_response.json()["refresh_token"]

    refresh_response = client.post(
        "/auth/refresh",
        json={"refresh_token": first_refresh_token},
    )

    assert refresh_response.status_code == 200
    refreshed = refresh_response.json()
    assert refreshed["access_token"]
    assert refreshed["refresh_token"] != first_refresh_token

    reused_response = client.post(
        "/auth/refresh",
        json={"refresh_token": first_refresh_token},
    )
    me_response = client.get(
        "/auth/me",
        headers={"Authorization": f"Bearer {refreshed['access_token']}"},
    )

    assert reused_response.status_code == 401
    assert me_response.status_code == 200
    assert me_response.json()["email"] == "user@example.com"


def test_logout_revokes_refresh_session(client: TestClient) -> None:
    login_seed = {"email": "user@example.com", "password": "secret"}
    client.post("/auth/register", json=login_seed)
    login_response = client.post("/auth/login", json=login_seed)
    refresh_token = login_response.json()["refresh_token"]

    logout_response = client.post(
        "/auth/logout",
        json={"refresh_token": refresh_token},
    )
    refresh_response = client.post(
        "/auth/refresh",
        json={"refresh_token": refresh_token},
    )

    assert logout_response.status_code == 200
    assert logout_response.json() == {"logged_out": True}
    assert refresh_response.status_code == 401


def test_admin_can_list_users_and_update_roles(client: TestClient) -> None:
    admin_response = client.post(
        "/auth/register",
        json={"email": "admin@example.com", "password": "secret"},
    )
    user_response = client.post(
        "/auth/register",
        json={"email": "user@example.com", "password": "secret"},
    )
    admin_headers = {"Authorization": f"Bearer {admin_response.json()['access_token']}"}

    list_response = client.get("/admin/users", headers=admin_headers)
    update_response = client.patch(
        f"/admin/users/{user_response.json()['user']['id']}/role",
        json={"role": "admin"},
        headers=admin_headers,
    )

    assert list_response.status_code == 200
    assert len(list_response.json()) == 2
    assert update_response.status_code == 200
    assert update_response.json()["role"] == "admin"


def test_non_admin_cannot_use_admin_endpoints(client: TestClient) -> None:
    admin_response = client.post(
        "/auth/register",
        json={"email": "admin@example.com", "password": "secret"},
    )
    user_response = client.post(
        "/auth/register",
        json={"email": "user@example.com", "password": "secret"},
    )
    user_headers = {"Authorization": f"Bearer {user_response.json()['access_token']}"}

    list_response = client.get("/admin/users", headers=user_headers)
    update_response = client.patch(
        f"/admin/users/{admin_response.json()['user']['id']}/role",
        json={"role": "user"},
        headers=user_headers,
    )

    assert list_response.status_code == 403
    assert update_response.status_code == 403


def test_auth_payload_validation(client: TestClient) -> None:
    response = client.post("/auth/login", json={"email": "user@example.com"})

    assert response.status_code == 422
