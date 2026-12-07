# API Контракт и модель данных — MediaDiary (личная медиатека и каталог фильмов/сериалов)

**Проект:** MediaDiary  
**Стек бэкенда:** Python, FastAPI, SQLAlchemy, Pydantic, JWT (`Bearer`).  
**Базовый префикс:** `/api/v1`  
**Формат обмена данными:** JSON (`snake_case`). Даты и время — ISO 8601 в UTC (`2026-12-07T08:00:00Z`).

---

## 1. Ключевые бизнес-правила

1. **Типы медиа (`media_type`):** `"movie"` (фильм) или `"series"` (сериал). Отдельных полей для сезонов/эпизодов на первом этапе нет.
2. **Статусы просмотра в личной медиатеке (`status`):** `"planned"` (ещё не просмотрено) или `"watched"` (просмотрено).
3. **Связь рецензии и статуса:** если пользователь добавляет или обновляет непустую рецензию (`review_text`), статус записи в личной медиатеке автоматически переводится в `"watched"`.
4. **Уникальность рецензии:** один пользователь может оставить **не более одной** рецензии на один фильм или сериал (`unique (catalog_item_id, user_id)`). Редактирование обновляет существующую запись.
5. **Публикация рецензии в каталоге (`publish_review`):** рецензия попадает в общий каталог только при `publish_review == true` (значение по умолчанию берётся из `user.default_share_reviews`).
6. **Попадание в каталог (`catalog_items`):** тайтл появляется в каталоге автоматически, когда хотя бы у одного пользователя есть оценка (`rating` не `null`) **или** хотя бы одна опубликованная рецензия (`publish_review == true` и `review_text` не пустой).
7. **Отображение оценок и рецензий в каталоге:**
   * Средняя оценка (`avg_rating`) и количество оценок (`ratings_count`) рассчитываются по всем выставленным оценкам пользователей.
   * Если есть оценка (`ratings_count >= 1`), но опубликованных рецензий нет (`reviews: []`), фронтенд отображает, что рецензий ещё нет.
8. **Картинки:** на первом этапе передаётся `image_url` (строка с URL). На втором этапе добавится загрузка файлов с выдачей URL.
9. **Приватность профиля:** личная медиатека другого пользователя доступна только если у владельца включено `is_library_public == true`.

---

## 2. Модель данных (БД)

### 2.1. `users`
* `id` (`int` / `UUID`, PK)
* `username` (`str`, unique, not null)
* `email` (`str`, unique, not null)
* `password_hash` (`str`, not null)
* `bio` (`str | null`)
* `is_library_public` (`bool`, not null, default `false`)
* `default_share_reviews` (`bool`, not null, default `false`)
* `created_at` (`datetime`, not null)

### 2.2. `library_items`
* `id` (`int`, PK)
* `user_id` (`int`, FK -> `users.id`, not null)
* `catalog_item_id` (`int | null`, FK -> `catalog_items.id`)
* `media_type` (`"movie" | "series"`, not null)
* `title` (`str`, not null)
* `description` (`str | null`)
* `image_url` (`str | null`)
* `status` (`"planned" | "watched"`, not null, default `"planned"`)
* `rating` (`int | null`, диапазон `1..10`)
* `review_text` (`str | null`)
* `publish_review` (`bool`, not null, default `false`)
* `created_at` (`datetime`, not null)
* `updated_at` (`datetime`, not null)

### 2.3. `catalog_items`
* `id` (`int`, PK)
* `media_type` (`"movie" | "series"`, not null)
* `normalized_title` (`str`, not null) — нормализованное название для устранения дублей (`Дюна` и `дюна`)
* `title` (`str`, not null)
* `description` (`str | null`)
* `image_url` (`str | null`)
* `avg_rating` (`float | null`)
* `ratings_count` (`int`, not null, default `0`)
* `reviews_count` (`int`, not null, default `0`)
* `created_at` (`datetime`, not null)
* Уникальность: `(media_type, normalized_title)`

### 2.4. `catalog_reviews`
* `id` (`int`, PK)
* `catalog_item_id` (`int`, FK -> `catalog_items.id`, not null)
* `user_id` (`int`, FK -> `users.id`, not null)
* `author_username` (`str`, not null)
* `rating` (`int | null`)
* `review_text` (`str`, not null)
* `created_at` (`datetime`, not null)
* Уникальность: `(catalog_item_id, user_id)`

---

## 3. Эндпоинты и форматы JSON

### 3.1. Авторизация (`/api/v1/auth`)

#### `POST /api/v1/auth/register`
Запрос:
```json
{
  "username": "alex_viewer",
  "email": "alex@example.com",
  "password": "StrongPassword123"
}
```
Ответ (`201 Created`):
```json
{
  "id": "1",
  "username": "alex_viewer",
  "email": "alex@example.com",
  "bio": null,
  "is_library_public": false,
  "default_share_reviews": false,
  "created_at": "2026-12-07T08:00:00Z"
}
```

#### `POST /api/v1/auth/login`
Запрос:
```json
{
  "email": "alex@example.com",
  "password": "StrongPassword123"
}
```
Ответ (`200 OK`):
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "token_type": "bearer"
}
```

---

### 3.2. Профиль и настройки (`/api/v1/users`)
Требуют заголовок `Authorization: Bearer <access_token>`.

#### `GET /api/v1/users/me`
Ответ (`200 OK`):
```json
{
  "id": "1",
  "username": "alex_viewer",
  "email": "alex@example.com",
  "bio": "Люблю sci-fi и мини-сериалы",
  "is_library_public": true,
  "default_share_reviews": false,
  "created_at": "2026-12-07T08:00:00Z"
}
```

#### `PATCH /api/v1/users/me`
Запрос (все поля опциональны):
```json
{
  "username": "alex_viewer",
  "bio": "Обновил описание профиля",
  "is_library_public": true,
  "default_share_reviews": true
}
```
Ответ (`200 OK`) — обновлённый профиль пользователя.

#### `GET /api/v1/users/{user_id}/profile`
Ответ (`200 OK`):
```json
{
  "id": "2",
  "username": "maria_kino",
  "bio": "Смотрю европейское кино",
  "is_library_public": true
}
```

#### `GET /api/v1/users/{user_id}/library`
Query-параметры: `media_type` (`movie` | `series`), `status` (`planned` | `watched`), `limit`, `offset`.  
Ответ (`200 OK`): список элементов медиатеки пользователя с пагинацией (`items`, `total`, `limit`, `offset`).  
Ошибка (`403 Forbidden`): если `is_library_public == false`.

---

### 3.3. Личная медиатека (`/api/v1/library`)
Требуют заголовок `Authorization: Bearer <access_token>`.

#### `GET /api/v1/library`
Query-параметры:
* `media_type`: `"movie" | "series"` (optional)
* `status`: `"planned" | "watched"` (optional)
* `q`: строка поиска по `title` (optional)
* `sort_by`: `"created_at" | "rating" | "title"` (default `"created_at"`)
* `order`: `"asc" | "desc"` (default `"desc"`)
* `limit`: `int` (default `20`)
* `offset`: `int` (default `0`)

Ответ (`200 OK`):
```json
{
  "items": [
    {
      "id": "101",
      "user_id": "1",
      "catalog_item_id": "55",
      "media_type": "movie",
      "title": "Дюна: Часть вторая",
      "description": "Продолжение истории Пола Атрейдеса на Арракисе.",
      "image_url": "[https://example.com/posters/dune2.jpg](https://example.com/posters/dune2.jpg)",
      "status": "watched",
      "rating": 10,
      "review_text": "Пересмотрел — ставлю максимум.",
      "publish_review": true,
      "created_at": "2026-12-07T08:05:00Z",
      "updated_at": "2026-12-07T08:10:00Z"
    }
  ],
  "total": 1,
  "limit": 20,
  "offset": 0
}
```

#### `POST /api/v1/library`
Запрос:
```json
{
  "media_type": "movie",
  "title": "Дюна: Часть вторая",
  "description": "Продолжение истории Пола Атрейдеса на Арракисе.",
  "image_url": "[https://example.com/posters/dune2.jpg](https://example.com/posters/dune2.jpg)",
  "status": "planned",
  "rating": 9,
  "review_text": "Мощный звук и масштаб.",
  "publish_review": true
}
```
Ответ (`201 Created`) — созданный объект элемента медиатеки.

#### `GET /api/v1/library/{item_id}`
Ответ (`200 OK`) — объект элемента медиатеки (`404`, если не найден или принадлежит другому пользователю).

#### `PATCH /api/v1/library/{item_id}`
Запрос (частичное обновление):
```json
{
  "status": "watched",
  "rating": 10,
  "review_text": "Пересмотрел — ставлю максимум.",
  "publish_review": true
}
```
Ответ (`200 OK`) — обновлённый объект элемента медиатеки.

#### `DELETE /api/v1/library/{item_id}`
Ответ (`204 No Content`) или `{"deleted": true}`.

---

### 3.4. Каталог фильмов и сериалов (`/api/v1/catalog`)

#### `GET /api/v1/catalog/movies` и `GET /api/v1/catalog/series`
Query-параметры:
* `q`: строка поиска по названию (optional)
* `min_rating`: `float` (optional)
* `min_ratings_count`: `int` (optional)
* `sort_by`: `"avg_rating" | "ratings_count" | "title"` (default `"avg_rating"`)
* `order`: `"asc" | "desc"` (default `"desc"`)
* `limit`: `int` (default `20`)
* `offset`: `int` (default `0`)

Ответ (`200 OK`):
```json
{
  "items": [
    {
      "id": "55",
      "media_type": "movie",
      "title": "Дюна: Часть вторая",
      "description": "Продолжение истории Пола Атрейдеса на Арракисе.",
      "image_url": "[https://example.com/posters/dune2.jpg](https://example.com/posters/dune2.jpg)",
      "avg_rating": 9.2,
      "ratings_count": 14,
      "reviews_count": 6
    }
  ],
  "total": 1,
  "limit": 20,
  "offset": 0
}
```

#### `GET /api/v1/catalog/{catalog_item_id}`
Ответ (`200 OK`):
```json
{
  "id": "55",
  "media_type": "movie",
  "title": "Дюна: Часть вторая",
  "description": "Продолжение истории Пола Атрейдеса на Арракисе.",
  "image_url": "[https://example.com/posters/dune2.jpg](https://example.com/posters/dune2.jpg)",
  "avg_rating": 9.2,
  "ratings_count": 14,
  "reviews": [
    {
      "id": "301",
      "user_id": "1",
      "author_username": "alex_viewer",
      "rating": 10,
      "review_text": "Пересмотрел — ставлю максимум.",
      "created_at": "2026-12-07T08:10:00Z"
    }
  ]
}
```

#### `POST /api/v1/catalog/{catalog_item_id}/add-to-library`
Требует `Authorization: Bearer <access_token>`.  
Добавляет тайтл из каталога в личную медиатеку текущего пользователя (`status: "planned"`, копирует `title`, `media_type`, `description`, `image_url`, привязывает `catalog_item_id`).  
Ответ (`201 Created`) — созданный объект элемента личной медиатеки.

---

## 4. Стандартный формат ошибок

Все ошибки возвращаются с соответствующим HTTP-статусом (`400`, `401`, `403`, `404`, `409`, `422`, `500`) и телом:
```json
{
  "detail": "Описание причины ошибки"
}
```