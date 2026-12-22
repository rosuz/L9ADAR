# Backend architecture

## 1. Runtime

The backend is an Express API with Prisma, PostgreSQL, Socket.IO, JWT authentication, Multer uploads, Zod validation, Prometheus metrics, and an AI recommendation client.

The main entry points are:

- `src/app.js`: HTTP middleware, routes, media serving, health endpoints, and error handling.
- `src/server.js`: HTTP server startup.
- `src/prisma.js`: shared Prisma client.
- `src/config.js`: runtime environment configuration.
- `src/sockets/index.js`: Socket.IO authentication, presence, messages, and typing events.

## 2. Authentication

Authentication is password-based.

- `POST /api/auth/signup`
- `POST /api/auth/login`
- `POST /api/auth/logout`

Signup and login return a JWT. Logout revokes the token hash. Google OAuth has been removed.

The auth middleware verifies the bearer JWT and the live user. The role middleware allows route restrictions by `USER` or `ADMIN`.

### 2.1 Auth response shape

```js
function userWithoutPassword(user)
{
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatar: user.avatar,
    gender: user.gender,
    role: user.role,
    age: user.age,
    city: user.city,
    profession: user.profession,
    bio: user.bio,
    languages: user.languages,
    hasPlace: user.hasPlace,
    roomType: user.roomType,
    housingDescription: user.housingDescription,
    housingPhoto: user.housingPhoto,
    rent: user.rent,
    availableFrom: user.availableFrom,
    budget: user.budget,
    moveInDate: user.moveInDate,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
```

Line-by-line explanation:

1. `function userWithoutPassword(user)` defines a formatter for database user rows.
2. `return {` starts a new object instead of returning the Prisma row unchanged.
3. `id`, `email`, `name`, `avatar`, `gender`, and `role` preserve identity and account fields.
4. `age`, `city`, `profession`, and `bio` preserve public profile information.
5. `languages` preserves the language array.
6. `hasPlace`, `roomType`, `housingDescription`, and `housingPhoto` describe housing.
7. `rent` is the monthly rent for someone offering housing.
8. `availableFrom` is a nullable date.
9. `budget` is the monthly budget for someone looking for housing.
10. `moveInDate` is the desired move-in date.
11. `createdAt` and `updatedAt` expose record timestamps.
12. `password` is intentionally absent.
13. Removed fields `interests`, `university`, `googleId`, and `minBudget` are not copied.

## 3. User profiles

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

Profile responses use explicit Prisma select objects. Public/user projections do not expose passwords or removed fields.

The avatar field is nullable. An unset avatar is returned as `null`; the frontend renders the fallback icon. There is no backend default-avatar route or SVG fallback.

Housing photos support up to three files. Prisma stores `housingPhoto` as `String[]` with an empty-array default.

### 3.1 Profile projection

```js
const profileSelect = {
  gender: true,
  age: true,
  city: true,
  neighborhood: true,
  currentResidents: true,
  availableSpots: true,
  profession: true,
  bio: true,
  languages: true,
  hasPlace: true,
  roomType: true,
  housingDescription: true,
  housingPhoto: true,
  rent: true,
  availableFrom: true,
  budget: true,
  moveInDate: true,
  preferences: {
    select: {
      cleanliness: true,
      sociability: true,
      atmosphere: true,
      smoking: true,
      guests: true,
      pets: true,
    },
  },
};
```

Line-by-line explanation:

1. `const profileSelect` creates the reusable Prisma field selection.
2. `gender` through `bio` select basic profile fields.
3. `languages` selects the language array.
4. `hasPlace` identifies whether the user already has housing.
5. `roomType`, `housingDescription`, and `housingPhoto` describe the housing listing.
6. `rent` selects the monthly rent.
7. `availableFrom` selects the availability date.
8. `budget` selects the roommate-search budget.
9. `moveInDate` selects the planned move-in date.
10. `preferences` selects the related `LivingPreferences` record.
11. Only the six supported living-preference fields are selected.
12. `interests` and `university` are intentionally absent.
13. `password` is never included in this projection.

## 4. Rent and budget validation

```js
const updateUserSchema = z
  .object({
    rent: optionalInt(50, 5000),
    budget: optionalInt(50, 5000),
  })
  .refine(function (data) {
    return Object.keys(data).length > 0;
  }, {
    message: 'At least one field must be provided for update',
  });
```

This is the relevant part of the actual full Zod update object.

Line-by-line explanation:

1. `z.object({...})` defines the PATCH update body shape.
2. `rent: optionalInt(50, 5000)` validates rent as an integer from `50` through `5000`.
3. `budget: optionalInt(50, 5000)` validates budget as an integer from `50` through `5000`.
4. `optionalInt` first converts valid numeric strings to numbers.
5. Empty strings, `null`, and `undefined` become `null`.
6. `z.number().int().min(min).max(max)` rejects decimals and out-of-range values.
7. `.nullable().optional()` keeps nullable profile updates valid.
8. `.refine(...)` rejects an update body that contains no usable fields.
9. `Object.keys(data).length` counts the parsed fields supplied by the client.
10. Unknown fields are stripped by Zod before this validation runs.

### 4.1 `optionalInt` helper

```js
function optionalInt(min, max)
{
  return z.preprocess(
    function (value) {
      if (value === null || value === undefined) return null;
      if (typeof value === 'string' && value.trim() === '') return null;
      return Number(value);
    },
    z.number().int().min(min).max(max).nullable().optional(),
  );
}
```

Line-by-line explanation:

1. `function optionalInt(min, max)` creates one reusable Zod schema.
2. `z.preprocess` transforms input before normal Zod validation.
3. `value === null || value === undefined` converts missing values to `null`.
4. A string containing only whitespace becomes `null`.
5. `Number(value)` converts numeric strings such as `"3000"` into numbers.
6. `z.number()` requires a number after preprocessing.
7. `.int()` requires a whole number.
8. `.min(min)` applies the lower bound.
9. `.max(max)` applies the upper bound.
10. `.nullable()` permits `null` clearing a field.
11. `.optional()` permits the field to be omitted.

## 5. Friendships

Friend routes provide:

- `GET /api/friends`
- `GET /api/friends/requests`
- `GET /api/friends/requests/sent`
- `POST /api/friends/request/:userId`
- `PATCH /api/friends/accept/:userId`
- `DELETE /api/friends/:userId`

`GET /api/friends/requests/sent` is implemented and remains used by the frontend admin/message API module.

### 5.1 Friend projection

```js
const friendProfileSelect = {
  id: true,
  name: true,
  avatar: true,
  role: true,
  age: true,
  gender: true,
  city: true,
  profession: true,
  bio: true,
  languages: true,
  hasPlace: true,
  roomType: true,
  budget: true,
  moveInDate: true,
  rent: true,
  availableFrom: true,
  neighborhood: true,
  currentResidents: true,
  availableSpots: true,
  housingDescription: true,
  housingPhoto: true,
  preferences: {
    select: {
      cleanliness: true,
      sociability: true,
      atmosphere: true,
      smoking: true,
      guests: true,
      pets: true,
    },
  },
};
```

Line-by-line explanation:

1. `friendProfileSelect` defines the roommate-shaped friend response.
2. Identity fields include `id`, `name`, `avatar`, and `role`.
3. Profile fields include age, gender, city, profession, bio, and languages.
4. Housing fields include `hasPlace`, `roomType`, housing description, and photos.
5. `budget` and `moveInDate` describe someone looking for housing.
6. `rent` and `availableFrom` describe someone offering housing.
7. `neighborhood`, `currentResidents`, and `availableSpots` describe housing details.
8. Living preferences are selected through the one-to-one preference relation.
9. `interests` and `university` are intentionally absent.

## 6. Messages

Message routes provide:

- `GET /api/messages/conversations`
- `GET /api/messages/:userId`

Socket.IO also handles:

- `send_message`
- `typing`
- `stop_typing`
- Presence status
- Friend request and acceptance events

Online presence is derived from active Socket.IO connections.

## 7. Prisma

The active models are:

- `User`
- `LivingPreferences`
- `SavedRoommate`
- `RevokedToken`
- `Friendship`
- `Message`

The public API and its `Listing` model have been removed.

### 7.1 User profile fields

```prisma
model User {
  languages          String[]  @default([])
  hasPlace           Boolean   @default(false)
  roomType           String?
  housingDescription String?
  housingPhoto       String[]  @default([])
  rent               Int?
  availableFrom      DateTime? @db.Date
  budget             Int?
  moveInDate         DateTime? @db.Date
}
```

Line-by-line explanation:

1. `languages` is stored as a string array with an empty-array default.
2. `hasPlace` is a required boolean with a `false` default.
3. `roomType` is nullable text.
4. `housingDescription` is nullable text.
5. `housingPhoto` is a string array supporting up to three frontend-uploaded paths.
6. `rent` is nullable integer profile data constrained to `50–5000` by Zod on updates.
7. `availableFrom` is a nullable database date.
8. `budget` is nullable integer profile data constrained to `50–5000` by Zod on updates.
9. `moveInDate` is a nullable database date.
10. `interests` and `university` are no longer part of `User`.

## 8. Forward migrations

The owned backend has two migrations for removing unused profile fields:

```sql
ALTER TABLE "User" DROP COLUMN IF EXISTS "interests";
ALTER TABLE "User" DROP COLUMN IF EXISTS "university";
```

Line-by-line explanation:

1. `ALTER TABLE "User"` selects the user table.
2. `DROP COLUMN IF EXISTS "interests"` removes the interests array when present.
3. `DROP COLUMN IF EXISTS "university"` removes the university text column when present.
4. `IF EXISTS` makes redeployment safe if the migration is repeated in an already-updated database.

The AI service is excluded from owned backend changes. It may need a coordinated update before database migration deployment because it previously read these fields.

## 9. Configuration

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

Line-by-line explanation:

1. `PORT` controls the HTTP server port and defaults to `3000`.
2. `MEDIA_DIR` controls the uploaded-file directory and defaults to `/app/media`.
3. `UPLOAD_MAX_MB` controls one uploaded file's size limit and defaults to `5` MB.
4. `JWT_SECRET` signs and verifies JWTs.
5. `JWT_EXPIRES_IN` controls JWT lifetime and defaults to `7d`.
6. `AI_SERVICE_URL` stores the recommendation service base URL.
7. `AI_SERVICE_TIMEOUT_MS` stores the recommendation request timeout.

## 10. Media uploads

Multer accepts JPEG, PNG, WEBP, and GIF files.

- Avatar field: `avatar`, one file
- Housing field: `housingPhoto`, up to three files

Uploads are stored under `MEDIA_DIR/avatars` and `MEDIA_DIR/housing` and served by `/media`.

## 11. Removed areas

The following no longer exist in owned runtime backend code:

- Google OAuth routes and handlers
- Public API routes, API-key middleware, and public rate limiter
- `minBudget`
- `googleId`
- `interests`
- `university`
- Listing model and relation
- Default-avatar route and SVG fallback

## 12. Frontend contract

The frontend should use:

- Bearer JWT authentication
- `/api/users/me` for the signed-in profile
- `/api/users/me/avatar` for avatar upload
- `/api/users/me/housing-photo` for housing-photo upload
- `/api/friends/requests/sent` for outgoing pending requests
- Socket.IO for presence and realtime events
- `null` avatar values with its own UI fallback
- Rent values from `50` through `5000`
- Budget values from `50` through `5000`
