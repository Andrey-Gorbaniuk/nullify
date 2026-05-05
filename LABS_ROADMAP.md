# Nullify Labs Roadmap

Источник: `Fullstack Labs (2).pdf`.

Порядок выполнения для проекта: 6 -> 5 -> 4 -> 3 -> 2 -> 1.  
Причина: нужно быстро закрывать дедлайны, поэтому сначала делаем наиболее поздние лабораторные как самостоятельные слои поверх текущего MVP, а затем постепенно усиливаем бизнес-функциональность, auth и RBAC.

## Общая логика курса

Все лабораторные строятся вокруг одного Fullstack MVP:

- Backend: Python + FastAPI.
- Frontend: TypeScript + React.
- Хранение данных: БД.
- Файлы: загрузка, хранение, получение.
- Auth/RBAC: пользователи, роли, права.
- Инфраструктура: тесты, Docker, CI/CD.

Для Nullify базовая предметная область такая:

- Пользователь загружает изображение.
- Backend обрабатывает изображение и скрывает чувствительную область.
- Авторизованный пользователь видит историю обработанных изображений в gallery.
- Администратор в будущих лабораторных сможет управлять ролями/правами.

## Лабораторная 6: контейнеризация и автоматизация развертывания

Что нужно сделать:

- Описать архитектуру контейнеризации: frontend, backend, DB, reverse proxy, volumes, networks.
- Подготовить Dockerfile для FastAPI и frontend/Nginx.
- Настроить `.dockerignore`.
- Настроить `docker-compose`: порты, сети, volumes, env vars, healthchecks, порядок запуска.
- Вынести конфигурацию в переменные окружения и убрать секреты из кода.
- Добавить CI/CD: сборка образов, тесты, линтеры/проверки перед публикацией.
- Проверить воспроизводимый запуск и устойчивость.

Как делаем в Nullify:

- Улучшаем существующие `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `docker-compose.yml`.
- Добавляем `.env.example`, `.dockerignore`, healthchecks.
- Добавляем GitHub Actions workflow как CI-артефакт, даже если в папке сейчас нет `.git`.
- Добавляем отчет `LAB6_DEPLOYMENT.md`.

## Лабораторная 5: комплексное тестирование

Статус: выполнена.

Что уже сделано:

- Тестовая модель в `LAB5_TESTING.md`.
- Backend tests: pytest, SQLite fixtures, auth/gallery/upload/CV checks.
- Frontend tests: Vitest + Testing Library.
- E2E tests: Playwright.
- Проверки после лабораторной №1: backend `24 passed`, frontend `7 passed`, E2E `3 passed`, frontend build successful.

Что важно для последующих лабораторных:

- Новые фичи из лабораторных 4-1 надо добавлять вместе с тестами.
- Текущие тесты уже будут сигналить, если сломается auth/upload/gallery.

## Лабораторная 4: SEO и сторонний API

Статус: выполнена.

Что нужно сделать:

- Определить индексируемые и закрытые страницы.
- Добавить SEO-разметку: title, description, canonical, Open Graph, JSON-LD.
- Сделать sitemap.xml и robots.txt.
- Оптимизировать производительность: lazy loading, меньше лишних запросов, стабильная загрузка.
- Интегрировать один сторонний API через backend service/adapter.
- Добавить UI для внешних данных: loading, empty, error, graceful degradation.

Что сделано в Nullify:

- SEO: публичная главная `/`, auth/dashboard закрыты от индексации.
- Приложение переведено на `BrowserRouter`.
- Добавлены sitemap/robots, canonical, Open Graph, JSON-LD.
- Интегрирован Have I Been Pwned Pwned Passwords range API через backend adapter.
- Добавлены тесты нормального ответа и отказа API, а также UI-сценарий password risk check.

## Лабораторная 3: фильтрация, CRUD и объектное хранилище

Статус: выполнена.

Что нужно сделать:

- Фильтрация, поиск, сортировка, пагинация.
- Query params/router state для сохранения фильтров.
- Backend query params и validation.
- CRUD пользовательских данных.
- Интеграция S3-compatible/object storage: upload, protected download, delete, metadata cleanup.
- Ограничение типов и размеров файлов.

Как лучше делать в Nullify:

- Основная сущность: `ProcessedImage`.
- Расширить gallery: поиск по имени файла, фильтр по дате, сортировка, пагинация.
- CRUD: удалить запись/файл из gallery, возможно переименовать display title.
- Object storage: для лабораторной можно добавить storage abstraction и S3-compatible режим через env, оставив local storage как fallback для разработки.

Что сделано в Nullify:

- Добавлен отчет `LAB3_DATA_FILES.md`.
- `ProcessedImage` расширена title, storage key, content type и размером файла.
- `/gallery` поддерживает поиск, фильтры, сортировку, пагинацию и validation query params.
- Добавлены `GET/PATCH/DELETE /gallery/{image_id}` и protected `GET /gallery/{image_id}/download`.
- Добавлен `backend/services/storage.py`: local object storage и S3-compatible режим через env.
- Dashboard получил query-param фильтры, пагинацию, переименование, удаление и скачивание.
- Обновлены backend/frontend тесты.

## Лабораторная 2: access/refresh tokens и архитектурные паттерны

Статус: выполнена.

Что нужно сделать:

- Access token с коротким сроком жизни.
- Refresh token с длительным сроком жизни.
- Endpoints: login, refresh, logout, current user.
- Ротация и отзыв refresh token.
- Разделение backend на API -> service -> repository.
- Dependency injection.
- Frontend interceptor для refresh flow.
- Защита маршрутов и UI по auth/roles.

Как лучше делать в Nullify:

- Вынести auth-логику из `main.py` в service/repository.
- Добавить таблицу refresh sessions или token identifiers.
- Frontend хранит access token, умеет обновлять его при `401`.
- `GET /auth/me` становится источником правды для восстановления сессии.

Что сделано в Nullify:

- Добавлен отчет `LAB2_AUTH_ARCHITECTURE.md`.
- Добавлена модель `RefreshSession` и хранение refresh-сессий в БД.
- Реализованы `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`.
- Включены ротация refresh token и отзыв refresh-сессии.
- Auth backend разделен на `main.py` -> `services/auth_service.py` -> `repositories/*`.
- Frontend переведен на `nullify_access_token` и `nullify_refresh_token`.
- Response interceptor сначала пробует refresh flow, а потом очищает сессию.

## Лабораторная 1: RBAC роли и права доступа

Статус: выполнена.

Что нужно сделать:

- Спроектировать роли и permissions.
- Минимум 2-3 роли: guest, user, admin.
- Матрица role -> allowed actions.
- Backend guards/dependencies, `403 Forbidden`.
- Endpoint управления ролями пользователей только для admin.
- Frontend: скрытие/блокировка недоступных действий, private/role routes.

Как лучше делать в Nullify:

- Роли: `guest`, `user`, `admin`.
- Permissions: upload anonymous, upload authenticated, view own gallery, delete own image, manage users, assign roles.
- Admin endpoint: список пользователей и изменение роли.
- Frontend: admin route `/admin`, dashboard только для user/admin.

Что сделано в Nullify:

- Добавлен отчет `LAB1_RBAC.md`.
- В `User` добавлена роль `role`.
- Реализован backend guard `require_roles(...)`.
- Добавлены `GET /admin/users` и `PATCH /admin/users/{user_id}/role`.
- Первый зарегистрированный пользователь получает роль `admin`, остальные `user`.
- Добавлены frontend role routes и страница `/admin`.
- Navbar показывает admin navigation только для admin.

## Стратегия движения 6 -> 1

1. Лабораторная 6: закрываем инфраструктуру, Docker, env, CI/CD.
2. Лабораторная 4: добавляем SEO и внешний API, потому это относительно изолированный слой.
3. Лабораторная 3: усиливаем gallery до полноценного user-data/file-management интерфейса.
4. Лабораторная 2: перестраиваем auth на access/refresh и слои service/repository.
5. Лабораторная 1: добавляем RBAC и admin capabilities.

Лабораторная 5 уже сделана, но после каждой следующей лабораторной нужно дополнять тесты, чтобы итоговая testing lab оставалась актуальной.
