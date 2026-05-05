# Лабораторная работа №6: контейнеризация и автоматизация развертывания Nullify

Тема: контейнеризация и автоматизация развертывания веб-приложения.

## 1. Архитектура контейнеризации

Сервисы приложения:

- `frontend`: React/Vite build, раздается через Nginx.
- `backend`: FastAPI + Uvicorn, API и обработка изображений.
- `db`: PostgreSQL 18.
- `reverse proxy`: Nginx внутри frontend-контейнера, проксирует API-запросы в backend.
- `uploads`: bind mount `./uploads:/app/uploads` для сохранения пользовательских файлов.
- `postgres_data`: named volume для данных PostgreSQL.

Сетевая схема:

- Все сервисы находятся в default-сети Docker Compose.
- `frontend` обращается к backend по service DNS имени `backend:8000`.
- `backend` обращается к PostgreSQL по service DNS имени `db:5432`.
- Наружу опубликованы порты `3000`, `8000`, `5432`, настраиваемые через env.

## 2. Контейнеризация компонентов

Backend:

- `backend/Dockerfile` использует `python:3.11-slim`.
- Устанавливает системные зависимости для OpenCV/MediaPipe.
- Устанавливает зависимости из `requirements.txt`.
- Запускает `uvicorn main:app`.
- Работает под отдельным пользователем `appuser`.
- Имеет `HEALTHCHECK` на `/health`.

Frontend:

- `frontend/Dockerfile` использует multi-stage build.
- Build stage: `node:22-alpine`, `npm ci`, `npm run build`.
- Runtime stage: `nginx:alpine`.
- Nginx раздает SPA и проксирует API.
- Имеет `HEALTHCHECK` на `/health`.

Docker hygiene:

- Добавлены `.dockerignore` в корне, `backend/.dockerignore`, `frontend/.dockerignore`.
- Из build context исключены `.venv`, `node_modules`, `dist`, test artifacts, caches, uploads, logs, локальные `.env`.

## 3. Docker Compose

`docker-compose.yml` настроен для запуска одной командой:

```powershell
docker compose up --build
```

Что настроено:

- `db` с healthcheck через `pg_isready`.
- `backend` стартует после healthy `db`.
- `frontend` стартует после healthy `backend`.
- Все сервисы имеют `restart: unless-stopped`.
- Порты вынесены в переменные окружения.
- Данные БД хранятся в named volume `postgres_data`.
- Загруженные файлы сохраняются в host папку `uploads`.

## 4. Конфигурация и безопасность

Добавлен `.env.example` с переменными:

- `POSTGRES_USER`
- `POSTGRES_PASSWORD`
- `POSTGRES_DB`
- `POSTGRES_PORT`
- `DATABASE_URL`
- `SECRET_KEY`
- `JWT_ALGORITHM`
- `ACCESS_TOKEN_EXPIRE_MINUTES`
- `CORS_ORIGINS`
- `SQL_ECHO`
- `BACKEND_PORT`
- `FRONTEND_PORT`

Backend теперь читает из env:

- `DATABASE_URL`
- `SQL_ECHO`
- `SECRET_KEY`
- `JWT_ALGORITHM`
- `ACCESS_TOKEN_EXPIRE_MINUTES`
- `CORS_ORIGINS`
- `UPLOAD_DIR`

Секреты исключены из Docker build context через `.dockerignore`; настоящий `.env` не должен попадать в репозиторий.

## 5. CI/CD

Добавлен workflow `.github/workflows/ci.yml`.

Pipeline:

- `backend-tests`: Python 3.11, установка backend dependencies, `pytest`.
- `frontend-tests`: Node 22, `npm ci`, `npm test`, `npm run build`.
- `docker-build`: `docker compose config`, `docker compose build`.

Workflow запускается на:

- `push` в `main`;
- `pull_request` в `main`;
- ручной запуск `workflow_dispatch`.

## 6. Проверка

Backend tests:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest
```

Результат после лабораторной №1: `24 passed`, есть 2 предупреждения FastAPI о deprecated `@app.on_event("startup")`.

Frontend tests:

```powershell
cd frontend
npm test
```

Результат: `4 passed` test files, `7 passed` tests.

Compose validation:

```powershell
docker compose config
```

Результат: конфигурация валидна, сервисы, healthchecks, env и volumes раскрываются корректно.

Docker image build:

```powershell
docker compose build
```

Результат в текущем окружении: Docker Desktop daemon не запущен или недоступен. Ошибка подключения к `dockerDesktopLinuxEngine`. Это не ошибка compose-конфигурации; после запуска Docker Desktop команда должна собрать образы.

## 7. Устойчивость к сбоям

- `db` проверяется через `pg_isready`, backend не стартует до готовности БД.
- `backend` проверяется через `/health`, frontend не стартует до готовности backend.
- `frontend` имеет собственный `/health` в Nginx.
- `restart: unless-stopped` перезапускает сервисы при штатных падениях.
- `init_db` backend сохраняет retry-loop подключения к БД.
- Файлы пользователей сохраняются на host volume и не теряются при пересоздании backend-контейнера.

## 8. Итог по требованиям

- Архитектура контейнеризации описана.
- Dockerfile для FastAPI и frontend/Nginx подготовлены.
- `.dockerignore` настроены.
- `docker-compose` запускает frontend, backend и БД одной командой.
- Порты, volumes, networks и env vars настроены.
- Healthchecks и порядок запуска по готовности добавлены.
- Конфигурация вынесена в env.
- CI/CD workflow добавлен.
- Быстрые тесты и compose validation пройдены.
