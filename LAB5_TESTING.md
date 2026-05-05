# Лабораторная работа №5: комплексное тестирование Nullify

Тема: комплексное тестирование клиентской и серверной частей веб-приложения.

## 1. Тестовая модель приложения

Критические пользовательские сценарии:

- Регистрация пользователя и автоматическое получение JWT.
- Вход пользователя по email/password.
- Восстановление сессии frontend из `localStorage`.
- Загрузка изображения без авторизации.
- Загрузка изображения с авторизацией и сохранение результата в галерею.
- Просмотр галереи пользователя.
- Сортировка галереи по дате.
- Выход или истечение сессии и перенаправление на страницу входа.

Ключевые бизнес-правила:

- Email пользователя должен быть уникальным.
- Пароль не возвращается клиенту ни в открытом виде, ни в виде хэша.
- `GET /gallery` доступен только авторизованному пользователю.
- Анонимная обработка изображения разрешена, но результат не сохраняется в пользовательскую галерею.
- Авторизованная обработка изображения создает запись `ProcessedImage`.
- Загруженный файл должен проходить проверку типа/размера и сохраняться через storage-слой.
- Имя загружаемого файла очищается от path traversal-сегментов.
- Пользователь может искать, фильтровать, сортировать, переименовывать, скачивать и удалять только свои gallery-записи.

Области повышенного риска:

- JWT: восстановление сессии, некорректный токен, истечение токена.
- Auth endpoints: дубли email, неправильный пароль, неполные payload.
- Работа с файлами: опасные имена, перезапись файлов, ошибки обработки изображения.
- Галерея: доступ только к данным текущего пользователя, корректность фильтров, пагинации и CRUD.
- Frontend API errors: `401` должен чистить токен и отправлять пользователя на login.
- CV processing: MediaPipe/OpenCV могут не найти лицо или не прочитать файл.

## 2. Backend testing

Инфраструктура:

- Тестовый runner: `pytest`.
- Интеграционные проверки API: `fastapi.testclient.TestClient`.
- Изолированная тестовая БД: временный SQLite через `sqlite+aiosqlite`.
- Runtime startup DB init подменяется в тестах, чтобы не подключаться к Docker Postgres.
- `UPLOAD_DIR` подменяется на временную директорию `tmp_path`.
- Object storage подменяется на локальный storage во временной директории.
- Внешняя обработка изображения мокируется в endpoint-тестах через `monkeypatch`.
- Контролируемое backend coverage теперь задано в `backend/pytest.ini` с порогом `70%`.

Покрытые backend-сценарии:

- `POST /auth/register` возвращает `token` и безопасный объект пользователя.
- Повторная регистрация email возвращает `400`.
- Неверный пароль при login возвращает `401`.
- Неполный auth payload возвращает `422`.
- `GET /gallery` без токена возвращает `401`.
- Авторизованная загрузка файла создает файл, метаданные и запись в gallery.
- `GET /gallery` фильтрует, сортирует и пагинирует записи.
- `GET/PATCH/DELETE /gallery/{image_id}` работают только для владельца.
- `GET /gallery/{image_id}/download` возвращает защищенный файл владельцу.
- Анонимная загрузка не создает запись в gallery.
- Опасное имя файла очищается перед сохранением.
- Неподдерживаемый MIME-тип и превышение размера файла отклоняются.
- `process_image_stub` создает processed-файл, если лицо не найдено.
- `process_image_stub` возвращает `None`, если файл нельзя прочитать.

Команда:

```powershell
cd backend
pytest
```

## 3. Frontend testing

Инфраструктура:

- Unit/integration runner: `Vitest`.
- DOM environment: `jsdom`.
- UI assertions: `@testing-library/react`, `@testing-library/jest-dom`.
- User scenarios: `@testing-library/user-event`.
- Coverage provider: `@vitest/coverage-v8`.

Покрытые frontend-сценарии:

- Login форма вызывает API, сохраняет JWT в `localStorage`.
- Register форма проверяет совпадение паролей до API-запроса.
- Home page отправляет выбранный файл на `/process` и показывает действия результата.
- Dashboard восстанавливает пользователя из JWT, загружает gallery с query-фильтрами, переключает сортировку и редактирует title.

Команды:

```powershell
cd frontend
npm test
npm run coverage
```

## 4. E2E testing

Инфраструктура:

- E2E runner: `@playwright/test`.
- Базовый адрес: `E2E_BASE_URL` или `http://localhost:3000`.
- E2E-тесты лежат в `frontend/e2e`.

Покрытые E2E-сценарии:

- Гость открывает главную страницу и переходит к регистрации.
- Существующий JWT в `localStorage` восстанавливает email пользователя на dashboard.

Команда:

```powershell
cd frontend
npm run test:e2e
```

Перед E2E должен быть запущен frontend:

```powershell
docker compose up --build
```

## 5. Метрики качества

Минимальные контролируемые пороги frontend coverage заданы в `frontend/vitest.config.ts`:

- statements: 60
- branches: 50
- functions: 60
- lines: 60

Разделение тестов:

- Backend unit: `backend/tests/test_cv_processor.py`.
- Backend integration: `backend/tests/test_auth_api.py`, `backend/tests/test_gallery_and_process_api.py`.
- Frontend unit/integration: `frontend/pages/*.test.tsx`.
- E2E: `frontend/e2e/*.spec.ts`.

Правила именования:

- Backend: `test_*.py`.
- Frontend unit/integration: `*.test.tsx`.
- E2E: `*.spec.ts`.

## 6. Итоговая проверка по требованиям

- Тестовая модель сформирована.
- Backend unit и integration tests добавлены.
- Frontend component/user-flow tests добавлены.
- E2E tests добавлены.
- Тестовая БД и фикстуры backend изолированы.
- Внешняя обработка изображения мокируется там, где тестируется endpoint, а не CV-алгоритм.
- Coverage-пороги frontend зафиксированы.
- Быстрые и длительные проверки разделены по командам.

## 7. Фактические результаты запуска

Backend:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest
```

Результат после добавления RBAC/admin тестов для лабораторной №1: `24 passed`, есть 2 предупреждения FastAPI о deprecated `@app.on_event("startup")`.

Backend coverage:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest
```

Результат: total backend coverage `74.18%`, порог `70%` пройден.

Frontend unit/integration:

```powershell
cd frontend
npm test
```

Результат после лабораторной №1: `4 passed` test files, `7 passed` tests.

Frontend build:

```powershell
cd frontend
npm run build
```

Результат: build completed successfully.

E2E discovery:

```powershell
cd frontend
npx playwright test --list
```

Результат: Playwright нашел 2 E2E tests в `frontend/e2e/nullify.spec.ts`.

Full E2E:

```powershell
cd frontend
npx playwright install chromium
npm run dev -- --host 127.0.0.1 --strictPort
$env:E2E_BASE_URL = 'http://127.0.0.1:3000'
npm run test:e2e
```

Результат: `2 passed` в Chromium.
