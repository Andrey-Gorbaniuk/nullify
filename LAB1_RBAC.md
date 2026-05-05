# Лабораторная работа №1: RBAC роли и права доступа

Источник требований: `Fullstack Labs (2).pdf`, лабораторная работа №1.

## Что сделано

В Nullify введена ролевая модель:

- `guest`: неавторизованный пользователь;
- `user`: обычный авторизованный пользователь;
- `admin`: администратор.

Базовая матрица прав:

- `guest`: может открывать публичную главную страницу и загружать изображение без сохранения в gallery;
- `user`: может работать со своей gallery и защищенными пользовательскими данными;
- `admin`: имеет все права `user` и дополнительно может просматривать список пользователей и менять роли.

## Backend

Добавлено:

- поле `role` в модели `User`;
- dependency guard `require_roles(...)` в `backend/auth.py`;
- admin API:
  - `GET /admin/users`;
  - `PATCH /admin/users/{user_id}/role`.

Правила:

- первая регистрация в системе становится `admin`;
- остальные новые пользователи получают роль `user`;
- также поддержан env `ADMIN_EMAILS`;
- обычный пользователь получает `403 Forbidden` на admin endpoints;
- администратор не может снять admin-роль сам с себя.

## Frontend

Добавлено:

- роль в объект пользователя;
- private role routes в `frontend/App.tsx`;
- страница `/admin` для управления ролями;
- admin entry-point в navbar;
- скрытие admin navigation для не-admin пользователей.

Frontend уже использует `GET /auth/me` как источник правды, поэтому role автоматически подхватывается после логина, refresh и восстановления сессии.

## Проверка

Backend:

```powershell
cd C:\nullify\backend
.\.venv\Scripts\python.exe -m pytest
```

Результат: `24 passed`, есть 2 предупреждения FastAPI о deprecated `@app.on_event("startup")`.

Frontend:

```powershell
cd C:\nullify\frontend
npm test
```

Результат: `4 passed` test files, `7 passed` tests.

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

Ожидаемый результат после обновления сценариев RBAC: `3 passed`.
