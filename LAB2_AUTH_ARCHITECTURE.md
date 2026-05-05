# Лабораторная работа №2: access/refresh tokens и архитектурные паттерны

Источник требований: `Fullstack Labs (2).pdf`, лабораторная работа №2.

## Что сделано

В Nullify аутентификация переведена с одного JWT на схему `access + refresh`.

Реализовано:

- короткоживущий `access_token`;
- долгоживущий `refresh_token`;
- `POST /auth/login`;
- `POST /auth/register`;
- `GET /auth/me`;
- `POST /auth/refresh`;
- `POST /auth/logout`;
- ротация refresh token;
- отзыв refresh-сессии при logout;
- backend-разделение на `API -> service -> repository`.

## Backend

Добавлена модель `RefreshSession`:

- `user_id`;
- `jti`;
- `token_hash`;
- `created_at`;
- `expires_at`;
- `revoked_at`;
- `replaced_by_jti`.

Добавлены слои:

- `backend/repositories/users.py`;
- `backend/repositories/refresh_sessions.py`;
- `backend/services/auth_service.py`.

`backend/main.py` теперь оставляет auth-логику в тонких endpoint handlers, а основная логика регистрации, логина, refresh и logout живет в `AuthService`.

## Frontend

В `localStorage` теперь используются ключи:

- `nullify_access_token`;
- `nullify_refresh_token`.

Совместимость со старым `nullify_token` сохранена как fallback, чтобы не ломать существующие сценарии и старые тестовые данные.

Что делает frontend:

- добавляет `Authorization: Bearer <access_token>` ко всем API-запросам;
- при `401` пробует `POST /auth/refresh`;
- после успешного refresh сохраняет новую пару токенов и повторяет исходный запрос;
- если refresh невозможен, очищает сессию и отправляет пользователя на `/auth?mode=login`;
- при старте приложения использует `GET /auth/me` как источник правды для восстановления сессии.

## Архитектурный результат

Лабораторная 2 закрыта не только функционально, но и структурно:

- auth больше не размазан по `main.py`;
- refresh-сессии хранятся в БД;
- backend готов к следующей лабораторной с RBAC;
- frontend уже имеет базовый session lifecycle, на который можно навешивать роли и private routes.

## Проверка

Backend:

```powershell
cd C:\nullify\backend
.\.venv\Scripts\python.exe -m pytest
```

Результат: `22 passed`, есть 2 предупреждения FastAPI о deprecated `@app.on_event("startup")`.

Frontend:

```powershell
cd C:\nullify\frontend
npm test
```

Результат: `3 passed` test files, `6 passed` tests.

Build:

```powershell
cd C:\nullify\frontend
npm run build
```

Результат: build successful.

E2E:

```powershell
cd C:\nullify\frontend
$env:E2E_BASE_URL = 'http://127.0.0.1:3000'
npx playwright test
```

Результат: `2 passed`.
