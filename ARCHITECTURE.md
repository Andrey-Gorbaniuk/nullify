# Nullify Architecture Notes

Last updated: 2026-05-04

## Overview

Nullify is a small full-stack image privacy app. It lets a user upload an image, processes it on the backend, stores processed files through an object-storage abstraction, and optionally saves a per-user gallery when the request is authenticated.

The project is split into:

- `frontend`: Vite + React + TypeScript single-page app with `BrowserRouter`.
- `backend`: FastAPI service with SQLModel, async PostgreSQL access, JWT auth, and OpenCV/MediaPipe image processing.
- `uploads`: local fallback storage for processed image files.
- `docker-compose.yml`: local orchestration for PostgreSQL, backend, and frontend/Nginx.

There is no `.git` repository at the project root at the time of the original scan, but CI configuration is prepared under `.github/workflows/ci.yml` for future repository use.

## Runtime Topology

`docker-compose.yml` defines three services with healthchecks and environment-driven configuration:

- `db`: `postgres:15-alpine`, exposed on `${POSTGRES_PORT:-5432}`.
- `backend`: builds `./backend`, runs Uvicorn on `${BACKEND_PORT:-8000}`, mounts `./uploads` to `/app/uploads`.
- `frontend`: builds `./frontend`, serves the Vite build with Nginx, exposed on `${FRONTEND_PORT:-3000}`.

Expected Docker entrypoints:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:8000`
- PostgreSQL: `localhost:5432`

Nginx in `frontend/nginx.conf` serves the SPA, exposes `/health`, and proxies:

- `/uploads/` to `backend:8000/uploads/`
- `/auth/` to `backend:8000/auth/`
- `/process` to `backend:8000/process`
- `/gallery` to `backend:8000/gallery`
- `/integrations/` to `backend:8000/integrations/`
- `/health/backend` to `backend:8000/health`

## Backend

Main files:

- `backend/main.py`: FastAPI app, env-driven CORS, static uploads, `/health`, startup DB init, thin auth endpoints, image processing endpoint, gallery CRUD/filter endpoints, SEO helper endpoints, external privacy integration endpoint.
- `backend/models.py`: SQLModel tables.
- `backend/database.py`: async SQLAlchemy engine/session and `init_db`.
- `backend/auth.py`: password hashing, access/refresh token helpers, current-user dependency.
- `backend/repositories/*`: auth persistence access.
- `backend/services/auth_service.py`: login/register/refresh/logout orchestration.
- `backend/services/cv_processor.py`: OpenCV/MediaPipe image processing.
- `backend/services/privacy_api.py`: Have I Been Pwned Pwned Passwords range API adapter.
- `backend/services/storage.py`: local and S3-compatible object storage adapter.

### Data Models

`User`

- `id`
- `email`
- `password_hash`
- `role`
- `created_at`
- relationship: `images`
- relationship: `refresh_sessions`

`RefreshSession`

- `id`
- `user_id`
- `jti`
- `token_hash`
- `created_at`
- `expires_at`
- `revoked_at`
- `replaced_by_jti`
- relationship: `user`

`ProcessedImage`

- `id`
- `user_id`
- `original_filename`
- `title`
- `processed_file_path`
- `storage_key`
- `content_type`
- `file_size_bytes`
- `created_at`
- relationship: `user`

### API Endpoints

`POST /auth/register`

- Accepts JSON with `email` and `password`.
- Rejects duplicate email.
- Hashes password.
- Creates user.
- Returns `{ token, access_token, refresh_token, token_type, expires_in, user }`.

`POST /auth/login`

- Accepts JSON with `email` and `password`.
- Verifies password.
- Returns `{ token, access_token, refresh_token, token_type, expires_in, user }`.

`GET /auth/me`

- Requires a valid access token.
- Returns the normalized current user object.

`POST /auth/refresh`

- Accepts a refresh token.
- Verifies that the session exists, is not revoked, and is not expired.
- Rotates the refresh session and returns a new access/refresh pair.

`POST /auth/logout`

- Accepts a refresh token.
- Revokes the matching refresh session.

`GET /admin/users`

- Requires `admin` role.
- Returns all users for role management.

`PATCH /admin/users/{user_id}/role`

- Requires `admin` role.
- Updates one user's role.

`POST /process`

- Accepts multipart `file`.
- Validates MIME type and upload size.
- Saves the processed file through the configured storage adapter.
- Runs `process_image_stub`.
- Returns `{ "url": "...", "image_id": ..., "download_url": "..." }` for authenticated uploads and `{ "url": "..." }` for anonymous uploads.
- If a valid Bearer token is present, creates a `ProcessedImage` row.
- Anonymous uploads still work, but are not saved to gallery.

`GET /gallery`

- Requires authenticated user.
- Supports `search`, `content_type`, `created_from`, `created_to`, `sort_by`, `sort_order`, `page`, and `page_size`.
- Returns `{ items, total, page, page_size, pages }`.

`GET /gallery/{image_id}`

- Returns one current-user gallery item.

`PATCH /gallery/{image_id}`

- Updates current-user gallery item `title`.

`DELETE /gallery/{image_id}`

- Deletes current-user metadata and the stored object.

`GET /gallery/{image_id}/download`

- Returns a protected local file response or redirects to an S3 pre-signed URL, depending on storage backend.

`GET /health`

- Returns `{ "status": "ok" }`.
- Used by Docker healthchecks and tests.

`POST /integrations/password-risk`

- Accepts a password only on the first-party backend.
- Sends only the first five SHA-1 hash characters to the external provider.
- Returns normalized password exposure data or `503` when the external API is unavailable.

### Image Processing

`backend/services/cv_processor.py` uses MediaPipe Face Mesh:

- Detects up to 10 faces.
- Uses eye landmark indices for left and right eyes.
- Builds a combined bounding box around both eyes.
- Paints that region black.
- If no face landmarks are found, writes the image unchanged as `processed_<filename>`.

Despite the function name `process_image_stub`, it already performs real eye-region redaction.

## Frontend

Main files:

- `frontend/index.tsx`: React root mount.
- `frontend/App.tsx`: `AuthProvider`, session restore, router, layout.
- `frontend/services/api.ts`: axios client and API functions.
- `frontend/pages/Home.tsx`: upload flow, processing state, before/after slider, download.
- `frontend/pages/Auth.tsx`: login/register screen.
- `frontend/pages/Dashboard.tsx`: authenticated gallery.
- `frontend/components/*`: shared UI components.
- `frontend/index.html`: Tailwind CDN config, import map, root element.

### Routing

The app uses `BrowserRouter`:

- `/`: upload/home page with SEO metadata and privacy signal check.
- `/auth`: login/register page, mode selected by query param `?mode=login` or `?mode=register`.
- `/dashboard`: user gallery.
- `/admin`: administrator-only user and role management view.
- unknown routes redirect to `/`.

### Authentication State

`App.tsx` owns the auth context:

- Session tokens are stored in `localStorage` as `nullify_access_token` and `nullify_refresh_token`.
- Legacy `nullify_token` is still accepted as a fallback during transition.
- On load, the app can decode the access token optimistically, then confirms session state through `GET /auth/me`.
- `login` and `register` store the full auth response and set user state.
- `logout` calls the backend revoke endpoint, clears the local session, and redirects to `/`.
- Role-based routes are enforced in the client for `/dashboard` and `/admin`.

`frontend/services/api.ts` adds `Authorization: Bearer <access_token>` to every request when it exists.

On `401`, the response interceptor first attempts `POST /auth/refresh`, retries the failed request on success, and only clears the session plus redirects to `/auth?mode=login` if refresh fails.

### Upload Flow

`Home.tsx`:

1. User selects or drops an image.
2. Local object URL is created for the original preview.
3. `mockUpload` posts the file to `/process`.
4. Backend returns a processed image path.
5. UI shows a before/after comparison slider.
6. User can download the processed image.

`Home.tsx` currently builds display URLs with:

```ts
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
```

In Docker production, API requests go through Nginx with relative paths, but image display may still be forced to `localhost:8000` unless `VITE_API_URL` is set or this logic is adjusted.

### Gallery Flow

`Dashboard.tsx`:

1. Checks auth state/local token.
2. Calls `mockFetchGallery`.
3. Keeps search/filter/sort/pagination state in query params.
4. Lets the user rename, download, and delete owned gallery items.
5. Renders images from `processed_file_path`.

`Admin.tsx`:

1. Loads users through `/admin/users`.
2. Shows current user roles.
3. Lets an administrator promote or demote users.

## Current Quality And Deployment Notes

- `frontend/types.ts` now matches the backend gallery response shape.
- `backend/database.py` reads `DATABASE_URL` and `SQL_ECHO` from env.
- `backend/auth.py` reads `SECRET_KEY`, `JWT_ALGORITHM`, and token lifetime from env.
- CORS origins are configured through `CORS_ORIGINS`.
- `frontend/index.css` exists as the stylesheet entry referenced by `frontend/index.html`.
- `frontend/package-lock.json` exists and `frontend/Dockerfile` uses `npm ci`.
- Tests exist for backend (`pytest`), frontend (`Vitest`), and E2E (`Playwright`).
- SEO assets exist in `frontend/public/robots.txt` and `frontend/public/sitemap.xml`.
- Uploaded filenames are sanitized against path traversal before saving.
- Upload MIME types and size are constrained by env-driven settings.
- Gallery files can be stored locally or in S3-compatible object storage.
- `process_image_stub` returns `None` on exceptions despite being typed as `str`.
- `docker-compose.yml` no longer uses the obsolete `version` attribute.
- Docker Desktop was unavailable during `docker compose build` verification in the current environment, but `docker compose config` validates successfully.

## Common Commands

Run the full stack:

```powershell
docker compose up --build
```

Validate compose config:

```powershell
docker compose config
```

Frontend development, if dependencies are installed:

```powershell
cd frontend
npm install
npm run dev
```

Backend development outside Docker may require changing `DATABASE_URL` or running PostgreSQL under the hostname expected by `backend/database.py`.

Run backend tests:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest
```

Run frontend tests:

```powershell
cd frontend
npm test
```
