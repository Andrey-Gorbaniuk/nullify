# Nullify: Guide for Defending Labs 1-6

Дата подготовки: 2026-05-05.

Этот документ нужен для защиты всех лабораторных по проекту Nullify.

Здесь собраны:

- какие требования по каждой лабораторной закрыты;
- что именно реализовано;
- что отвечать на защите;
- какой код показывать;
- как запускать проект.

## 1. How to Run the Project

### Option A. Local development

Для локального запуска нужен PostgreSQL.

Пример переменной окружения:

```powershell
$env:DATABASE_URL = 'postgresql+asyncpg://nullify:nullify_password@localhost:5432/nullify_db'
```

Если локального PostgreSQL нет, лучше использовать Docker Compose.

Backend:

```powershell
cd C:\nullify\backend
.\.venv\Scripts\activate
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Frontend:

```powershell
cd C:\nullify\frontend
npm install
npm run dev
```

Адреса:

- frontend: `http://localhost:3000`
- backend: `http://localhost:8000`

### Option B. Docker Compose

```powershell
cd C:\nullify
docker compose up --build
```

Если Docker daemon не запущен, сначала нужно включить Docker Desktop.

### Полезные команды проверки

Backend tests:

```powershell
cd C:\nullify\backend
.\.venv\Scripts\python.exe -m pytest
```

Frontend tests:

```powershell
cd C:\nullify\frontend
npm test
```

Frontend build:

```powershell
cd C:\nullify\frontend
npm run build
```

E2E:

```powershell
cd C:\nullify\frontend
$env:E2E_BASE_URL = 'http://127.0.0.1:3000'
npx playwright test
```

## 2. Lab 6

Тема: контейнеризация и автоматизация развертывания.

### Какие требования выполнены

- подготовлены Dockerfile для backend и frontend;
- настроен `docker-compose.yml`;
- конфигурация вынесена в `.env`;
- добавлены healthchecks;
- настроены volumes и сети;
- добавлены `.dockerignore`;
- добавлен CI workflow.

### Что сделано

- backend работает в отдельном контейнере FastAPI/Uvicorn;
- frontend собирается через Vite и раздается Nginx;
- PostgreSQL вынесен в отдельный сервис;
- `uploads` подключены через bind mount;
- CI запускает backend tests, frontend tests и docker build.

### Что говорить на защите

Короткий сценарий ответа:

1. Проект состоит из трех сервисов: frontend, backend, db.
2. Frontend отдается через Nginx и проксирует API в backend.
3. Backend зависит от БД и стартует после healthcheck БД.
4. Все важные параметры вынесены в env, поэтому конфигурация не захардкожена.
5. Для автоматической проверки добавлен GitHub Actions workflow.

### Что показать в коде

- `C:\nullify\docker-compose.yml`
- `C:\nullify\backend\Dockerfile`
- `C:\nullify\frontend\Dockerfile`
- `C:\nullify\frontend\nginx.conf`
- `C:\nullify\.github\workflows\ci.yml`
- `C:\nullify\.env.example`

### Что показать в интерфейсе

- что frontend открывается на `3000`;
- что backend health endpoint отвечает;
- что загруженные файлы сохраняются и не теряются между рестартами за счет `uploads`.

## 3. Lab 5

Тема: комплексное тестирование.

### Какие требования выполнены

- backend tests добавлены;
- frontend tests добавлены;
- e2e tests добавлены;
- тестовая среда изолирована;
- есть coverage thresholds;
- тесты встроены в CI.

### Что сделано

- backend тестируется через `pytest`;
- frontend тестируется через `Vitest` и `Testing Library`;
- e2e сценарии запускаются через `Playwright`;
- backend coverage threshold закреплен в `backend/pytest.ini`;
- frontend coverage threshold закреплен в `frontend/vitest.config.ts`.

### Что говорить на защите

Короткий сценарий ответа:

1. Я разделил тесты на backend integration/unit, frontend component tests и E2E.
2. Для backend использую отдельную SQLite test DB и временные upload-папки.
3. Для frontend использую `jsdom`, user-event и мокирование API.
4. Для сквозных сценариев использую Playwright.
5. Чтобы тестирование было контролируемым, добавлены coverage thresholds.

### Что показать в коде

- `C:\nullify\backend\tests\conftest.py`
- `C:\nullify\backend\tests\test_auth_api.py`
- `C:\nullify\backend\tests\test_gallery_and_process_api.py`
- `C:\nullify\frontend\pages\Auth.test.tsx`
- `C:\nullify\frontend\pages\Dashboard.test.tsx`
- `C:\nullify\frontend\pages\Admin.test.tsx`
- `C:\nullify\frontend\e2e\nullify.spec.ts`
- `C:\nullify\backend\pytest.ini`
- `C:\nullify\frontend\vitest.config.ts`

### Что показать в терминале

- `pytest`
- `npm test`
- `npx playwright test`

## 4. Lab 4

Тема: SEO и сторонний API.

### Какие требования выполнены

- выделены индексируемые и закрытые страницы;
- добавлены `title`, `description`, `canonical`, `Open Graph`, `JSON-LD`;
- сделаны `robots.txt` и `sitemap.xml`;
- интегрирован внешний API через backend adapter;
- добавлен UI с состояниями `loading`, `error`, `success`.

### Что сделано

- публичной индексируемой страницей оставлена главная `/`;
- `/auth` и `/dashboard` закрыты от индексации;
- приложение переведено на `BrowserRouter`;
- подключен Have I Been Pwned Passwords API через backend service;
- на главной странице добавлен блок `Privacy signal check`.

### Что говорить на защите

Короткий сценарий ответа:

1. Я разделил публичные и приватные страницы с точки зрения SEO.
2. Для публичной страницы добавил полную SEO-разметку.
3. Для закрытых маршрутов включил `noindex,nofollow`.
4. Для внешнего API сделал адаптер на backend, чтобы не светить прямой клиентский запрос.
5. На фронте предусмотрены пользовательские состояния загрузки и отказа API.

### Что показать в коде

- `C:\nullify\frontend\components\Seo.tsx`
- `C:\nullify\frontend\pages\Home.tsx`
- `C:\nullify\frontend\pages\Auth.tsx`
- `C:\nullify\frontend\pages\Dashboard.tsx`
- `C:\nullify\frontend\index.html`
- `C:\nullify\frontend\public\robots.txt`
- `C:\nullify\frontend\public\sitemap.xml`
- `C:\nullify\backend\services\privacy_api.py`
- `C:\nullify\backend\main.py`

### Что показать в браузере

- главную страницу;
- `Privacy signal check`;
- переход на `/auth`;
- `robots.txt`;
- `sitemap.xml`.

## 5. Lab 3

Тема: фильтрация, CRUD и объектное хранилище.

### Какие требования выполнены

- реализованы поиск, фильтрация, сортировка и пагинация;
- состояние фильтров хранится в query params;
- добавлен CRUD пользовательских записей;
- добавлена storage abstraction;
- добавлены ограничения типов и размеров файлов;
- реализована защищенная выдача и удаление файлов.

### Что сделано

- основной сущностью стала `ProcessedImage`;
- gallery теперь поддерживает поиск, фильтры, пагинацию и сортировку;
- пользователь может переименовывать запись, скачивать и удалять ее;
- backend умеет работать с local storage и S3-compatible storage;
- metadata и физический файл удаляются вместе.

### Что говорить на защите

Короткий сценарий ответа:

1. Я взял уже существующую сущность `ProcessedImage` и развил ее до полноценной пользовательской записи.
2. На backend добавил query params и validation.
3. На frontend сохранил состояние фильтров в URL.
4. Для файлов сделал abstraction layer, чтобы можно было работать и с local storage, и с S3.
5. Доступ к чужим данным и файлам ограничен.

### Что показать в коде

- `C:\nullify\backend\main.py`
- `C:\nullify\backend\services\storage.py`
- `C:\nullify\backend\models.py`
- `C:\nullify\frontend\pages\Dashboard.tsx`
- `C:\nullify\frontend\services\api.ts`
- `C:\nullify\frontend\types.ts`

### Что показать в интерфейсе

- страницу `/dashboard`;
- фильтры;
- поиск;
- сортировку;
- пагинацию;
- переименование;
- удаление;
- скачивание.

## 6. Lab 2

Тема: access/refresh tokens и архитектурные паттерны.

### Какие требования выполнены

- введены access и refresh tokens;
- реализованы login, refresh, logout, current user;
- реализована ротация refresh token;
- реализован отзыв refresh session;
- backend разделен на `API -> service -> repository`;
- frontend умеет обновлять access token при `401`.

### Что сделано

- добавлена модель `RefreshSession`;
- auth логика вынесена из `main.py` в `AuthService` и repositories;
- `GET /auth/me` стал источником правды для восстановления сессии;
- frontend response interceptor автоматически делает refresh;
- локальное хранение переключено на `nullify_access_token` и `nullify_refresh_token`.

### Что говорить на защите

Короткий сценарий ответа:

1. Один access token неудобен, потому что при его истечении пользователь теряет сессию.
2. Поэтому я разделил токены на короткоживущий access и долгоживущий refresh.
3. Refresh сессии хранятся в БД, а не только на клиенте.
4. При `401` frontend пытается обновить access token.
5. Auth-логика вынесена в отдельные слои, чтобы backend был архитектурно чище.

### Что показать в коде

- `C:\nullify\backend\auth.py`
- `C:\nullify\backend\services\auth_service.py`
- `C:\nullify\backend\repositories\users.py`
- `C:\nullify\backend\repositories\refresh_sessions.py`
- `C:\nullify\backend\models.py`
- `C:\nullify\frontend\services\api.ts`
- `C:\nullify\frontend\services\session.ts`
- `C:\nullify\frontend\App.tsx`

### Что показать в сценарии

- регистрация;
- логин;
- восстановление сессии;
- logout;
- объяснение refresh flow.

## 7. Lab 1

Тема: RBAC роли и права доступа.

### Какие требования выполнены

- спроектированы роли `guest`, `user`, `admin`;
- реализована матрица прав;
- backend защищает admin operations;
- frontend скрывает недоступный функционал;
- есть admin endpoint для управления ролями;
- есть admin route `/admin`.

### Что сделано

- роль добавлена в `User`;
- реализован `require_roles(...)`;
- admin может получать список пользователей и менять роли;
- первый зарегистрированный пользователь получает `admin`;
- обычный пользователь не может зайти в `/admin` и не видит admin navigation.

### Что говорить на защите

Короткий сценарий ответа:

1. Я разделил пользователей на guest, user и admin.
2. Guest работает только с публичной частью.
3. User работает со своими данными.
4. Admin дополнительно управляет пользователями и ролями.
5. Ограничения есть и на backend, и на frontend, то есть защита не только визуальная.

### Что показать в коде

- `C:\nullify\backend\models.py`
- `C:\nullify\backend\auth.py`
- `C:\nullify\backend\main.py`
- `C:\nullify\backend\services\user_admin_service.py`
- `C:\nullify\frontend\App.tsx`
- `C:\nullify\frontend\pages\Admin.tsx`
- `C:\nullify\frontend\components\Navbar.tsx`

### Что показать в браузере

- логин под обычным пользователем;
- отсутствие admin navigation;
- логин под admin;
- доступ к `/admin`;
- смену роли пользователя.

## 8. Short Defense Strategy

Если преподаватель спрашивает "что было основным в проекте", лучше отвечать сверху вниз:

1. Это fullstack-приложение на FastAPI + React.
2. Базовый доменный сценарий: загрузка изображения, обработка, сохранение результата.
3. Затем проект был поэтапно усилен через лабораторные:
   контейнеризация;
   тестирование;
   SEO и внешний API;
   gallery CRUD и storage;
   access/refresh auth;
   RBAC.

Если преподаватель спрашивает "что самое важное показать", лучше показывать:

1. Запуск проекта.
2. Главную страницу и upload flow.
3. Dashboard.
4. Admin page.
5. Тесты.
6. Docker/CI конфигурацию.
