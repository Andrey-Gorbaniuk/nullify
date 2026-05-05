# Лабораторная работа №4: SEO-оптимизация и интеграция стороннего API

Тема: SEO-оптимизация веб-приложения и интеграция стороннего API.

## 1. SEO-модель Nullify

Индексируемые страницы:

- `/` - публичная главная страница с инструментом загрузки изображений.

Закрытые страницы:

- `/auth` - форма входа/регистрации, не должна индексироваться.
- `/dashboard` - приватная галерея пользователя, не должна индексироваться.

Приоритетная страница для поисковой выдачи:

- `/`, потому это публичный вход в продукт и основной сценарий приложения.

## 2. Frontend SEO

Сделано:

- Приложение переведено с `HashRouter` на `BrowserRouter`, поэтому URL стали человеко-понятными: `/`, `/auth`, `/dashboard`.
- Добавлен компонент `frontend/components/Seo.tsx` для динамических `title`, `description`, `robots`, canonical URL и Open Graph meta.
- На главной странице задан `index,follow`.
- На `/auth` и `/dashboard` задан `noindex,nofollow`.
- В `frontend/index.html` добавлены базовые meta tags, canonical, Open Graph и JSON-LD `SoftwareApplication`.
- Добавлены `frontend/public/robots.txt` и `frontend/public/sitemap.xml`.

## 3. Backend и инфраструктурная SEO-поддержка

Сделано:

- Backend отдает `/robots.txt`.
- Backend отдает `/sitemap.xml`.
- `PUBLIC_BASE_URL` вынесен в env.
- Nginx продолжает отдавать SPA через `try_files`, поэтому прямые URL работают после перехода на `BrowserRouter`.

## 4. Производительность

Сделано:

- Сохранен Vite production build.
- Статические `robots.txt` и `sitemap.xml` отдаются как готовые файлы frontend build.
- Для закрытых страниц исключена индексация, чтобы поисковики не тратили crawl budget на приватные маршруты.
- Dev proxy в `frontend/vite.config.ts` выровнен с Nginx proxy, чтобы не плодить разные режимы разработки.

## 5. Сторонний API

Интеграция: Have I Been Pwned Pwned Passwords range API.

Сценарий:

- На главной странице есть блок `Privacy signal check`.
- Пользователь вводит пароль для проверки.
- Frontend отправляет пароль только на собственный backend endpoint `/integrations/password-risk`.
- Backend считает SHA-1, отправляет внешнему API только первые 5 символов хэша.
- Внешний API возвращает список суффиксов.
- Backend нормализует ответ в формат приложения:

```json
{
  "exposed_count": 42,
  "is_exposed": true,
  "checked_prefix": "CBFDA",
  "provider": "Have I Been Pwned Pwned Passwords"
}
```

Надежность:

- Добавлен service/adapter `backend/services/privacy_api.py`.
- Добавлены timeout, retries и минимальный interval между запросами.
- При отказе внешнего API backend возвращает `503`.
- Frontend показывает graceful error state: `Privacy signal is temporarily unavailable.`

Конфигурация:

- `PWNED_PASSWORDS_API_URL`
- `EXTERNAL_API_TIMEOUT_SECONDS`
- `EXTERNAL_API_RETRIES`

## 6. Проверки

Backend:

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest
```

Результат: `15 passed`, есть 2 предупреждения FastAPI о deprecated `@app.on_event("startup")`.

Frontend:

```powershell
cd frontend
npm test
```

Результат: `3 passed` test files, `5 passed` tests.

Frontend build:

```powershell
cd frontend
npm run build
```

Результат: build completed successfully.

E2E:

```powershell
cd frontend
$env:E2E_BASE_URL = 'http://127.0.0.1:3000'
npx playwright test
```

Результат: `2 passed`.

Compose:

```powershell
docker compose config
```

Результат: конфигурация валидна, env-переменные внешнего API раскрываются корректно.

## 7. Итог по требованиям

- Публичные и закрытые страницы определены.
- Базовая SEO-разметка реализована.
- Человекопонятные URL включены.
- Dynamic meta, canonical и Open Graph добавлены.
- `robots.txt`, `sitemap.xml`, JSON-LD добавлены.
- Сторонний API интегрирован через backend service/adapter.
- Конфигурация API вынесена в env.
- Ошибки внешнего API обрабатываются на backend и frontend.
- Существующая функциональность upload/auth/gallery сохранена и покрыта тестами.

