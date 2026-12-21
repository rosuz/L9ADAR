# Backend architecture

## Runtime

The backend is an Express API with Prisma, PostgreSQL, Socket.IO, JWT authentication, Multer uploads, Zod validation, Prometheus metrics, and an AI recommendation client.

The main entry points are:

- `src/app.js`: HTTP middleware, routes, media serving, health endpoints, and error handling.
- `src/server.js`: HTTP server startup.
- `src/prisma.js`: shared Prisma client.
- `src/config.js`: runtime environment configuration.
- `src/sockets/index.js`: Socket.IO authentication, presence, messages, and typing events.

## Authentication

Authentication is password-based.

- `POST /api/auth/signup`
- `POST /api/auth/login`
- `POST /api/auth/logout`

Signup and login return a JWT. Logout revokes the token hash. Google OAuth has been removed.

The auth middleware verifies the bearer JWT and the live user. The role middleware allows route restrictions by `USER` or `ADMIN`.

## User profiles

The user routes provide profile reads and updates, admin operations, avatar and housing-photo uploads, and saved-roommate operations.

Main routes:

- `GET /api/users/me`
- `PATCH /api/users/me`
- `POST /api/users/me/avatar`
- `POST /api/users/me/housing-photo`
- `GET /api/users/saved`
- `POST /api/users/:id/save`
- `DELETE /api/users/:id/save`
- `GET /api/users/recommendations`
- `GET /api/users`
- `POST /api/users`
- `GET /api/users/:id`
- `PATCH /api/users/:id`
- `DELETE /api/users/:id`
- `PATCH /api/users/:id/role`

Profile responses use explicit Prisma select objects. Public/user projections do not expose passwords or email where privacy requires it.

The avatar field is nullable. An unset avatar is returned as `null`; the frontend renders the fallback icon. There is no backend default-avatar route or SVG fallback.

Housing photos support up to three files. Prisma stores `housingPhoto` as `String[]` with an empty-array default.

Removed profile fields:

- `googleId`
- `minBudget`
- Default avatar sentinel

## Friendships

Friend routes provide:

- `GET /api/friends`
- `GET /api/friends/requests`
- `GET /api/friends/requests/sent`
- `POST /api/friends/request/:userId`
- `PATCH /api/friends/accept/:userId`
- `DELETE /api/friends/:userId`

`GET /api/friends/requests/sent` is implemented and remains used by the frontend admin/message API module.

Friend operations update friendship records and emit realtime events where appropriate.

## Messages

Message routes provide:

- `GET /api/messages/conversations`
- `GET /api/messages/:userId`

Socket.IO also handles:

- `send_message`
- `typing`
- `stop_typing`
- Presence status
- Friend request and acceptance events

Online presence is derived from the active Socket.IO connections.

## Prisma

The active models are:

- `User`
- `LivingPreferences`
- `SavedRoommate`
- `RevokedToken`
- `Friendship`
- `Message`

The public API and its `Listing` model have been removed. Listing-related tables/models are not used by owned runtime backend code.

User profile fields include identity, roommate preferences, housing details, budget, and move-in date. Privacy-safe select objects control which fields are returned.

## Configuration

```js
const config = {
  port: Number(process.env.PORT || 3000),
  mediaDir: process.env.MEDIA_DIR || '/app/media',
  uploadMaxMb: Number(process.env.UPLOAD_MAX_MB || 5),
  jwtSecret: process.env.JWT_SECRET || 'change-me-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  aiServiceUrl: process.env.AI_SERVICE_URL ?? '',
  aiServiceTimeoutMs: Number(process.env.AI_SERVICE_TIMEOUT_MS || 5000),
};
```

## Media uploads

Multer accepts JPEG, PNG, WEBP, and GIF files.

- Avatar field: `avatar`, one file
- Housing field: `housingPhoto`, up to three files

Uploads are stored under `MEDIA_DIR/avatars` and `MEDIA_DIR/housing` and served by `/media`.

## Removed areas

The following no longer exist in owned runtime backend code:

- Google OAuth routes and handlers
- Public API routes, API-key middleware, and public rate limiter
- `minBudget`
- `googleId`
- Default-avatar route and SVG fallback
- `Listing` Prisma model and relation

## Frontend contract

The frontend should use:

- Bearer JWT authentication
- `/api/users/me` for the signed-in profile
- `/api/users/me/avatar` for avatar upload
- `/api/users/me/housing-photo` for housing-photo upload
- `/api/friends/requests/sent` for outgoing pending requests
- Socket.IO for presence and realtime events
- `null` avatar values with its own UI fallback
