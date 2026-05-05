# Лабораторная работа №3: фильтрация, CRUD и объектное хранилище

Источник требований: `Fullstack Labs (2).pdf`, лабораторная работа №3.

## 1. Сущность и сценарии

В Nullify основной пользовательской сущностью для лабораторной стала `ProcessedImage`.

Она связывает:

- пользователя;
- исходное имя файла;
- пользовательский `title`;
- путь/ключ обработанного файла;
- MIME-тип;
- размер файла;
- дату создания.

Так галерея стала не просто списком изображений, а полноценным интерфейсом управления пользовательскими данными и файлами.

## 2. Backend

Расширен `GET /gallery`.

Поддерживаются query-параметры:

- `search`: поиск по названию и исходному имени файла;
- `content_type`: фильтр по MIME-типу;
- `created_from` и `created_to`: фильтр по диапазону дат;
- `sort_by`: `created_at`, `original_filename`, `title`, `file_size_bytes`;
- `sort_order`: `asc` или `desc`;
- `page` и `page_size`: пагинация.

Ответ теперь содержит не только список, но и метаданные пагинации:

```json
{
  "items": [],
  "total": 0,
  "page": 1,
  "page_size": 8,
  "pages": 1
}
```

Добавлены CRUD endpoints:

- `GET /gallery/{image_id}`: просмотр одной записи;
- `PATCH /gallery/{image_id}`: переименование записи;
- `DELETE /gallery/{image_id}`: удаление записи и связанного файла;
- `GET /gallery/{image_id}/download`: защищенное получение файла владельцем.

Доступ ограничен текущим пользователем: чужие записи возвращают `404`, а не раскрывают факт существования файла.

## 3. Object Storage

Добавлен слой `backend/services/storage.py`.

Режимы:

- `local`: локальное объектное хранилище поверх папки `uploads`;
- `s3`: S3-compatible режим через `boto3`, bucket/env-настройки и pre-signed URL для скачивания.

Переменные окружения:

- `OBJECT_STORAGE_BACKEND`;
- `ALLOWED_UPLOAD_TYPES`;
- `MAX_UPLOAD_SIZE_BYTES`;
- `S3_ENDPOINT_URL`;
- `S3_BUCKET`;
- `S3_REGION`;
- `S3_ACCESS_KEY_ID`;
- `S3_SECRET_ACCESS_KEY`;
- `S3_PRESIGNED_URL_TTL_SECONDS`.

Для разработки используется `local`, чтобы проект запускался без внешнего облака. При этом архитектура уже допускает S3-compatible storage.

## 4. Ограничения файлов

Реализовано:

- ограничение MIME-типов: `image/jpeg`, `image/png`, `image/webp`;
- ограничение размера через `MAX_UPLOAD_SIZE_BYTES`;
- безопасная очистка имени файла;
- удаление файла при удалении записи галереи.

## 5. Frontend

Страница `/dashboard` обновлена:

- поиск по имени/названию;
- фильтр по типу файла;
- фильтры по дате `From` и `To`;
- сортировка по дате, названию, имени файла и размеру;
- переключение `asc` / `desc`;
- выбор размера страницы;
- пагинация;
- редактирование title;
- удаление записи;
- защищенное скачивание через backend API.

Состояние фильтров сохраняется в URL query params, поэтому страницу можно обновить или отправить ссылку без потери выбранных фильтров.

## 6. Проверка

Backend:

```powershell
cd C:\nullify\backend
.\.venv\Scripts\python.exe -m pytest
```

Результат: `19 passed`, есть 2 предупреждения FastAPI о deprecated `@app.on_event("startup")`.

Frontend:

```powershell
cd C:\nullify\frontend
npm test
```

Результат: `3 passed` test files, `6 passed` tests.

Production build:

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

## 7. Соответствие требованиям

- Фильтрация, поиск, сортировка и пагинация: выполнено.
- Query params/router state: выполнено.
- Backend query params и validation: выполнено.
- CRUD пользовательских данных: выполнено.
- Object storage abstraction и S3-compatible режим: выполнено.
- Protected download/delete/metadata cleanup: выполнено.
- Ограничение типов и размеров файлов: выполнено.
- Клиентский UI для файлов: выполнено.
- Регрессионные проверки MVP: выполнено.
