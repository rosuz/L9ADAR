# L9aDar Backend — Complete API, Direction & Architecture Guide

> This is the authoritative description of the backend **as it exists in the current tree**. It documents every request direction and every response direction, including error responses and WebSocket events.
>
> **There is no roommate match score and no `matchScore` / `sharedPreferences` field.** `GET /api/users` returns every public profile; ranking is a frontend concern. `GET /api/users/recommendations` is a separate AI-service-backed endpoint and may return ranked recommendations.
>
> Recent fix: `minBudget <= budget` is now enforced against **stored values**, not only values sent in the same request.

---

# Part 1: Every Direction

## 1.1 Direction map

| Direction | Carrier | Who starts it | What travels |
| :--- | :--- | :--- | :--- |
| Browser/App → Gateway → Backend | HTTP | Client | REST request: method, path, query, headers, JSON body |
| Browser/App → Backend | HTTP `OPTIONS` | Browser | CORS preflight, answered by `cors()` with `204` and CORS headers |
| Backend → Gateway → Browser/App | HTTP | Backend | Status, JSON body, media bytes, redirect |
| Browser → Google | HTTPS redirect | Backend (`302`) | OAuth consent URL | 
| Google → Browser → Backend | HTTPS redirect | Google | `code` query on `/api/auth/google/callback` |
| Backend → Google token endpoint | HTTPS `POST` form | Backend | `code`, client id/secret, redirect URI, grant type |
| Backend → Google userinfo | HTTPS `GET` | Backend | Bearer access token |
| Client → Backend | Socket.io handshake | Client | `auth.token` or `Authorization` header |
| Backend → Client | Socket.io handshake reply | Backend | Accept, or `connect_error` with a message |
| Client → Backend | Socket.io event | Client | `send_message`, `typing`, `stop_typing` |
| Backend → Client | Socket.io event/broadcast | Backend | `receive_message`, `message_sent`, `online_users`, `user_status`, `typing`, `stop_typing`, `friend_request`, `friend_accepted` |
| Client → Backend | Socket.io ack | Client-provided callback | Ack response `{ ok, message }` or `{ error }` |
| Backend → PostgreSQL | Prisma/TCP | Backend | Queries, migrations |
| Docker healthcheck → Backend | HTTP | Docker | `/api/health/ready` |
| Prometheus → Backend | HTTP | Prometheus | `/metrics` |
| Gateway → Media volume | Filesystem (read-only) | Gateway | Uploaded avatar files |

**No cookies are used. Standard API responses do not add custom cache headers; `/media` uses `express.static` defaults. The authenticated listing/user/message endpoints have no pagination. The API-key-protected public listing collection does support `limit` and `offset` pagination.**

---

## 1.2 Universal HTTP request rules

**Base URL:** `/api` behind the gateway (`http://localhost:8080/api` in production, `http://localhost:5173/api` in dev).

**Headers**

| Header | Required | Notes |
| :--- | :--- | :--- |
| `Content-Type: application/json` | For JSON bodies | `express.json({ limit: '100kb' })` |
| `Content-Type: multipart/form-data` | Avatar upload only | Field name must be `avatar` |
| `Authorization: Bearer <jwt>` | All protected routes | The server does not accept cookies |
| `Accept` | No | Ignored |

**Body limit:** 100 KB for JSON. Avatar size limit: `UPLOAD_MAX_MB` (default 5 MB).

**CORS:** enabled for all origins (`cors()` with defaults). No credentials/cookies are involved.

**IDs:** all UUIDs (v4 format). Invalid UUIDs on `:id` / `:userId` routes return `400`.

**Dates:** accepted as ISO strings (`"2027-01-01"` or full ISO). `moveInDate` is stored as PostgreSQL `DATE`. Responses serialize it as an ISO timestamp at midnight UTC.

**Numbers:** profile numbers may be sent as JSON numbers or numeric strings. `""` and `null` clear nullable fields.

**Arrays:** `languages` / `interests` must be arrays of strings. Omitted arrays keep their current value.

**Unknown fields:** stripped by Zod. Clients cannot inject `online`, `saved`, or Prisma-only fields.

---

## 1.3 Universal HTTP response rules

| Status | Meaning in this API |
| :--- | :--- |
| `200` | Read or update succeeded |
| `201` | Resource created |
| `204` | Success with empty body (logout, save/unsave, delete) |
| `302` | OAuth redirect |
| `400` | Validation failed, invalid UUID, malformed/forbidden operation |
| `401` | Missing, invalid, expired, revoked token, deleted account, bad login |
| `403` | Authenticated but role/ownership does not allow the action |
| `404` | Route or resource not found |
| `409` | Unique conflict (email/name/friendship) |
| `500` | Unhandled server/database error |
| `503` | Google OAuth not configured; database not ready |

**Success responses** use `Content-Type: application/json; charset=utf-8`, except:
* `204` — no body.
* `/media/*` — image bytes.
* `/metrics` — Prometheus text.
* Google redirects — `Location` header.

**Error envelope**
```json
{ "error": "Human-readable message" }
```
Validation errors add `details`:
```json
{
  "error": "Validation failed",
  "details": [
    {
      "code": "too_small",
      "path": ["body", "password"],
      "message": "Password must be at least 8 characters"
    }
  ]
}
```
`details` is the raw Zod `.issues` array; exact keys can vary by validation rule (`code`, `path`, `message`, `minimum`, `expected`, etc.).

**Global fallbacks**
* Unmatched route → `404 { "error": "Route not found" }`.
* Multer errors (wrong type, too large, wrong field) → `400 { "error": "<multer message>" }`.
* Any other thrown error → `500 { "error": "Internal server error" }` (the error is logged server-side).

> Note: malformed JSON and JSON bodies over 100 KB currently also reach the generic handler and return `500`, because only Multer errors are special-cased.

---

## 1.4 Shared authentication failures

Every route below marked **Protected** runs `authenticate` first. These responses can occur before the controller:

| Status | Body | Trigger |
| :--- | :--- | :--- |
| `401` | `{ "error": "Authentication token required" }` | Missing header or not `Bearer ...` |
| `401` | `{ "error": "Invalid or expired token" }` | Bad signature, malformed JWT, expired |
| `401` | `{ "error": "Token has been revoked. Please log in again." }` | Token hash exists in `RevokedToken` |
| `401` | `{ "error": "User account no longer exists" }` | User deleted after token was issued |

For **role-gated** routes, after authentication:

| Status | Body | Trigger |
| :--- | :--- | :--- |
| `401` | `{ "error": "Authentication required" }` | Defensive check; normally unreachable because `authenticate` runs first |
| `403` | `{ "error": "Insufficient permissions for this action" }` | Live role is not in the allowed list |

## 1.5 Shared response shapes

### `UserPublic`
Used by `GET /api/users`, `GET /api/users/saved`, `GET /api/users/:id`, and as the profile portion of `GET /api/friends`. Never contains `email` or `googleId`. Friends entries additionally contain `friendshipId`.
```json
{
  "id": "0b9c3f1e-...",
  "name": "alice",
  "avatar": "/media/default-avatar.png",
  "role": "USER",
  "age": 22,
  "gender": "Female",
  "city": "Rabat",
  "profession": "Student",
  "university": "UM5",
  "bio": "Quiet and tidy.",
  "languages": ["Arabic", "French"],
  "interests": ["football", "cooking"],
  "hasPlace": false,
  "budget": 3000,
  "minBudget": 2000,
  "moveInDate": "2027-01-01T00:00:00.000Z",
  "rent": null,
  "availableFrom": null,
  "neighborhood": null,
  "currentResidents": null,
  "availableSpots": null,
  "housingDescription": null,
  "housingPhoto": [],
  "preferences": {
    "cleanliness": "Very tidy",
    "sociability": "I enjoy a mix of both",
    "atmosphere": "Quiet most of the time",
    "smoking": "Smoke-free home",
    "guests": "Rarely have guests",
    "pets": "No pets"
  },
  "online": false,
  "saved": false
}
```

### `UserSelf`
Used by `GET /api/users/me`, `PATCH /api/users/me`, avatar upload, `PATCH /api/users/:id`, admin create/role routes. Contains `email`, but never `googleId`, `online`, or `saved`.
```json
{
  "id": "0b9c3f1e-...",
  "email": "alice@example.com",
  "name": "alice",
  "avatar": "/media/default-avatar.png",
  "role": "USER",
  "age": null,
  "city": null,
  "profession": null,
  "bio": null,
  "languages": [],
  "interests": [],
  "university": null,
  "hasPlace": false,
  "budget": null,
  "minBudget": null,
  "moveInDate": null,
  "preferences": {
    "cleanliness": null,
    "sociability": null,
    "atmosphere": null
  },
  "createdAt": "2026-12-13T10:00:00.000Z",
  "updatedAt": "2026-12-13T10:00:00.000Z"
}
```

### `AuthUser`
Returned by signup/login only. It is the raw database row minus `password`, so it **does** include `googleId` and **does not** include `preferences`, `online`, or `saved`.

### `Listing`
```json
{
  "id": "6b1c...",
  "title": "Room in Rabat",
  "description": "Sunny room near the tram.",
  "price": 2500,
  "city": "Rabat",
  "address": "Agdal",
  "available": true,
  "ownerId": "0b9c...",
  "createdAt": "2026-12-13T10:00:00.000Z",
  "updatedAt": "2026-12-13T10:00:00.000Z",
  "owner": { "id": "0b9c...", "name": "alice", "avatar": "/media/default-avatar.png" }
}
```

### `Friendship`
```json
{
  "id": "f1...",
  "requesterId": "0b9c...",
  "addresseeId": "7d2e...",
  "status": "PENDING",
  "createdAt": "2026-12-13T10:00:00.000Z",
  "updatedAt": "2026-12-13T10:00:00.000Z",
  "requester": { "id": "0b9c...", "name": "alice", "avatar": "/media/default-avatar.png", "role": "USER" }
}
```

### `Message`
```json
{
  "id": "m1...",
  "content": "Hi, is the room still available?",
  "read": false,
  "senderId": "0b9c...",
  "receiverId": "7d2e...",
  "listingId": "6b1c...",
  "createdAt": "2026-12-13T10:00:00.000Z",
  "sender": { "id": "0b9c...", "name": "alice", "avatar": "/media/default-avatar.png" },
  "listing": { "id": "6b1c...", "title": "Room in Rabat", "price": 2500, "city": "Rabat" }
}
```
Depending on the query, `receiver` may also be present. Socket-emitted messages include `sender` and `listing`, but not `receiver`; use `receiverId`.

### `Conversation`
```json
{
  "user": { "id": "7d2e...", "name": "bob", "avatar": "/media/default-avatar.png", "online": true },
  "lastMessage": { "...": "Message object" },
  "unreadCount": 2
}
```

---

# Part 2: Endpoint-by-Endpoint

## 2.0 Frontend endpoint index

| Method | Endpoint | Auth |
| :--- | :--- | :--- |
| `GET` | `/api/health/live` | Public |
| `GET` | `/api/health/ready` | Public |
| `GET` | `/metrics` | Public |
| `GET` | `/media/<filename>` | Public |
| `POST` | `/api/auth/signup` | Public |
| `POST` | `/api/auth/login` | Public |
| `POST` | `/api/auth/logout` | Bearer JWT |
| `GET` | `/api/auth/google` | Public |
| `GET` | `/api/auth/google/callback` | Public OAuth callback |
| `GET` | `/api/users/me` | Bearer JWT |
| `PATCH` | `/api/users/me` | Bearer JWT |
| `POST` | `/api/users/me/avatar` | Bearer JWT |
| `POST` | `/api/users/me/housing-photo` | Bearer JWT |
| `GET` | `/api/users` | Bearer JWT |
| `GET` | `/api/users/saved` | Bearer JWT |
| `POST` | `/api/users/:id/save` | Bearer JWT |
| `DELETE` | `/api/users/:id/save` | Bearer JWT |
| `GET` | `/api/users/recommendations` | Bearer JWT |
| `GET` | `/api/users/:id` | Bearer JWT |
| `PATCH` | `/api/users/:id` | Bearer JWT; owner or admin |
| `DELETE` | `/api/users/:id` | Bearer JWT; owner or admin |
| `POST` | `/api/users` | Bearer JWT; admin |
| `PATCH` | `/api/users/:id/role` | Bearer JWT; admin |
| `GET` | `/api/listings` | Public |
| `GET` | `/api/listings/me` | Bearer JWT |
| `GET` | `/api/listings/:id` | Public |
| `POST` | `/api/listings` | Bearer JWT; user/admin |
| `PATCH` | `/api/listings/:id` | Bearer JWT; owner/admin |
| `DELETE` | `/api/listings/:id` | Bearer JWT; owner/admin |
| `GET` | `/api/friends` | Bearer JWT; user/admin |
| `GET` | `/api/friends/requests` | Bearer JWT; user/admin |
| `GET` | `/api/friends/requests/sent` | Bearer JWT; user/admin |
| `POST` | `/api/friends/request/:userId` | Bearer JWT; user/admin |
| `PATCH` | `/api/friends/accept/:userId` | Bearer JWT; user/admin |
| `DELETE` | `/api/friends/:userId` | Bearer JWT; user/admin |
| `GET` | `/api/messages/conversations` | Bearer JWT; user/admin |
| `GET` | `/api/messages/:userId` | Bearer JWT; user/admin |
| `GET` | `/api/public/v1/listings` | `X-API-Key` |
| `GET` | `/api/public/v1/listings/:id` | `X-API-Key` |
| `POST` | `/api/public/v1/listings` | `X-API-Key` |
| `PUT` | `/api/public/v1/listings/:id` | `X-API-Key` |
| `DELETE` | `/api/public/v1/listings/:id` | `X-API-Key` |

Chat sending and typing are Socket.io events, not REST endpoints; see section 2.7.

## 2.1 Health, metrics, and media

### `GET /api/health/live`
**Direction:** client → server, server → client
* Auth: public
* Request: no body, no params.

**Success**
`200`
```json
{ "status": "ok" }
```

---

### `GET /api/health/ready`
* Auth: public.

**Success**
`200` when `SELECT 1` succeeds:
```json
{ "status": "ready" }
```

**Error**
| Status | Body | When |
| :--- | :--- | :--- |
| `503` | `{ "status": "unavailable" }` | Database unreachable |

---

### `GET /metrics`
* Auth: public.
* Response: `200` Prometheus text (`Content-Type` from `prom-client`).
* Counters/histograms: `http_requests_total`, `http_request_duration_seconds`, `login_attempts_total`, `active_websockets`, plus Node defaults.
* `/metrics` itself is excluded from HTTP metrics.

---

### `GET /media/<filename>`
* Auth: public.
* Response: `200` file bytes from `MEDIA_DIR`, or `404` JSON if the file does not exist.
* `GET /media/default-avatar.png`: serves the uploaded default if present; otherwise generates and returns a `200` SVG placeholder.

---

## 2.2 Auth & Google OAuth (`/api/auth`)

### `POST /api/auth/signup`
**Direction:** client → server
* Auth: public.
* Body:

| Field | Type | Rules |
| :--- | :--- | :--- |
| `email` | string | Valid email, trimmed, lowercased |
| `name` | string | 2–50 chars, trimmed, unique |
| `password` | string | 8–128 chars |

Example request:
```http
POST /api/auth/signup
Content-Type: application/json

{ "email": "alice@example.com", "name": "alice", "password": "password123" }
```

**Success**
`201`
```json
{
  "user": {
    "id": "0b9c...",
    "email": "alice@example.com",
    "name": "alice",
    "avatar": "/media/default-avatar.png",
    "role": "USER",
    "googleId": null,
    "age": null,
    "city": null,
    "profession": null,
    "bio": null,
    "languages": [],
    "interests": [],
    "university": null,
    "hasPlace": false,
    "budget": null,
    "minBudget": null,
    "moveInDate": null,
    "createdAt": "2026-12-13T10:00:00.000Z",
    "updatedAt": "2026-12-13T10:00:00.000Z"
  },
  "token": "<jwt>"
}
```

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `400` | `{ "error": "Validation failed", "details": [...] }` | Invalid email/name/password |
| `409` | `{ "error": "Email or username already in use" }` | Email or name exists (pre-check or `P2002`) |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

### `POST /api/auth/login`
**Direction:** client → server
* Auth: public.
* Body: `{ "email", "password" }`; email valid/trimmed/lowercased, password 1–? (only non-empty checked).

**Success**
`200`
```json
{ "user": { "...": "AuthUser" }, "token": "<jwt>" }
```

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `400` | `{ "error": "Validation failed", "details": [...] }` | Invalid email format or empty password |
| `401` | `{ "error": "Invalid email or password" }` | Unknown email or wrong password |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

Login attempts are counted in `login_attempts_total` with `result` = `success`, `invalid_credentials`, `validation_error`, or `server_error`.

---

### `POST /api/auth/logout`
**Direction:** client → server
* Auth: **Protected** (`USER` or `ADMIN`).
* Body: none required.

**Success**
`204` empty body.

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `401` | Shared auth failures | Missing/invalid/expired/revoked token |
| `500` | `{ "error": "Internal server error" }` | Database failure |

**Side effects (server → other channels)**
* Inserts `{ tokenHash, userId, expiresAt }` into `RevokedToken` (raw token never stored).
* Disconnects every live socket whose `socket.tokenHash` matches.
* Opportunistically deletes expired revocation rows.
* Calling logout twice with the same token: first `204`, second `401` (token already revoked).

---

### `GET /api/auth/google`
**Direction:** browser → backend → Google
* Auth: public.
* Query: none.

**Success**
`302` redirect to:
```text
https://accounts.google.com/o/oauth2/v2/auth
  ?client_id=<GOOGLE_CLIENT_ID>
  &redirect_uri=<GOOGLE_CALLBACK_URL>
  &response_type=code
  &scope=openid%20email%20profile
  &prompt=select_account
```

**Error**
| Status | Body | When |
| :--- | :--- | :--- |
| `503` | `{ "error": "Google OAuth is not configured on this server" }` | Client id or secret missing |

---

### `GET /api/auth/google/callback`
**Direction:** Google → backend
* Auth: public.
* Query: `code` (required).

**Success**
`302` to:
```text
<PUBLIC_ORIGIN>/auth/callback?token=<url-encoded jwt>
```

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `400` | `{ "error": "Missing Google authorization code" }` | `code` absent/not a string |
| `401` | `{ "error": "Failed to exchange Google authorization code" }` | Google token endpoint not OK |
| `401` | `{ "error": "Failed to fetch Google user profile" }` | Google userinfo not OK |
| `400` | `{ "error": "Google account did not provide an email" }` | No email in profile |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

**Behaviour:** matches an existing user by `googleId` or email; links `googleId` and fills the avatar if it is still the default; otherwise creates a user with a sanitized unique name and a random password.

**Server-to-server directions used here:**
```http
POST https://oauth2.googleapis.com/token
Content-Type: application/x-www-form-urlencoded

code=<from query>&client_id=<id>&client_secret=<secret>
&redirect_uri=<GOOGLE_CALLBACK_URL>&grant_type=authorization_code
```
```http
GET https://www.googleapis.com/oauth2/v2/userinfo
Authorization: Bearer <access_token>
```
The resulting profile is expected to contain at least `email`; `id`, `name`, and `picture` are used when present.

---

## 2.3 Users (`/api/users`)

**Every route is Protected.** Admin-only routes additionally require `ADMIN`.

### `GET /api/users/me`
**Direction:** client → server
* Auth: `USER`, `ADMIN`.

**Success**
`200` — `UserSelf` plus `listings[]` and `online`:
```json
{
  "...": "UserSelf fields",
  "listings": [
    { "...": "raw listing row without owner" }
  ],
  "online": true
}
```
`listings[]` here are raw listing rows (`owner` is **not** included).

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `401` | Shared auth failures | Token/account problem |
| `404` | `{ "error": "User not found" }` | Deleted between auth and query (rare) |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

### `PATCH /api/users/me`
**Direction:** client → server
* Auth: `USER`, `ADMIN`.
* Body: at least one of the fields below. All are optional; unknown fields are stripped.

| Field | Type | Rules |
| :--- | :--- | :--- |
| `email` | string | Valid, trimmed, lowercased, unique |
| `name` | string | 2–50 chars, unique |
| `password` | string | 8–128 chars; re-hashed |
| `gender` | string/null | One of the configured gender values |
| `age` | number/string/null | Integer 16–120 |
| `city` | string/null | One of the configured city values |
| `neighborhood` | string/null | ≤100 |
| `currentResidents` | number/string/null | Positive integer |
| `availableSpots` | number/string/null | Positive integer |
| `profession` | string/null | One of the configured occupation values |
| `bio` | string/null | ≤1000 |
| `languages` | string[] | ≤20 items, each 1–40 |
| `interests` | string[] | ≤30 items, each 1–40 |
| `university` | string/null | ≤150 |
| `hasPlace` | boolean | — |
| `housingDescription` | string/null | ≤2000 |
| `rent` | number/string/null | Integer 0–1,000,000 |
| `availableFrom` | date string/null | Valid date |
| `budget` | number/string/null | Integer 0–1,000,000 |
| `minBudget` | number/string/null | Integer 0–1,000,000; `<= budget` |
| `moveInDate` | date string/null | Valid date |
| `preferences` | object | `{ cleanliness?, sociability?, atmosphere?, smoking?, guests?, pets? }` using configured enum values |

Example:
```json
{
  "city": "Rabat",
  "budget": 3000,
  "minBudget": 2000,
  "moveInDate": "2027-01-01",
  "languages": ["Arabic", "French"],
  "preferences": { "cleanliness": "high", "sociability": "medium" }
}
```

`preferences` is a partial upsert: provided keys update; omitted keys keep their value (or stay `null` on first insert).

**Success**
`200` — `UserSelf`.
```json
{ "...": "UserSelf fields after update" }
```

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `400` | `{ "error": "Validation failed", "details": [...] }` | Empty body, bad field, `minBudget > budget` |
| `400` | `{ "error": "Validation failed", "details": [{ "path": ["minBudget"], "message": "minBudget cannot be greater than budget" }] }` | Combined with stored values |
| `401` | Shared auth failures | Token/account problem |
| `409` | `{ "error": "Email or username already in use" }` | Unique conflict |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

**Budget rule:** the check compares the effective values — the incoming value if present, otherwise the stored value. Setting `budget` now and a larger `minBudget` later is rejected.

---

### `POST /api/users/me/avatar`
**Direction:** client → server (multipart)
* Auth: `USER`, `ADMIN`.
* Form field: `avatar` (exactly one file).
* Allowed MIME: `image/jpeg`, `image/png`, `image/webp`, `image/gif`.
* Max size: `UPLOAD_MAX_MB` (default 5 MB).
* Stored filename: `avatar-<userId>-<timestamp><extension>`.
* Response avatar URL: `/media/<filename>`.

**Success**
`200` — `UserSelf` with the new `avatar`.

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `400` | `{ "error": "Avatar image file is required (field name: avatar)" }` | No file |
| `400` | `{ "error": "Only JPEG, PNG, WEBP, and GIF images are allowed" }` | Bad MIME |
| `400` | `{ "error": "File too large" }` | Over the size limit |
| `400` | Multer message | Wrong field name / unexpected file |
| `401` | Shared auth failures | Token/account problem |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

> MIME is checked from the client-declared `Content-Type`; file magic bytes are not inspected.

---

### `POST /api/users/me/housing-photo`
**Direction:** client → server (multipart)
* Auth: `USER`, `ADMIN`.
* Form field: `housingPhoto`; accepts 1–3 files.
* Allowed MIME: `image/jpeg`, `image/png`, `image/webp`, `image/gif`.
* Max size: `UPLOAD_MAX_MB` per file (default 5 MB).
* Files are stored under `/media/housing/`.

**Success**
`200` — `UserSelf` with `housingPhoto` set to an array of `/media/housing/<filename>` URLs.

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `400` | `{ "error": "At least one housing photo is required (field name: housingPhoto)" }` | No files |
| `400` | `{ "error": "Only JPEG, PNG, WEBP, and GIF images are allowed" }` | Bad MIME |
| `400` | Multer message | Wrong field, too many files, or oversized file |
| `401` | Shared auth failures | Token/account problem |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

### `GET /api/users`
**Direction:** client → server
* Auth: `USER`, `ADMIN`.
* No query parameters.
* Includes the caller's own profile.
* Default order: `createdAt` descending (newest first).
* No pagination.

**Success**
`200` — array of `UserPublic`, each with `online` and caller-specific `saved`.
```json
[
  {
    "id": "7d2e...",
    "name": "bob",
    "avatar": "/media/default-avatar.png",
    "role": "USER",
    "age": null,
    "city": null,
    "profession": null,
    "bio": null,
    "languages": [],
    "interests": [],
    "university": null,
    "hasPlace": false,
    "budget": null,
    "minBudget": null,
    "moveInDate": null,
    "preferences": { "cleanliness": null, "sociability": null, "atmosphere": null },
    "online": false,
    "saved": true
  }
]
```

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `401` | Shared auth failures | Token/account problem |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

### `GET /api/users/saved`
**Direction:** client → server
* Auth: `USER`, `ADMIN`.
* No query parameters.
* Order: saved rows newest first.
* No pagination.

**Success**
`200` — array of `UserPublic`; every entry has `saved: true`.

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `401` | Shared auth failures | Token/account problem |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

### `GET /api/users/recommendations`
**Direction:** client → server
* Auth: `USER`, `ADMIN`.
* No query parameters or request body.
* The backend forwards `{ "user_id": "<current user UUID>" }` to the configured AI service `POST /recommendations`.

**Success**
`200` — array of recommended public user profiles, with `online` added by the backend.

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `401` | Shared auth failures | Token/account problem |
| `404` | `{ "error": "User not found" }` | Current user is missing |
| `409` | `{ "error": "Complete your city and living preferences to get recommendations", "missing": [...] }` | Profile is incomplete |
| `503` | `{ "error": "Recommendations are temporarily unavailable" }` | AI service is missing, unavailable, times out, or returns an invalid response |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

### `POST /api/users/:id/save`
**Direction:** client → server
* Auth: `USER`, `ADMIN`.
* Path: `id` — target user UUID.
* Body: none.

**Success**
`204` empty body. Idempotent (`upsert`).

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `400` | `{ "error": "Invalid user ID" }` | Non-UUID path |
| `400` | `{ "error": "You cannot save your own profile" }` | `id === req.user.userId` |
| `401` | Shared auth failures | Token/account problem |
| `404` | `{ "error": "User not found" }` | Target missing |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

### `DELETE /api/users/:id/save`
**Direction:** client → server
* Auth: `USER`, `ADMIN`.
* Path: `id` — target user UUID.
* Body: none.

**Success**
`204` empty body. Idempotent; deleting a save that does not exist still returns `204`.

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `400` | `{ "error": "Invalid user ID" }` | Non-UUID path |
| `401` | Shared auth failures | Token/account problem |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

> `DELETE` does not check whether the target user exists. A deleted target simply has no rows left.

---

### `GET /api/users/:id`
**Direction:** client → server
* Auth: `USER`, `ADMIN`.
* Path: `id` — target user UUID.

**Success**
`200` — `UserPublic` plus `listings[]`.
```json
{
  "...": "UserPublic fields",
  "listings": [{ "...": "raw listing row without owner" }]
}
```
`listings[]` here are raw listing rows (`owner` is **not** included). Use `GET /api/listings/:id` when the owner object is needed.

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `400` | `{ "error": "Invalid user ID" }` | Non-UUID path |
| `401` | Shared auth failures | Token/account problem |
| `404` | `{ "error": "User not found" }` | Target missing |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

### `PATCH /api/users/:id`
**Direction:** client → server
* Auth: `USER`, `ADMIN`.
* Path: `id` — target user UUID.
* Permission: owner (`id === req.user.userId`) or `ADMIN`.
* Body: same schema as `PATCH /api/users/me`.

**Success**
`200` — `UserSelf` (includes `email`).

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `400` | `{ "error": "Invalid user ID" }` | Non-UUID path |
| `401` | Shared auth failures | Token/account problem |
| `403` | `{ "error": "You can only update your own account" }` | Not owner and not admin |
| `400` | `{ "error": "Validation failed", "details": [...] }` | Bad/empty body or budget range |
| `409` | `{ "error": "Email or username already in use" }` | Unique conflict |
| `404` | `{ "error": "User not found" }` | Target missing (`P2025`) |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

Check order: params → ownership → body validation → budget range → update.

---

### `DELETE /api/users/:id`
**Direction:** client → server
* Auth: `USER`, `ADMIN`.
* Path: `id` — target user UUID.
* Permission: owner or `ADMIN`.

**Success**
`204` empty body. Cascades to listings, friendships, messages, preferences, saved rows, and revoked tokens.

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `400` | `{ "error": "Invalid user ID" }` | Non-UUID path |
| `401` | Shared auth failures | Token/account problem |
| `403` | `{ "error": "You can only delete your own account" }` | Not owner and not admin |
| `404` | `{ "error": "User not found" }` | Target missing |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

### `POST /api/users` — ADMIN only
**Direction:** client → server
* Auth: `USER`, `ADMIN`; role gate `ADMIN`.
* Body:

| Field | Type | Rules |
| :--- | :--- | :--- |
| `email` | string | Valid, unique |
| `name` | string | 2–50, unique |
| `password` | string | 8–128; hashed |
| `role` | `"USER"` \| `"ADMIN"` | Optional; defaults to `USER` |

**Success**
`201` — `UserSelf` (nested `preferences` with nulls).

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `401` | Shared auth failures | Token/account problem |
| `403` | `{ "error": "Insufficient permissions for this action" }` | Not admin |
| `400` | `{ "error": "Validation failed", "details": [...] }` | Bad body |
| `409` | `{ "error": "Email or username already exists" }` | Unique conflict |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

### `PATCH /api/users/:id/role` — ADMIN only
**Direction:** client → server
* Auth: `USER`, `ADMIN`; role gate `ADMIN`.
* Path: `id` — target UUID.
* Body: `{ "role": "USER" | "ADMIN" }`.

**Success**
`200` — `UserSelf` with the new role.

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `401` | Shared auth failures | Token/account problem |
| `403` | `{ "error": "Insufficient permissions for this action" }` | Not admin |
| `400` | `{ "error": "Invalid user ID" }` | Non-UUID path |
| `400` | `{ "error": "Validation failed", "details": [...] }` | Invalid/missing role |
| `404` | `{ "error": "User not found" }` | Target missing |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

## 2.4 Listings (`/api/listings`)

### `GET /api/listings`
**Direction:** client → server
* Auth: public.
* Query (all optional):

| Query | Type | Behaviour |
| :--- | :--- | :--- |
| `city` | string | Case-insensitive substring match |
| `minPrice` | number | Inclusive lower bound |
| `maxPrice` | number | Inclusive upper bound |

Non-numeric values are ignored (`minPrice=abc` is skipped). An empty `minPrice=` / `maxPrice=` is coerced to `0` by `Number('')`, so clients should omit empty price values. Empty `city` is ignored. Filters combine with AND.

**Success**
`200` — array of `Listing`, newest first.
```json
[
  {
    "id": "6b1c...",
    "title": "Room in Rabat",
    "description": null,
    "price": 2500,
    "city": "Rabat",
    "address": "Agdal",
    "available": true,
    "ownerId": "0b9c...",
    "createdAt": "2026-12-13T10:00:00.000Z",
    "updatedAt": "2026-12-13T10:00:00.000Z",
    "owner": { "id": "0b9c...", "name": "alice", "avatar": "/media/default-avatar.png" }
  }
]
```

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

### `GET /api/listings/me`
**Direction:** client → server
* Auth: **Protected**.
* No query.

**Success**
`200` — array of the caller's `Listing`, newest first.

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `401` | Shared auth failures | Token/account problem |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

### `GET /api/listings/:id`
**Direction:** client → server
* Auth: public.
* Path: `id` — listing UUID.

**Success**
`200` — `Listing`.

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `400` | `{ "error": "Invalid listing ID" }` | Non-UUID path |
| `404` | `{ "error": "Listing not found" }` | Missing |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

### `POST /api/listings`
**Direction:** client → server
* Auth: **Protected**, role `USER`/`ADMIN`.
* Body:

| Field | Type | Rules |
| :--- | :--- | :--- |
| `title` | string | 3–120, trimmed |
| `description` | string | Optional, ≤2000 |
| `price` | number/string | Positive; coerced to number |
| `city` | string | 2–80 |
| `address` | string | 3–200 |
| `available` | boolean | Optional; DB default `true` |

**Success**
`201` — created `Listing` with `owner`.

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `401` | Shared auth failures | Token/account problem |
| `403` | `{ "error": "Insufficient permissions for this action" }` | Role not allowed |
| `400` | `{ "error": "Validation failed", "details": [...] }` | Bad body |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

### `PATCH /api/listings/:id`
**Direction:** client → server
* Auth: **Protected**, role `USER`/`ADMIN`; ownership required in controller.
* Path: `id` — listing UUID.
* Body: any subset of `title`, `description`, `price`, `city`, `address`, `available`; at least one must survive parsing.

**Success**
`200` — updated `Listing` with `owner`.

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `401` | Shared auth failures | Token/account problem |
| `403` | `{ "error": "Insufficient permissions for this action" }` | Role not allowed |
| `400` | `{ "error": "Invalid listing ID" }` | Non-UUID path |
| `400` | `{ "error": "Validation failed", "details": [...] }` | Empty/invalid body |
| `404` | `{ "error": "Listing not found" }` | Missing |
| `403` | `{ "error": "You do not have permission to edit this listing" }` | Not owner/admin |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

### `DELETE /api/listings/:id`
**Direction:** client → server
* Auth: **Protected**, role `USER`/`ADMIN`; ownership required in controller.
* Path: `id` — listing UUID.

**Success**
`204` empty body. Messages referencing the listing get `listingId = null` (`onDelete: SetNull`).

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `401` | Shared auth failures | Token/account problem |
| `403` | `{ "error": "Insufficient permissions for this action" }` | Role not allowed |
| `400` | `{ "error": "Invalid listing ID" }` | Non-UUID path |
| `404` | `{ "error": "Listing not found" }` | Missing |
| `403` | `{ "error": "You do not have permission to delete this listing" }` | Not owner/admin |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

## 2.5 Friends (`/api/friends`)

**All routes Protected + `USER`/`ADMIN`.**

### `GET /api/friends`
* No query.
* Returns accepted friendships only.
* Each item is a flat `UserPublic` profile plus the separate `friendshipId`.
* `saved` is calculated for the authenticated caller; `online` reflects current presence.
* `preferences` always contains all six fields, with `null` values where a preference is unavailable. `housingPhoto` is always an array.
* Never includes email, password, Google ID, or deprecated listing data.

**Success**
`200`
```json
[
  {
    "id": "7d2e-friend-user-id",
    "friendshipId": "f1-friendship-record-id",
    "name": "bob",
    "avatar": "/media/default-avatar.png",
    "role": "USER",
    "age": 24,
    "gender": "Male",
    "city": "Rabat",
    "profession": "Student",
    "university": "UM5",
    "bio": "Quiet and tidy.",
    "languages": ["Arabic", "French"],
    "interests": ["football", "cooking"],
    "hasPlace": true,
    "budget": null,
    "minBudget": null,
    "moveInDate": null,
    "rent": 2500,
    "availableFrom": "2027-01-01T00:00:00.000Z",
    "neighborhood": "Agdal",
    "currentResidents": 2,
    "availableSpots": 1,
    "housingDescription": "Sunny room near the tram.",
    "housingPhoto": ["/media/housing/room-1.jpg", "/media/housing/room-2.jpg", "/media/housing/room-3.jpg"],
    "preferences": {
      "cleanliness": "Very tidy",
      "sociability": "I enjoy a mix of both",
      "atmosphere": "Quiet most of the time",
      "smoking": "Smoke-free home",
      "guests": "Rarely have guests",
      "pets": "No pets"
    },
    "online": true,
    "saved": true
  }
]
```

**Errors:** `401`, `403`, `500`.

---

### `GET /api/friends/requests`
* Incoming `PENDING` requests only; newest first.

**Success**
`200` — array of `Friendship` with nested `requester`.

**Errors:** `401`, `403`, `500`.

---

### `GET /api/friends/requests/sent`
* Returns the caller's outgoing `PENDING` requests, newest first.

**Success**
`200` — array of `Friendship` objects with nested `addressee` public user profiles.

**Errors:** `401`, `403`, `500`.

---

### `POST /api/friends/request/:userId`
* Path: target user UUID.
* Body: none.

**Success**
`201` — `Friendship` with nested `requester`.
**Side effect (server → client):** emits `friend_request` to the target's personal room.

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `401` / `403` | Shared/role failures | Auth or role problem |
| `400` | `{ "error": "Invalid target user ID" }` | Non-UUID path |
| `400` | `{ "error": "Cannot send a friend request to yourself" }` | Self-target |
| `404` | `{ "error": "Target user not found" }` | Missing target |
| `409` | `{ "error": "You are already friends" }` | Existing `ACCEPTED` in either direction |
| `409` | `{ "error": "A pending friend request already exists between you" }` | Existing `PENDING` in either direction |
| `409` | `{ "error": "Friend request already exists" }` | Race / `P2002` |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

### `PATCH /api/friends/accept/:userId`
* Path: `userId` — the requester's UUID.

**Success**
`200` — updated `Friendship` with both `requester` and `addressee`.
**Side effect:** emits `friend_accepted` to the requester's personal room.

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `401` / `403` | Shared/role failures | Auth or role problem |
| `400` | `{ "error": "Invalid requester user ID" }` | Non-UUID path |
| `404` | `{ "error": "Friend request not found" }` | No matching pending request |
| `400` | `{ "error": "Friend request already accepted" }` | Already `ACCEPTED` |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

### `DELETE /api/friends/:userId`
* Path: other user's UUID.
* Removes an accepted friendship **or** a pending request in either direction.

**Success**
`204` empty body.

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `401` / `403` | Shared/role failures | Auth or role problem |
| `400` | `{ "error": "Invalid user ID" }` | Non-UUID path |
| `404` | `{ "error": "Friendship or request not found" }` | Nothing to remove |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

## 2.6 Messages (`/api/messages`)

**There is no REST endpoint for sending a message.** Sending happens only over Socket.io (`send_message`). REST is read-only for chat.

**All routes Protected + `USER`/`ADMIN`.**

### `GET /api/messages/conversations`
* No query.
* Uses all messages where the caller is sender or receiver, newest first, then collapses to one entry per partner.

**Success**
`200`
```json
[
  {
    "user": {
      "id": "7d2e...",
      "name": "bob",
      "avatar": "/media/default-avatar.png",
      "online": true
    },
    "lastMessage": { "...": "newest Message with sender, receiver, listing" },
    "unreadCount": 2
  }
]
```

**Errors:** `401`, `403`, `500`.

---

### `GET /api/messages/:userId`
* Path: `userId` — partner UUID.
* Side effect: marks all messages **from** that partner **to** the caller as `read: true`.
* Returns messages in chronological order (`createdAt` ascending).
* Does not check whether the partner exists; an unknown UUID returns `[]`.

**Success**
`200` — array of `Message` including `sender` and optional `listing`.
```json
[
  {
    "id": "m1...",
    "content": "Hi, is the room still available?",
    "read": true,
    "senderId": "7d2e...",
    "receiverId": "0b9c...",
    "listingId": "6b1c...",
    "createdAt": "2026-12-13T10:00:00.000Z",
    "sender": { "id": "7d2e...", "name": "bob", "avatar": "/media/default-avatar.png" },
    "listing": { "id": "6b1c...", "title": "Room in Rabat", "price": 2500, "city": "Rabat" }
  }
]
```

**Errors**
| Status | Body | When |
| :--- | :--- | :--- |
| `401` / `403` | Shared/role failures | Auth or role problem |
| `400` | `{ "error": "Invalid user ID" }` | Non-UUID path |
| `500` | `{ "error": "Internal server error" }` | Unexpected failure |

---

## 2.7 Public API (`/api/public/v1`)

All public API routes require the `X-API-Key` header. Keys are configured by
`PUBLIC_API_KEYS`; if no key is configured, every route returns `503`.
Requests are rate-limited per API key. The default limit is 60 requests per 60 seconds.

Rate-limit responses include:

```text
RateLimit-Limit: 60
RateLimit-Remaining: 59
RateLimit-Reset: <unix timestamp>
```

When the limit is exceeded:

```json
{ "error": "Rate limit exceeded" }
```

with status `429` and a `Retry-After` header.

### `GET /api/public/v1/listings`
* Auth: `X-API-Key`.
* Query parameters: `limit` (integer `1–50`, default `20`) and `offset` (integer `>= 0`, default `0`).

**Success**
`200`
```json
{
  "data": [{ "...": "public Listing" }],
  "pagination": { "limit": 20, "offset": 0, "total": 42 }
}
```

### `GET /api/public/v1/listings/:id`
* Auth: `X-API-Key`.
* Path: `id` — listing UUID.
* Success: `200` — public `Listing`.
* Errors: `400 { "error": "Invalid listing ID" }`, `404 { "error": "Listing not found" }`.

### `POST /api/public/v1/listings`
* Auth: `X-API-Key`.
* Body: `title`, `description?`, `price`, `city`, `address`, `available?`, and required `ownerId`.
* `price` accepts a numeric string or number; `ownerId` must be an existing user UUID.
* Success: `201` — public `Listing`.
* Errors: `400` validation failure, `404 { "error": "Owner not found" }`.

### `PUT /api/public/v1/listings/:id`
* Auth: `X-API-Key`.
* Path: `id` — listing UUID.
* Body: required `title`, `description?`, `price`, `city`, `address`, `available?`.
* Success: `200` — updated public `Listing`.
* Errors: `400` validation failure or invalid ID, `404 { "error": "Listing not found" }`.

### `DELETE /api/public/v1/listings/:id`
* Auth: `X-API-Key`.
* Path: `id` — listing UUID.
* Success: `204` empty body.
* Errors: `400 { "error": "validation failed" }`, `404 { "error": "Listing is missing" }`.

For all public routes, an absent key returns `401 { "error": "API key required" }`;
an invalid key returns `401 { "error": "Invalid API key" }`.

---

## 2.8 WebSockets (`Socket.io`)

### Connection handshake — client → server
```javascript
import { io } from 'socket.io-client';

const socket = io('/', {
  auth: { token: localStorage.getItem('token') },
  // or: extraHeaders: { Authorization: `Bearer ${token}` }
});
```

The server reads `socket.handshake.auth.token` first, then `Authorization: Bearer ...`.

### Handshake — server → client
On success the server stores `socket.tokenHash` / `socket.user` and emits:
* `online_users` → `string[]` of all online user UUIDs (sent to the new socket only).
* `user_status` → `{ "userId": "...", "online": true }` broadcast to everyone, only when this is the user's first tab.

On failure the client receives `connect_error` with one of:

| `error.message` | Cause |
| :--- | :--- |
| `Authentication token required` | No token in `auth`/headers |
| `Invalid or expired token` | Bad signature, malformed, expired, or any thrown verification error |
| `Token has been revoked` | Hash found in `RevokedToken` |
| `User not found` | User deleted after token issuance |

---

### Client → Server: `send_message`
```javascript
socket.emit(
  'send_message',
  { receiverId, content, listingId? },
  (ack) => { /* ack response */ },
);
```

| Field | Type | Rules |
| :--- | :--- | :--- |
| `receiverId` | UUID | Required; must exist; cannot equal the sender |
| `content` | string | 1–2000 chars, trimmed |
| `listingId` | UUID/null | Optional; if it does not exist, it is silently saved as `null` |

**Server → recipient:** `receive_message` with the saved `Message` (includes `sender` and `listing`).
**Server → sender:** `message_sent` with the saved `Message`.
**Server → sender (ack):**

| Ack | When |
| :--- | :--- |
| `{ "ok": true, "message": { ... } }` | Saved and delivered |
| `{ "error": "Validation failed", "details": [...] }` | Bad payload |
| `{ "error": "Cannot send a message to yourself" }` | Self-receiver |
| `{ "error": "Recipient user not found" }` | Receiver missing |
| `{ "error": "Failed to send message" }` | Database/unexpected failure |

Ack is optional: if no callback is provided, the server still emits the events / performs the save.

---

### Client → Server: `typing`
```javascript
socket.emit('typing', { receiverId });
```
**Server → recipient:** `typing` → `{ "senderId": "..." }`.
No ack. `receiverId` must be a non-empty string or the event is ignored.

---

### Client → Server: `stop_typing`
```javascript
socket.emit('stop_typing', { receiverId });
```
**Server → recipient:** `stop_typing` → `{ "senderId": "..." }`.
No ack. Same payload rule.

---

### Server → Client events summary

| Event | Payload | Trigger |
| :--- | :--- | :--- |
| `online_users` | `string[]` | Right after a successful connection |
| `user_status` | `{ userId, online }` | First tab opens / last tab closes |
| `receive_message` | `Message` | Someone sends you a message |
| `message_sent` | `Message` | Your own message was saved |
| `typing` | `{ senderId }` | Partner emits `typing` |
| `stop_typing` | `{ senderId }` | Partner emits `stop_typing` |
| `friend_request` | `Friendship` with `requester` | REST `POST /api/friends/request/:userId` |
| `friend_accepted` | `Friendship` with both users | REST `PATCH /api/friends/accept/:userId` |

---

### Disconnect / presence
When a socket disconnects (tab closed, network drop, logout):
1. Its ID is removed from `onlineUsers[userId]`.
2. If it was the last socket for that user, `user_status { userId, online: false }` is broadcast.

Logout disconnects matching sockets with `socket.disconnect(true)`, so the same presence update runs.

### Delivery semantics
* `send_message` is persisted **before** any emit; an offline recipient simply misses the live event and later reads it through `GET /api/messages/conversations` or `GET /api/messages/:userId`.
* `receive_message` goes to every socket in the recipient's room (all their tabs).
* `message_sent` goes only to the socket that sent the message.
* `friend_request` / `friend_accepted` are live notifications only; the friendship row is already persisted, so missed events are recoverable through the REST friends endpoints.
* The WebSocket message path does **not** require the two users to be friends.

---

## 2.9 Cross-channel side effects

| Origin | Direction | Effect |
| :--- | :--- | :--- |
| `POST /api/auth/logout` | HTTP → DB + WS | Inserts revoked hash; disconnects sockets with that `tokenHash` |
| `POST /api/friends/request/:userId` | HTTP → WS | Emits `friend_request` to target |
| `PATCH /api/friends/accept/:userId` | HTTP → WS | Emits `friend_accepted` to requester |
| Socket `send_message` | WS → DB + WS | Persists message; emits `receive_message` and `message_sent` |
| User/friend/conversation reads | DB → HTTP | Add live `online` from the socket presence map |
| User delete | HTTP → DB | Cascades listings, friendships, messages, preferences, saved rows, revoked tokens |
| Listing delete | HTTP → DB | Messages keep existing but `listingId` becomes `null` |

---

# Part 3: Architecture & Workflow

## 3.1 Process and network topology

One Node.js process, one `http.Server`, two protocols:

```text
                         ┌───────────────────────────────────────┐
                         │        Browser / Frontend / App       │
                         └───────────┬───────────────┬───────────┘
                                     │ HTTP REST     │ WebSocket
                                     ▼               ▼
                         ┌───────────────────────────────────────┐
                         │  Gateway (TLS, static media, proxy)   │
                         └───────────┬───────────────┬───────────┘
                                     │               │
                                     ▼               ▼
┌───────────────────────────────────────────────────────────────────────────────┐
│  src/server.js — http.Server on 0.0.0.0:3000                                  │
│  SIGTERM/SIGINT: io.close() → server.close() → exit                           │
│  ┌──────────────────────────────────┐   ┌──────────────────────────────────┐  │
│  │ src/app.js (Express 5)           │   │ src/sockets/index.js (Socket.io) │  │
│  │ 1. request metrics middleware    │   │ 1. io.use(): JWT verify          │  │
│  │ 2. cors() + json(100kb)          │   │ 2. SHA-256 hash + revoked check  │  │
│  │ 3. /api/health/*, /metrics       │   │ 3. live user + role lookup       │  │
│  │ 4. /media static + SVG fallback  │   │ 4. socket.tokenHash / socket.user│  │
│  │ 5. /api routers                  │   │ 5. join room(userId)             │  │
│  │ 6. 404 + global error handler    │   │ 6. onlineUsers Map<id, Set<sid>> │  │
│  └────────────────┬─────────────────┘   └────────────────┬─────────────────┘  │
└───────────────────┼──────────────────────────────────────┼────────────────────┘
                    │                                      │
                    ▼                                      ▼
        ┌───────────────────────────────────────────────────────┐
        │  Routes → Middlewares → Zod validation → Controllers  │
        │  • authenticate: verify → hash → revoke → live user   │
        │  • authorize('USER','ADMIN'): role gate               │
        │  • Zod .safeParse(): body/params/query                │
        └───────────────────────────┬───────────────────────────┘
                                    │
                                    ▼
        ┌───────────────────────────────────────────────────────┐
        │  src/prisma.js — singleton PrismaClient               │
        │  User ──┬── Listing                                   │
        │         ├── Friendship (Requester / Addressee)        │
        │         ├── Message (Sender / Receiver / Listing)     │
        │         ├── LivingPreferences (1:1)                   │
        │         ├── SavedRoommate (Saver / SavedUser)         │
        │         └── RevokedToken (hashed JWT)                 │
        └───────────────────────────┬───────────────────────────┘
                                    │
                                    ▼
                        ┌───────────────────────┐
                        │   PostgreSQL Database │
                        └───────────────────────┘
```

## 3.2 Repository layout

| Path | Responsibility |
| :--- | :--- |
| `src/server.js` | HTTP server, Socket.io attach, listen, graceful shutdown |
| `src/app.js` | Metrics middleware, CORS, JSON, health, `/metrics`, media, routers, 404/error |
| `src/config.js` | Environment-backed config |
| `src/prisma.js` | Shared `PrismaClient` |
| `src/metrics.js` | Prometheus registry and counters |
| `src/routes/*.js` | Paths + middleware wiring |
| `src/controllers/*.js` | Business logic and Prisma queries |
| `src/middlewares/auth.middleware.js` | JWT verify, revocation, live user/role |
| `src/middlewares/role.middleware.js` | `authorize(...roles)` |
| `src/middlewares/upload.middleware.js` | Multer avatar storage/limits |
| `src/validations/*.js` | Zod schemas |
| `src/sockets/index.js` | Socket auth, presence, chat/typing/friend events |
| `src/utils/token.js` | SHA-256 token hashing |
| `src/moderation/*` | Optional OpenAI moderation library — **not wired into any route** |
| `prisma/schema.prisma` | Data model |
| `prisma/migrations/*` | Committed SQL migrations |

## 3.3 REST request lifecycle

1. Request arrives at `src/app.js`.
2. Metrics middleware records method/route/status/duration (except `/metrics`).
3. `cors()` then `express.json({ limit: '100kb' })`.
4. Route match across health, media, `/metrics`, `/api/auth`, `/api/users`, `/api/listings`, `/api/friends`, `/api/messages`, and `/api/public/v1`.
5. Router middleware:
   * `authenticate`: `Bearer` extract → `jwt.verify` → SHA-256 → `RevokedToken` lookup → live user/role lookup → set `req.user`, `req.token`, `req.tokenExp`.
   * `authorize(...)`: compare the **live** role.
6. Controller runs Zod `safeParse`; validation failures return `400` with `details`.
7. Controller calls Prisma, shapes the response, sends JSON.
8. No match → `404`. Throw → global handler (`Multer` → `400`, otherwise `500`).

## 3.4 WebSocket lifecycle

1. `io.use` reads the token and rejects missing/invalid/revoked/deleted users.
2. Stores `socket.tokenHash` and `socket.user`.
3. On `connection`: joins room `userId`, updates `onlineUsers`, broadcasts the first-tab `online` status, sends `online_users`.
4. `send_message`: validate → self check → receiver check → optional listing check → Prisma create → emit `receive_message` / `message_sent` → optional ack.
5. `typing` / `stop_typing`: relay to the target's room.
6. `disconnect`: remove socket, broadcast `offline` on the last tab.

## 3.5 Authentication and revocation sequence

```text
Signup/Login
  Client ──POST /api/auth/login──▶ Backend
  Backend: bcrypt.compare → jwt.sign({ userId, role, jti }, exp)
  Backend ──200 { user, token }──▶ Client

Protected request
  Client ──Authorization: Bearer <token>──▶ Backend
  Backend: jwt.verify → SHA-256 → RevokedToken? → user/role?
  Backend ──200 data──▶ Client

Logout
  Client ──POST /api/auth/logout + token──▶ Backend
  Backend: upsert hash → delete expired hashes → disconnect matching sockets
  Backend ──204──▶ Client

Reuse after logout
  Client ──Bearer <revoked token>──▶ Backend
  Backend: hash found → 401 ──▶ Client
```

## 3.6 Data model

### `User`
`id` UUID, `email` unique, `name` unique, `password` bcrypt hash, `avatar` (default `/media/default-avatar.png`), `gender`, `role` (`USER` | `ADMIN`), `googleId` unique nullable, profile fields (`age`, `city`, `neighborhood`, `currentResidents`, `availableSpots`, `profession`, `bio`, `languages[]`, `interests[]`, `university`, `hasPlace`, `roomType`, `housingDescription`, `housingPhoto[]`, `rent`, `availableFrom`, `budget`, `minBudget`, `moveInDate`), `createdAt`, `updatedAt`.

Relations: listings, sent/received friendships, sent/received messages, `preferences` (1:1), `savedRoommates`/`savedBy`, `revokedTokens`.

### `LivingPreferences`
`userId` primary key, `cleanliness`, `sociability`, `atmosphere`, `updatedAt`; cascades with user.

### `SavedRoommate`
`id`, `saverId`, `savedUserId`, `createdAt`; unique `(saverId, savedUserId)`; index on `saverId`; both FKs cascade.

### `RevokedToken`
`id`, `tokenHash` unique, `userId`, `expiresAt`, `revokedAt`; index on `expiresAt`; cascades with user.

### `Listing`
`id`, `title`, `description?`, `price` (`Float`), `city`, `address`, `available` (default true), `ownerId`, timestamps; owner relation cascades.

### `Friendship`
`id`, `requesterId`, `addresseeId`, `status` (`PENDING` | `ACCEPTED`), timestamps; unique `(requesterId, addresseeId)`; both users cascade.

### `Message`
`id`, `content`, `read` (default false), `senderId`, `receiverId`, `listingId?`, `createdAt`; sender/receiver cascade; listing `SetNull`.

## 3.7 Configuration

| Variable | Default | Used for |
| :--- | :--- | :--- |
| `PORT` | `3000` | HTTP/Socket.io port |
| `DATABASE_URL` | required | PostgreSQL connection |
| `JWT_SECRET` | `change-me-in-production` | JWT signing |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `PUBLIC_ORIGIN` | `http://localhost:8080` | Google callback redirect target |
| `MEDIA_DIR` | `/app/media` | Avatar storage |
| `UPLOAD_MAX_MB` | `5` | Avatar size limit |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | empty | Google OAuth; `/api/auth/google` returns `503` if unset |
| `GOOGLE_CALLBACK_URL` | `http://localhost:8080/api/auth/google/callback` | OAuth redirect URI |
| `PUBLIC_API_KEYS` | empty | Comma-separated API keys for `/api/public/v1` |
| `PUBLIC_API_RATE_LIMIT_WINDOW_MS` | `60000` | Public API rate-limit window |
| `PUBLIC_API_RATE_LIMIT_MAX` | `60` | Public API requests per key per window |
| `AI_SERVICE_URL` | empty | AI recommendations service base URL |
| `AI_SERVICE_TIMEOUT_MS` | `5000` | AI recommendations request timeout |
| `OPENAI_API_KEY` | empty | Moderation library only (not wired) |

`AI_SERVICE_URL` is used by `GET /api/users/recommendations`; the backend calls
`POST <AI_SERVICE_URL>/recommendations` with the current user's UUID.

## 3.8 Migrations and deployment

Committed migrations:
1. `20261205224023_init`
2. `20261213042225_add_roommate_profile_and_revoked_tokens`

Create a migration after a schema change:
```bash
make dev
make migration name=<migration_name>
```
or:
```bash
cd backend
npx prisma migrate dev --name <migration_name>
npx prisma generate
```

Production and dev containers run `npx prisma migrate deploy` before `node src/server.js`; a failed migration stops the container. Every schema change must have a committed migration.

Deployment:
* Production: `docker compose up -d --build` (or `make up`). Rebuilding is required because `src/` and the Prisma client are baked into the image.
* Dev: `make dev`; backend `127.0.0.1:3001`, frontend `127.0.0.1:5173`.
* Postgres is not host-published in production (internal `data` network only).
* Avatars live in the `media_data` volume: writable by the backend, read-only in the gateway.

## 3.9 Present but not wired: moderation

`src/moderation/` contains a complete OpenAI moderation client (`moderateContent`, `ModerationUnavailableError`, `Decision`) with thresholds and a pinned model, but **no controller or socket calls it**. Without `OPENAI_API_KEY`, the server still starts; the library throws only if invoked.

## 3.10 Known limitations and behaviours

* **No refresh tokens.** Logout is server-side revocation; clients should discard the token on logout or any `401`.
* **No backend match score/ranking.** `GET /api/users` returns all profiles, newest first.
* **In-memory presence.** `onlineUsers` is per process; horizontal scaling needs a shared adapter (e.g. Redis).
* **Revocation cleanup only on logout.** A scheduled cleanup would bound table growth better.
* **Auth responses are raw rows.** Use `/api/users/me` for normalized nested `preferences`.
* **Public user endpoints never return email or `googleId`.**
* **`GET /api/messages/:userId` does not validate that the partner exists**; unknown UUIDs return `[]`.
* **`DELETE /api/users/:id/save` is unconditional**; it returns `204` even for a missing user.
* **Malformed or oversized JSON** currently returns the generic `500` because only Multer errors are special-cased.
* **Google OAuth has no `state` parameter** in the current implementation.
* **No pagination** is implemented for the authenticated listing/user/message endpoints; the public listing API supports `limit`/`offset` pagination and per-key rate limiting.

---

# Part 4: Points You Have Worked On

Counting **only** the modules implemented in the current codebase (Major = **2 pts**, Minor = **1 pt**):

| Rubric Module | Type | Points |
| :--- | :--- | :---: |
| **IV.1 Web** — Real-time features using WebSockets (`Socket.io` live chat & presence) | Major | **2** |
| **IV.1 Web** — User interaction (chat, roommate profiles, saved roommates, friends system) | Major | **2** |
| **IV.3 User Management** — Standard user management & auth (profile update, avatar + default fallback, friends + online status, token revocation/logout) | Major | **2** |
| **IV.3 User Management** — Advanced permissions system (User CRUD + `ADMIN` and `USER` roles) *(requires role-gated views on frontend)* | Major | **2** |
| **IV.1 Web** — Use an ORM for the database (`Prisma`) | Minor | **1** |
| **IV.3 User Management** — Remote authentication with OAuth 2.0 (`Google`) | Minor | **1** |
| **IV.1 Web** — Backend framework (`Express`) *(1 pt Minor on its own, or 2 pts Major once paired with your frontend framework)* | Minor / Major | **1 – 2** |

* **Total currently in this push:** **11 points** (or **12 points** when counted with your frontend framework).
* *(Adding back the **Public API** Major module you already built earlier brings your share to **13–14 points**, plus your teammate's **2 points** for notifications and favorite-list.)*
