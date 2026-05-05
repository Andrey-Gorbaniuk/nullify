# Nullify Labs Acceptance Check

Дата приемочного прохода: 2026-05-04.

Цель: убедиться, что лабораторные `1-6` не ломают друг друга и готовы к сдаче как единый проект.

## Итоговый статус

- Лабораторная 1: готова к сдаче.
- Лабораторная 2: готова к сдаче.
- Лабораторная 3: готова к сдаче.
- Лабораторная 4: готова к сдаче.
- Лабораторная 5: готова к сдаче.
- Лабораторная 6: готова к сдаче по коду, конфигурации и CI, но live Docker build в текущей локальной сессии не перепроверен, потому что Docker daemon не запущен.

## Что перепроверено

- Backend regression suite: `24 passed`.
- Backend coverage gate: `74.18%`, порог `70%`, проходит.
- Frontend tests: `4 passed` test files, `7 passed` tests.
- Frontend production build: проходит.
- E2E: `3 passed`.
- `docker compose config`: валиден.
- Документация по лабораторным, roadmap и architecture notes приведены к актуальному состоянию.

## Лабораторная 1

Проверено:

- роли `guest`, `user`, `admin`;
- backend `403` guards;
- admin endpoints;
- private role routes на frontend;
- admin UI и управление ролями.

Статус: ок.

## Лабораторная 2

Проверено:

- `access_token` и `refresh_token`;
- `GET /auth/me`, `POST /auth/refresh`, `POST /auth/logout`;
- rotation/revoke refresh session;
- backend `API -> service -> repository`;
- frontend refresh interceptor и восстановление сессии.

Статус: ок.

## Лабораторная 3

Проверено:

- фильтрация, поиск, сортировка, пагинация;
- query params на frontend;
- CRUD gallery;
- object storage abstraction;
- protected download;
- ограничения типов и размеров файлов.

Статус: ок.

## Лабораторная 4

Проверено:

- `BrowserRouter`;
- SEO metadata;
- `robots.txt` и `sitemap.xml`;
- интеграция стороннего API через backend adapter;
- UI для password risk check;
- graceful degradation при отказе API.

Статус: ок.

## Лабораторная 5

Проверено:

- backend tests;
- frontend tests;
- E2E tests;
- изолированная тестовая среда;
- coverage threshold на frontend;
- coverage threshold на backend.

Статус: ок.

## Лабораторная 6

Проверено:

- Dockerfile для backend и frontend;
- `.dockerignore`;
- env-driven `docker-compose.yml`;
- healthchecks;
- volumes;
- CI workflow;
- compose-конфигурация валидна.

Ограничение текущей сессии:

- `docker` client доступен, но локальный daemon не запущен, поэтому live `docker compose build/up` в этой сессии не подтвержден.

Статус: ок с инфраструктурной оговоркой по локальной машине, не по проектному коду.
