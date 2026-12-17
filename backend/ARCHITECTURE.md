# L9aDar Backend Architecture

This document explains the backend architecture, file responsibilities, runtime workflows,
data relationships, and critical engineering rules.

Paths are relative to `backend/`.

---

## 1. System purpose

The backend is a Node.js application that provides:

- password and Google-based authentication;
- protected roommate profiles;
- living-preference validation;
- roommate profile search and saved profiles;
- optional housing listings attached to user profiles;
- friendship requests;
- direct messages over HTTP and Socket.IO;
- avatar uploads;
- PostgreSQL persistence through Prisma.

The backend is both:

1. an HTTP server for REST requests; and
2. a Socket.IO server for presence and realtime messaging.

Both protocols share the same Node HTTP server and port.

---

## 2. High-level architecture

```text
Client
  |
  | HTTP / JSON / multipart
  | Socket.IO
  v
Express application
  |
  +-- global middleware
  |     +-- CORS
  |     +-- JSON body parser
  |     +-- authentication
  |     +-- authorization
  |     +-- upload handling
  |
  +-- routes
  |     +-- auth
  |     +-- users
  |     +-- listings
  |     +-- friends
  |     +-- messages
  |
  +-- controllers
  |     +-- validate input
  |     +-- enforce business rules
  |     +-- call Prisma
  |     +-- format responses
  |
  +-- Socket.IO handlers
  |     +-- authenticate handshake
  |     +-- track presence
  |     +-- send messages
  |     +-- emit realtime events
  |
  v
Prisma Client
  |
  v
PostgreSQL
```

The application follows a simple request flow:

```text
request
  -> route matching
  -> middleware
  -> validation
  -> controller
  -> Prisma query
  -> response or realtime event
```

The controller layer is intentionally responsible for orchestration. Database access is
centralized through the singleton Prisma client, while schemas own input validation.

---

## 3. Backend file map

### Application bootstrap

| File | Responsibility |
|---|---|
| `src/server.js` | Creates the Express app, attaches Socket.IO, starts the HTTP server, and handles shutdown signals. |
| `src/app.js` | Builds the Express application, registers middleware, health routes, API routers, static media, 404 handling, and global errors. |
| `src/config.js` | Reads runtime configuration from environment variables and supplies defaults. |
| `src/prisma.js` | Creates and exports the single `PrismaClient` instance. |
| `src/utils/token.js` | Hashes raw JWTs before they are stored for revocation checks. |

### Middleware

| File | Responsibility |
|---|---|
| `src/middlewares/auth.middleware.js` | Verifies JWT signatures, checks token revocation, loads the current user, and sets `req.user`. |
| `src/middlewares/role.middleware.js` | Restricts routes to allowed roles such as `USER` and `ADMIN`. |
| `src/middlewares/upload.middleware.js` | Creates the media directory and validates avatar uploads with Multer. |

### Routes

| File | Responsibility |
|---|---|
| `src/routes/auth.routes.js` | Public signup, login, logout, and Google OAuth routes. |
| `src/routes/user.routes.js` | Protected profile, avatar, user administration, and saved-roommate routes. |
| `src/routes/listing.routes.js` | Public listing reads and protected listing mutations. |
| `src/routes/friend.routes.js` | Protected friendship and friend-request routes. |
| `src/routes/message.routes.js` | Protected conversation and message-history routes. |

### Validation

| File | Responsibility |
|---|---|
| `src/validations/auth.validation.js` | Validates signup and login bodies. |
| `src/validations/user.validation.js` | Validates user updates, role updates, UUIDs, budgets, dates, and living preferences. |
| `src/validations/listing.validation.js` | Validates listing IDs and listing create/update bodies. |
| `src/validations/friend.validation.js` | Validates friend user IDs. |
| `src/validations/message.validation.js` | Validates message recipients, content, and optional listing references. |

### Controllers

| File | Responsibility |
|---|---|
| `src/controllers/auth.controller.js` | Password authentication, JWT creation, logout revocation, and Google account linking. |
| `src/controllers/user.controller.js` | User profiles, profile updates, avatar responses, saved roommate profiles, and admin user operations. |
| `src/controllers/listing.controller.js` | Listing browse/create/update/delete operations and ownership checks. |
| `src/controllers/friend.controller.js` | Friend requests, acceptance, listing friends, and removal. |
| `src/controllers/message.controller.js` | Conversation summaries and message history. |

### Realtime

| File | Responsibility |
|---|---|
| `src/sockets/index.js` | Socket authentication, online presence, message creation/delivery, typing events, and socket cleanup. |

### Project and database definition

| File or directory | Responsibility |
|---|---|
| `package.json` | Defines the backend entry point and runtime dependencies such as Express, Prisma, Zod, JWT, bcrypt, Multer, and Socket.IO. |
| `prisma/schema.prisma` | Defines the PostgreSQL datasource, generated Prisma client, enums, models, relations, constraints, and delete behavior. |
| `prisma/migrations/` | Stores ordered SQL history for schema changes. Migrations are part of the application source and must be committed. |

---

## 4. Startup and shutdown workflow

`src/server.js` performs startup in this order:

1. imports `createApp`;
2. creates the Express application;
3. creates a Node HTTP server from the Express application;
4. attaches Socket.IO to that HTTP server;
5. listens on `0.0.0.0` and the configured port;
6. registers `SIGTERM` and `SIGINT` handlers.

Shutdown closes Socket.IO first and then closes the HTTP server. This prevents new
connections while existing connections are being drained.

The server itself does not create database tables. Prisma migrations are separate database
operations and must be applied before code that depends on a changed schema is used.

Important migration commands:

```bash
npx prisma migrate status
npx prisma migrate deploy
```

Development migration creation/application is exposed by the repository Makefile:

```bash
make migration name=<migration_name>
```

After a schema change, the expected order is:

```text
edit schema
  -> create migration
  -> apply migration
  -> regenerate Prisma client if needed
  -> validate schema
  -> run backend checks
```

---

## 5. Express application workflow

`src/app.js` registers middleware in an order that matters:

1. request timing hook;
2. CORS;
3. JSON parsing with a 100 KB limit;
4. public health routes;
5. public media handling;
6. API routers;
7. JSON 404 fallback;
8. global error handler.

Router ordering is also important:

- `/api/users/me` must be registered before `/api/users/:id`;
- `/api/users/saved` must be registered before `/api/users/:id`;
- `/api/messages/conversations` must be registered before `/api/messages/:userId`;
- `/api/listings/me` must be registered before `/api/listings/:id`.

The final error handler converts known Multer errors to HTTP 400 responses. Other errors
are logged server-side and returned as a generic HTTP 500 response.

Controllers use `try/catch` and call `next(error)` for unexpected failures. This keeps
database and external-service errors out of the response body.

---

## 6. Authentication and authorization

### Signup

1. `POST /api/auth/signup` validates email, name, and password.
2. The controller checks for an existing email or name.
3. The password is hashed with bcrypt.
4. A `User` row is created.
5. A signed JWT is returned.

The password hash is never returned to the client.

### Login

1. The body is validated.
2. The user is found by normalized email.
3. bcrypt compares the submitted password with the stored hash.
4. A JWT containing `userId`, `role`, `iat`, `exp`, and `jti` is returned.

JWT payloads are readable by clients. They are not encrypted. The signature prevents
tampering.

### Protected HTTP request

`auth.middleware.js`:

1. reads `Authorization: Bearer <token>`;
2. verifies the JWT signature and expiry;
3. hashes the raw token;
4. checks `RevokedToken`;
5. loads the current user and role;
6. assigns `req.user` and continues.

The database lookup means deleting a user invalidates that user's token immediately.

### Logout

Logout hashes the current token and stores only that hash in `RevokedToken`. Every future
HTTP request and Socket.IO handshake rejects the token.

### Role authorization

`authorize('ADMIN')` and `authorize('USER', 'ADMIN')` are route middleware. Ownership checks
remain in controllers because ownership depends on the target record.

Authorization must always be enforced from the live database role, not only from the JWT
role claim.

---

## 7. Validation and input boundaries

Zod schemas are applied before controllers perform database mutations.

Validation responsibilities:

- normalize email casing and whitespace;
- coerce numeric profile values and listing prices;
- convert empty nullable form values to `null`;
- validate UUID route parameters;
- reject empty update bodies;
- enforce budget relationships;
- restrict living preferences to the exact allowed labels;
- strip unknown input fields before Prisma receives the data.

### Living preferences

The current preference values are labels, not arrays of choices. Each field stores one value:

```text
cleanliness
sociability
atmosphere
smoking
guests
pets
```

Each value is validated with `z.enum(...)`. `budget` is independent and remains optional.

### Budget invariant

`minBudget` cannot be greater than `budget`. The controller checks both:

- values sent in the current request; and
- values already stored in PostgreSQL.

This prevents a two-request update from bypassing the invariant.

### Mass-assignment boundary

Controllers should pass only parsed Zod data to Prisma. Client-controlled fields such as
`role`, `ownerId`, `online`, `saved`, and database relations must not be accepted through
uncontrolled object copying.

---

## 8. User profile workflow

The profile controller has two response shapes:

- private user data for the current user and authorized admin operations;
- public user data for roommate browsing.

Public responses do not expose email or password information.

Profile updates use a nested preference upsert:

```text
PATCH /api/users/me
  -> validate body
  -> separate scalar user fields from preferences
  -> validate budget range
  -> hash password if changed
  -> update User
  -> upsert LivingPreferences when supplied
  -> return the normalized profile
```

The `LivingPreferences` relation is structurally optional in `User`, but the preference
columns themselves are required when a row exists. If the product requires every user to
have preferences immediately after signup, signup or onboarding must create that row
transactionally.

---

## 9. Listings and saved roommate profiles

### Listings

`Listing` belongs to one `User` through `ownerId`.

The listing controller supports:

- public browse;
- public lookup by UUID;
- authenticated user's own listings;
- create;
- update by owner or admin;
- delete by owner or admin.

Listings can also be included in user profile responses. A listing may be attached to a
message through `Message.listingId`.

Deleting a user cascades to that user's listings. Deleting a listing sets an attached
message's `listingId` to `null`.

### Saved roommate profiles

`SavedRoommate` stores a pair:

```text
saverId
savedUserId
```

The composite unique constraint makes save operations idempotent. Saving a profile is not
the same as saving a listing; there is no saved-listing model in the current schema.

---

## 10. Friendship workflow

Friendship routes require authentication and an allowed user role.

### Send request

```text
validate target UUID
  -> reject self-request
  -> confirm target user exists
  -> check both request directions
  -> create PENDING friendship
  -> emit friend_request to target room
```

### Accept request

Only the addressee can accept the request identified by the requester ID. The status
changes from `PENDING` to `ACCEPTED`, then a `friend_accepted` event is emitted.

### Remove

The current user may delete a friendship or pending request in either direction.

The composite uniqueness rule prevents duplicate requests in the same direction. The
controller's reverse-direction lookup prevents duplicate relationships in normal flow.

---

## 11. Messaging and Socket.IO workflow

### Socket handshake

The client sends a token in either:

- `socket.handshake.auth.token`; or
- `Authorization: Bearer ...`.

Socket authentication repeats the important HTTP checks:

1. verify JWT;
2. hash token;
3. reject revoked tokens;
4. confirm the user still exists;
5. attach `socket.user` and `socket.tokenHash`.

### Presence

Presence is held in memory:

```text
Map<userId, Set<socketId>>
```

Multiple browser tabs are supported because one user can have several socket IDs. A user
becomes offline only after the last socket disconnects.

### Sending a message

```text
send_message payload
  -> validate receiver, content, optional listingId
  -> reject sending to self
  -> confirm receiver exists
  -> verify optional listing
  -> create Message
  -> emit receive_message to receiver room
  -> emit message_sent to sender
  -> call client acknowledgement
```

Invalid payloads and database failures are returned through the Socket.IO acknowledgement
callback rather than an HTTP response.

### Message history

HTTP message routes provide:

- conversation summaries;
- messages exchanged with one user.

Opening a conversation marks unread incoming messages as read before returning history.

---

## 12. Avatar upload workflow

`POST /api/users/me/avatar` uses Multer with:

- field name `avatar`;
- JPEG, PNG, WEBP, and GIF MIME types;
- a configurable size limit;
- a generated filename containing the user ID and timestamp.

The database stores a media URL such as:

```text
/media/avatar-<user-id>-<timestamp>.png
```

The upload directory is created before Multer writes the file. The database update happens
after the file has been accepted.

Critical consideration: MIME type checks alone do not prove that file bytes are a valid
image. Production hardening should inspect file signatures and consider cleanup if the
database update fails after the file is written.

---

## 13. Database architecture

### User

Stores credentials, role, identity, roommate profile fields, and relations to all other
features.

Important nullable profile fields:

- `age`
- `city`
- `profession`
- `bio`
- `university`
- `budget`
- `minBudget`
- `moveInDate`

`budget` is intentionally optional.

### LivingPreferences

One preference row belongs to one user through `userId`, which is both primary key and
foreign key. The six preference columns are required.

### SavedRoommate

Many-to-many self-relation between users using `saverId` and `savedUserId`.

### RevokedToken

Stores token hashes and expiry dates. The raw JWT is never stored.

### Listing

One user owns many listings. Messages may reference a listing optionally.

### Friendship

Two user foreign keys point to the same `User` table, so named Prisma relations are
required: `Requester` and `Addressee`.

### Message

Two user foreign keys represent sender and receiver. `listingId` is nullable and uses
`SetNull` when the referenced listing is deleted.

---

## 14. Database migration rules

Schema changes must be delivered as migrations, not by editing the database manually.

Safe migration workflow:

1. edit `prisma/schema.prisma`;
2. inspect existing data;
3. write or generate a migration;
4. backfill existing rows when adding required columns;
5. add `NOT NULL` constraints only after backfill;
6. apply the migration;
7. regenerate Prisma Client;
8. run schema and application checks.

The migration that makes all living-preference fields required also adds:

```text
smoking
guests
pets
```

and backfills missing preference values before applying `NOT NULL`.

Never apply a migration that adds required fields without deciding how existing rows will be
populated. A migration can be syntactically valid and still destroy deployability if old
data is not handled.

---

## 15. Route ownership map

The route layer decides which middleware runs before a controller. The controller then
performs resource-specific validation and ownership checks.

| Prefix | Public operations | Protected operations | Main owner |
|---|---|---|---|
| `/api/auth` | signup, login, Google OAuth callback | logout | `auth.controller.js` |
| `/api/users` | none | profiles, avatar, saves, admin user operations | `user.controller.js` |
| `/api/listings` | browse and read listings | create, update, delete, own-listing read | `listing.controller.js` |
| `/api/friends` | none | list, request, accept, remove | `friend.controller.js` |
| `/api/messages` | none | conversations and message history | `message.controller.js` |

The Socket.IO layer is not a replacement for route authorization. It has its own handshake
authentication because a socket does not pass through Express route middleware.

---

## 16. Mutation and transaction boundaries

Most mutations currently use one Prisma operation and therefore rely on PostgreSQL's
atomic operation for that write.

Important multi-step workflows:

### Profile update

The user update and nested preference upsert are sent as one Prisma nested write. This
keeps scalar profile data and preferences in the same database mutation.

### Friend request

The controller checks for an existing relationship before creating one. The database
unique constraint remains the final protection against races. A concurrent duplicate
request is mapped from `P2002` to `409`.

### Save profile

Saving uses `upsert`, so repeating the same save is safe. Unsave uses `deleteMany`, so
repeating the same unsave is also safe.

### Logout

Token revocation is persisted before the response is returned. Expired-token cleanup is
best effort and must not determine whether logout succeeds.

### Message delivery

The message is persisted before Socket.IO events are emitted. If delivery fails after the
database write, the message still exists and can be recovered through message history.

If a future workflow changes multiple independent records, use `prisma.$transaction`
instead of relying on separate sequential queries.

---

## 17. Data lifecycle and deletion behavior

Deleting a user cascades to:

- listings owned by the user;
- friendships;
- sent and received messages;
- living preferences;
- saved-roommate rows;
- revoked-token rows.

Deleting a listing does not delete messages. It sets `Message.listingId` to `null`.

Deleting a saved profile removes only the relationship between the saver and saved user;
it does not delete either user.

These rules are defined in Prisma relations and must be considered before changing
`onDelete` behavior. Cascade changes can permanently remove large parts of a user's data.

---

## 18. Critical invariants

The following invariants must remain true:

1. A user can never save their own profile.
2. A user can never send a message to themselves.
3. `minBudget` cannot exceed `budget` when both values exist.
4. Only the listing owner or an admin can update or delete a listing.
5. Only the request addressee can accept a friend request.
6. A revoked JWT cannot authenticate HTTP or Socket.IO.
7. Public user responses do not expose email, password, or Google account identifiers.
8. A message recipient must exist before a message is created.
9. A listing reference on a message must either point to an existing listing or become `null`.
10. Living preference values must match the backend enums exactly.
11. UUID route parameters must be validated before database queries.
12. Unknown request fields must not become Prisma update fields.

---

## 19. Error and failure model

Expected failures should be converted into clear status codes:

| Failure | Response |
|---|---|
| Missing/invalid token | `401` |
| Wrong role or ownership | `403` |
| Invalid body or UUID | `400` |
| Missing record | `404` |
| Unique conflict | `409` |
| Database unavailable | `503` readiness response |
| Unexpected error | `500` generic response |

Known Prisma errors currently mapped include:

- `P2002`: unique constraint conflict;
- `P2025`: required record was not found during mutation.

Error responses must not expose password hashes, JWTs, database connection strings, or
stack traces.

---

## 20. Critical security rules

1. `JWT_SECRET` must be a strong production secret. The development fallback must never be
   accepted in production.
2. The JWT payload is not private. Do not place passwords or sensitive profile information
   in it.
3. Store only token hashes in `RevokedToken`.
4. Keep password hashing and comparison inside the authentication controller.
5. Use Prisma `select` for public responses so private fields are not accidentally exposed.
6. Enforce ownership in the controller, not only in the frontend.
7. Validate UUIDs and all client-provided content before database queries.
8. Keep database errors behind the generic error response.
9. Socket authentication must enforce the same revocation rules as HTTP authentication.
10. The in-memory presence map is process-local and is not sufficient for multiple backend
    instances without a shared Socket.IO adapter.
11. OAuth tokens must not be logged.
12. If CORS is restricted later, update HTTP and Socket.IO CORS policies together.

---

## 21. Current consistency requirements

The following parts must stay synchronized:

### Preference labels

The exact labels in the frontend select options must match the `z.enum(...)` values in
`src/validations/user.validation.js`.

### Prisma schema and migration

Every schema change must have a committed migration. A changed Prisma schema with an
unapplied database migration can make profile queries fail at runtime.

### Route order and frontend paths

Special paths such as `/me`, `/saved`, `/conversations`, and `/listings/me` must remain
before dynamic `/:id` routes.

### HTTP and Socket.IO authentication

Both transports must check signature, expiry, revocation, and user existence.

### Public and private response shapes

Changing `profileSelect`, `userSelect`, or response decorators can expose fields to public
roommate listings. Review privacy impact whenever a selection changes.

---

## 22. Refactoring conventions

The backend uses explicit control flow for complex logic:

- use named intermediate variables;
- use `if/else` for multi-step decisions;
- avoid hiding security decisions inside nested expressions;
- keep validation and authorization visibly close to the operation they protect;
- use simple functions with one responsibility;
- keep object composition explicit when it affects response privacy.

Compact JavaScript features are acceptable when they improve clarity. The goal is not to
imitate another language mechanically; the goal is for authentication, ownership, database
mutations, and failure paths to be obvious during review.

### Current implementation update

The latest backend refactor applies these conventions in the following files:

#### `src/controllers/user.controller.js`

- user selection objects are composed explicitly;
- profile preference normalization is handled by named helper functions;
- budget fallback decisions use explicit assignments and `if` blocks;
- update payloads separate scalar user data from nested preferences;
- preference upserts are added to the update payload only when supplied;
- saved-profile state is built explicitly instead of through a conditional expression.

#### `src/controllers/auth.controller.js`

- token creation is a named function;
- public authentication responses are built by `userWithoutPassword()`;
- logout token-expiration fallback is explicit;
- Google avatar selection is handled by `getGoogleAvatar()`.

#### `src/controllers/friend.controller.js`

- friend direction selection uses an explicit branch;
- duplicate-request messages are selected with an explicit branch;
- friend response objects are built without hidden response decoration.

#### `src/controllers/message.controller.js`

- conversation partner selection uses an explicit branch;
- unread counts are calculated before the conversation object is created;
- online user response data is built in a named intermediate object.

#### `src/sockets/index.js`

- handshake token extraction checks each source explicitly;
- event payload fields are assigned to named variables;
- empty typing payloads return safely instead of throwing;
- socket user identity is read directly from the authenticated socket context.

#### `src/app.js`

- route-label fallback logic checks the request route explicitly.

These changes are structural only. They preserve the existing routes, response contracts,
database operations, authentication rules, and Socket.IO event names.

---

## 23. Verification checklist

Before merging backend changes:

```bash
for file in $(find src -type f -name '*.js' -print); do
  node --check "$file" || exit 1
done

DATABASE_URL='<connection-string>' npx prisma validate --schema prisma/schema.prisma
npx prisma format --schema prisma/schema.prisma --check
npx prisma migrate status
```

Also verify manually:

- live health responds;
- readiness reflects PostgreSQL availability;
- missing tokens return `401`;
- invalid UUIDs return `400`;
- public responses do not contain passwords or private email fields;
- owner/admin checks reject unauthorized mutations;
- logout rejects the revoked token;
- socket connections reject revoked tokens;
- preference labels are accepted only when they match the allowed enums;
- migrations are applied before schema-dependent endpoints are exercised.

---

## 24. Practical mental model

When adding a backend feature, follow this sequence:

```text
data model
  -> migration
  -> validation schema
  -> controller/service logic
  -> route or socket event
  -> authorization rule
  -> response/event shape
  -> verification
```

If a feature touches users, ask:

- Is the data public or private?
- Who owns it?
- Can it be deleted or cascaded?
- Does it need a migration?
- Can a repeated request be safely retried?
- Does it need HTTP, Socket.IO, or both?
- What happens if PostgreSQL is unavailable halfway through the workflow?

Those questions are the core architecture of the backend.

---

## 25. Beginner starting point

If you are new to the project, read the backend in this order:

1. `package.json` — learn the runtime and installed libraries.
2. `src/server.js` — see how the process starts.
3. `src/app.js` — see middleware and route registration.
4. `src/routes/` — see the public HTTP surface.
5. `src/middlewares/auth.middleware.js` — understand protected requests.
6. `src/validations/` — understand accepted input.
7. `src/controllers/` — understand business workflows.
8. `src/prisma.js` and `prisma/schema.prisma` — understand persistence.
9. `src/sockets/index.js` — understand realtime behavior.
10. `prisma/migrations/` — understand how the database reached its current shape.

Do not begin by reading every controller line by line. First understand the direction of
data:

```text
client input
  -> Express request
  -> route middleware
  -> Zod parsed data
  -> controller business rule
  -> Prisma operation
  -> normalized response
```

---

## 26. Runtime and module theory

### Node.js

Node.js runs JavaScript outside the browser. It provides:

- the HTTP server;
- filesystem access for media;
- environment variables through `process.env`;
- cryptography through the `crypto` module;
- the event loop for asynchronous work.

The backend is not compiled from TypeScript. The files are CommonJS JavaScript files
executed directly by Node.

### CommonJS modules

A module imports another module with `require`:

```js
const prisma = require('../prisma');
```

A module exposes values with `module.exports`:

```js
module.exports = {
  getMe,
  updateMe,
};
```

Each file has its own scope. A variable declared in one file is not automatically available
in another file; it must be exported and required.

### Import-time behavior

`require()` executes a module the first time it is loaded and caches its exports. This is
why `src/prisma.js` creates one shared Prisma client and why route files can import one
controller object.

Avoid expensive or irreversible work at module load time. The upload middleware is a
known exception because it creates the media directory before accepting uploads.

### Async functions

An `async` function always returns a Promise:

```js
async function loadUser()
{
  const user = await prisma.user.findUnique(...);
  return user;
}
```

`await` pauses only the current async function. It does not block the entire Node process.
Other requests can continue while PostgreSQL or another service is responding.

---

## 27. JavaScript syntax used by this backend

### Variables

Use `const` when a variable will not be reassigned and `let` when it will:

```js
const userId = req.user.userId;
let tokenExp = req.tokenExp;

if (tokenExp === null || tokenExp === undefined)
{
  tokenExp = defaultExpiration;
}
```

`const` prevents rebinding, not mutation of an object. Keep request data immutable where
possible and create a separate update object before adding database-specific fields.

### Objects

An object stores named values:

```js
const profile = {
  city: 'Rabat',
  budget: 3000,
};
```

Prisma query objects use this same syntax:

```js
await prisma.user.findUnique({
  where: { id: userId },
  select: { id: true, name: true },
});
```

### Explicit control flow

For security and business rules, explicit branches are preferred:

```js
let allowed = false;

if (user.role === 'ADMIN')
{
  allowed = true;
}

if (!allowed)
{
  return res.status(403).json({ error: 'Forbidden' });
}
```

Short expressions are fine for simple values, but a multi-step authorization or mutation
should be readable as a sequence of named decisions.

### Arrays and loops

`map` creates a new array:

```js
const ids = rows.map((row) => row.id);
```

`filter` keeps matching elements:

```js
const active = rows.filter((row) => row.active);
```

Use a normal `for` loop when the operation has several statements, side effects, or
multiple branches. The project uses `Map` and `Set` for efficient identity lookups.

### Errors

Throwing inside an async function rejects its Promise:

```js
throw new Error('Unable to continue');
```

Controllers catch unexpected failures and call `next(error)`. Expected validation and
authorization failures should return a deliberate HTTP response instead of throwing.

---

## 28. Express theory

Express is a request pipeline. A request moves through functions in registration order.

Each middleware receives:

```js
(req, res, next)
```

- `req` contains input and request state;
- `res` creates the response;
- `next()` continues;
- `next(error)` jumps to the global error handler.

Example route flow:

```js
router.patch(
  '/me',
  authenticate,
  updateMe,
);
```

The function order means:

```text
request
  -> authenticate
  -> updateMe
```

A middleware that sends a response must return or stop execution:

```js
if (!user)
{
  return res.status(404).json({ error: 'User not found' });
}
```

Without `return`, the function may continue and attempt to send a second response.

Routers group related paths. The application mounts them with prefixes:

```js
app.use('/api/users', userRoutes);
```

The route file owns path and middleware composition. The controller owns the operation.

---

## 29. Zod theory

Zod is the input boundary between untrusted client data and trusted controller logic.

The controller passes the complete request shape:

```js
const parsed = updateUserSchema.safeParse({
  body: req.body,
});
```

There are two possible results:

```js
if (!parsed.success)
{
  return res.status(400).json({
    error: 'Validation failed',
    details: parsed.error.issues,
  });
}

const body = parsed.data.body;
```

After `parsed.success` is true, `parsed.data` contains normalized data:

- trimmed strings;
- lowercased email;
- coerced numbers;
- converted nullable values;
- stripped unknown fields.

Validation is not authorization. A valid UUID does not prove that the current user owns
the referenced record. The controller must still perform ownership checks.

Validation is also not a database transaction. It prevents malformed input, while
PostgreSQL constraints protect uniqueness and relationships.

---

## 30. Prisma theory

Prisma is the database access layer. The schema defines models and generates a typed client
API for JavaScript.

Common operations:

```js
prisma.user.findUnique(...)
prisma.user.findFirst(...)
prisma.user.findMany(...)
prisma.user.create(...)
prisma.user.update(...)
prisma.user.delete(...)
```

### `select` versus `include`

`select` chooses fields:

```js
select: {
  id: true,
  name: true,
}
```

`include` loads relations in addition to the normal model result:

```js
include: {
  owner: {
    select: {
      id: true,
      name: true,
    },
  },
}
```

Use narrow selections for public responses. Do not load private fields when they are not
needed.

### Unique queries

`findUnique` requires a unique field or unique composite. For example, a saved-roommate
pair uses:

```js
where: {
  saverId_savedUserId: {
    saverId,
    savedUserId,
  },
}
```

### Relation writes

The preference update uses a nested `upsert`:

```text
if LivingPreferences exists -> update it
otherwise                  -> create it
```

This avoids a separate existence query and keeps the relation write attached to the user
mutation.

---

## 31. Authentication library theory

### bcrypt

Passwords are not encrypted and cannot be decrypted. bcrypt transforms a password into a
salted one-way hash:

```js
const hash = await bcrypt.hash(password, 10);
const matches = await bcrypt.compare(password, hash);
```

The server compares a submitted password with the stored hash. It never needs to recover
the original password.

### JSON Web Token

A JWT has a readable header and payload plus a signature. The backend signs:

```text
userId
role
iat
exp
jti
```

The client sends the token back in:

```text
Authorization: Bearer <token>
```

JWTs are normally stateless, but this backend adds server-side revocation by hashing
logged-out tokens and checking `RevokedToken`.

### Token hashing

The raw token is accepted temporarily for verification, then hashed before the database
lookup. The raw token is never stored in PostgreSQL.

---

## 32. Socket.IO theory

Socket.IO provides a long-lived connection for events rather than one request per message.

The backend still authenticates the initial handshake. After acceptance:

```text
socket.user = authenticated identity
socket.tokenHash = hash used for logout disconnection
socket.join(userId)
```

Joining a user-specific room lets the backend reach all tabs owned by that user:

```js
io.to(receiverId).emit('receive_message', message);
```

The sender can receive a direct event:

```js
socket.emit('message_sent', message);
```

An acknowledgement callback is a response to one client event. It is different from a
broadcast:

```text
client event -> server callback response
server event  -> one or many connected clients
```

Socket handlers must validate payloads just like HTTP controllers. A socket connection
does not make its event payload trusted.

---

## 33. Multer and file handling theory

Multer parses `multipart/form-data` and writes accepted uploads to disk.

The avatar route requires the field name `avatar`. The upload middleware:

1. checks the declared MIME type;
2. checks the configured size limit;
3. chooses a generated filename;
4. writes into `MEDIA_DIR`;
5. passes the resulting file information to the controller.

The controller stores a URL, not the image bytes, in the user row.

File upload security has two layers:

- request-level checks: field, MIME type, and size;
- content-level checks: file signature inspection and safe serving.

The current implementation has the first layer. Adding the second layer is important
before accepting untrusted production uploads.

---

## 34. How to trace a feature

To understand an existing feature, search in this order:

1. Find the frontend request or socket event name.
2. Find the matching backend route or Socket.IO handler.
3. Identify authentication and role middleware.
4. Find the validation schema used by the handler.
5. Follow the controller's Prisma calls.
6. Inspect the related Prisma models and foreign keys.
7. Follow the response or emitted event back to the client.
8. Check error branches and cascade behavior.

Example: saved roommate profile:

```text
roommate card button
  -> POST /api/users/:id/save
  -> authenticate
  -> saveUser
  -> validate UUID
  -> reject saving self
  -> confirm target user
  -> SavedRoommate.upsert
  -> 204
```

Example: direct message:

```text
message form
  -> Socket.IO send_message
  -> handshake identity
  -> sendMessageSchema
  -> confirm recipient
  -> confirm optional listing
  -> Message.create
  -> receive_message and message_sent
```

This method prevents a common mistake: changing a controller while forgetting the route
middleware, schema, database relation, or client event that depends on it.

---

## 35. HTTP endpoint reference

All protected routes require:

```http
Authorization: Bearer <jwt>
```

### Authentication

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/signup` | Public | Create a password account. |
| `POST` | `/api/auth/login` | Public | Verify credentials and issue a JWT. |
| `POST` | `/api/auth/logout` | Protected | Revoke the current JWT. |
| `GET` | `/api/auth/google` | Public | Start Google OAuth. |
| `GET` | `/api/auth/google/callback` | Public | Finish Google OAuth and issue a JWT. |

### Users and profiles

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/users/me` | User/Admin | Return the current profile and own listings. |
| `PATCH` | `/api/users/me` | User/Admin | Update the current profile. |
| `POST` | `/api/users/me/avatar` | User/Admin | Upload an avatar. |
| `GET` | `/api/users` | User/Admin | List public profiles. |
| `GET` | `/api/users/saved` | User/Admin | List saved roommate profiles. |
| `GET` | `/api/users/:id` | User/Admin | Return one public profile. |
| `POST` | `/api/users/:id/save` | User/Admin | Save a roommate profile. |
| `DELETE` | `/api/users/:id/save` | User/Admin | Remove a saved roommate profile. |
| `POST` | `/api/users` | Admin | Create a user administratively. |
| `PATCH` | `/api/users/:id` | Owner/Admin | Update a selected user. |
| `DELETE` | `/api/users/:id` | Owner/Admin | Delete a selected user. |
| `PATCH` | `/api/users/:id/role` | Admin | Change a user's role. |

### Listings

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/listings` | Public | Browse listings with optional filters. |
| `GET` | `/api/listings/me` | User/Admin | Return listings owned by the current user. |
| `GET` | `/api/listings/:id` | Public | Return one listing. |
| `POST` | `/api/listings` | User/Admin | Create a listing for the current user. |
| `PATCH` | `/api/listings/:id` | Owner/Admin | Update a listing. |
| `DELETE` | `/api/listings/:id` | Owner/Admin | Delete a listing. |

### Friends

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/friends` | User/Admin | List accepted friends. |
| `GET` | `/api/friends/requests` | User/Admin | List pending incoming requests. |
| `POST` | `/api/friends/request/:userId` | User/Admin | Send a friend request. |
| `PATCH` | `/api/friends/accept/:userId` | User/Admin | Accept a request from a user. |
| `DELETE` | `/api/friends/:userId` | User/Admin | Remove a friendship or pending request. |

### Messages

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/messages/conversations` | User/Admin | Return conversation summaries. |
| `GET` | `/api/messages/:userId` | User/Admin | Return message history with one user. |

### Public utility routes

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health/live` | Confirm that the process is running. |
| `GET` | `/api/health/ready` | Confirm that PostgreSQL is reachable. |
| `GET` | `/media/:filename` | Serve an uploaded or fallback avatar. |

---

## 36. Database relationship map

```text
User
 |
 +-- 1:1 --> LivingPreferences
 |
 +-- 1:N --> Listing
 |             |
 |             +-- 1:N --> Message (optional listing reference)
 |
 +-- N:M --> User through SavedRoommate
 |
 +-- 1:N --> Friendship as requester
 +-- 1:N --> Friendship as addressee
 |
 +-- 1:N --> Message as sender
 +-- 1:N --> Message as receiver
 |
 +-- 1:N --> RevokedToken
```

### Foreign-key ownership

| Relation | Foreign key | Delete behavior |
|---|---|---|
| `LivingPreferences.user` | `userId` | Delete with user. |
| `Listing.owner` | `ownerId` | Delete with user. |
| `SavedRoommate.saver` | `saverId` | Delete with user. |
| `SavedRoommate.savedUser` | `savedUserId` | Delete with user. |
| `Friendship.requester` | `requesterId` | Delete with user. |
| `Friendship.addressee` | `addresseeId` | Delete with user. |
| `Message.sender` | `senderId` | Delete with user. |
| `Message.receiver` | `receiverId` | Delete with user. |
| `Message.listing` | `listingId` | Set to `null` when listing is deleted. |
| `RevokedToken.user` | `userId` | Delete with user. |

The foreign key is the database's final integrity check. Controller checks improve error
messages and enforce business rules, but they do not replace database constraints.

---

## 37. End-to-end sequence diagrams

### Login

```text
Client
  -> POST /api/auth/login
  -> loginSchema.safeParse
  -> User.findUnique(email)
  -> bcrypt.compare(password, hash)
  -> jwt.sign(userId, role, expiry, jti)
  <- 200 { user, token }
```

### Profile update

```text
Client
  -> PATCH /api/users/me
  -> authenticate
  -> updateUserSchema.safeParse
  -> check stored and incoming budget range
  -> hash password if changed
  -> User.update
       + nested LivingPreferences.upsert
  <- 200 normalized profile
```

### Save roommate

```text
Client
  -> POST /api/users/:id/save
  -> authenticate
  -> validate UUID
  -> reject current user as target
  -> User.findUnique(target)
  -> SavedRoommate.upsert
  <- 204
```

### Send friend request

```text
Client
  -> POST /api/friends/request/:userId
  -> authenticate + role check
  -> validate UUID
  -> reject self-request
  -> check target and existing relationship
  -> Friendship.create(PENDING)
  -> emit friend_request
  <- 201 friendship
```

### Send realtime message

```text
Socket client
  -> handshake with JWT
  -> verify JWT and revoked-token state
  -> join user room
  -> send_message(payload)
  -> sendMessageSchema.safeParse
  -> confirm receiver and optional listing
  -> Message.create
  -> emit receive_message to receiver
  -> emit message_sent to sender
  <- acknowledgement
```

---

## 38. Socket.IO event contract

### Client to server

| Event | Payload | Result |
|---|---|---|
| `send_message` | `{ receiverId, content, listingId? }` | Acknowledgement plus message events. |
| `typing` | `{ receiverId }` | Sends `typing` to the receiver's room. |
| `stop_typing` | `{ receiverId }` | Sends `stop_typing` to the receiver's room. |

### Server to client

| Event | Receiver | Payload |
|---|---|---|
| `online_users` | New socket | Array of online user IDs. |
| `user_status` | All sockets | `{ userId, online }`. |
| `receive_message` | Receiver room | Created message with sender/listing data. |
| `message_sent` | Sending socket | Created message with sender/listing data. |
| `typing` | Receiver room | `{ senderId }`. |
| `stop_typing` | Receiver room | `{ senderId }`. |
| `friend_request` | Target user room | Created friendship request. |
| `friend_accepted` | Requester user room | Updated friendship. |

Socket event names are part of the client contract. Rename an event only with coordinated
client and backend changes.

---

## 39. Environment configuration

| Variable | Required | Default | Used by |
|---|---:|---|---|
| `DATABASE_URL` | Yes | None | Prisma PostgreSQL connection. |
| `PORT` | No | `3000` | HTTP and Socket.IO server. |
| `PUBLIC_ORIGIN` | No | `http://localhost:8080` | Google OAuth redirect destination. |
| `MEDIA_DIR` | No | `/app/media` | Avatar storage directory. |
| `UPLOAD_MAX_MB` | No | `5` | Avatar file size limit. |
| `JWT_SECRET` | Production | Unsafe development fallback | JWT signing and verification. |
| `JWT_EXPIRES_IN` | No | `7d` | JWT lifetime. |
| `GOOGLE_CLIENT_ID` | For Google OAuth | Empty | Google authorization request. |
| `GOOGLE_CLIENT_SECRET` | For Google OAuth | Empty | Google code exchange. |
| `GOOGLE_CALLBACK_URL` | For Google OAuth | Local callback URL | Google redirect URI. |

Configuration is read once when `src/config.js` is loaded. Changing an environment value
requires restarting the backend process.

Never commit real secrets. `DATABASE_URL`, `JWT_SECRET`, Google credentials, and media
storage credentials are runtime configuration, not source code.

---

## 40. Troubleshooting guide

### Prisma says a column does not exist

Likely cause: `schema.prisma` or the generated client is newer than the database.

Check:

```bash
npx prisma migrate status
npx prisma validate --schema prisma/schema.prisma
```

Apply the committed migration before testing schema-dependent endpoints.

### `P1010` or database access denied

Check:

1. PostgreSQL is accepting connections.
2. `DATABASE_URL` points to the correct host, port, database, and user.
3. The database user has access to the selected database and schema.
4. The backend process was restarted after changing the environment.

### Every protected route returns `401`

Check:

1. The header is exactly `Authorization: Bearer <token>`.
2. The token was signed with the same `JWT_SECRET`.
3. The token has not expired.
4. The token hash is not in `RevokedToken`.
5. The referenced user still exists.

### A profile update returns validation errors

Inspect `details` in the response. Common causes:

- preference label does not exactly match a `z.enum` value;
- `minBudget` is greater than `budget`;
- empty update body;
- invalid UUID or date;
- an array contains an empty or oversized string.

### Socket connection fails

Check:

1. The client sends a JWT during the handshake.
2. HTTP and Socket.IO use the same backend origin or proxy path.
3. The token is valid and not revoked.
4. The user still exists.
5. The client listens for `connect_error`.

### A message is stored but not displayed live

The database write happens before the event emission. Check:

- receiver room uses the receiver's user ID;
- client listens for `receive_message`;
- client removes listeners during cleanup only after processing the event;
- the client reloads history to recover messages created during a disconnect.

### Avatar upload fails

Check:

- field name is exactly `avatar`;
- MIME type is allowed;
- file is below `UPLOAD_MAX_MB`;
- `MEDIA_DIR` exists and is writable;
- the returned media URL is reachable from the client.

---

## 41. Testing cookbook

The following examples assume the backend is reachable at `http://localhost:3000`.

### Health

```bash
curl -i http://localhost:3000/api/health/live
curl -i http://localhost:3000/api/health/ready
```

### Signup

```bash
curl -i \
  -H 'Content-Type: application/json' \
  -d '{"email":"alice@example.com","name":"alice","password":"password123"}' \
  http://localhost:3000/api/auth/signup
```

Save the returned token:

```bash
TOKEN='<jwt returned by signup or login>'
```

### Read the current profile

```bash
curl -i \
  -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/api/users/me
```

### Update profile and preferences

```bash
curl -i \
  -X PATCH \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "city": "Rabat",
    "budget": 3000,
    "preferences": {
      "cleanliness": "Very tidy",
      "sociability": "I enjoy a mix of both",
      "atmosphere": "Quiet during the week",
      "smoking": "Smoke-free home",
      "guests": "Rarely have guests",
      "pets": "Open to pets"
    }
  }' \
  http://localhost:3000/api/users/me
```

### Verify protected-route behavior

```bash
curl -i http://localhost:3000/api/users/me
curl -i -H 'Authorization: Bearer invalid' \
  http://localhost:3000/api/users/me
```

Both requests should be rejected with `401`.

### Verification after a code change

```bash
for file in $(find src -type f -name '*.js' -print); do
  node --check "$file" || exit 1
done

npx prisma validate --schema prisma/schema.prisma
npx prisma format --schema prisma/schema.prisma --check
npx prisma migrate status
```

Run integration checks with a test database, not a developer's primary database. A test
should clean up created users, listings, messages, friendships, and saved profiles.

---

## 42. Performance and scaling notes

### Current query patterns

- roommate lists load users and saved IDs separately;
- profile details load the target user and saved state in parallel;
- conversation summaries load message history and aggregate it in memory;
- message history is ordered by creation time;
- presence is stored in memory.

### Current limits

- no pagination for user, listing, friend, or message collections;
- conversation aggregation loads all matching messages;
- one process owns the presence map;
- broad public lists can become expensive as the user count grows.

### Safe future improvements

1. Add cursor pagination to users, listings, conversations, and message history.
2. Add indexes based on measured query plans, especially message participants and creation
   time.
3. Move conversation unread counting into an efficient database query when volume grows.
4. Use a shared presence adapter when running more than one backend process.
5. Avoid loading full message history for a conversation summary.
6. Add request-level limits to expensive list operations.

Do not add indexes blindly. Confirm the query pattern and inspect PostgreSQL query plans
before changing the schema.

---

## 43. Change review checklist

Before approving a backend change, ask:

- Does the route have the correct authentication and role middleware?
- Is the request validated before the database call?
- Is ownership checked in the controller?
- Can a repeated request create duplicates?
- Is the operation safe under concurrent requests?
- Does a new relation need a migration?
- Are public and private response fields still separated?
- Does deletion preserve the intended cascade or `SetNull` behavior?
- Does a Socket.IO event need a matching client change?
- Are all error paths returning one clear response?
- Is a database transaction required?
- Is the architecture document updated if the workflow or contract changed?

This checklist is more important than matching a particular syntax style. The primary goal
is to make data ownership, validation, security, and failure behavior easy to verify.
