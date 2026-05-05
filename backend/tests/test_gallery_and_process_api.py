from pathlib import Path

from fastapi.testclient import TestClient

import main


def fake_process_image(input_path: str, output_folder: str, filename: str) -> str:
    processed_filename = f"processed_{filename}"
    Path(output_folder, processed_filename).write_bytes(Path(input_path).read_bytes())
    return processed_filename


def upload_image(
    client: TestClient,
    auth_headers: dict[str, str] | None = None,
    filename: str = "face.jpg",
    content: bytes = b"fake image bytes",
    content_type: str = "image/jpeg",
):
    return client.post(
        "/process",
        files={"file": (filename, content, content_type)},
        headers=auth_headers or {},
    )


def test_gallery_requires_authentication(client: TestClient) -> None:
    response = client.get("/gallery")

    assert response.status_code == 401


def test_authenticated_upload_is_saved_to_gallery(
    client: TestClient,
    auth_headers: dict[str, str],
    test_upload_dir: Path,
    monkeypatch,
) -> None:
    monkeypatch.setattr(main, "process_image_stub", fake_process_image)

    response = upload_image(client, auth_headers)

    assert response.status_code == 200
    payload = response.json()
    assert payload["url"].startswith("/uploads/processed_")
    assert payload["image_id"] == 1
    assert payload["download_url"] == "/gallery/1/download"
    assert any(path.name.endswith("_face.jpg") for path in test_upload_dir.iterdir())

    gallery_response = client.get("/gallery", headers=auth_headers)
    assert gallery_response.status_code == 200
    gallery = gallery_response.json()
    assert gallery["total"] == 1
    assert gallery["page"] == 1
    assert len(gallery["items"]) == 1
    assert gallery["items"][0]["original_filename"] == "face.jpg"
    assert gallery["items"][0]["title"] == "face"
    assert gallery["items"][0]["content_type"] == "image/jpeg"
    assert gallery["items"][0]["file_size_bytes"] > 0


def test_gallery_filters_sorting_and_pagination(
    client: TestClient,
    auth_headers: dict[str, str],
    monkeypatch,
) -> None:
    monkeypatch.setattr(main, "process_image_stub", fake_process_image)
    upload_image(client, auth_headers, filename="alpha.jpg", content_type="image/jpeg")
    upload_image(client, auth_headers, filename="beta.png", content_type="image/png")
    upload_image(client, auth_headers, filename="gamma.webp", content_type="image/webp")

    response = client.get(
        "/gallery",
        params={
            "search": "a",
            "content_type": "image/jpeg",
            "sort_by": "original_filename",
            "sort_order": "asc",
            "page": 1,
            "page_size": 1,
        },
        headers=auth_headers,
    )

    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 1
    assert data["pages"] == 1
    assert data["items"][0]["original_filename"] == "alpha.jpg"


def test_gallery_item_can_be_viewed_renamed_downloaded_and_deleted(
    client: TestClient,
    auth_headers: dict[str, str],
    test_upload_dir: Path,
    monkeypatch,
) -> None:
    monkeypatch.setattr(main, "process_image_stub", fake_process_image)
    upload_response = upload_image(client, auth_headers)
    image_id = upload_response.json()["image_id"]

    rename_response = client.patch(
        f"/gallery/{image_id}",
        json={"title": "Passport safe copy"},
        headers=auth_headers,
    )
    assert rename_response.status_code == 200
    assert rename_response.json()["title"] == "Passport safe copy"

    detail_response = client.get(f"/gallery/{image_id}", headers=auth_headers)
    assert detail_response.status_code == 200
    assert detail_response.json()["title"] == "Passport safe copy"

    download_response = client.get(f"/gallery/{image_id}/download", headers=auth_headers)
    assert download_response.status_code == 200
    assert download_response.content == b"fake image bytes"

    delete_response = client.delete(f"/gallery/{image_id}", headers=auth_headers)
    assert delete_response.status_code == 200
    assert delete_response.json() == {"deleted": True, "id": image_id}
    assert not any(path.name.startswith("processed_") for path in test_upload_dir.iterdir())

    missing_response = client.get(f"/gallery/{image_id}", headers=auth_headers)
    assert missing_response.status_code == 404


def test_gallery_item_is_isolated_between_users(
    client: TestClient,
    auth_headers: dict[str, str],
    monkeypatch,
) -> None:
    monkeypatch.setattr(main, "process_image_stub", fake_process_image)
    upload_response = upload_image(client, auth_headers)
    image_id = upload_response.json()["image_id"]

    other_register = client.post(
        "/auth/register",
        json={"email": "other@example.com", "password": "secret"},
    )
    other_headers = {"Authorization": f"Bearer {other_register.json()['token']}"}

    response = client.delete(f"/gallery/{image_id}", headers=other_headers)

    assert response.status_code == 404


def test_anonymous_upload_does_not_create_gallery_item(
    client: TestClient,
    auth_headers: dict[str, str],
    monkeypatch,
) -> None:
    monkeypatch.setattr(main, "process_image_stub", fake_process_image)

    upload_response = upload_image(client)
    gallery_response = client.get("/gallery", headers=auth_headers)

    assert upload_response.status_code == 200
    assert gallery_response.json()["items"] == []


def test_upload_filename_is_sanitized(
    client: TestClient,
    auth_headers: dict[str, str],
    monkeypatch,
) -> None:
    captured_filename = None

    def capture_process_image(input_path: str, output_folder: str, filename: str) -> str:
        nonlocal captured_filename
        captured_filename = filename
        return fake_process_image(input_path, output_folder, filename)

    monkeypatch.setattr(main, "process_image_stub", capture_process_image)

    response = upload_image(client, auth_headers, filename="../unsafe.jpg")

    assert response.status_code == 200
    assert captured_filename is not None
    assert captured_filename.endswith("_unsafe.jpg")
    assert "/" not in captured_filename
    assert "\\" not in captured_filename


def test_upload_rejects_invalid_type_and_oversized_file(
    client: TestClient,
    auth_headers: dict[str, str],
    monkeypatch,
) -> None:
    monkeypatch.setenv("MAX_UPLOAD_SIZE_BYTES", "4")

    invalid_type = upload_image(
        client,
        auth_headers,
        filename="note.txt",
        content=b"text",
        content_type="text/plain",
    )
    too_large = upload_image(
        client,
        auth_headers,
        filename="large.jpg",
        content=b"too large",
        content_type="image/jpeg",
    )

    assert invalid_type.status_code == 415
    assert too_large.status_code == 413
