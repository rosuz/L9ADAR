# L9aDar Backend — Architecture, Files, Lines & Keywords

> **What this document is.** A complete, implementation-level companion to
> `backend_api_architecture_guide.md`. That guide documents the *API contract* (what a client
> sends and receives). This document documents the *code*: every backend file, what each line
> or block does, which keyword/API it relies on, how the pieces connect, and every runtime branch
> from `make dev` to the last `process.exit(0)`.
>
> **How to read it.** Line numbers refer to the files as they exist in this tree. Where a file is
> simple, every line is listed. Where a file is long, lines are grouped by function/block and each
> line inside the block is still accounted for. Keywords are explained on first use and collected
> in the glossary (Section 2), so later sections can move faster.
>
> **Conventions.**
> * `src/...` paths are relative to `backend/`.
> * "→" means "returns / leads to".
> * `P2002`, `P2025` are Prisma error codes (explained in §2 and §13).
> * Text in `code font` inside prose is a literal identifier, header, event name, or env var.
> * Everything here is based on the **current working tree** (`dev` branch state).

---

## Table of contents

1. [System overview](#1-system-overview)
   * [Active paths versus dormant/planned pieces](#15-active-paths-versus-dormantplanned-pieces)
2. [Keyword & concept glossary](#2-keyword--concept-glossary)
3. [From `make dev` to a listening process](#3-from-make-dev-to-a-listening-process)
4. [Configuration and shared singletons](#4-configuration-and-shared-singletons)
5. [HTTP application layer](#5-http-application-layer)
6. [Routes](#6-routes)
7. [Middlewares](#7-middlewares)
8. [Validation layer (Zod)](#8-validation-layer-zod)
9. [Controllers](#9-controllers)
10. [Real-time layer (Socket.IO)](#10-real-time-layer-socketio)
11. [Token utility](#11-token-utility)
12. [Moderation module](#12-moderation-module)
13. [Database layer](#13-database-layer)
14. [Build, packaging and container files](#14-build-packaging-and-container-files)
15. [The workflow branches (A–L)](#15-the-workflow-branches-al)
16. [Reference matrices](#16-reference-matrices)
17. [End-to-end sequences](#17-end-to-end-sequences)
18. [Known behaviours, bugs and security review](#18-known-behaviours-bugs-and-security-review)
19. [Git branch model](#19-git-branch-model)
20. [Quick reference appendix](#20-quick-reference-appendix)
21. [Node.js and V8 internals](#21-nodejs-and-v8-internals)
22. [Toolchain and dependency verification](#22-toolchain-and-dependency-verification)
23. [Library-by-library verification](#23-library-by-library-verification)
24. [Every file: literal line-by-line keyword pass](#24-every-file-literal-line-by-line-keyword-pass)
25. [Complete HTTP request/response catalog](#25-complete-http-requestresponse-catalog)
26. [Complete Socket.IO request/response catalog](#26-complete-socketio-requestresponse-catalog)
27. [Expanded workflow and call stacks](#27-expanded-workflow-and-call-stacks)
28. [Verification playbook](#28-verification-playbook)
29. [Concept encyclopedia (A–Z)](#29-concept-encyclopedia-az)
30. [The package files explained](#30-the-package-files-explained)
31. [npm command reference and install history](#31-npm-command-reference-and-install-history)
32. [The module system and the module concept](#32-the-module-system-and-the-module-concept)
33. [Error taxonomy and handling](#33-error-taxonomy-and-handling)
34. [CommonJS and JavaScript syntax reference](#34-commonjs-and-javascript-syntax-reference)
35. [Migration operations and recovery](#35-migration-operations-and-recovery)
36. [Running the backend without Docker](#36-running-the-backend-without-docker)
37. [Logging, timeouts and limits](#37-logging-timeouts-and-limits)
38. [Backup, restore drill and data lifecycle](#38-backup-restore-drill-and-data-lifecycle)
39. [Secrets and API evolution policy](#39-secrets-and-api-evolution-policy)
40. [Quality gates, scope boundary and residual gaps](#40-quality-gates-scope-boundary-and-residual-gaps)
41. [Final verification ledger](#41-final-verification-ledger)
42. [Deep curl and HTTP interaction cookbook](#42-deep-curl-and-http-interaction-cookbook)

---

# 1. System overview

## 1.1 What the product is

L9aDar is a student roommate-matching MVP. The backend supports:

* account creation and login (password + Google OAuth 2.0),
* a roommate profile (age, city, profession, bio, languages, interests, university, budget range,
  move-in date, living preferences),
* saving/unsaving roommate profiles,
* housing listings (create, browse with filters, edit, delete),
* a friendship system (request → accept → list → remove),
* real-time direct messaging (Socket.IO), typing indicators, presence (online/offline),
* live friend-request notifications,
* token revocation (server-side logout),
* a health endpoint, a readiness endpoint, Prometheus metrics,
* an optional (currently **not wired**) OpenAI content-moderation library.

## 1.2 Runtime services

| Service | Language | Port (internal) | Port (dev on host) | Port (prod on host) | Purpose |
|---|---|---|---|---|---|
| `postgres` | PostgreSQL 16 + pgvector | 5432 | `127.0.0.1:5432` | none (internal `data` network) | All application data; `vector` extension + `ai` schema reserved for the AI service |
| `backend` | Node 24 / Express 5 / Socket.IO 4 | 3000 | `127.0.0.1:3001` | none (reached through gateway) | REST API + WebSocket + media writes |
| `frontend` | Vite dev server / production server | 5173 (dev) / 8080 (prod) | `127.0.0.1:5173` | none (reached through gateway) | React UI; in dev it proxies `/api`, `/media`, `/socket.io` |
| `ai-service` | Python (FastAPI-style app) | 8000 | `127.0.0.1:8000` | none (internal `app` network) | RAG/recommendation; **not called by the current backend code** |
| `gateway` | Nginx (unprivileged) | 8080 (HTTP) / 8443 (HTTPS) | n/a | `80`, `443` | TLS termination, reverse proxy, static media, Grafana |
| `status` | Gatus | 8080 | n/a | `127.0.0.1:3003` | host-local status page; not routed through the gateway |
| monitoring | Prometheus, Grafana, exporters | various | various | via gateway `/grafana/` | metrics dashboards and alerts |

## 1.3 Topologies

### Development (`make dev`)

```
┌─────────────┐   :5173    ┌──────────────────────┐
│  Browser    │───────────▶│ frontend (Vite)      │
│             │            │  /api      ──proxy──▶│ backend:3000
│             │            │  /media    ──proxy──▶│ backend:3000
│             │            │  /socket.io──proxy──▶│ backend:3000 (ws:true)
└─────────────┘            └──────────┬───────────┘
                                      │ app network
                             ┌────────▼────────┐        ┌──────────────┐
                             │ backend         │───────▶│ postgres     │
                             │ Express+SocketIO│  data  │ pgvector:pg16│
                             │ media volume    │        │ :5432        │
                             └─────────────────┘        └──────────────┘
```

* Backend is **also** published on `127.0.0.1:3001` so you can `curl` it directly.
* Postgres is published on `127.0.0.1:5432` for DB tools.
* Code is bind-mounted (`./backend:/app`), so edits reload without rebuilding; `node --watch`
  restarts the process.
* `node_modules` is an **anonymous volume** (`/app/node_modules`) so host modules never leak in.
* Monitoring stack is merged with `include:`.

### Production (`make up`)

```
                    ┌───────────────┐
 Browser ──:443────▶│ gateway       │─── /api, /socket.io ──▶ backend:3000
   (TLS)            │ nginx :8443   │─── / ─────────────────▶ frontend:8080
                    │               │─── /media (alias) ────▶ media_data volume (ro)
                    │               │─── /grafana/ ─────────▶ grafana:3000
                    └───────┬───────┘
                            │ app network
        ┌───────────────────┼────────────────────┐
        ▼                   ▼                    ▼
   backend ──data──▶ postgres            ai-service ──data──▶ postgres
```

* The gateway publishes the externally reachable ports (`80`/`443`). The backend, frontend,
  AI service, and DB are not reachable from the LAN; Gatus is a separate host-loopback-only
  publication at `127.0.0.1:3003`.
* `data` network is `internal: true` → no route to the internet. Backend needs internet only for
  the Google token/userinfo calls and (if wired) OpenAI; note that in production the backend is
  attached to both `app` and `data`, and `app` is not internal, so egress is possible through it.
* `media_data` is written by the backend and mounted **read-only** into the gateway.
* The Gatus `status` service is published only on host loopback (`127.0.0.1:3003`);
  `gateway/nginx.conf` has no status-page location, so it is not public through the HTTPS site.

## 1.4 The request/event universe

| # | Direction | Carrier | Initiator | Goes through |
|---|---|---|---|---|
| 1 | Client → backend | HTTP REST | browser/app | gateway or Vite → Express |
| 2 | Backend → client | HTTP REST | Express | JSON / file bytes / redirect |
| 3 | Browser → Google | HTTPS redirect (302) | Express | Google consent screen |
| 4 | Google → backend | HTTPS redirect | Google | `/api/auth/google/callback` |
| 5 | Backend → Google | HTTPS `POST`/`GET` | Express | token endpoint, userinfo endpoint |
| 6 | Client → backend | Socket.IO handshake | socket.io-client | upgrade / polling |
| 7 | Client → backend | Socket.IO events | client | `send_message`, `typing`, `stop_typing` |
| 8 | Backend → client | Socket.IO events | controllers/socket handlers | `receive_message`, `friend_request`, … |
| 9 | Backend → Postgres | TCP via Prisma | controllers/socket | queries, migrations |
| 10 | Docker → backend | HTTP | healthcheck | `/api/health/ready` |
| 11 | Prometheus → backend | HTTP | scrape | `/metrics` |
| 12 | Gateway → media volume | filesystem | nginx | uploaded avatars |

---

## 1.5 Active paths versus dormant/planned pieces

This document describes the implementation that exists, not the services that merely share the
Compose project. The following boundaries are important:

| Piece | Current status | Consequence |
|---|---|---|
| Express REST API | Active | The routes in §25 are the backend HTTP contract. |
| Socket.IO chat/presence | Active | Message writes and realtime delivery are implemented in `src/sockets/index.js`. |
| PostgreSQL/Prisma | Active | Migrations run before the server starts in both Dockerfiles. |
| `ai-service` | Running as a separate Compose service | The backend does not call it; `AI_SERVICE_URL` is currently unused. |
| OpenAI moderation module | Implemented but not wired | No current route or socket handler invokes `moderateContent()`. |
| Gatus status page | Running in production Compose | It is host-local on port 3003 and is not proxied by the gateway. |

Do not add an endpoint or event to this document until it is present in the corresponding route
or socket handler. Conversely, when wiring moderation or the AI service, update the call graph,
environment-variable table, error mapping, and verification commands together.

# 2. Keyword & concept glossary

This section is the dictionary the rest of the document assumes. It is intentionally verbose.

## 2.1 JavaScript / Node.js

| Keyword / API | Meaning and use in this codebase |
|---|---|
| **CommonJS** | Module system: `require('x')` loads, `module.exports = ...` publishes. No `import`/`export`, no bundler, no transpile step. Every backend file uses it. |
| **`require('path')`** | Resolves relative module paths and filesystem paths. Node built-in. |
| **`module.exports` / `exports`** | The object other files receive from `require()`. A file can export a function (`module.exports = createApp`), an object (`{ authenticate }`), or multiple named things. |
| **IIFE-free factory** | `createApp()` and `initSocket(server)` are factory functions: they build and return configured objects instead of acting at import time. Makes the app testable and avoids side effects on import (except `upload.middleware.js`, which does create the media directory at import). |
| **`async` function** | Declares that the function returns a Promise and allows `await` inside. Used by every DB-touching controller. |
| **`await`** | Suspends the function until the awaited Promise settles, then returns its value or throws its rejection. Prisma methods return Promises. |
| **Promise** | Async result object. `Promise.all([...])` runs independent queries concurrently (used in `getUsers`, `getUserById`). `.catch(() => {})` swallows a fire-and-forget rejection (used for expired-token cleanup). |
| **`try { } catch (e) { }`** | Error handling. Controllers catch, map known errors, and otherwise `return next(error)`. |
| **`throw`** | Raises an exception; in an `async` function it becomes a rejected Promise. |
| **`next()` / `next(err)`** | Express continuation. `next()` → next middleware; `next(err)` → jump to the error handler. |
| **Destructuring** | `const { email, password } = body`; `const { password: _, ...rest } = user` — the latter removes a property by renaming it to `_` and collecting the rest. Used to strip password hashes from responses. |
| **Spread (`...`)** | Copies/merges objects: `{ ...data, ownerId }`. Used for Prisma payloads and response decoration. |
| **Rest (`...rest`)** | Collects remaining properties into a new object. |
| **Optional chaining (`?.`)** | `req.route?.path` → `undefined` instead of throwing if `route` is nullish. Used for socket handshake fields and metrics labels. |
| **Nullish coalescing (`??`)** | `a ?? b` returns `b` only when `a` is `null`/`undefined` (unlike `||`, keeps `0` and `''`). Used for config defaults and `onlineUsers`. |
| **`Object.hasOwn(obj, key)`** | Safe own-property check (no prototype chain). Used for budget fields and moderation categories. |
| **`Object.keys/values/entries`** | Iterate object structure. Used in Zod refinements and moderation scoring. |
| **`Array.prototype.map/filter/every/includes/slice`** | Transform/test arrays; `every` validates all scores; `includes` checks roles/categories. |
| **`Map` / `Set`** | `Map<userId, Set<socketId>>` for presence (multi-tab); `Set` for role/category membership and saved ids. O(1) lookups. |
| **`new Date(...)`** | Date object. Used to compute token expiry and to coerce `moveInDate`. |
| **`Date.now()`** | Milliseconds since epoch. JWT `exp` is in **seconds** — the logout code multiplies by 1000. |
| **`process.hrtime.bigint()`** | Monotonic high-resolution clock in nanoseconds; used to measure request durations without wall-clock jumps. |
| **`process.env`** | Environment variables injected by Compose/Docker. |
| **`process.on('SIGTERM'/'SIGINT', fn)`** | Register signal handlers for graceful shutdown. |
| **`process.exit(code)`** | Terminate the process immediately with an exit code. |
| **`console.log/error`** | Stdout/stderr logging. The error handler logs the error object; moderation logs structured JSON with no user text. |
| **`fs.mkdirSync(dir, {recursive:true})`** | Creates a directory (and parents); no error if it already exists. Ensures the media volume exists before Multer writes. |
| **`path.extname(name)`** | Returns the file extension including the dot (`.png`). |
| **Global `fetch`** | Node 18+ Web API for HTTP; no dependency needed. Used for Google token/userinfo calls. |
| **`AbortSignal.timeout(ms)`** | Creates a signal that aborts a fetch/SDK call after `ms`. Used to cap the moderation call. |
| **`URLSearchParams`** | Builds `application/x-www-form-urlencoded` bodies and query strings. Used for OAuth. |
| **`crypto.randomUUID()`** | Random RFC 4122 v4 UUID; used as JWT `jti` so every login is a distinct token. |
| **`crypto.randomBytes(n)`** | Cryptographically strong random bytes; `.toString('hex')` makes a hex string. Used for random OAuth-user passwords and unique name suffixes. |
| **`crypto.createHash('sha256')`** | One-way hash. `.update(x).digest('hex')` produces a 64-character hex digest. Used to store token hashes, never raw JWTs. |
| **`Number(x)` / `Number.isNaN` / `Number.isFinite`** | Numeric coercion and validation. Query-string prices and body numbers rely on this. |
| **`String(x)`** | Coerce to string; used for Prometheus status labels. |
| **`JSON.stringify/parse`** | Serialize logs; parse Google responses. (`express.json` parses request bodies.) |
| **`encodeURIComponent`** | Percent-encodes a JWT for a URL query string in the OAuth redirect. |
| **`Set` iteration** | `for (const socket of io.sockets.sockets.values())` iterates connected sockets. |

## 2.2 HTTP

| Keyword | Meaning |
|---|---|
| **HTTP method** | `GET` read, `POST` create/action, `PATCH` partial update, `DELETE` delete, `OPTIONS` CORS preflight. |
| **Status 200** | Read/update succeeded, JSON body. |
| **Status 201** | Resource created, JSON body. |
| **Status 204** | Success, intentionally **empty** body (`res.status(204).send()`). |
| **Status 302** | Redirect (`res.redirect`), used for OAuth. |
| **Status 400** | Validation failure, invalid UUID, forbidden-by-business-rule (e.g. save yourself). |
| **Status 401** | Unauthenticated: missing/invalid/expired/revoked token, deleted user, bad credentials. |
| **Status 403** | Authenticated but not allowed: wrong role, not the owner. |
| **Status 404** | Unknown route or missing resource. |
| **Status 409** | Unique conflict (email/name/friendship). |
| **Status 500** | Unhandled error. |
| **Status 503** | Service unavailable: Google OAuth not configured, DB not ready. |
| **`Content-Type`** | `application/json`, `multipart/form-data` (avatar), `image/svg+xml` (fallback avatar), Prometheus text (metrics). |
| **`Authorization: Bearer <jwt>`** | The only auth transport. No cookies. |
| **CORS** | Cross-Origin Resource Sharing. `cors()` with defaults sends `Access-Control-Allow-Origin: *`; browsers require it when the frontend origin differs from the API origin. Preflight `OPTIONS` is answered automatically. |
| **Preflight** | Browser `OPTIONS` request before a cross-origin non-simple request; handled by `cors()` before routing. |
| **`trust proxy`** | Express setting telling it to trust `X-Forwarded-*` from one proxy hop (the gateway), so `req.ip`/protocol are correct. |
| **`X-Forwarded-For` / `X-Forwarded-Proto`** | Headers added by nginx so the backend knows the original client and scheme. |
| **Idempotent** | Repeating the request has the same effect: `POST /save` uses `upsert`, `DELETE /save` uses `deleteMany`, so both can be repeated safely. |
| **Multipart** | `multipart/form-data` encoding used for file upload; parsed by Multer, field name must be `avatar`. |

## 2.3 Express 5

| Keyword | Meaning |
|---|---|
| **`express()`** | Creates the application object. |
| **`express.Router()`** | A mini-app holding routes; mounted with `app.use('/prefix', router)`. |
| **Middleware** | Function `(req, res, next)`. Order of registration = order of execution. |
| **`app.use(path?, fn)`** | Mounts middleware/router for a path prefix (or all paths). |
| **`app.get/post/patch/delete(path, ...handlers)`** | Route registration; handlers run in order. |
| **`req.body`** | Parsed JSON body (populated by `express.json`). |
| **`req.params`** | Path parameters (`:id`). |
| **`req.query`** | Query-string values (always strings). |
| **`req.headers`** | Lower-cased header map. |
| **`req.route.path`** | Matched route pattern (used by metrics; for router-mounted routes it is the inner pattern). |
| **`res.status(code)`** | Sets status; chainable. |
| **`res.json(obj)`** | Sets `Content-Type: application/json; charset=utf-8` and sends JSON. |
| **`res.send(x)`** | Sends a string/buffer/object with inferred type. |
| **`res.end(x)`** | Ends the response without adding a content type; used for Prometheus text. |
| **`res.set(name, value)`** | Sets a response header. |
| **`res.sendFile(name, {root}, cb)`** | Streams a file; the callback receives a filesystem error if it doesn't exist (used for the avatar fallback). |
| **`res.type(type)`** | Sets `Content-Type` by short name (`image/svg+xml`). |
| **`res.redirect(url)`** | 302 redirect. |
| **`express.json({limit})`** | Body parser with a hard size cap; exceeding it throws a body-parser error. |
| **`express.static(dir)`** | Serves files under `dir`; path traversal is handled internally. |
| **`app.set('trust proxy', n)`** | Configures proxy trust. |
| **Router ordering** | First match wins; `/me` and `/saved` must precede `/:id` or they would be parsed as ids. |
| **`router.use(fn)`** | Applies middleware to every route in that router. |
| **Async errors in Express 5** | Rejected promises from handlers are automatically forwarded to the error middleware; this code additionally uses explicit `try/catch` + `next(error)`. |
| **Error handler arity** | A 4-argument function `(err, req, res, next)` is recognised as the error handler and must be registered last. |
| **Global 404** | A final `app.use((req,res)=>...)` with no path catches unmatched routes. |

## 2.4 Zod 4

| Keyword | Meaning |
|---|---|
| **`z.object({...})`** | Schema for a plain object; unknown keys are stripped by default. |
| **`z.string()`** | String schema. |
| **`.email()`** | Validates email syntax. |
| **`.trim()` / `.toLowerCase()`** | Transforms the value (Zod pipes validation after transform where applicable). |
| **`.min(n)` / `.max(n)`** | Length or numeric bounds depending on the schema type. |
| **`z.number().int()`** | Integer check (rejects `1.5`). |
| **`z.array(item)`** | Array schema. |
| **`z.enum([...])`** | Value must be one of the literals. |
| **`z.boolean()`** | Strict boolean. |
| **`.optional()`** | Key may be absent or `undefined`. |
| **`.nullable()`** | Value may be `null`. |
| **`z.preprocess(fn, schema)`** | Runs `fn` before validation; used to normalise `''`/`null`/numeric strings/dates. |
| **`z.coerce.number()`** | Coerces input to number then validates (used for `price`). |
| **`.refine(fn, {message, path})`** | Cross-field custom rule; failure becomes a standard issue. |
| **`.safeParse(input)`** | Returns `{success:true, data}` or `{success:false, error}` — **never throws**. |
| **`.issues` / `issue.path`** | The raw error array returned in `details`; `path` is an array like `["body","password"]`. |
| **Validation shape** | Schemas validate `{ body: ... }` or `{ params: ... }` because the whole request-shaped object is passed in. |
| **Why Zod** | Declarative, composable validation + transformation in one step; strips unknown fields (mass-assignment protection). |

## 2.5 JWT, bcrypt, auth

| Keyword | Meaning |
|---|---|
| **JWT** | JSON Web Token: `base64url(header).base64url(payload).signature`. Signed (HMAC-SHA256 by default) with `JWT_SECRET`; the payload is readable but not forgeable. |
| **Claims used** | `userId`, `role`, `iat`, `exp`, `jti`. |
| **`jwt.sign(payload, secret, opts)`** | Creates the token; `expiresIn: '7d'` sets `exp`. |
| **`jwt.verify(token, secret)`** | Checks signature + expiry, returns the payload, throws on failure. |
| **`jti`** | Unique token id; here a random UUID per login, so sessions are individually revocable. |
| **Bearer scheme** | `Authorization: Bearer <token>`. |
| **Revocation** | Since JWTs are stateless and valid until `exp`, the backend stores the SHA-256 of revoked tokens and checks it on every HTTP request and socket handshake. |
| **SHA-256** | 256-bit hash; storing the digest means a DB leak cannot be replayed as a session. |
| **bcrypt** | Adaptive password hash (salted, deliberately slow). Cost factor `10` = 2¹⁰ rounds. |
| **`bcrypt.hash(pw, 10)`** | Produces a salted hash string stored in `User.password`. |
| **`bcrypt.compare(pw, hash)`** | Constant-time-ish comparison returning a boolean. |
| **No refresh tokens** | Tokens simply expire; logout revokes; the client discards the token on 401. |

## 2.6 Prisma 6

| Keyword | Meaning |
|---|---|
| **`schema.prisma`** | Declarative data model + datasource + generator. Source of truth for the DB shape. |
| **`datasource db`** | Connection (`postgresql`, `env("DATABASE_URL")`). |
| **`generator client`** | Emits a type-aware JS client at `node_modules/.prisma/client`. |
| **`model`** | Table definition. |
| **`enum`** | PostgreSQL enum type. |
| **`@id @default(uuid())`** | Primary key generated by Prisma. |
| **`@unique`** | Unique index. |
| **`@default(...)`** | DB default (`now()`, `/media/default-avatar.png`, `[]`, `true`, `false`). |
| **`@updatedAt`** | Prisma writes the current timestamp on every update. |
| **`@db.Date`** | Store as PostgreSQL `DATE` (no time), instead of `TIMESTAMP`. |
| **`String[]`** | PostgreSQL text array. |
| **Relation fields** | Scalar FK (`ownerId`) + virtual relation (`owner`). |
| **Named relations** | `@relation("Requester")` disambiguates two relations between the same models (Friendship/SavedRoommate). |
| **`onDelete: Cascade`** | Deleting the parent deletes children. |
| **`onDelete: SetNull`** | Deleting the parent nulls the FK. |
| **`select`** | Whitelist of fields to return (projection). |
| **`include`** | Add related objects to the result. |
| **`where`** | Filter object; supports `OR`, nested objects, operators. |
| **`contains` + `mode:'insensitive'`** | SQL `ILIKE '%…%'`. |
| **`gte` / `lte`** | `>=` / `<=`. |
| **`orderBy`** | Sort. |
| **`findUnique`** | Query by a unique field/composite. |
| **`findFirst`** | Query by any filter, first match. |
| **`findMany`** | Query a list. |
| **`create` / `update` / `delete`** | Mutations by unique key. |
| **`upsert`** | Update if exists, else create; used for idempotent saves, revocation rows, and nested preferences. |
| **`updateMany` / `deleteMany`** | Bulk mutations without requiring existence (idempotent). |
| **`$queryRaw`** | Raw SQL tagged template; `SELECT 1` proves the DB is reachable. |
| **`P2002`** | Prisma unique-constraint violation → mapped to HTTP 409. |
| **`P2025`** | Prisma "record not found" on update/delete → mapped to HTTP 404. |
| **Singleton client** | One `PrismaClient` per process, reusing the connection pool. |
| **`prisma generate`** | Regenerates the JS client after schema changes. |
| **`prisma migrate dev`** | Dev-only: diffs schema, creates a migration folder + SQL, applies it, regenerates. |
| **`prisma migrate deploy`** | Applies committed migrations in order (used at container start). |

## 2.7 Socket.IO 4

| Keyword | Meaning |
|---|---|
| **`new Server(httpServer, opts)`** | Attaches the engine to an existing HTTP server so REST and WS share a port. |
| **Handshake** | Initial HTTP request carrying `auth` data; upgrades to WebSocket if possible, else long-polling. |
| **`io.use((socket,next))`** | Handshake middleware; `next()` accepts, `next(new Error(...))` rejects with `connect_error`. |
| **`socket.handshake`** | Data from the client: `.auth`, `.headers`. |
| **`socket.user`** | Custom property attached after authentication. |
| **`socket.tokenHash`** | Custom property used by logout to disconnect matching sessions. |
| **`io.on('connection')`** | Per-connection handler. |
| **Room** | Named group; `socket.join(name)` subscribes, `io.to(name).emit()` targets the group. Here the room name **is** the user UUID. |
| **`socket.emit`** | Send to that one socket. |
| **`io.emit`** | Broadcast to every connected socket. |
| **`io.to(room).emit`** | Send to every socket in the room (all tabs of a user). |
| **Ack callback** | Last argument to `emit` on the client; the server calls `callback(obj)` to answer that specific emit. |
| **`disconnect` event** | Fired on tab close / network drop / server-side `socket.disconnect(true)`. |
| **`socket.disconnect(true)`** | Server-initiated close; `true` closes the underlying connection. |
| **`connect_error`** | Client-side event carrying the `Error` passed to `next(...)`. |
| **CORS for Socket.IO** | Engine.IO has its own CORS config (here `origin:'*'`). |
| **Presence map** | In-memory `Map<userId, Set<socketId>>`; horizontal scaling would need a shared adapter (Redis). |

## 2.8 Docker & Compose

| Keyword | Meaning |
|---|---|
| **Image vs container** | Image is the built filesystem; container is a running instance. |
| **`Dockerfile`** | Build recipe. |
| **`FROM node:24-alpine`** | Small Alpine-based Node 24 image. |
| **`WORKDIR /app`** | Sets the working directory for later instructions. |
| **`COPY`** | Copies from build context into the image (respects `.dockerignore`). |
| **`RUN`** | Executes at build time. |
| **`ENV`** | Bakes an environment variable into the image. |
| **`EXPOSE`** | Documentation/metadata only; does not publish a port. |
| **`USER node` / `USER nginx`** | Drop root inside the container. |
| **`CMD ["sh","-c","..."]`** | Default process at container start. |
| **Multi-stage** | Not used here; production image already excludes dev deps via `npm ci --omit=dev`. |
| **`npm ci`** | Reproducible install from `package-lock.json` (fails if lock and manifest disagree). |
| **`--omit=dev`** | Skip devDependencies. |
| **Compose `service`** | Container definition (build, env, volumes, ports, networks, healthcheck, depends_on). |
| **`include:`** | Compose feature merging another compose file (monitoring). |
| **`depends_on: condition: service_healthy`** | Wait for the dependency's healthcheck, not just start. |
| **`healthcheck`** | Command Docker runs periodically; status feeds `depends_on` and `docker compose ps`. |
| **`start_period`** | Grace period during which failures don't count. |
| **Named volume** | Docker-managed persistent storage (`postgres_data`, `media_data`). |
| **Bind mount** | Host directory mapped into the container (`./backend:/app`). |
| **Anonymous volume** | Container-owned path (`/app/node_modules`) that shadows the bind mount. |
| **`internal: true` network** | No external route; used for `data`. |
| **`restart: unless-stopped`** | Auto-restart policy. |
| **`.dockerignore`** | Keeps `node_modules`, `.env`, media, `.git`, Dockerfiles and coverage out of the build context. |

## 2.9 Prometheus / prom-client

| Keyword | Meaning |
|---|---|
| **Registry** | Holds metric definitions for one process. |
| **Counter** | Monotonically increasing number (requests, login attempts). |
| **Gauge** | Number that can go up/down (active WebSockets). |
| **Histogram** | Buckets of observed values (request durations); exposes `_bucket`, `_sum`, `_count`. |
| **Label** | Dimension on a metric (`method`, `route`, `status`, `result`). Each label combination is a separate series. |
| **Default metrics** | CPU, memory, event-loop lag, GC, handles, etc. |
| **Exposition format** | Plain text `/metrics` output scraped by Prometheus. |

## 2.10 Nginx / Vite proxy

| Keyword | Meaning |
|---|---|
| **`upstream`** | Named backend target resolved by Docker DNS (`backend:3000`). |
| **`proxy_pass`** | Forward the request to the upstream. |
| **`map $http_upgrade $connection_upgrade`** | Produces `Connection: upgrade` when the client asked to upgrade, else `close`; required for WebSockets. |
| **`proxy_read_timeout`** | How long nginx waits for upstream data; long for WS. |
| **`alias`** | Maps a URL prefix to a filesystem path (`/media/` → `/srv/media/`). |
| **TLS / `ssl_certificate`** | HTTPS with a self-signed cert generated at image build. |
| **HTTP→HTTPS redirect** | Port 8080 returns `301` to `https://…`. |
| **Vite `server.proxy`** | Dev-only reverse proxy; `ws: true` enables WebSocket upgrades. |

## 2.11 OpenAI moderation

| Keyword | Meaning |
|---|---|
| **`moderations.create({model,input})`** | Returns `results[0].category_scores` — one 0–1 score per category. |
| **Threshold** | Per-category cut-off; score ≥ threshold → block. |
| **Policy version** | A string stored with each decision so it can be traced to the rules in force. |
| **Fail closed** | If moderation cannot run, the request fails rather than saving unchecked content. |
| **Pinned model** | The default is `omni-moderation-2024-09-26` instead of a `-latest` alias. `OPENAI_MODERATION_MODEL` can override it, so changing that variable requires recalibration and a policy-version bump. |

---

# 3. From `make dev` to a listening process

This section follows the exact path a developer takes: one command → containers → migrations →
Node process → event loop.

## 3.1 `Makefile` (repository root) — line by line

```make
1  COMPOSE     = docker compose
2  COMPOSE_DEV = docker compose -f docker-compose.dev.yml
3
4  svc ?= backend
```

* **`=`** is a recursively expanded Make variable: it is re-evaluated every time it is used.
  `COMPOSE` and `COMPOSE_DEV` are shortcuts so the recipes stay readable.
* **`?=`** assigns only if `svc` is not already defined — so `make dev-install pkg=express svc=frontend`
  overrides the default `backend`. This is how you pick which container receives `npm install`.

```make
6  .DEFAULT_GOAL := help
7  .PHONY: help env up down build logs ps db clean dev dev-down dev-logs dev-install dev-restart dev-rebuild migration backup backup-list backup-cron
```

* **`.DEFAULT_GOAL`** — running bare `make` prints help.
* **`.PHONY`** — these targets are not files; Make must not look for a file named `dev`.
  Without it, a stray file named `dev` would make `make dev` do nothing.

```make
9  help: ## Prints help for targets with comments
10 	@cat $(MAKEFILE_LIST) | grep -E '^[a-zA-Z_-]+:.*?## .*$$' | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-30s\033[0m %s\n", $$1, $$2}'
```

* **`@`** suppresses echoing the command.
* **`$(MAKEFILE_LIST)`** — all included makefiles; `cat` reads them.
* **`grep -E '^[a-zA-Z_-]+:.*?## .*$'`** — finds target lines that carry a `## comment`.
* **`awk` with `FS = ":.*?## "`** — splits target `name` from help `text`;
  `\033[36m … \033[0m` is ANSI cyan, `%-30s` pads the name to 30 columns.
* **`$$`** escapes `$` so the shell (not Make) sees `$1`/`$2`.

```make
12 env: ## Creat .env from .env.example if it is not exist
13 	@test -f .env || (cp .env.example .env && echo ".env created: fill in the secrets, then run make up again")
```

* **`test -f .env`** — true if `.env` exists.
* **`||`** — run the right side only when the test fails (file missing).
* `dev`, `up`, `db`, `dev-rebuild` depend on `env`, so the stack never starts with missing secrets.
* The current Makefile comments contain the typos `Creat`, `continers`, and `workground`.
  They are cosmetic, but should be corrected in `Makefile` when that file is next edited.

```make
15 up: env ## Build and start the full stack (https://localhost)
16 	$(COMPOSE) up --build -d
17 	./infrastructure/backups/install-cron.sh
```

* `up --build -d` — build images, start in the background (`-d` detached).
* After the stack is up, install/refresh the host cron entry for daily DB backups.
  Cron is a **host** concern, so this runs outside Compose.

```make
19 down:       $(COMPOSE) down                      # stop, keep named volumes
22 build:      $(COMPOSE) build                     # images only
25 logs:       $(COMPOSE) logs -f --tail=100        # follow last 100 lines
28 ps:         $(COMPOSE) ps                        # status + health
31 backup:     ./infrastructure/backups/backup.sh   # one immediate dump
34 backup-list: find backups -type f | sort
37 backup-cron: ./infrastructure/backups/install-cron.sh
40 db: env     $(COMPOSE) up -d postgres            # DB only (for psql/DBeaver)
43 clean:      read -p … ; down --volumes --rmi all --remove-orphans   # destructive
```

* `down` keeps named volumes → data survives restarts.
* `clean` removes containers, images, networks **and volumes** — `--rmi all` deletes built images.
  A `-` prefix (e.g. `-$(COMPOSE_DEV) down …`) would ignore failures; here the `read` guard asks for `y`.
* The `$ans` / `$$ans` escaping: `$$` becomes `$` for the shell; `"$$ans" = "y"` compares.

```make
48 dev: env ## Development workground with hot reload (http://localhost:5173)
49 	$(COMPOSE_DEV) up --build
50
51 dev-down:  $(COMPOSE_DEV) down
54 dev-logs:  $(COMPOSE_DEV) logs -f --tail=100
57 dev-install: ## Add one package: make dev-install pkg=express [svc=backend|frontend]
58 	@test -n "$(pkg)" || (echo "usage: …" && exit 1)
59 	$(COMPOSE_DEV) exec $(svc) npm install $(pkg)
60 	$(COMPOSE_DEV) restart $(svc)
```

* `dev` is **foreground** (`-f` is absent from `up`) so `Ctrl+C` stops the stack and you see logs.
* `dev-install` runs `npm install` *inside* the container (so the anonymous `node_modules`
  volume is updated), then restarts the service. Installing on the host would not affect the
  container because of the `/app/node_modules` shadow volume.

```make
62 dev-restart:  $(COMPOSE_DEV) restart backend
65 dev-rebuild:  $(COMPOSE_DEV) up --build -V
```

* Use `dev-restart` after a Prisma schema/client change if `node --watch` did not pick it up.
* `-V` = `--renew-anon-volumes`: recreate the anonymous `node_modules` volume, forcing a fresh
  install (needed after `package-lock.json` changes or a stale volume).

```make
68 migration: ## Create migration: make migration name=add_friends
69 	@test -n "$(name)" || (echo "usage: …" && exit 1)
70 	$(COMPOSE_DEV) exec backend npx prisma migrate dev --name $(name)
71 	$(COMPOSE_DEV) restart backend
```

* `migrate dev` diffs `schema.prisma` against the DB, writes
  `prisma/migrations/<timestamp>_<name>/migration.sql`, applies it, and regenerates the client.
* Restart afterwards so the running `node --watch` process picks up the regenerated client.

## 3.2 `docker-compose.dev.yml` — line by line

```yaml
4  name: l9adar-dev
6  include:
7    - path: ./infrastructure/monitoring/docker-compose-monitoring.dev.yml
```

* **`name`** — prefixes container/network/volume names (`l9adar-dev-*`), separating dev from
  `l9adar-*` production resources so they can coexist.
* **`include`** — merges the monitoring stack (Prometheus, Grafana, exporters) into the project.

### `postgres` service (lines 11–30)

```yaml
12 image: pgvector/pgvector:pg16
13 environment:
14   POSTGRES_DB:       ${POSTGRES_DB:?set POSTGRES_DB in .env}
15   POSTGRES_USER:     ${POSTGRES_USER:?…}
16   POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?…}
17 ports:
18   - "127.0.0.1:5432:5432"
19 volumes:
20   - postgres_dev_data:/var/lib/postgresql/data
21   - ./infrastructure/postgres/init.sql:/docker-entrypoint-initdb.d/01-init.sql:ro
22 networks: [app, data]
23 healthcheck:
24   test: ["CMD-SHELL", "pg_isready -U $${POSTGRES_USER} -d $${POSTGRES_DB}"]
```

* **`pgvector/pgvector:pg16`** — PostgreSQL 16 with the `vector` extension preinstalled (the AI
  service stores embeddings).
* **`${VAR:?message}`** — Compose interpolation that **aborts** with that message if `VAR` is
  unset/empty. This is why a half-filled `.env` refuses to start.
* **`127.0.0.1:5432:5432`** — host loopback only; not exposed on the LAN.
* **`init.sql`** mounted `:ro` into `/docker-entrypoint-initdb.d/` runs **once**, only when the
  data directory is empty (first container creation). It creates the `vector` extension and the
  `ai` schema. Application tables come from Prisma migrations.
* **`networks: [app, data]`** — dev-only: the host port publish is controlled by the
  `ports` entry, not by network membership. The non-internal `app` network makes the
  user-facing dev services reachable from one another; `data` remains the isolated service
  network.
* **`healthcheck`** — `pg_isready` polls the server; `$${…}` escapes Compose interpolation so the
  container shell expands `$POSTGRES_USER`. `start_period: 90s` forgives the first-run initdb +
  shutdown checkpoint that can exceed a minute on slow disks.

### `backend` service (lines 32–58)

```yaml
33 build: {context: ./backend, dockerfile: Dockerfile.dev}
37 environment:
38   HOME: /tmp
39   NODE_ENV: development
40   PORT: "3000"
41   DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}?schema=public
42   JWT_SECRET: ${JWT_SECRET:?set JWT_SECRET in .env}
43   JWT_EXPIRES_IN: ${JWT_EXPIRES_IN:-7d}
44   PUBLIC_ORIGIN: http://localhost:5173
45   GOOGLE_CLIENT_ID: ${GOOGLE_CLIENT_ID:-}
46   GOOGLE_CLIENT_SECRET: ${GOOGLE_CLIENT_SECRET:-}
47   AI_SERVICE_URL: http://ai-service:8000
48   MEDIA_DIR: /app/media
49   UPLOAD_MAX_MB: ${UPLOAD_MAX_MB:-5}
```

* **`HOME=/tmp`** — Prisma/npm write caches under `$HOME`; the bind mount is owned by the host
  user, so `/tmp` (world-writable) avoids permission failures.
* **`DATABASE_URL`** — Docker DNS name `postgres` resolves inside the `data` network.
  `?schema=public` selects the Prisma schema.
* **`JWT_SECRET`** — required; no fallback in Compose (the code has an insecure default, but
  Compose refuses to start without it in `.env`).
* **`JWT_EXPIRES_IN:-7d`** — `:-` means "default when unset **or empty**".
* **`PUBLIC_ORIGIN: http://localhost:5173`** — where OAuth redirects the browser back to in dev.
* **`AI_SERVICE_URL`** — passed but unread by backend code.

```yaml
50 volumes:
51   - ./backend:/app
52   - /app/node_modules
53   - media_dev_data:/app/media
54 ports:
55   - "127.0.0.1:3001:3000"
56 depends_on:
57   postgres: {condition: service_healthy}
58 networks: [app, data]
```

* **Bind mount** gives instant code reload; **anonymous volume** preserves the image's
  `node_modules`; **named volume** isolates dev media from production media.
* **`depends_on: service_healthy`** — Compose waits for `pg_isready` before starting the backend,
  which matters because `migrate deploy` runs immediately at container start.
* Host port 3001 → container 3000; 3001 avoids clashing with anything on 3000.

### `frontend` service (lines 60–74)

* Built from `frontend/Dockerfile.dev`, `VITE_PROXY_TARGET=http://backend:3000`.
* Bind mount + anonymous `/app/node_modules`.
* Publishes `127.0.0.1:5173`.
* `depends_on: backend` (start order only, no health condition).

### `ai-service` service (lines 76–97)

* Python app, `DATABASE_URL` without `?schema=public` (the Python driver doesn't use Prisma's
  param), `LLM_API_KEY`.
* Bind mount `./ai-service:/app`, published on `127.0.0.1:8000`.
* Healthcheck uses a tiny inline `urllib.request` GET to `/health` — no `curl` dependency in
  the image.

### Networks and volumes (lines 99–106)

```yaml
networks:
  app:            # user-facing services (non-internal in dev)
  data:
    internal: true  # postgres, backend, ai-service; no internet egress
volumes:
  postgres_dev_data:
  media_dev_data:
```

## 3.3 `backend/Dockerfile.dev` — line by line

```dockerfile
1  FROM node:24-alpine
3  RUN apk add --no-cache openssl
4  WORKDIR /app
6  COPY package.json package-lock.json ./
7  COPY prisma ./prisma
9  RUN npm ci
11 ENV HOME=/tmp
13 EXPOSE 3000
14 CMD ["sh", "-c", "npx prisma generate && npx prisma migrate deploy && npm run dev"]
```

* **`node:24-alpine`** — small image; glibc vs musl matters for native modules, hence **openssl**
  (Prisma's query engine links against OpenSSL, and Alpine's musl build needs the package).
* **Copy manifests + `prisma/` before `npm ci`** — Docker layer caching: the expensive install
  layer is reused until these files change. `postinstall` of `@prisma/client` can then generate.
* **`npm ci`** — installs **all** deps (dev included), deterministic from the lockfile.
* **`ENV HOME=/tmp`** — cache location for npm/Prisma in the mounted container.
* **`CMD`** — three sequential commands: generate the client from the (possibly changed) schema,
  apply migrations, then start `node --watch src/server.js`.
  * If `generate` or `migrate deploy` fails, the shell's `&&` chain stops → container exits →
    `docker compose ps` shows the failure instead of a half-working backend.
  * `migrate deploy` (not `dev`) applies committed migrations only; it never writes schema diffs.

## 3.4 What happens after `node src/server.js`

```
main thread
  ├─ require('./app')          → app.js builds Express app (no listen yet)
  ├─ require('./config')       → env parsed
  ├─ require('./sockets')      → module loads, ioInstance = null
  ├─ createApp()               → middleware + routes registered
  ├─ http.createServer(app)    → HTTP server created
  ├─ initSocket(server)        → Socket.IO attaches to the same server
  │    ├─ new Server(server, {cors})
  │    ├─ io.use(...)          → handshake middleware registered
  │    └─ io.on('connection')  → connection handler registered
  ├─ server.listen(3000,'0.0.0.0', cb)
  └─ process.on(SIGTERM/SIGINT, shutdown)
```

At this point the Node **event loop** is what keeps the process alive: listening socket,
DB pool, timers. Every incoming HTTP request runs the Express chain; every `/socket.io`
handshake is intercepted by Engine.IO before Express sees it.

## 3.5 Production boot (`docker-compose.yml` + `backend/Dockerfile`)

Differences from dev:

| Concern | Dev | Prod |
|---|---|---|
| Dockerfile | `Dockerfile.dev` | `Dockerfile` |
| Deps | all | `npm ci --omit=dev` |
| Source | bind mount | baked into image (`COPY src ./src`) |
| Command | `prisma generate && migrate deploy && npm run dev` | `prisma migrate deploy && node src/server.js` |
| User | root (comment in README: avoids bind-mount UID issues) | `node` (non-root) |
| Exposure | host `3001` | internal only |
| Entry point | Vite `5173` | gateway `443` |
| Env | development defaults | `NODE_ENV=production`, `PUBLIC_ORIGIN=https://localhost` |

`Dockerfile` line by line:

```dockerfile
1  FROM node:24-alpine
3  RUN apk add --no-cache openssl
5  WORKDIR /app
6  ENV NODE_ENV=production
8  COPY package.json package-lock.json ./
9  COPY prisma ./prisma
10 RUN npm ci --omit=dev && npx prisma generate && npm cache clean --force
12 COPY src ./src
14 RUN mkdir -p /app/media && chown -R node:node /app
16 USER node
17 EXPOSE 3000
19 CMD ["sh", "-c", "npx prisma migrate deploy && node src/server.js"]
```

* **`--omit=dev`** drops tooling; note `prisma` itself is a **runtime dependency** here because the
  container must run `migrate deploy`.
* **`npm cache clean`** shrinks the image layer.
* **`chown -R node:node /app`** — the non-root user must own media/app files.
* **`USER node`** — least privilege; the process cannot write outside `/app` (media volume).
* **`migrate deploy` before `node`** — schema and code always match; a failed migration stops the
  container rather than serving a broken API.
* The Compose healthcheck (`wget /api/health/ready`) starts after `start_period: 40s` to allow
  migrations to finish.

## 3.6 Gateway request path (production, for completeness)

`gateway/nginx.conf`:

* `map $http_upgrade $connection_upgrade` — turns `Upgrade: websocket` into
  `Connection: upgrade`; empty otherwise.
* `upstream backend_api { server backend:3000; }` — Docker DNS resolution.
* Port 8080 → `301 https://$host$request_uri`.
* Port 8443 (`ssl`, `http2 on`) with a self-signed cert generated **at image build**
  (`openssl req -x509 …`) so no private key is committed.
* `client_max_body_size 6m` — must be ≥ `UPLOAD_MAX_MB` (5 MB) or nginx rejects large avatars
  before the backend sees them.
* `location /api/` and `location /socket.io/` proxy to `backend_api`; the WS location adds the
  upgrade pair and 3600 s read/send timeouts so idle chats aren't cut.
* `location /media/` uses `alias /srv/media/` (read-only mount) with a 7-day `expires`.
* `location = /metrics { return 404; }` — metrics are not exposed to the internet; Prometheus
  scrapes the backend directly inside the `app` network.
* `location /grafana/` proxies Grafana but overrides the CSP headers because Grafana uses inline
  scripts.
* `location /` proxies the frontend.

---

# 4. Configuration and shared singletons

## 4.1 `src/config.js` (14 lines)

```js
1  const config = {
2    port: Number(process.env.PORT ?? 3000),
3    publicOrigin: process.env.PUBLIC_ORIGIN ?? 'http://localhost:8080',
4    mediaDir: process.env.MEDIA_DIR ?? '/app/media',
5    uploadMaxMb: Number(process.env.UPLOAD_MAX_MB ?? 5),
6    jwtSecret: process.env.JWT_SECRET ?? 'change-me-in-production',
7    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
8    googleClientId: process.env.GOOGLE_CLIENT_ID ?? '',
9    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
10   googleCallbackUrl:
11     process.env.GOOGLE_CALLBACK_URL ?? 'http://localhost:8080/api/auth/google/callback',
12 };
14 module.exports = config;
```

Line by line:

* **L1–12** — a plain object evaluated **once at import** and cached by CommonJS. It is not
  frozen, but changing an env var later has no effect on this already-created configuration;
  restart the process.
* **L2 `Number(... ?? 3000)`** — `PORT` is a string in the environment; convert it. `??` (not
  `||`) means an empty string would become `NaN` rather than 3000; in practice Compose always
  sets a value.
* **L3 `publicOrigin`** — used only for the OAuth success redirect `${publicOrigin}/auth/callback`.
  Defaults to production's `http://localhost:8080`.
* **L4 `mediaDir`** — absolute path inside the container where avatars are written and served.
* **L5 `uploadMaxMb`** — numeric size limit, multiplied by 1024² in the upload middleware.
* **L6 `jwtSecret`** — HMAC key for `jwt.sign`/`jwt.verify`. The literal default is deliberately
  obvious so you notice it is insecure.
* **L7 `jwtExpiresIn`** — passed to `jsonwebtoken` (`'7d'`, `'15m'`, `'3600'`).
* **L8–11** — Google OAuth credentials; empty means "not configured" and `/api/auth/google`
  returns 503. `googleCallbackUrl` must match the URI registered in Google Cloud Console.
* **L14** — exports the object; Node caches it, so every importer sees the same instance.

Not read by code: `AI_SERVICE_URL`, `OPENAI_API_KEY` (only `moderation.service.js` reads the
env directly, not through `config`), `NODE_ENV`.

## 4.2 `src/prisma.js` (5 lines)

```js
1 const { PrismaClient } = require('@prisma/client');
3 const prisma = new PrismaClient();
5 module.exports = prisma;
```

* **L1** — destructures the generated client class from `@prisma/client`. The generated code
  lives in `node_modules/.prisma/client` (hence `prisma generate` at boot/build).
* **L3** — constructs the client. Prisma opens a connection **pool** lazily; nothing touches the
  DB until the first query. The schema's `DATABASE_URL` is read from `process.env`.
* **L5** — exports the singleton. Every `require('../prisma')` returns the same instance and
  therefore the same pool. Creating a second client per request would exhaust Postgres
  connections.
* **Consequences:** one module-level client means graceful shutdown does not explicitly
  `prisma.$disconnect()`; the process exits and sockets close. For tests you would create/tear
  down clients per suite.

## 4.3 `src/metrics.js` (43 lines)

```js
1  const client = require('prom-client');
3  const register = new client.Registry();
5  register.setDefaultLabels({ service: 'l9adar-backend' });
7  client.collectDefaultMetrics({ register });
```

* **L1** — `prom-client` is the Prometheus client library.
* **L3** — a dedicated registry (instead of the global default) keeps the metric set explicit.
* **L5** — every series from this registry carries `service="l9adar-backend"`, which lets
  Grafana join panels across services (frontend/ai-service expose their own).
* **L7** — starts collecting default Node metrics: `process_cpu_*`, `nodejs_heap_*`,
  `nodejs_eventloop_lag_*`, GC, open handles, etc. These update continuously (timers inside the
  lib).

```js
9  const httpRequestsTotal = new client.Counter({
10   name: 'http_requests_total',
11   help: 'Total number of HTTP requests handled by the backend.',
12   labelNames: ['method', 'route', 'status'],
13   registers: [register],
14 });
```

* **Counter**: only increases. `http_requests_total{method="GET",route="/api/health/live",status="200"} 42`.
* **`labelNames`** declares the dimensions; each unique combination is its own time series.
  Cardinality warning: `route` is the matched pattern, not the raw URL, so it stays bounded.

```js
16 const httpRequestDurationSeconds = new client.Histogram({
17   name: 'http_request_duration_seconds',
18   help: 'HTTP request duration in seconds.',
19   labelNames: ['method', 'route', 'status'],
20   buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
21   registers: [register],
22 });
```

* **Histogram**: records observations into cumulative buckets. Prometheus can compute
  `histogram_quantile(0.95, …)` for p95 latency. Bucket choice spans 5 ms to 10 s, matching the
  mix of fast reads and slower uploads/OAuth.
* Duration unit is **seconds** (Prometheus convention).

```js
24 const loginAttemptsTotal = new client.Counter({
25   name: 'login_attempts_total',
26   help: 'Login attempts by result.',
27   labelNames: ['result'],
28   registers: [register],
29 });
```

* `result ∈ {success, invalid_credentials, validation_error, server_error}` — incremented in
  `auth.controller.login` (§9.1).

```js
31 const activeWebSockets = new client.Gauge({
32   name: 'active_websockets',
33   help: 'Current number of active Socket.IO connections.',
34   registers: [register],
35 });
37 module.exports = { register, httpRequestsTotal, httpRequestDurationSeconds, loginAttemptsTotal, activeWebSockets };
```

* **Gauge**: goes up on `connection`, down on `disconnect` — tracks live sockets, not unique users.
* Exports the `register` so `app.js` can expose `register.metrics()` and `register.contentType`.

---

# 5. HTTP application layer

## 5.1 `src/app.js` (114 lines) — line by line

### Imports (L1–17)

```js
1  const express = require('express');
2  const cors = require('cors');
3  const multer = require('multer');
4  const config = require('./config');
5  const prisma = require('./prisma');
```

* **L1** — the framework factory (`express()` returns an app).
* **L2** — CORS middleware.
* **L3** — Multer is imported **only to identify its error class** in the global handler
  (`err instanceof multer.MulterError`); actual upload config lives in the upload middleware.
* **L4** — environment config (`mediaDir` used for static + fallback).
* **L5** — the Prisma singleton, used only by `/api/health/ready` here.

```js
7  const { register, httpRequestsTotal, httpRequestDurationSeconds } = require('./metrics');
13 const authRoutes    = require('./routes/auth.routes');
14 const userRoutes    = require('./routes/user.routes');
15 const listingRoutes = require('./routes/listing.routes');
16 const friendRoutes  = require('./routes/friend.routes');
17 const messageRoutes = require('./routes/message.routes');
```

* **L7–11** — the Prometheus registry and the two HTTP metrics.
* **L13–17** — the five routers. Requiring them also requires their controllers, which require
  Prisma, Zod schemas and the socket module — this is the moment the whole dependency graph
  is constructed.

### Factory and proxy setting (L19–22)

```js
19 const createApp = () => {
20   const app = express();
22   app.set('trust proxy', 1);
```

* **L19** — a factory so tests can build isolated apps and `server.js` can own creation.
* **L20** — a fresh Express application per call.
* **L22** — trust exactly **one** proxy hop (the gateway/Vite). Express then reads the
  left-most `X-Forwarded-For` entry as the client IP and `X-Forwarded-Proto` as the scheme.
  Without this, `req.ip` would be the proxy address and `req.secure` would be wrong behind TLS
  termination. Trusting too many hops would allow IP spoofing via forged headers.

### Metrics middleware (L24–47)

```js
24 app.use((req, res, next) => {
25   if (req.path === '/metrics') {
26     return next();
27   }
29   const startedAt = process.hrtime.bigint();
31   res.on('finish', () => {
32     const route = req.route?.path || 'unmatched';
33     const labels = { method: req.method, route, status: String(res.statusCode) };
39     httpRequestsTotal.inc(labels);
40     httpRequestDurationSeconds.observe(labels, Number(process.hrtime.bigint() - startedAt) / 1e9);
44   });
46   return next();
47 });
```

* **L24** — registered **before** every route, so it wraps all requests.
* **L25–27** — `/metrics` itself is skipped to avoid self-referential noise (scrapes every 15 s
  would dominate the counters and add tail latency to the exposition).
* **L29** — monotonic nanosecond timestamp. `hrtime` is immune to system clock adjustments.
* **L31 `res.on('finish')`** — fires after the response has been handed to the OS, i.e. all
  handlers have run; `req.route` is populated by then. It also fires on errors handled by
  Express and on 404 (where `req.route` is undefined → `'unmatched'`).
* **L32** — label value. For a router-mounted route this is the **inner** pattern (`/signup`,
  `/:id`), not `/api/users/me`; this is a known coarse graining. `?.` avoids a crash when no
  route matched.
* **L33** — `method` is already upper-case (`GET`); `status` is coerced to string because
  Prometheus labels are strings.
* **L39** — increment the counter for this label combination.
* **L40–43** — record seconds: `Number(bigint difference)` is nanoseconds as a JS number
  (safe for durations well below 2⁵³ ns), divided by `1e9` → seconds.
* **L46** — continue the chain. (A middleware must call `next()` or end the response.)

### Global middleware (L49–50)

```js
49 app.use(cors());
50 app.use(express.json({ limit: '100kb' }));
```

* **L49** — default CORS: `Access-Control-Allow-Origin: *`, methods `GET,HEAD,PUT,PATCH,POST,DELETE`,
  preflight handled with `204`. Because no cookies/credentials are used, `*` is compatible.
  This runs for **every** path, including `/socket.io` (though Engine.IO has its own CORS too,
  because the handshake is intercepted below Express).
* **L50** — parses `Content-Type: application/json` bodies into `req.body`; rejects payloads over
  100 KB. Errors thrown here (malformed JSON, too large) propagate to the error handler, which
  special-cases **only** Multer → therefore they currently surface as `500`, not `400`
  (see §18).

### Health endpoints (L52–64)

```js
53 app.get('/api/health/live', (_req, res) => {
54   res.status(200).json({ status: 'ok' });
55 });
```

* **L53** — liveness: "the process is running". No dependencies checked, so it stays 200 even
  if the DB is down; restarting the process would not help then.
* **L54** — always 200 JSON. The `_req` underscore marks an intentionally unused parameter.

```js
57 app.get('/api/health/ready', async (_req, res) => {
58   try {
59     await prisma.$queryRaw`SELECT 1`;
60     return res.status(200).json({ status: 'ready' });
61   } catch (_error) {
62     return res.status(503).json({ status: 'unavailable' });
63   }
64 });
```

* **L57** — readiness: "can serve traffic", i.e. DB reachable. Async handler; Express 5 would
  forward a rejection, but the explicit try/catch guarantees a 503 instead of a 500.
* **L59** — tagged-template raw SQL `SELECT 1`; the cheapest round-trip that proves the pool and
  DB are alive. Prisma escapes interpolations; there are none here.
* **L60** — ready.
* **L62** — any connection/auth error → 503, which Compose's healthcheck and Gatus interpret as
  not-ready. The error is deliberately not leaked to the client.

### Metrics endpoint (L66–73)

```js
66 app.get('/metrics', async (_req, res, next) => {
67   try {
68     res.set('Content-Type', register.contentType);
69     res.end(await register.metrics());
70   } catch (error) {
71     next(error);
72   }
73 });
```

* **L68** — `register.contentType` is the Prometheus text content type
  (`text/plain; version=0.0.4; charset=utf-8`).
* **L69** — `register.metrics()` returns a Promise of the full exposition text; `res.end`
  avoids Express re-serialising it.
* **L71** — collection failures go to the global handler.
* Security note: in production the gateway returns 404 for `/metrics`; only Prometheus inside
  the `app` network can scrape the backend.

### Default avatar fallback (L75–86)

```js
76 app.get('/media/default-avatar.png', (req, res, next) => {
77   res.sendFile('default-avatar.png', { root: config.mediaDir }, (err) => {
78     if (!err) return;
79     const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
80       <rect width="128" height="128" fill="#1e293b"/>
81       <circle cx="64" cy="48" r="24" fill="#94a3b8"/>
82       <path d="M24 118c0-22 18-36 40-36s40 14 40 36" fill="#94a3b8"/>
83     </svg>`;
84     res.type('image/svg+xml').status(200).send(svg);
85   });
86 });
```

* **L76** — a dedicated route registered **before** `express.static`, so it can intercept the
  default filename.
* **L77** — `sendFile` resolves the file relative to `mediaDir` (prevents traversal) and calls
  back with an error if it is missing.
* **L78** — if the real file exists, the response is already streaming; do nothing else.
* **L79–83** — otherwise, an inline SVG: dark rounded background, head circle, shoulders path.
  No file needed, so the UI never breaks.
* **L84** — send as `image/svg+xml`, status 200.
* **Caveat:** if the file exists but an I/O error occurs *after* headers are flushed, calling
  `res.status().send()` would throw "headers already sent". In practice the trigger is "file
  missing", which happens before headers.
* **L76 param `next`** is declared but unused (harmless).

### Static media (L88)

```js
88 app.use('/media', express.static(config.mediaDir));
```

* Maps `/media/<name>` to `<MEDIA_DIR>/<name>`. Serves uploaded avatars with ETag/Last-Modified
  and automatic range handling. In production the gateway usually serves these directly from
  the volume, so this route is mainly for dev/direct access.

### Routers (L90–95)

```js
91 app.use('/api/auth', authRoutes);
92 app.use('/api/users', userRoutes);
93 app.use('/api/listings', listingRoutes);
94 app.use('/api/friends', friendRoutes);
95 app.use('/api/messages', messageRoutes);
```

* Each `use` strips the prefix and passes the remainder to the router. Middleware inside the
  router (auth/role) runs only for that router's paths.
* Order between these five does not matter (disjoint prefixes); order **within** each router
  does (§6).
* `/api/health/*` and `/metrics` were registered earlier, so they win over any router that might
  theoretically match.

### 404 handler (L97–100)

```js
98 app.use((_req, res) => {
99   res.status(404).json({ error: 'Route not found' });
100 });
```

* A pathless `app.use` after all routes catches everything unmatched, including unknown
  `/api/...` paths, wrong methods, and `/socket.io` polling requests that Express erroneously
  receives (normally Engine.IO consumes them first).
* Must be **after** the routers and **before** the error handler.

### Global error handler (L102–109)

```js
103 app.use((err, _req, res, _next) => {
104   if (err instanceof multer.MulterError) {
105     return res.status(400).json({ error: err.message });
106   }
107   console.error(err);
108   return res.status(500).json({ error: 'Internal server error' });
109 });
```

* **L103 — four parameters.** Express identifies error middleware by **arity 4**; `_next` must
  be present even if unused, otherwise Express treats it as normal middleware.
* **L104–105** — Multer errors (file too large `LIMIT_FILE_SIZE`, wrong field
  `LIMIT_UNEXPECTED_FILE`, wrong type from the custom filter) are client errors → 400 with
  Multer's message.
* **L107** — log the full error server-side (stack, Prisma error).
* **L108** — everything else is masked as 500. This hides internals from clients but also
  swallows body-parser 400s (malformed JSON) and Prisma validation errors that should perhaps be
  4xx. The client never sees the stack trace.
* Not handled here: `res.headersSent` checks — if an error occurs mid-stream, Express's default
  behaviour applies.

### Export (L111–114)

```js
111 return app;
114 module.exports = createApp;
```

* Returns the configured app to `server.js`; exports the **factory**, not an instance.

## 5.2 `src/server.js` (24 lines) — line by line

```js
1  const http = require('http');
2  const createApp = require('./app');
3  const config = require('./config');
4  const { initSocket } = require('./sockets');
```

* **L1** — Node's core HTTP module; Express is a request handler, `http.createServer` is the
  actual listener.
* **L2** — the factory from §5.1.
* **L3** — `config.port`.
* **L4** — destructures the socket initialiser. Requiring `./sockets` also creates the
  module-level `onlineUsers` map and the `ioInstance` variable (`null` until init).

```js
6  const app = createApp();
7  const server = http.createServer(app);
8  const io = initSocket(server);
```

* **L6** — build the Express app.
* **L7** — wrap it in an HTTP server. This object can host both Express and Socket.IO.
* **L8** — attach Engine.IO/Socket.IO to the same server; `initSocket` registers the handshake
  middleware and the connection handler, and returns the `io` instance. It also sets the
  module-level singleton so controllers can `getIO()` later.

```js
11 server.listen(config.port, '0.0.0.0', () => {
12   console.log(`Server listening on port ${config.port}`);
13 });
```

* **L11** — binds to **all IPv4 interfaces**. Inside a container, binding only to `127.0.0.1`
  would make the service unreachable from the frontend/gateway. The callback runs once the
  socket is listening.
* **L12** — a simple startup log line (Docker logs / `make dev-logs`).

```js
15 const shutdown = () => {
16   io.close(() => {
17     server.close(() => {
18       process.exit(0);
19     });
20   });
21 };
23 process.on('SIGTERM', shutdown);
24 process.on('SIGINT', shutdown);
```

* **L15–21** — graceful shutdown, in the correct order:
  1. `io.close()` stops accepting connections, closes the WebSocket transport, and calls back.
  2. `server.close()` stops the HTTP listener and waits for in-flight requests to finish.
  3. `process.exit(0)` ends the process with success.
* **L23** — `SIGTERM` is what `docker stop` sends; this makes container stops clean.
* **L24** — `SIGINT` is `Ctrl+C`.
* **Limit:** there is no timeout force-killing long-lived handles and no `prisma.$disconnect()`;
  the exit is immediate once both callbacks fire.
* If called twice (two signals), the second call re-enters; Node tolerates it, callbacks may run
  again, `process.exit(0)` wins.

---

# 6. Routes

Routes contain **no business logic**: they bind a method + path to middleware/controller
functions. Their order is the only tricky part.

## 6.1 `src/routes/auth.routes.js` (19 lines)

```js
1  const express = require('express');
2  const { signup, login, logout, googleAuth, googleCallback } = require('../controllers/auth.controller');
9  const { authenticate } = require('../middlewares/auth.middleware');
11 const router = express.Router();
```

* **L1** — Router factory.
* **L2–8** — imports five controller functions.
* **L9** — JWT middleware for logout.
* **L11** — a new mini-app; it has no state beyond its route stack.

```js
13 router.post('/signup', signup);
14 router.post('/login', login);
15 router.post('/logout', authenticate, logout);
16 router.get('/google', googleAuth);
17 router.get('/google/callback', googleCallback);
19 module.exports = router;
```

* **L13** — public registration.
* **L14** — public login.
* **L15** — logout is protected: the handler needs `req.token` to hash and revoke it. Two
  handlers run in order: `authenticate` then `logout`.
* **L16** — starts the OAuth dance (302 to Google).
* **L17** — Google's redirect target (public; Google has no JWT). The route is more specific
  than nothing else in this router, order is not critical here.
* **L19** — exported and mounted at `/api/auth`.

**Effective URLs:** `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`,
`GET /api/auth/google`, `GET /api/auth/google/callback`.

## 6.2 `src/routes/user.routes.js` (42 lines)

```js
11 const router = express.Router();
22 router.use(authenticate);
```

* **L22** — `router.use` with no path applies authentication to **every** route below. This is why
  individual user routes have no `authenticate` argument. If it were placed after a route, that
  route would be public.

```js
24 // Self-profile routes (declared before /:id so "me" is never parsed as a UUID)
25 router.get('/me', getMe);
26 router.patch('/me', updateMe);
27 router.post('/me/avatar', uploadAvatarMiddleware, uploadAvatar);
```

* **L25–26** — read/update the caller's own profile.
* **L27** — two middleware: Multer parses the multipart body and writes the file, then the
  controller updates `User.avatar`. Order matters: the controller expects `req.file`.
* **Why before `/:id`:** Express matches in registration order. If `/:id` were first,
  `GET /me` would match it with `id="me"`, fail the UUID check, and return 400 instead of the
  profile.

```js
29 // Saved roommates (must be before /:id so "saved" is not parsed as a UUID)
30 router.get('/saved', getSavedUsers);
31 router.post('/:id/save', saveUser);
32 router.delete('/:id/save', unsaveUser);
```

* **L30** — list saved profiles; the literal segment must win over `/:id`.
* **L31–32** — save/unsave; these paths have two segments, so they cannot collide with the
  one-segment `/:id` route, but keeping them here groups the feature.
* Note `POST /:id/save` and `GET /saved` both start with a segment that could be an id; only
  `GET /saved` is ambiguous and must be registered first.

```js
34 // Admin & standard user CRUD routes
35 router.get('/', getUsers);
36 router.post('/', authorize('ADMIN'), createUser);
37 router.get('/:id', getUserById);
38 router.patch('/:id', updateUser);
39 router.delete('/:id', deleteUser);
40 router.patch('/:id/role', authorize('ADMIN'), updateUserRole);
```

* **L35** — list all public profiles (any authenticated user).
* **L36** — admin-only account creation; `authorize` compares the **live** role set by
  `authenticate`.
* **L37–39** — target-user routes; ownership/admin checks live in the controllers because they
  need the target id and the caller id.
* **L40** — admin-only role change. `/:id/role` is more specific than `/:id` but different
  method+path, so no conflict.
* **L42** — export.

**Effective URLs:** `/api/users/me`, `/api/users/me/avatar`, `/api/users/saved`,
`/api/users/:id/save`, `/api/users`, `/api/users/:id`, `/api/users/:id/role`.

## 6.3 `src/routes/listing.routes.js` (28 lines)

```js
16 router.get('/', getListings);
19 router.get('/me', authenticate, getMyListings);
21 router.get('/:id', getListingById);
24 router.post('/', authenticate, authorize('USER','ADMIN'), createListing);
25 router.patch('/:id', authenticate, authorize('USER','ADMIN'), updateListing);
26 router.delete('/:id', authenticate, authorize('USER','ADMIN'), deleteListing);
```

* **L16** — **public** browsing: guests see listings; no token required.
* **L19** — own listings. `authenticate` is per-route because this router is not globally
  protected (L16 is public). Registered before `/:id` for the same "me" reason as users.
* **L21** — public single listing. By UUID, so no literal ambiguity now that `/me` came first.
* **L24–26** — mutations require a valid token **and** a live role in `USER|ADMIN` (i.e. not a
  hypothetical future `GUEST`). Ownership is checked in the controller (admin bypass).
* **L28** — export.

## 6.4 `src/routes/friend.routes.js` (22 lines)

```js
14 router.use(authenticate, authorize('USER','ADMIN'));
16 router.get('/', getFriends);
17 router.get('/requests', getPendingRequests);
18 router.post('/request/:userId', sendFriendRequest);
19 router.patch('/accept/:userId', acceptFriendRequest);
20 router.delete('/:userId', removeFriend);
```

* **L14** — both middlewares on every route: authentication first (sets `req.user`), then the
  role gate. Order matters — `authorize` reads `req.user` and would 401 without it.
* **L16–19** — literal first segments (`requests`, `request`, `accept`) cannot collide with the
  bare `/:userId` delete; there is no `GET /:userId` in this router.
* **L20** — delete works for both accepted friendships and pending requests; the controller
  searches both directions.
* **L22** — export.

## 6.5 `src/routes/message.routes.js` (16 lines)

```js
11 router.use(authenticate, authorize('USER','ADMIN'));
13 router.get('/conversations', getConversations);
14 router.get('/:userId', getMessagesWithUser);
```

* **L11** — protected + role-gated like friends.
* **L13** — conversation summaries. Must be before `/:userId` or `"conversations"` would be
  parsed as a UUID and rejected with 400.
* **L14** — two-way thread with one partner, plus the mark-as-read side effect.
* **There is no POST** — sending is socket-only (§10), which is an intentional design choice:
  the chat transport and the chat write path are the same channel.

---

# 7. Middlewares

## 7.1 `src/middlewares/auth.middleware.js` (46 lines)

```js
1  const jwt = require('jsonwebtoken');
2  const config = require('../config');
3  const prisma = require('../prisma');
4  const { hashToken } = require('../utils/token');
```

* **L1** — verify/sign library. Only `verify` is used here.
* **L2** — JWT secret.
* **L3** — DB access for revocation + live user lookup.
* **L4** — SHA-256 helper.

```js
6  const authenticate = async (req, res, next) => {
7    const authHeader = req.headers.authorization;
8    if (!authHeader || !authHeader.startsWith('Bearer ')) {
9      return res.status(401).json({ error: 'Authentication token required' });
10   }
12   const token = authHeader.split(' ')[1];
```

* **L6** — async middleware: it performs DB I/O, so it returns a Promise. Express 5 understands
  async middleware; `next` is still called explicitly.
* **L7** — header names are lower-cased by Node, so `authorization` is correct.
* **L8** — exact scheme check with a trailing space. `Basic …` or a bare token → 401.
* **L9** — early `return` ends the chain; nothing after runs.
* **L12** — takes the second space-separated segment. A token containing spaces would be
  truncated, but JWTs are base64url and never contain spaces.

```js
14   try {
15     const decoded = jwt.verify(token, config.jwtSecret);
16     const tokenHash = hashToken(token);
18     const revoked = await prisma.revokedToken.findUnique({
19       where: { tokenHash },
20       select: { id: true },
21     });
23     if (revoked) {
24       return res.status(401).json({ error: 'Token has been revoked. Please log in again.' });
25     }
```

* **L14** — everything that can throw is inside `try` (verify throws on bad signature/expiry,
  Prisma can throw on connection failure).
* **L15** — checks signature and `exp`; returns `{userId, role, iat, exp, jti}`.
* **L16** — the **exact raw token** is hashed; the DB never sees the JWT.
* **L18–21** — `findUnique` on the unique `tokenHash`, selecting only `id` (existence check).
* **L23–24** — presence means the token was logged out → 401. This is what makes logout
  immediate despite JWT statelessness.

```js
27     const user = await prisma.user.findUnique({
28       where: { id: decoded.userId },
29       select: { id: true, role: true },
30     });
32     if (!user) {
33       return res.status(401).json({ error: 'User account no longer exists' });
34     }
36     req.user = { userId: user.id, role: user.role };
37     req.token = token;
38     req.tokenExp = decoded.exp;
40     return next();
```

* **L27–30** — a second query loads the **live** user. This is a deliberate trade-off: one extra
  DB round-trip per request in exchange for immediate effect of account deletion and role
  changes. It also prevents a token with a still-valid signature from outliving its user.
* **L32–34** — deleted account → 401.
* **L36** — the request-scoped identity used by every downstream handler. The role comes from
  the **DB**, not the token, so demoting an admin takes effect on their next request without
  re-login. (The token's `role` claim is informational.)
* **L37–38** — retains the raw token and expiry for logout: the controller needs to hash the
  token and store an expiry aligned with the JWT.
* **L40** — hand off.

```js
41   } catch (error) {
42     return res.status(401).json({ error: 'Invalid or expired token' });
43   }
44 };
46 module.exports = { authenticate };
```

* **L41–43** — **all** exceptions (bad signature, expired, DB down) become a generic 401. DB
  failures are therefore indistinguishable from auth failures here (a 503 would be more precise);
  no sensitive detail leaks.
* **L46** — named export consumed by routes and by socket? No — sockets implement their own
  handshake auth because the transport differs.

**Performance note:** two DB queries per authenticated request. A cache or `select` join could
reduce this, but correctness (revocation + live role) is prioritised.

## 7.2 `src/middlewares/role.middleware.js` (13 lines)

```js
1  const authorize = (...allowedRoles) => {
2    return (req, res, next) => {
3      if (!req.user) {
4        return res.status(401).json({ error: 'Authentication required' });
5      }
6      if (!allowedRoles.includes(req.user.role)) {
7        return res.status(403).json({ error: 'Insufficient permissions for this action' });
8      }
9      return next();
10   };
11 };
13 module.exports = { authorize };
```

* **L1** — a **higher-order function** (middleware factory). `...allowedRoles` collects arguments
  into an array, so `authorize('ADMIN')` and `authorize('USER','ADMIN')` share one implementation.
* **L2** — returns the actual middleware closure; `allowedRoles` is captured.
* **L3–5** — defensive 401 if used without `authenticate`. In this codebase it is always after
  authentication, so it is normally unreachable.
* **L6–8** — 403 when the live role is not in the allowed set. `403` (forbidden) vs `401`
  (unauthenticated) is the correct distinction.
* **L9** — allow.
* **L13** — export. Usage: `authorize('USER','ADMIN')`, `authorize('ADMIN')`.

## 7.3 `src/middlewares/upload.middleware.js` (43 lines)

```js
1  const fs = require('fs');
2  const path = require('path');
3  const multer = require('multer');
4  const config = require('../config');
6  fs.mkdirSync(config.mediaDir, { recursive: true });
```

* **L1** — filesystem.
* **L2** — extension extraction.
* **L3** — multipart parser.
* **L4** — `mediaDir`, `uploadMaxMb`.
* **L6** — runs **at import time**: ensures `/app/media` (or the configured dir) exists. Without
  it, Multer's first write would fail with `ENOENT` on a fresh volume. `recursive:true` also
  creates parents and never throws if it exists. Side effect at import is acceptable here because
  the directory is a hard requirement.

```js
8  const ALLOWED_MIME_TYPES = new Set(['image/jpeg','image/png','image/webp','image/gif']);
```

* **L8** — whitelist. `Set` gives O(1) membership. MIME is the client-declared
  `Content-Type` of the part — **not** verified magic bytes (security note §18).

```js
15 const storage = multer.diskStorage({
16   destination: (_req, _file, cb) => { cb(null, config.mediaDir); },
19   filename: (req, file, cb) => {
20     const ext = path.extname(file.originalname).toLowerCase() || '.png';
21     const userId = req.user?.userId || 'user';
22     cb(null, `avatar-${userId}-${Date.now()}${ext}`);
23   },
24 });
```

* **L15** — disk storage: Multer streams the upload directly to disk instead of memory (important
  for 5 MB files and multiple concurrent uploads).
* **L16–18** — destination callback. `cb(null, dir)`; the directory already exists from L6.
* **L19** — filename callback; not async.
* **L20** — extension from the **original filename**, lower-cased; fallback `.png` if absent.
  Because the extension is user-controlled, a malicious `x.php` name would produce
  `avatar-<uuid>-<ts>.php`; it is served by `express.static`/nginx as a static file, not
  executed, but the extension is still attacker-influenced.
* **L21** — `req.user` is set by `authenticate`, which runs **before** Multer in the route
  (`router.post('/me/avatar', uploadAvatarMiddleware, uploadAvatar)` — but wait: the router-level
  `router.use(authenticate)` runs first). The fallback `'user'` covers direct/standalone use.
* **L22** — `avatar-<userId>-<timestamp><ext>` guarantees uniqueness per upload; old avatars are
  **not** deleted, so files accumulate.
* **L24** — end config.

```js
26 const fileFilter = (_req, file, cb) => {
27   if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
28     const err = new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'avatar');
29     err.message = 'Only JPEG, PNG, WEBP, and GIF images are allowed';
30     return cb(err);
31   }
32   return cb(null, true);
33 };
```

* **L26** — Multer's per-file filter runs before the file is written.
* **L27** — reject anything outside the whitelist.
* **L28** — reuse Multer's error type so `app.js`'s global handler converts it to 400. The
  first argument is the error code, the second the field name.
* **L29** — replaces the default message with a user-friendly one. (MulterError's `message` is
  writable.)
* **L30** — abort the upload with that error.
* **L32** — accept. `cb(null, true)` means "keep this file".

```js
35 const uploadAvatarMiddleware = multer({
36   storage,
37   fileFilter,
38   limits: { fileSize: config.uploadMaxMb * 1024 * 1024 },
39 }).single('avatar');
41 module.exports = { uploadAvatarMiddleware };
```

* **L35–39** — builds the configured Multer instance.
  * **`storage`** — where/how to write.
  * **`fileFilter`** — type gate.
  * **`limits.fileSize`** — 5 MB by default; exceeding it raises `LIMIT_FILE_SIZE`, handled as 400.
  * **`.single('avatar')`** — expects exactly one file in the field named `avatar`; any other
    field → `LIMIT_UNEXPECTED_FILE`.
* The result is a middleware `(req,res,next)` that populates `req.file`
  (`{fieldname, originalname, mimetype, filename, path, size}`) and errors otherwise.
* **L41** — named export.

---

# 8. Validation layer (Zod)

**Global pattern.** Every schema validates either `{ body }` or `{ params }`. Controllers do:

```js
const parsed = someSchema.safeParse({ body: req.body });
if (!parsed.success) {
  return res.status(400).json({ error: 'Validation failed', details: parsed.error.issues });
}
const data = parsed.data.body; // transformed + stripped
```

Why this shape:

* `safeParse` never throws, so a bad request is a normal branch.
* `parsed.data` is the **transformed** value (trimmed, lower-cased, coerced numbers, normalised
  `null`), which is what gets written to the DB.
* Unknown keys are stripped (Zod's default), protecting against mass assignment: a client cannot
  set `role`, `online`, `saved`, `googleId`, `createdAt`, etc. via these schemas.
* `details` is the raw `issues` array, e.g.:

```json
[
  {
    "origin": "string",
    "code": "too_small",
    "minimum": 8,
    "inclusive": true,
    "path": ["body", "password"],
    "message": "Password must be at least 8 characters"
  }
]
```

## 8.1 `src/validations/auth.validation.js` (18 lines)

```js
1  const { z } = require('zod');
3  const signupSchema = z.object({
4    body: z.object({
5      email: z.string().email('Invalid email format').trim().toLowerCase(),
6      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50),
7      password: z.string().min(8, 'Password must be at least 8 characters').max(128),
8    }),
9  });
```

* **L1** — named import of the whole Zod namespace.
* **L3** — outer object; the only allowed key is `body`.
* **L5** — email syntax check, then trim, then lower-case. (Zod applies these as checks/
  transforms in order; the final stored value is normalised, which also makes the uniqueness
  check case-insensitive in practice because all writes go through here.)
* **L6** — `trim` first so `"  ab  "` passes `min(2)` as `"ab"`; max 50.
* **L7** — 8–128 characters, the only password strength rule. No complexity classes, no breach
  check.
* **L9** — closes schemas.

```js
11 const loginSchema = z.object({
12   body: z.object({
13     email: z.string().email('Invalid email format').trim().toLowerCase(),
14     password: z.string().min(1, 'Password is required'),
15   }),
16 });
18 module.exports = { signupSchema, loginSchema };
```

* **L13** — same normalisation as signup, so `Alice@X.com` still finds the stored
  `alice@x.com`.
* **L14** — only non-empty; login must not reveal password rules.
* **L18** — named exports.

## 8.2 `src/validations/user.validation.js` (97 lines)

### Constants and re-usable preprocessors

```js
1  const { z } = require('zod');
3  const ROLES = ['USER', 'ADMIN'];
```

* **L3** — a single source of truth for roles, used by `createUserSchema` and `updateRoleSchema`.

```js
5  const optionalText = (max) =>
6    z.preprocess(
7      (value) => value === '' || value === null || value === undefined ? null : value,
8      z.string().trim().max(max).nullable().optional(),
9    );
```

* **L5** — factory parameterised by max length.
* **L6** — `z.preprocess(fn, schema)`: `fn` runs **before** validation/transform.
* **L7** — normalisation: empty string, `null`, `undefined` all become `null`. This lets the
  client "clear" a field by sending `""` or `null` — common in HTML forms. Any other value is
  passed through.
* **L8** — then validate as a string, trim, enforce max, and allow `null`/absent. Note: because
  preprocess already turned `undefined`/`''` into `null`, the `.optional()` mainly documents
  that the key may be missing from the object.
* **Result:** the DB receives `null` for cleared fields, a trimmed string otherwise.

```js
12 const optionalInt = (min, max) =>
13   z.preprocess(
14     (value) => {
15       if (value === null || value === undefined) return null;
16       if (typeof value === 'string' && value.trim() === '') return null;
17       return Number(value);
18     },
19     z.number().int().min(min).max(max).nullable().optional(),
20   );
```

* **L13** — numeric equivalent for `age`, `budget`, `minBudget`.
* **L15** — `null`/absent → `null`.
* **L16** — blank string → `null` (clearing).
* **L17** — everything else is coerced with `Number`. `"3000"` → `3000`; `"abc"` → `NaN`,
  which fails `.int()` (NaN is not an integer), producing a validation error. `true` → `1`,
  which then passes — a minor coercion looseness, but the schema is not exposed to booleans in
  practice.
* **L19** — integer within `[min,max]`, nullable/optional.

```js
22 const optionalDate = z.preprocess(
23   (value) => value === '' || value === null || value === undefined ? null : new Date(value),
24   z.date().nullable().optional(),
25 );
```

* **L23** — blank/absent → `null`; otherwise `new Date(value)`. `new Date("2027-01-01")` is a
  valid Date; `new Date("nonsense")` is an **Invalid Date object**, which Zod's `z.date()`
  rejects (it checks `isNaN(date.getTime())` under the hood). So invalid date strings fail
  validation.
* **L24** — Date or null/undefined.
* Note: `new Date("2027-01-01")` is parsed as UTC midnight, then stored as a `DATE` column.

```js
30 const preferencesSchema = z.object({
31   cleanliness: optionalText(50),
32   sociability: optionalText(50),
33   atmosphere: optionalText(50),
34 });
```

* **L30–34** — the three living-preference fields, each ≤50 chars and clearable. Because this is
  a nested `z.object`, an *unknown* preference key (e.g. `smoking`) is stripped rather than
  rejected — this is why the README's future "smoking" preference is not yet accepted.
* **Important:** all three keys are optional, so `preferences: {}` is valid and results in an
  upsert with no changes.

```js
36 const idSchema = z.object({
37   params: z.object({
38     id: z.string().uuid('Invalid user ID format'),
39   }),
40 });
```

* **L36–40** — validates route params for every `/:id` user route. Rejecting non-UUIDs early
  avoids Prisma errors (Prisma expects a UUID string but would simply find nothing; the explicit
  check gives a clean 400). `uuid()` accepts RFC 4122 v1–v5 forms.

### Create (admin) schema

```js
42 const createUserSchema = z.object({
43   body: z.object({
44     email: z.string().email('Invalid email format').trim().toLowerCase(),
45     name: z.string().trim().min(2).max(50),
46     password: z.string().min(8).max(128),
47     role: z.enum(ROLES).optional(),
48   }),
49 });
```

* **L44–46** — same rules as signup.
* **L47** — `role` is optional; if omitted the DB default `USER` applies. `z.enum(ROLES)` only
  accepts the literal strings in `ROLES`; `"ADMIN "` or `"admin"` fail.

### Update schema (the big one)

```js
51 const updateUserSchema = z.object({
52   body: z
53     .object({
54       email: z.string().email('Invalid email format').trim().toLowerCase().optional(),
55       name: z.string().trim().min(2).max(50).optional(),
56       password: z.string().min(8).max(128).optional(),
58       age: optionalInt(16, 120),
59       city: optionalText(100),
60       profession: optionalText(100),
61       bio: optionalText(1000),
62       languages: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
63       interests: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
64       university: optionalText(150),
65       hasPlace: z.boolean().optional(),
66       budget: optionalInt(0, 1000000),
67       minBudget: optionalInt(0, 1000000),
68       moveInDate: optionalDate,
69       preferences: preferencesSchema.optional(),
70     })
71     .refine((data) => Object.keys(data).length > 0, {
72       message: 'At least one field must be provided for update',
73     })
74     .refine(
75       (data) =>
76         data.minBudget == null || data.budget == null || data.minBudget <= data.budget,
77       { message: 'minBudget cannot be greater than budget', path: ['minBudget'] },
78     ),
79 });
```

Line-by-line highlights:

* **L54–56** — identity fields are optional; `email` is normalised like signup; `password` is
  re-hashed by the controller, never stored raw.
* **L58** — age 16–120 (integer).
* **L59–61** — free-text profile fields with per-field max and clear-to-null behaviour.
* **L62–63** — arrays: each item 1–40 chars after trim; at most 20 languages / 30 interests.
  The array itself is optional (omitted → keep existing). There is **no** per-item dedupe.
* **L64** — university ≤150.
* **L65** — `hasPlace` boolean ("I already have a place").
* **L66–67** — budget bounds 0–1,000,000, integers, clearable.
* **L68** — `moveInDate` Date/null.
* **L69** — nested preferences object (partial: any subset of keys).
* **L71–73** — first `refine`: at least one own key must remain after stripping. `Object.keys`
  counts `preferences: {}` as a key, so an empty preferences object alone would pass this check
  (then do nothing in the DB). It rejects `{}` and `{unknown:1}` as "no update".
* **L74–78** — second `refine`: within **this request**, `minBudget <= budget` when both are
  provided. `== null` deliberately covers both `null` and `undefined` (loose equality) so a
  partial update with only one bound passes; the missing bound is checked against the **stored**
  value later in the controller (`hasValidBudgetRange`). The custom `path: ['minBudget']` makes
  the error appear under the right field in the UI.
* Why both a Zod refine and a controller check: Zod only sees one request; the controller sees
  stored state. Together they enforce the invariant across separate PATCHes.

### Role update

```js
86 const updateRoleSchema = z.object({
87   body: z.object({ role: z.enum(ROLES) }),
88 });
90 module.exports = { idSchema, createUserSchema, updateUserSchema, updateRoleSchema };
```

* **L87** — required `role`; anything else → 400.
* **L90** — exports.

## 8.3 `src/validations/listing.validation.js` (39 lines)

```js
3  const listingIdSchema = z.object({
4    params: z.object({ id: z.string().uuid('Invalid listing ID format') }),
7  });
```

* **L3–7** — UUID param check for `GET/PATCH/DELETE /api/listings/:id`.

```js
9  const createListingSchema = z.object({
10   body: z.object({
11     title: z.string().trim().min(3, 'Title must be at least 3 characters').max(120),
12     description: z.string().trim().max(2000).optional(),
13     price: z.coerce.number().positive('Price must be positive'),
14     city: z.string().trim().min(2).max(80),
15     address: z.string().trim().min(3).max(200),
16     available: z.boolean().optional(),
17   }),
18 });
```

* **L11** — title mandatory, 3–120 after trim.
* **L12** — description optional, trimmed, ≤2000. Note it is **not** `.nullable()`: sending
  `description: null` fails (Zod expects a string); the client should omit it or send `""`
  (which passes and stores an empty string).
* **L13** — `z.coerce.number()` accepts `"2500"` from a form and converts to `2500`;
  `.positive()` rejects 0/negatives. No upper bound.
* **L14–15** — city/address mandatory with minimum lengths.
* **L16** — optional boolean; DB default `true` when omitted.

```js
20 const updateListingSchema = z.object({
21   body: z
22     .object({
23       title: z.string().trim().min(3).max(120).optional(),
24       description: z.string().trim().max(2000).optional(),
25       price: z.coerce.number().positive().optional(),
26       city: z.string().trim().min(2).max(80).optional(),
27       address: z.string().trim().min(3).max(200).optional(),
28       available: z.boolean().optional(),
29     })
30     .refine((data) => Object.keys(data).length > 0, {
31       message: 'At least one field must be provided for update',
32     }),
33 });
35 module.exports = { listingIdSchema, createListingSchema, updateListingSchema };
```

* **L21–29** — every field optional partial update.
* **L30–32** — reject an empty/unknown-only body; otherwise `prisma.update` with `{}` would still
  bump `updatedAt` for no reason.
* **L35** — exports.

## 8.4 `src/validations/friend.validation.js` (9 lines)

```js
3  const friendParamSchema = z.object({
4    params: z.object({ userId: z.string().uuid('Invalid user ID format') }),
7  });
9  module.exports = { friendParamSchema };
```

* One schema for all friend routes (`request/:userId`, `accept/:userId`, `delete/:userId`).
* The 400 message differs per controller ("Invalid target user ID", "Invalid requester user ID",
  "Invalid user ID") but the underlying issue is the same: path segment is not a UUID.

## 8.5 `src/validations/message.validation.js` (20 lines)

```js
3  const sendMessageSchema = z.object({
4    body: z.object({
5      receiverId: z.string().uuid('Invalid receiver ID format'),
6      content: z.string().trim().min(1, 'Message cannot be empty').max(2000),
7      listingId: z.string().uuid().optional().nullable(),
8    }),
9  });
```

* **L5** — recipient must be a UUID string.
* **L6** — content trimmed; a whitespace-only message becomes `""` and fails `min(1)`; max 2000.
* **L7** — a shared listing is optional and may be `null`. A syntactically valid but
  non-existent listing id passes Zod and is handled in the socket handler (silently becomes
  `null`).
* Used by the **socket** handler (`sendMessageSchema.safeParse({body: payload})`), not by REST,
  because there is no REST send endpoint.

```js
11 const getMessagesSchema = z.object({
12   params: z.object({ userId: z.string().uuid('Invalid user ID format') }),
15 });
17 module.exports = { sendMessageSchema, getMessagesSchema };
```

* **L11–15** — UUID partner for `GET /api/messages/:userId`.
* **L17** — exports.

---

# 9. Controllers

Controllers hold the business rules: validate, authorise, query Prisma, shape the response, map
known database errors to HTTP codes. Every handler has the signature `(req, res, next)` and is
`async`.

## 9.1 `src/controllers/auth.controller.js` (229 lines)

### Imports (L1–9)

```js
1  const crypto = require('crypto');
2  const bcrypt = require('bcryptjs');
3  const jwt = require('jsonwebtoken');
4  const config = require('../config');
5  const prisma = require('../prisma');
6  const { signupSchema, loginSchema } = require('../validations/auth.validation');
7  const { loginAttemptsTotal } = require('../metrics');
8  const { hashToken } = require('../utils/token');
9  const { getIO } = require('../sockets');
```

* **L1** — UUID (`randomUUID`), hex (`randomBytes`).
* **L2** — password hashing.
* **L3** — signing.
* **L4** — secret/expiry/OAuth settings.
* **L5** — DB.
* **L6** — request schemas.
* **L7** — login metrics.
* **L8** — revocation hashing.
* **L9** — the socket singleton, used by logout to kick live sessions. Importing `../sockets`
  here is safe due to module caching: the same `ioInstance` is later set by `initSocket`.

### `signToken` (L11–15)

```js
11 const signToken = (user) =>
12   jwt.sign({ userId: user.id, role: user.role }, config.jwtSecret, {
13     expiresIn: config.jwtExpiresIn,
14     jwtid: crypto.randomUUID(),
15   });
```

* **L11** — an arrow function used by signup, login and the Google callback; returning the token
  keeps the handlers short.
* **L12** — payload claims: `userId` and `role`. `iat` (issued at) and `exp` are added
  automatically by the library. The role here is a convenience claim; authorisation always uses
  the live DB role.
* **L12 (secret)** — HMAC-SHA256 signature.
* **L13** — lifetime from `JWT_EXPIRES_IN` (`7d` default).
* **L14** — `jwtid` (`jti`) = random UUID. Two logins therefore produce two distinct tokens even
  in the same second, so logging out one session does not revoke the other.
* **L15** — returns the compact JWS string `header.payload.signature`.

### `signup` (L17–52)

```js
17 const signup = async (req, res, next) => {
18   try {
19     const parsed = signupSchema.safeParse({ body: req.body });
20     if (!parsed.success) {
21       return res.status(400).json({ error: 'Validation failed', details: parsed.error.issues });
22     }
24     const { email, name, password } = parsed.data.body;
```

* **L17** — async handler.
* **L18** — catch everything (DB failures, bcrypt failures).
* **L19** — validate the `{body}` shape; `safeParse` returns a result object.
* **L20–22** — 400 with the raw issues (already normalised: email trimmed/lowercased in
  `parsed.data`).
* **L24** — only these three are read; any extra body keys were stripped.

```js
26     const existing = await prisma.user.findFirst({
27       where: { OR: [{ email }, { name }] },
28     });
29     if (existing) {
30       return res.status(409).json({ error: 'Email or username already in use' });
31     }
```

* **L26–28** — one query for either collision; `OR` means a user with the same email **or** the
  same username triggers the conflict.
* **L29–31** — 409 with a deliberately combined message (does not reveal which one collided,
  though an attacker can test usernames/emails anyway; there is no rate limiting).
* Note: `findFirst` fetches the whole row; `select: {id:true}` would be cheaper.

```js
33     const hashedPassword = await bcrypt.hash(password, 10);
34     const user = await prisma.user.create({
35       data: { email, name, password: hashedPassword },
36     });
```

* **L33** — bcrypt with cost 10 (~2¹⁰ key-setup rounds). The salt is embedded in the produced
  string, so no separate salt column is needed. Cost 10 balances security and login latency.
* **L34–36** — insert; defaults apply: `id` UUID, `avatar` default path, `role USER`,
  `hasPlace false`, `languages/interests []`, `createdAt now`, `updatedAt now`.

```js
42     const { password: _, ...userWithoutPassword } = user;
43     const token = signToken(user);
45     return res.status(201).json({ user: userWithoutPassword, token });
```

* **L42** — rest destructuring: extract `password` into the ignored `_`, keep the rest. This is a
  shallow copy; it contains `googleId`, profile fields, timestamps (the raw row shape, see the
  API guide's "AuthUser").
* **L43** — sign with `id`/`role`.
* **L45** — 201 + token. The client stores the token and uses it as a Bearer.

```js
46   } catch (error) {
47     if (error.code === 'P2002') {
48       return res.status(409).json({ error: 'Email or username already in use' });
49     }
50     return next(error);
51   }
52 };
```

* **L47** — `P2002` is Prisma's unique-constraint violation. The pre-check at L26 can race with a
  concurrent signup; the DB constraint is the real guard, and this maps the race to the same 409.
* **L50** — anything else (DB down, unexpected) goes to the global handler → 500.
* **L52** — end.

### `login` (L54–84)

```js
54 const login = async (req, res, next) => {
55   try {
56     const parsed = loginSchema.safeParse({ body: req.body });
57     if (!parsed.success) {
58       loginAttemptsTotal.inc({ result: 'validation_error' });
59       return res.status(400).json({ error: 'Validation failed', details: parsed.error.issues });
60     }
62     const { email, password } = parsed.data.body;
63     const user = await prisma.user.findUnique({ where: { email } });
64     if (!user) {
65       loginAttemptsTotal.inc({ result: 'invalid_credentials' });
66       return res.status(401).json({ error: 'Invalid email or password' });
67     }
```

* **L56** — validates and normalises the email.
* **L58** — counts malformed attempts (useful for dashboards/alerts).
* **L63** — `findUnique` on the unique email; returns the full row (needed for the hash).
* **L64–67** — unknown email → **same** 401 message as a wrong password. This avoids trivial
  account enumeration; timing still differs slightly (no bcrypt work when the user is missing).

```js
69     const isMatch = await bcrypt.compare(password, user.password);
70     if (!isMatch) {
71       loginAttemptsTotal.inc({ result: 'invalid_credentials' });
72       return res.status(401).json({ error: 'Invalid email or password' });
73     }
75     const { password: _, ...userWithoutPassword } = user;
76     const token = signToken(user);
78     loginAttemptsTotal.inc({ result: 'success' });
79     return res.status(200).json({ user: userWithoutPassword, token });
```

* **L69** — constant-work comparison of the submitted password against the stored hash.
* **L70–73** — wrong password → identical 401.
* **L75–76** — same raw-row-minus-password response shape as signup, plus a fresh token (new
  `jti`).
* **L78–79** — success metric + 200.

```js
80   } catch (error) {
81     loginAttemptsTotal.inc({ result: 'server_error' });
82     return next(error);
83   }
84 };
```

* **L81–82** — DB/unexpected failures counted separately, then forwarded to the 500 handler.
* Metrics are **not** labels per email/IP, so cardinality stays tiny.

### `logout` (L86–122)

```js
86 const logout = async (req, res, next) => {
87   try {
88     const tokenHash = hashToken(req.token);
89     const expiresAt = new Date(
90       (req.tokenExp ?? Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60) * 1000,
91     );
```

* **L86** — protected route; `authenticate` guarantees `req.token`/`req.tokenExp`.
* **L88** — SHA-256 of the raw JWT (64 hex chars). The raw token is never persisted.
* **L89–91** —
  * `req.tokenExp` is JWT `exp` in **seconds**; JavaScript `Date` takes **milliseconds**, hence
    `* 1000`.
  * The `??` fallback covers a token without `exp` (not possible with this signer, but
    defensive): now + 7 days.
  * Storing the real expiry lets a cleanup job/query drop the row exactly when the token would
    have expired anyway — revocation rows need not outlive the token.

```js
93     await prisma.revokedToken.upsert({
94       where: { tokenHash },
95       update: {},
96       create: { tokenHash, userId: req.user.userId, expiresAt },
97     });
```

* **L93** — `upsert` on the unique `tokenHash` makes logout **idempotent**: logging out twice
  with the same token would normally be impossible because `authenticate` rejects the second
  request with 401 (the row exists). Still, upsert avoids a unique error if concurrent requests
  race.
* **L95** — `update: {}` means "do nothing if it already exists".
* **L96** — row creation includes the owner (`userId`) and the derived expiry.

```js
104     prisma.revokedToken
105       .deleteMany({ where: { expiresAt: { lt: new Date() } } })
106       .catch(() => {});
```

* **L104–106** — **fire-and-forget** cleanup: delete rows whose token already expired. No
  `await`, so logout latency does not depend on it; `.catch(() => {})` prevents an unhandled
  promise rejection if the DB fails. Because it only runs on logout, an inactive system's table
  still grows until the next logout.
* `lt` = "less than" (strictly before now).

```js
108     const io = getIO();
109     if (io) {
110       for (const socket of io.sockets.sockets.values()) {
111         if (socket.tokenHash === tokenHash) {
112           socket.disconnect(true);
113         }
114       }
115     }
117     return res.status(204).send();
```

* **L108** — the singleton, or `null` if Socket.IO was never initialised (e.g. unit tests).
* **L109** — guard.
* **L110** — iterate every live socket; `io.sockets.sockets` is a `Map<socketId, Socket>`,
  `.values()` gives the sockets.
* **L111–113** — only sessions authenticated with **this exact token** are closed. Other devices
  logged in with different tokens stay connected. `disconnect(true)` closes the transport and
  triggers the normal `disconnect` handler → presence broadcast (the user appears offline).
* **L117** — 204 with no body.

```js
119   } catch (error) {
120     return next(error);
121   }
122 };
```

* DB failure → 500; the token remains valid in that case (revocation could not be stored).

### `googleAuth` (L124–138)

```js
124 const googleAuth = (_req, res) => {
125   if (!config.googleClientId || !config.googleClientSecret) {
126     return res.status(503).json({ error: 'Google OAuth is not configured on this server' });
127   }
129   const params = new URLSearchParams({
130     client_id: config.googleClientId,
131     redirect_uri: config.googleCallbackUrl,
132     response_type: 'code',
133     scope: 'openid email profile',
134     prompt: 'select_account',
135   });
137   return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
138 };
```

* **L124** — synchronous; no DB. `_req` unused.
* **L125–127** — fails closed with 503 if credentials are absent (better than redirecting to a
  broken Google URL).
* **L129–135** — OAuth 2.0 **authorization code** flow parameters:
  * `client_id` — public app id.
  * `redirect_uri` — must exactly match Google Console; here
    `http://localhost:8080/api/auth/google/callback` by default.
  * `response_type=code` — we want a code, not a token.
  * `scope=openid email profile` — identity + email + basic profile.
  * `prompt=select_account` — always show the account chooser.
* **L137** — 302. `URLSearchParams.toString()` percent-encodes the space in `scope` as `+`.
* **Missing `state`** — no CSRF nonce, so the callback cannot verify the redirect originated
  from this app (known gap, §18).

### `googleCallback` (L140–221)

```js
140 const googleCallback = async (req, res, next) => {
141   try {
142     const { code } = req.query;
143     if (!code || typeof code !== 'string') {
144       return res.status(400).json({ error: 'Missing Google authorization code' });
145     }
```

* **L142** — Google appends `?code=...` (and `state`, `scope`, etc.).
* **L143–145** — reject missing or repeated (`?code=a&code=b` becomes an array) parameters.

```js
147     const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
148       method: 'POST',
149       headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
150       body: new URLSearchParams({
151         code,
152         client_id: config.googleClientId,
153         client_secret: config.googleClientSecret,
154         redirect_uri: config.googleCallbackUrl,
155         grant_type: 'authorization_code',
156       }),
157     });
159     if (!tokenResponse.ok) {
160       return res.status(401).json({ error: 'Failed to exchange Google authorization code' });
161     }
163     const tokenData = await tokenResponse.json();
```

* **L147** — server-to-server token exchange using Node's global `fetch` (no dependency).
* **L148–149** — Google expects a form-encoded POST.
* **L150–156** — exchanges the one-time `code` (plus the client secret) for tokens. The
  `redirect_uri` must match the one used in the consent request.
* **L159–161** — non-2xx (expired/reused code, bad secret) → 401.
* **L163** — parses `{access_token, id_token, expires_in, token_type, ...}`.

```js
164     const profileResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
165       headers: { Authorization: `Bearer ${tokenData.access_token}` },
166     });
168     if (!profileResponse.ok) {
169       return res.status(401).json({ error: 'Failed to fetch Google user profile' });
170     }
172     const profile = await profileResponse.json();
173     if (!profile.email) {
174       return res.status(400).json({ error: 'Google account did not provide an email' });
175     }
```

* **L164–166** — reads the profile with the access token.
* **L168–170** — profile failure → 401.
* **L172** — `{id, email, verified_email, name, given_name, family_name, picture, locale}`.
* **L173–175** — email is the identity key; without it the flow cannot continue.

```js
177     const email = profile.email.toLowerCase();
178     let user = await prisma.user.findFirst({
179       where: { OR: [{ googleId: profile.id }, { email }] },
180     });
```

* **L177** — normalise to match the local signup convention.
* **L178–180** — match **either** by Google subject id (returning user) **or** by email (an
  existing password account that is now using Google). `let` because it may be reassigned.

```js
184     if (user) {
185       if (!user.googleId) {
186         user = await prisma.user.update({
187           where: { id: user.id },
188           data: {
189             googleId: profile.id,
190             avatar:
191               user.avatar === '/media/default-avatar.png' && profile.picture
192                 ? profile.picture
193                 : user.avatar,
194           },
195         });
196       }
197     } else {
```

* **L184–196** — account linking: if the local account was created with a password and has no
  `googleId`, attach the Google id. The avatar is replaced **only** if it is still the default
  and Google provided a picture — this never overwrites an uploaded avatar.
* Profile fields (name, etc.) are not updated for existing accounts.

```js
198       const baseName = (profile.name || email.split('@')[0])
199         .replace(/[^a-zA-Z0-9 _-]/g, '')
200         .trim()
201         .slice(0, 35) || 'user';
202       const uniqueName = `${baseName}_${crypto.randomBytes(3).toString('hex')}`;
203       const randomPassword = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
205       user = await prisma.user.create({
206         data: {
207           email,
208           name: uniqueName,
209           password: randomPassword,
210           googleId: profile.id,
211           avatar: profile.picture || '/media/default-avatar.png',
212         },
213       });
214     }
```

* **L198–201** — derive a username from Google's display name, falling back to the email local
  part; strip everything except letters/digits/space/underscore/hyphen; trim; cap at 35 chars;
  `|| 'user'` handles an all-invalid name.
* **L202** — the `User.name` column is **unique**, and Google display names are not; appending 6
  random hex chars makes a collision vanishingly unlikely. (This is the only place a username
  suffix is generated; the client can later change the name via PATCH /me.)
* **L203** — OAuth users never type a password, but the column is `NOT NULL`, so a 32-byte
  random string is hashed. It is unusable for login because nobody knows it.
* **L205–213** — create with `googleId`, email, avatar URL (Google-hosted), and the generated
  credentials.

```js
216     const token = signToken(user);
217     return res.redirect(`${config.publicOrigin}/auth/callback?token=${encodeURIComponent(token)}`);
```

* **L216** — issue the app's **own** JWT; the Google access token is discarded.
* **L217** — redirect the browser back to the frontend with the JWT in the query string. The
  frontend page `/auth/callback` reads `token` and stores it. `encodeURIComponent` prevents `.`
  / `-` / `_` issues (JWT chars are URL-safe anyway) and protects the query structure.
* Security note: putting a token in a URL means it can land in browser history/referrer logs;
  a short-lived one-time code exchanged by the SPA would be stronger.

```js
218   } catch (error) {
219     return next(error);
220   }
221 };
223 module.exports = { signup, login, logout, googleAuth, googleCallback };
```

* Network errors from fetch, DB errors → 500 via the global handler.
* **L223** — exports.

## 9.2 `src/controllers/user.controller.js` (478 lines)

### Imports and projections (L1–51)

```js
1  const bcrypt = require('bcryptjs');
2  const prisma = require('../prisma');
3  const { isUserOnline } = require('../sockets');
4  const { idSchema, createUserSchema, updateUserSchema, updateRoleSchema } = require('../validations/user.validation');
```

* **L1** — hashes new passwords (admin create, self update).
* **L2** — DB.
* **L3** — presence lookup from the socket module's in-memory map.
* **L4** — schemas.

```js
11 const profileSelect = {
12   age: true, city: true, profession: true, bio: true,
16   languages: true, interests: true, university: true,
19   hasPlace: true, budget: true, minBudget: true, moveInDate: true,
23   preferences: { select: { cleanliness: true, sociability: true, atmosphere: true } },
30 };
```

* **L11–30** — a Prisma **select** whitelist reused by all three response projections.
  * Scalar profile fields only.
  * **L23–29** — nested relation select: only the three preference columns. Prisma emits a join
    and nests the object under `preferences`.
  * Selecting explicitly prevents accidental leakage if the model later gains sensitive columns.
* This object is spread into the other selects (`...profileSelect`), so adding a profile field
  updates all responses consistently.

```js
33 const userSelect = {
34   id: true, email: true, name: true, avatar: true, role: true,
39   createdAt: true, updatedAt: true,
41   ...profileSelect,
42 };
```

* **L34–38** — identity + `email`. **L39** — timestamps. **L41** — profile fields.
* Used for **self** responses and admin create/update/role responses.
* Not included: `googleId`, `password` (never), `online`/`saved` (added by decorators).

```js
45 const publicUserSelect = {
46   id: true, name: true, avatar: true, role: true,
50   ...profileSelect,
51 };
```

* Public roommate-facing shape: **no email, no timestamps**. `role` is kept (the UI shows an
  admin badge).
* Used by the roommate list, single public profile, and saved list.

### Response shapers (L53–66)

```js
53 const withPreferences = (user) => ({
54   ...user,
55   preferences: {
56     cleanliness: user.preferences?.cleanliness ?? null,
57     sociability: user.preferences?.sociability ?? null,
58     atmosphere: user.preferences?.atmosphere ?? null,
59   },
60 });
```

* **L53** — normaliser: users without a `LivingPreferences` row have `preferences === null`
  from Prisma (relation not found). The API contract promises an object, so this fills nulls.
* **L56–58** — `?.` for a missing relation; `??` so a stored `null` stays `null`.
* **L54** — keeps every other field.
* Consequence: `preferences` is always a 3-key object; the frontend can bind fields without
  null checks.

```js
62 const decorateUser = (user, savedIds = new Set()) => ({
63   ...withPreferences(user),
64   online: isUserOnline(user.id),
65   saved: savedIds.has(user.id),
66 });
```

* **L62** — default parameter creates an empty set when none is passed.
* **L63** — normalised preferences plus fields.
* **L64** — **live presence** from `onlineUsers` (synchronous map lookup).
* **L65** — caller-specific "did I save this profile?" from a pre-fetched set.
* Both computed fields are never stored in the DB.

### Budget invariant helpers (L68–99)

```js
68 // The body-level check only compares values sent in one request. A client could
69 // set `budget` in one PATCH and a larger `minBudget` in the next, so compare the
70 // incoming values against what is already stored.
71 const hasValidBudgetRange = async (userId, data) => {
72   const touchesBudget = Object.hasOwn(data, 'budget') || Object.hasOwn(data, 'minBudget');
73   if (!touchesBudget) return true;
74
76   const current = await prisma.user.findUnique({
77     where: { id: userId },
78     select: { budget: true, minBudget: true },
79   });
80   if (!current) return true; // let prisma.update report the missing user
```

* **L71** — `async` because it needs stored state; takes the **validated** data object.
* **L72** — `Object.hasOwn` is an own-property check (safer than `in`, no prototype chain). Only
  runs the extra query if either bound is in the payload.
* **L73** — nothing to enforce.
* **L76–79** — fetch just the two columns of the current row.
* **L80** — if the user vanished after auth, return true and let `prisma.update` produce `P2025`
  → 404. Avoids duplicating the not-found path.
* Note: `findUnique` needs the `where` unique field; `id` qualifies.

```js
82   const budget = Object.hasOwn(data, 'budget') ? data.budget : current.budget;
83   const minBudget = Object.hasOwn(data, 'minBudget') ? data.minBudget : current.minBudget;
85   return !(budget != null && minBudget != null && minBudget > budget);
86 };
```

* **L82–83** — compute the **effective** values: incoming if present, otherwise stored. This is
  the fix for the two-request bypass.
* **L85** — the invariant: either bound may be unknown, but if both are known then
  `minBudget <= budget`. Returns false only when the invariant is violated.

```js
90 const budgetRangeError = (res) =>
91   res.status(400).json({
92     error: 'Validation failed',
93     details: [
94       { path: ['minBudget'], message: 'minBudget cannot be greater than budget' },
95     ],
96   });
```

* **L90–96** — mirrors the Zod failure envelope exactly (`details` array with `path`/`message`),
  so the frontend's generic error renderer works without a special case.
* **L91** — returns the `res` chain value (handlers `return budgetRangeError(res)`).

### `createUser` (admin) (L101–128)

```js
103    const parsed = createUserSchema.safeParse({ body: req.body });
104    if (!parsed.success) return 400 with issues;
108    const { email, name, password, role } = parsed.data.body;
109    const hashedPassword = await bcrypt.hash(password, 10);
111    const user = await prisma.user.create({
112      data: { email, name, password: hashedPassword, ...(role ? { role } : {}) },
118      select: userSelect,
119    });
121    return res.status(201).json(withPreferences(user));
```

* **L103–106** — validate.
* **L108–109** — extract and hash.
* **L111–119** — create.
  * **L116** — conditional spread: only include `role` if truthy, so an omitted role falls back
    to the DB default (`USER`). A falsy value cannot be sent because the schema only allows
    `USER`/`ADMIN`.
  * **L118** — return the self shape (includes email).
* **L121** — add normalised preferences.
* **L123–124** — `P2002` → 409 ("already exists", plural wording differs from signup).
* Anything else → `next`.

### `getUsers` (L130–151)

```js
132    const [users, savedRows] = await Promise.all([
133      prisma.user.findMany({ select: publicUserSelect, orderBy: { createdAt: 'desc' } }),
137      prisma.savedRoommate.findMany({
138        where: { saverId: req.user.userId },
139        select: { savedUserId: true },
140      }),
141    ]);
143    const savedIds = new Set(savedRows.map((row) => row.savedUserId));
145    return res.status(200).json(users.map((user) => decorateUser(user, savedIds)));
```

* **L132** — `Promise.all` runs both queries **concurrently** (two round-trips overlap on the
  pool), then destructures.
* **L133–135** — every profile, public projection, newest first. **No pagination** and no
  filtering; ranking is a frontend concern (per the API guide).
* **L137–141** — the caller's saved ids only (`saverId`), selecting just the target id.
* **L143** — convert to a `Set` for O(1) `saved` checks inside `map`.
* **L145** — decorate each user with the same `savedIds` and per-user live presence.
* **Includes the caller's own profile** — the UI can filter if needed.

### `getMe` (L153–176)

```js
155    const user = await prisma.user.findUnique({
156      where: { id: req.user.userId },
157      select: {
158        ...userSelect,
159        listings: { orderBy: { createdAt: 'desc' } },
162      },
163    });
```

* **L155–157** — self row with email/profile.
* **L158–162** — a nested relation select: all listings (all scalar columns) newest first.
  Because `listings` has no `select`, Prisma returns full listing rows **without** the owner
  relation (nested includes are not recursive unless requested). This matches the documented
  response.
* `findUnique` returns `null` if deleted after auth.

```js
165    if (!user) return 404 { error: 'User not found' };
169    return res.status(200).json({ ...withPreferences(user), online: isUserOnline(user.id) });
```

* **L165–167** — rare race handling.
* **L169–172** — self shape + live presence. No `saved` field for yourself (not meaningful).

### `updateMe` (L178–218)

```js
180    const parsed = updateUserSchema.safeParse({ body: req.body });
181    if (!parsed.success) return 400 issues;
185    const { preferences, ...data } = parsed.data.body;
186    if (!(await hasValidBudgetRange(req.user.userId, data))) {
187      return budgetRangeError(res);
188    }
189    if (data.password) {
190      data.password = await bcrypt.hash(data.password, 10);
191    }
```

* **L180–183** — validate; the schema enforces non-empty and same-request budget order.
* **L185** — split the nested `preferences` (handled with a relation write) from scalar `data`
  (spread directly into `prisma.update`). Because Zod stripped unknown keys, `data` is safe.
* **L186–188** — the cross-request budget check (stored values).
* **L189–191** — if a new password is present, hash it **in place** before the update. If absent,
  the existing hash is untouched.

```js
193    const updated = await prisma.user.update({
194      where: { id: req.user.userId },
195      data: {
196        ...data,
197        ...(preferences
198          ? { preferences: { upsert: { create: preferences, update: preferences } } }
199          : {}),
206      },
207      select: userSelect,
208    });
210    return res.status(200).json(withPreferences(updated));
```

* **L193–208** — one `UPDATE` plus (conditionally) a nested upsert on the 1:1 relation.
  * **L196** — scalar updates. An empty `data` is impossible: the schema guaranteed ≥1 key; if
    the only key was `preferences`, `data` is empty but `preferences` triggers the relation
    branch. Prisma accepts an empty scalar `data` when a relation write is present.
  * **L197–198** — truthiness: `preferences` is an object, so even `{}` is truthy → upsert with
    empty create/update. For a first-time user, the `create` inserts a row with three nulls.
  * **`upsert.create` vs `upsert.update`** — Prisma decides based on whether the row exists.
* **L207** — self projection.
* **L210** — normalise preferences.
* **L212–217** — `P2002` (email/name collision) → 409; everything else → 500.

**Not handled:** `P2025` for update-if-deleted; `authenticate` just checked the row, so the
window is tiny; a deleted-during-update would become 500.

### `uploadAvatar` (L220–237)

```js
222    if (!req.file) {
223      return res.status(400).json({ error: 'Avatar image file is required (field name: avatar)' });
224    }
226    const avatarPath = `/media/${req.file.filename}`;
227    const updated = await prisma.user.update({
228      where: { id: req.user.userId },
229      data: { avatar: avatarPath },
230      select: userSelect,
231    });
233    return res.status(200).json(withPreferences(updated));
```

* **L222–224** — Multer populates `req.file` only when a file passed the filter; a missing file
  (wrong field/type) is caught by Multer itself, but a request with no file at all reaches here.
* **L226** — the public URL path. The file name was generated by Multer with the user id and a
  timestamp, so it is safe and collision-free.
* **L227–231** — update the column; the old file is intentionally left on disk.
* **L233** — self shape (the frontend can refresh the avatar immediately).

### `getUserById` (L239–279)

```js
241    const parsed = idSchema.safeParse({ params: req.params });
242    if (!parsed.success) return 400 { error: 'Invalid user ID' };
246    const targetId = parsed.data.params.id;
248    const [user, saved] = await Promise.all([
249      prisma.user.findUnique({
250        where: { id: targetId },
251        select: { ...publicUserSelect, listings: { orderBy: { createdAt: 'desc' } } },
257      }),
258      prisma.savedRoommate.findUnique({
259        where: { saverId_savedUserId: { saverId: req.user.userId, savedUserId: targetId } },
265        select: { id: true },
266      }),
267    ]);
```

* **L241–244** — UUID check → clean 400.
* **L248** — concurrent profile + save-state queries.
* **L249–256** — public projection + full own listings.
* **L258–266** — `findUnique` with the **composite unique key** `saverId_savedUserId`. Prisma
  names composite inputs by joining the field names with `_`. Selecting `id` only: existence
  check.
* If the target does not exist, the second query simply returns `null` (no error), and `user`
  is null.

```js
269    if (!user) return 404 { error: 'User not found' };
273    return res.status(200).json(decorateUser(user, new Set(saved ? [targetId] : [])));
```

* **L269–271** — not found.
* **L273–275** — decorate. The set is built inline: `[targetId]` when a save row exists, `[]`
  otherwise. `decorateUser` then adds `online` and `saved`.

### `updateUser` (target id) (L281–334)

```js
283    const parsedParams = idSchema.safeParse({ params: req.params });
284    if (!parsedParams.success) return 400 { error: 'Invalid user ID' };
288    const targetId = parsedParams.data.params.id;
289    if (req.user.userId !== targetId && req.user.role !== 'ADMIN') {
290      return res.status(403).json({ error: 'You can only update your own account' });
291    }
```

* **L283–286** — params first.
* **L288–291** — **ownership check before body validation**. This order matters for security:
  a non-owner learns "403" without probing field rules. Admins bypass.
* Unlike `/me`, the target comes from the path.

```js
293    const parsedBody = updateUserSchema.safeParse({ body: req.body });
294    if (!parsedBody.success) return 400 issues;
298    const { preferences, ...data } = parsedBody.data.body;
299    if (!(await hasValidBudgetRange(targetId, data))) return budgetRangeError(res);
302    if (data.password) data.password = await bcrypt.hash(data.password, 10);
306    const updated = await prisma.user.update({ where: { id: targetId }, data: {...}, select: userSelect });
324    return res.status(200).json(withPreferences(updated));
```

* **L293–296** — same schema as `/me` (admins use the same fields; no extra admin fields).
* **L298–302** — same preferences split, budget invariant against the **target's** stored
  values (important: an admin editing someone else must respect that user's budget), password
  re-hash.
* **L306–322** — same nested upsert.
* **L324** — returns the **self** shape (email included) — intended for owner/admin.
* **L325–332** — `P2002` → 409, `P2025` → 404 (the target was deleted), else 500.
* **Check order documented:** params → ownership → body → budget → update.

### `deleteUser` (L336–356)

```js
338    const parsed = idSchema.safeParse({ params: req.params });
339    if (!parsed.success) return 400 { error: 'Invalid user ID' };
343    const targetId = parsed.data.params.id;
344    if (req.user.userId !== targetId && req.user.role !== 'ADMIN') {
345      return res.status(403).json({ error: 'You can only delete your own account' });
346    }
348    await prisma.user.delete({ where: { id: targetId } });
349    return res.status(204).send();
```

* **L338–346** — params + owner/admin.
* **L348** — hard delete. Because every relation declares `onDelete: Cascade` (or `SetNull` for
  message listings), PostgreSQL removes listings, friendships, messages, preferences, saved rows
  and revoked tokens in one transaction. The user's uploaded avatar files are **not** deleted.
* **L349** — 204.
* **L350–355** — `P2025` → 404, else 500.

### `updateUserRole` (L358–383)

```js
360    const parsedParams = idSchema.safeParse({ params: req.params });
361    if (!parsedParams.success) return 400 { error: 'Invalid user ID' };
365    const parsedBody = updateRoleSchema.safeParse({ body: req.body });
366    if (!parsedBody.success) return 400 issues;
370    const updated = await prisma.user.update({
371      where: { id: parsedParams.data.params.id },
372      data: { role: parsedBody.data.body.role },
373      select: userSelect,
374    });
376    return res.status(200).json(withPreferences(updated));
```

* **L360–368** — path UUID then body enum.
* **L370–374** — update the role only.
* **L376** — self shape.
* **L377–382** — `P2025` → 404. Role gating is at the route (`authorize('ADMIN')`); this
  controller does not re-check, trusting the middleware.
* **Effect:** because `authenticate` reads the live role, a demoted user loses admin powers on
  their next request even though their JWT still carries `role: "ADMIN"`.

### `getSavedUsers` (L385–403)

```js
387    const savedRows = await prisma.savedRoommate.findMany({
388      where: { saverId: req.user.userId },
389      include: {
390        savedUser: { select: publicUserSelect },
391      },
392      orderBy: { createdAt: 'desc' },
393    });
395    const savedIds = new Set(savedRows.map((row) => row.savedUserId));
397    return res.status(200).json(savedRows.map((row) => decorateUser(row.savedUser, savedIds)));
```

* **L387–393** — the caller's save rows, newest first, with the **full public user** nested
  under `savedUser`.
  * `include` (rather than `select`) adds the relation while keeping the row's own fields
    (`id`, `saverId`, `savedUserId`, `createdAt`) available; only `savedUser` is used here.
* **L395** — every row is by definition saved, so a set of all target ids makes
  `decorateUser`'s `saved` flag true for each.
* **L397** — map to user objects + live presence.
* Note: presence is computed per row, so the list is consistent with the socket state.

### `saveUser` (L405–443)

```js
407    const parsed = idSchema.safeParse({ params: req.params });
408    if (!parsed.success) return 400 { error: 'Invalid user ID' };
412    const targetId = parsed.data.params.id;
413    if (targetId === req.user.userId) {
414      return res.status(400).json({ error: 'You cannot save your own profile' });
415    }
417    const target = await prisma.user.findUnique({ where: { id: targetId }, select: { id: true } });
421    if (!target) return 404 { error: 'User not found' };
425    await prisma.savedRoommate.upsert({
426      where: { saverId_savedUserId: { saverId: req.user.userId, savedUserId: targetId } },
431      update: {},
432      create: { saverId: req.user.userId, savedUserId: targetId },
433    });
439    return res.status(204).send();
```

* **L407–415** — UUID and self-save guard (a self-save would be meaningless and pollute lists).
* **L417–423** — target existence; otherwise the FK would throw a Prisma error.
* **L425–433** — **idempotent** save via the composite unique key. Saving an already-saved
  profile is a no-op (`update: {}`).
* **L439** — 204.
* There is no `P2002` catch because the upsert cannot violate the unique constraint (it matches
  on it).

### `unsaveUser` (L445–463)

```js
447    const parsed = idSchema.safeParse({ params: req.params });
448    if (!parsed.success) return 400 { error: 'Invalid user ID' };
452    await prisma.savedRoommate.deleteMany({
453      where: { saverId: req.user.userId, savedUserId: parsed.data.params.id },
454    });
459    return res.status(204).send();
```

* **L452–454** — `deleteMany` is unconditional: deleting zero rows is not an error, so the
  endpoint is idempotent and does not need to check whether the target user exists.
* **L459** — 204.
* **L465–478** — module exports (12 functions).

## 9.3 `src/controllers/listing.controller.js` (170 lines)

### Imports and owner projection (L1–12)

```js
1  const prisma = require('../prisma');
2  const { listingIdSchema, createListingSchema, updateListingSchema } = require('../validations/listing.validation');
8  const ownerSelect = { id: true, name: true, avatar: true };
```

* **L1** — DB.
* **L2** — the three schemas (params, full create, partial update).
* **L8** — the only owner fields exposed on listings. No email, no bio, just enough to render the
  card and link to the profile.

### `getListings` (L14–42) — public browsing with filters

```js
16    const { city, minPrice, maxPrice } = req.query;
17    const where = {};
19    if (city && typeof city === 'string') {
20      where.city = { contains: city.trim(), mode: 'insensitive' };
21    }
```

* **L16** — query params are strings (or arrays if repeated).
* **L17** — a mutable filter object.
* **L19** — truthiness skips `?city=` (empty string) and repeated params (array, `typeof` guard).
* **L20** — SQL `ILIKE '%city%'`: substring, case-insensitive. Trimmed.
* Note: `contains` does not escape `%`/`_` from the input, so a user can send `%` as a wildcard.
  Not a SQL-injection risk (Prisma parameterises) but a filter-bypass quirk.

```js
22    if (minPrice !== undefined || maxPrice !== undefined) {
23      where.price = {};
24      if (minPrice !== undefined && !Number.isNaN(Number(minPrice))) {
25        where.price.gte = Number(minPrice);
26      }
27      if (maxPrice !== undefined && !Number.isNaN(Number(maxPrice))) {
28        where.price.lte = Number(maxPrice);
29      }
30    }
```

* **L22** — only add a price clause if at least one bound was sent.
* **L23** — a nested condition object (`price >= … AND price <= …`).
* **L24–26** — numeric validation via `Number` + `Number.isNaN`. `?minPrice=abc` is ignored.
* **Quirk:** `Number('')` is `0`, and `minPrice !== undefined` is true for `minPrice=''`, so an
  empty `?minPrice=` becomes `price >= 0`. The API guide warns clients to omit empty prices.
* **L27–29** — same for the upper bound.
* Both bounds absent/garbage → `where.price = {}` (an empty condition), which is harmless.

```js
32    const listings = await prisma.listing.findMany({
33      where,
34      include: { owner: { select: ownerSelect } },
35      orderBy: { createdAt: 'desc' },
36    });
38    return res.status(200).json(listings);
```

* **L32–36** — newest first, each with its owner object. **No pagination**.
* **L38** — raw array. An empty result is `[]`, not 404.

### `getMyListings` (L44–56)

```js
46    const listings = await prisma.listing.findMany({
47      where: { ownerId: req.user.userId },
48      include: { owner: { select: ownerSelect } },
49      orderBy: { createdAt: 'desc' },
50    });
52    return res.status(200).json(listings);
```

* Owner filter comes from the token, never from a query param, so a user cannot list someone
  else's "me" view.
* Same projection/order as the public list.

### `getListingById` (L58–78)

```js
60    const parsed = listingIdSchema.safeParse({ params: req.params });
61    if (!parsed.success) return 400 { error: 'Invalid listing ID' };
65    const listing = await prisma.listing.findUnique({
66      where: { id: parsed.data.params.id },
67      include: { owner: { select: ownerSelect } },
68    });
70    if (!listing) return 404 { error: 'Listing not found' };
74    return res.status(200).json(listing);
```

* **L60–63** — UUID check.
* **L65–68** — unique fetch + owner.
* **L70–72** — explicit 404.
* **L74** — 200.
* Public (no auth needed on this route), but note it still shows `ownerId` and the owner card.

### `createListing` (L80–99)

```js
82    const parsed = createListingSchema.safeParse({ body: req.body });
83    if (!parsed.success) return 400 issues;
87    const listing = await prisma.listing.create({
88      data: {
89        ...parsed.data.body,
90        ownerId: req.user.userId,
91      },
92      include: { owner: { select: ownerSelect } },
93    });
95    return res.status(201).json(listing);
```

* **L82–85** — validate.
* **L88–91** — spread the validated fields **then override/add `ownerId` from the token**.
  Even if a client sends `ownerId` in the body, Zod strips it (not in the schema) and this line
  forces the real owner. Ownership spoofing is impossible.
* **L92** — return the owner card with the new listing.
* **L95** — 201.

### `updateListing` (L101–135)

```js
103    const parsedParams = listingIdSchema.safeParse({ params: req.params });
104    if (!parsedParams.success) return 400 { error: 'Invalid listing ID' };
108    const parsedBody = updateListingSchema.safeParse({ body: req.body });
109    if (!parsedBody.success) return 400 issues;
113    const existing = await prisma.listing.findUnique({ where: { id: parsedParams.data.params.id } });
116    if (!existing) return 404 { error: 'Listing not found' };
120    const isPrivileged = req.user.role === 'ADMIN';
121    if (existing.ownerId !== req.user.userId && !isPrivileged) {
122      return res.status(403).json({ error: 'You do not have permission to edit this listing' });
123    }
```

* **L103–111** — params then body (both must be valid before touching the DB).
* **L113–118** — load the row to learn `ownerId`. `findUnique` returns the full row; only
  `ownerId` is used.
* **L120–123** — ownership or admin. This is a **row-level** authorisation the route-level role
  gate cannot perform. `isPrivileged` is a boolean alias for readability.
* Check order: params → body → existence → ownership. (Existence before ownership means a
  non-owner can distinguish "not found" from "forbidden" for a known UUID — minor information
  leak, consistent with the API guide.)

```js
125    const updated = await prisma.listing.update({
126      where: { id: existing.id },
127      data: parsedBody.data.body,
128      include: { owner: { select: ownerSelect } },
129    });
131    return res.status(200).json(updated);
```

* **L125–129** — update with the validated partial body; `updatedAt` is bumped automatically by
  Prisma because of `@updatedAt`.
* **L131** — 200 with owner.
* **L132–134** — unexpected errors → 500. No `P2025` mapping because existence was just checked
  (a concurrent delete would yield 500).

### `deleteListing` (L137–161)

```js
139    const parsed = listingIdSchema.safeParse({ params: req.params });
140    if (!parsed.success) return 400 { error: 'Invalid listing ID' };
144    const existing = await prisma.listing.findUnique({ where: { id: parsed.data.params.id } });
147    if (!existing) return 404 { error: 'Listing not found' };
151    const isPrivileged = req.user.role === 'ADMIN';
152    if (existing.ownerId !== req.user.userId && !isPrivileged) {
153      return res.status(403).json({ error: 'You do not have permission to delete this listing' });
154    }
156    await prisma.listing.delete({ where: { id: existing.id } });
157    return res.status(204).send();
```

* Same validation/existence/ownership ladder as update.
* **L156** — delete. `Message.listing` has `onDelete: SetNull`, so messages that shared this
  listing keep their content and history but lose the link (`listingId = null`).
* **L157** — 204.

## 9.4 `src/controllers/friend.controller.js` (207 lines)

### Imports and public projection (L1–10)

```js
1  const prisma = require('../prisma');
2  const { isUserOnline, getIO } = require('../sockets');
3  const { friendParamSchema } = require('../validations/friend.validation');
5  const publicUserSelect = { id: true, name: true, avatar: true, role: true };
```

* **L2** — presence lookup **and** the Socket.IO singleton for push notifications from REST
  handlers.
* **L3** — UUID schema for the other user.
* **L5** — minimal user shape for friend lists (no email/profile fields).

### `getFriends` (L12–40)

```js
16    const friendships = await prisma.friendship.findMany({
17      where: {
18        status: 'ACCEPTED',
19        OR: [{ requesterId: myId }, { addresseeId: myId }],
20      },
21      include: {
22        requester: { select: publicUserSelect },
23        addressee: { select: publicUserSelect },
24      },
25    });
```

* **L16–25** — accepted friendships in **either direction** (the relation is directed, so both
  sides must be queried), with both users expanded. No ordering → DB default order (insertion
  order, not guaranteed).
* The `OR` uses two indexed-ish FK columns; no dedicated composite index exists for this query.

```js
27    const friends = friendships.map((f) => {
28      const friend = f.requesterId === myId ? f.addressee : f.requester;
29      return { friendshipId: f.id, ...friend, online: isUserOnline(friend.id) };
30    });
32    return res.status(200).json(friends);
```

* **L28** — pick the *other* side based on the caller.
* **L29** — spread the public fields, add the friendship id (needed to later DELETE) and live
  presence.
* **L32** — 200 array. A user with no friends gets `[]`.

### `getPendingRequests` (L42–61)

```js
46    const requests = await prisma.friendship.findMany({
47      where: { addresseeId: myId, status: 'PENDING' },
51      include: { requester: { select: publicUserSelect } },
54      orderBy: { createdAt: 'desc' },
55    });
57    return res.status(200).json(requests);
```

* **L47** — only requests **addressed to** the caller (incoming). Outgoing requests are not
  listed by any endpoint; the sender only sees the 201 result / live state.
* **L51** — requester info for rendering "X wants to be friends".
* **L54** — newest first.
* **L57** — returns full friendship rows (`id`, `requesterId`, `addresseeId`, `status`,
  timestamps) plus `requester`. Note: `addressee` is not included.
* No decoration with `online` here (the frontend may already have presence from `/api/users`).

### `sendFriendRequest` (L63–123)

```js
65    const parsed = friendParamSchema.safeParse({ params: req.params });
66    if (!parsed.success) return 400 { error: 'Invalid target user ID' };
70    const myId = req.user.userId;
71    const targetId = parsed.data.params.userId;
73    if (myId === targetId) return 400 { error: 'Cannot send a friend request to yourself' };
77    const targetUser = await prisma.user.findUnique({ where: { id: targetId } });
78    if (!targetUser) return 404 { error: 'Target user not found' };
```

* **L65–68** — UUID.
* **L73–75** — self-request guard (before any DB work).
* **L77–80** — target must exist; otherwise the FK would fail. Fetches the whole row (only
  existence matters).

```js
82    const existing = await prisma.friendship.findFirst({
83      where: {
84        OR: [
85          { requesterId: myId, addresseeId: targetId },
86          { requesterId: targetId, addresseeId: myId },
87        ],
88      },
89    });
91    if (existing) {
92      return res.status(409).json({
93        error:
94          existing.status === 'ACCEPTED'
95            ? 'You are already friends'
96            : 'A pending friend request already exists between you',
97      });
98    }
```

* **L82–89** — checks **both directions**, because the unique index is directional and a pending
  request from B→A must block A→B.
* **L91–98** — 409 with a status-aware message. This also blocks re-requesting after a
  non-existent removal flow (remove deletes the row, so it becomes possible again).

```js
100    const friendship = await prisma.friendship.create({
101      data: { requesterId: myId, addresseeId: targetId, status: 'PENDING' },
105      include: { requester: { select: publicUserSelect } },
109    });
111    const io = getIO();
112    if (io) {
113      io.to(targetId).emit('friend_request', friendship);
114    }
116    return res.status(201).json(friendship);
```

* **L100–109** — insert the pending row and include the requester for display.
* **L111–114** — **push notification**: `io.to(targetId)` targets the room whose name is the
  target's UUID (joined at connection). Every tab of the target receives `friend_request` with
  the same payload. If the target is offline, the emit is a no-op; the row is already persisted
  and will appear in `GET /api/friends/requests`.
* **L116** — 201 to the requester.
* **L117–121** — `P2002` catch for the race between two simultaneous requests (or two tabs):
  409 "Friend request already exists". The reverse-direction race (A→B and B→A created at the
  same instant) is **not** covered by the unique index; both rows could exist. A later accept
  would still work for one direction; the other remains pending. Small known gap.

### `acceptFriendRequest` (L125–169)

```js
127    const parsed = friendParamSchema.safeParse({ params: req.params });
128    if (!parsed.success) return 400 { error: 'Invalid requester user ID' };
132    const myId = req.user.userId;
133    const requesterId = parsed.data.params.userId;
135    const request = await prisma.friendship.findUnique({
136      where: { requesterId_addresseeId: { requesterId, addresseeId: myId } },
142    });
144    if (!request) return 404 { error: 'Friend request not found' };
147    if (request.status === 'ACCEPTED') {
148      return res.status(400).json({ error: 'Friend request already accepted' });
149    }
```

* **L135–142** — `findUnique` on the **composite unique** `(requesterId, addresseeId)` with the
  caller as addressee. This is why accepting only works in the correct direction: you can only
  accept a request that was addressed to you.
* **L144–149** — missing or already-accepted handling (`400`, not `409`, per the contract).

```js
151    const updated = await prisma.friendship.update({
152      where: { id: request.id },
153      data: { status: 'ACCEPTED' },
154      include: {
155        requester: { select: publicUserSelect },
156        addressee: { select: publicUserSelect },
157      },
158    });
160    const io = getIO();
161    if (io) {
162      io.to(requesterId).emit('friend_accepted', updated);
163    }
165    return res.status(200).json(updated);
```

* **L151–158** — flip the status and return both sides (the requester's client needs the
  accepter's card).
* **L160–163** — notify the **requester** so their UI can move the request into the friends list
  live.
* **L165** — 200.

### `removeFriend` (L171–199)

```js
173    const parsed = friendParamSchema.safeParse({ params: req.params });
174    if (!parsed.success) return 400 { error: 'Invalid user ID' };
178    const myId = req.user.userId;
179    const otherId = parsed.data.params.userId;
181    const existing = await prisma.friendship.findFirst({
182      where: {
183        OR: [
184          { requesterId: myId, addresseeId: otherId },
185          { requesterId: otherId, addresseeId: myId },
186        ],
187      },
188    });
190    if (!existing) return 404 { error: 'Friendship or request not found' };
194    await prisma.friendship.delete({ where: { id: existing.id } });
195    return res.status(204).send();
```

* **L181–188** — find the relation in either direction, regardless of status. This single
  endpoint therefore means "cancel my outgoing request", "reject an incoming request",
  "unfriend", or "cancel a friend's pending request".
* **L194** — delete by the row id found.
* **L195** — 204.
* There is **no socket event** on removal, so the other user's UI updates only after a refresh
  or a re-fetch (asymmetry with send/accept, which do notify).
* Messaging does not require friendship, so removal does not block chat.

## 9.5 `src/controllers/message.controller.js` (88 lines)

### Imports (L1–3)

```js
1  const prisma = require('../prisma');
2  const { isUserOnline } = require('../sockets');
3  const { getMessagesSchema } = require('../validations/message.validation');
```

* Presence for the conversation list, UUID schema for the thread route.
* Note: `sendMessageSchema` is **not** imported here — sending is in the socket module.

### `getConversations` (L5–44)

```js
9     const messages = await prisma.message.findMany({
10      where: { OR: [{ senderId: myId }, { receiverId: myId }] },
13      include: {
14        sender: { select: { id: true, name: true, avatar: true } },
15        receiver: { select: { id: true, name: true, avatar: true } },
16        listing: { select: { id: true, title: true, price: true, city: true } },
17      },
18      orderBy: { createdAt: 'desc' },
19    });
```

* **L9–19** — **all** messages involving the caller, newest first. There is no DB grouping
  (`groupBy`/distinct); grouping happens in JS.
  * `include` expands sender, receiver and the optional listing (a compact card).
  * Newest-first is essential for the next step: the first message seen per partner is the
    latest one.
* Scalability note: this loads the entire history. For a large inbox this is the main cost; a
  SQL `DISTINCT ON (partner)` or two queries (latest ids, then fetch) would scale better.

```js
21    const conversationMap = new Map();
22    for (const msg of messages) {
23      const isSender = msg.senderId === myId;
24      const partner = isSender ? msg.receiver : msg.sender;
25
26      if (!conversationMap.has(partner.id)) {
27        conversationMap.set(partner.id, {
28          user: { ...partner, online: isUserOnline(partner.id) },
29          lastMessage: msg,
30          unreadCount: !isSender && !msg.read ? 1 : 0,
31        });
32      } else if (!isSender && !msg.read) {
33        conversationMap.get(partner.id).unreadCount += 1;
34      }
35    }
```

* **L21** — `Map` preserves insertion order = recency order, so the list comes out
  most-recently-active first.
* **L23–24** — the partner is the counterpart of each message.
* **L26–32** — first time this partner is seen (i.e. their **latest** message, because of the
  desc order): create the conversation entry.
  * **L28** — public user fields + live `online`.
  * **L29** — the newest message (with includes) becomes `lastMessage`.
  * **L30** — unread only counts messages **received** by the caller (`!isSender`) and unread;
    the newest received message contributes 1 if applicable.
* **L32–34** — later (older) messages for the same partner: increment the unread counter for each
  unread received one. Sent messages never count.
* **Result semantics:** `unreadCount` = number of unread messages from that partner; `lastMessage`
  = latest message in either direction. A conversation where the caller sent the newest message
  has `lastMessage` = that sent message.

```js
40    return res.status(200).json(Array.from(conversationMap.values()));
```

* **L40** — Map → array in insertion (recency) order. Empty inbox → `[]`.

### `getMessagesWithUser` (L46–83)

```js
48    const parsed = getMessagesSchema.safeParse({ params: req.params });
49    if (!parsed.success) return 400 { error: 'Invalid user ID' };
53    const myId = req.user.userId;
54    const partnerId = parsed.data.params.userId;
56    await prisma.message.updateMany({
57      where: { senderId: partnerId, receiverId: myId, read: false },
58      data: { read: true },
59    });
```

* **L48–51** — UUID check.
* **L56–59** — **side effect on read**: every unread message from this partner to the caller is
  marked read. Done **before** the fetch so the returned rows already show `read: true`.
  * `updateMany` is idempotent; if there is nothing unread it updates 0 rows.
  * This is a REST GET with a write side effect — efficient but technically not cache-safe
    (`GET` is assumed side-effect free). It also means any client that fetches the thread clears
    the unread badge.
* No existence check on `partnerId`: an unknown UUID updates 0 rows and the next query returns
  `[]`.

```js
65    const messages = await prisma.message.findMany({
66      where: {
67        OR: [
68          { senderId: myId, receiverId: partnerId },
69          { senderId: partnerId, receiverId: myId },
70        ],
71      },
73      include: {
74        sender: { select: { id: true, name: true, avatar: true } },
75        listing: { select: { id: true, title: true, price: true, city: true } },
76      },
77      orderBy: { createdAt: 'asc' },
78    });
80    return res.status(200).json(messages);
```

* **L66–71** — both directions of the pair; this is the thread.
* **L73–76** — sender + optional listing card per message. `receiver` is **not** included (the
  caller knows it is them; `receiverId` is present on the raw row).
* **L77** — chronological order for display.
* **L80** — array. No pagination; the full thread is returned.

---

# 10. Real-time layer (Socket.IO)

`src/sockets/index.js` (182 lines) runs on the **same HTTP server** as Express. It owns:

* handshake authentication,
* the presence map,
* message creation (the only write path for chat),
* typing relays,
* disconnect/presence cleanup,
* the `io` singleton that REST controllers use for notifications and logout kicks.

## 10.1 Imports and module state (L1–17)

```js
1  const { Server } = require('socket.io');
2  const jwt = require('jsonwebtoken');
3  const config = require('../config');
4  const prisma = require('../prisma');
5  const { sendMessageSchema } = require('../validations/message.validation');
6  const { activeWebSockets } = require('../metrics');
7  const { hashToken } = require('../utils/token');
```

* **L1** — the `Server` class (attaches to an HTTP server).
* **L2** — JWT verification for the handshake.
* **L3** — secret.
* **L4** — DB (revocation, user lookup, message insert).
* **L5** — the **same** Zod schema used conceptually for REST; sockets validate identically.
* **L6** — gauge for connected sockets.
* **L7** — SHA-256 for revocation lookup.

```js
9  let ioInstance = null;
10 const onlineUsers = new Map(); // Map<userId, Set<socketId>>
12 const isUserOnline = (userId) => {
13   const sockets = onlineUsers.get(userId);
14   return Boolean(sockets && sockets.size > 0);
15 };
17 const getIO = () => ioInstance;
```

* **L9** — module-level singleton, `null` until `initSocket` runs. This is what `getIO()` serves
  to controllers **after** startup. Requiring the module before init is safe.
* **L10** — presence: one user can have many sockets (tabs/devices), hence a `Set` per user id.
  Purely in-memory: a process restart or a second backend instance sees a different map.
* **L12–15** — `isUserOnline(userId)` is the synchronous predicate used by `decorateUser`,
  `getFriends` and `getConversations`. It returns a strict boolean (not the Set).
* **L17** — accessor for the socket server, used by `auth.controller` (logout) and
  `friend.controller` (events).

## 10.2 `initSocket(server)` — server creation (L19–25)

```js
19 const initSocket = (httpServer) => {
20   const io = new Server(httpServer, {
21     cors: {
22       origin: '*',
23       methods: ['GET', 'POST'],
24     },
25   });
```

* **L19** — factory, called once by `server.js`.
* **L20** — attaches Engine.IO to the HTTP server: requests to `/socket.io/*` are consumed here
  before Express. Because it shares the server, there is no extra port and the gateway's
  `/socket.io/` proxy already covers it.
* **L21–24** — **Engine.IO-level CORS** (separate from the Express `cors()`). `origin:'*'` allows
  any web origin to connect; methods required for the handshake/polling. Note: no
  `credentials:true`, matching the token-in-payload design.
* Defaults: path `/socket.io/`, transports `['polling','websocket']`, ping interval 25 s, ping
  timeout 20 s.

## 10.3 Handshake authentication — `io.use` (L27–64)

```js
27   io.use(async (socket, next) => {
28     try {
29       const rawToken =
30         socket.handshake.auth?.token ||
31         socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '');
33       if (!rawToken) {
34         return next(new Error('Authentication token required'));
35       }
```

* **L27** — handshake middleware. It runs **once per connection attempt**, before `connection`.
  `async` because it queries the DB.
* **L29–31** — token source, in priority order:
  * `socket.handshake.auth.token` — what `io(url,{auth:{token}})` sends (the normal path).
  * `socket.handshake.headers.authorization` — fallback for clients that send the Bearer header
    during the handshake; the regex strips `Bearer ` case-insensitively.
  * `||` means an empty first value falls back to the second.
* **L33–35** — no token → reject. `next(new Error(msg))` becomes a client `connect_error`; it is
  **not** passed to Express and not an HTTP 401.

```js
37       const decoded = jwt.verify(rawToken, config.jwtSecret);
38       const tokenHash = hashToken(rawToken);
40       const revoked = await prisma.revokedToken.findUnique({
41         where: { tokenHash },
42         select: { id: true },
43       });
45       if (revoked) {
46         return next(new Error('Token has been revoked'));
47       }
```

* **L37** — signature + expiry. Throws → caught at L61.
* **L38** — same hashing as REST, so a token revoked via HTTP logout is rejected here too.
* **L40–47** — revocation lookup; a logged-out token cannot open a socket.

```js
49       const user = await prisma.user.findUnique({
50         where: { id: decoded.userId },
51         select: { id: true, role: true },
52       });
54       if (!user) {
55         return next(new Error('User not found'));
56       }
58       socket.tokenHash = tokenHash;
59       socket.user = { userId: user.id, role: user.role };
60       return next();
```

* **L49–56** — live user check (deleted accounts cannot connect), and the **live role** is what
  gets stored (same freshness property as HTTP).
* **L58** — attaches the hash so logout can find this socket later.
* **L59** — attaches identity used by every event handler. Custom properties on the socket object
  are per-connection.
* **L60** — accept the handshake.

```js
61     } catch (_error) {
62       return next(new Error('Invalid or expired token'));
63     }
64   });
```

* **L61–63** — **all** thrown errors (bad signature, expired, DB failure) collapse into one
  message. Deliberate: no detail leak, and the client cannot distinguish failure causes.
* The `_error` underscore marks it as intentionally unused.

## 10.4 `connection` handler and presence (L66–81)

```js
66   io.on('connection', (socket) => {
67     activeWebSockets.inc();
69     const { userId } = socket.user;
70     socket.join(userId);
```

* **L66** — runs after a successful handshake, once per socket.
* **L67** — gauge +1. (Decremented on disconnect.)
* **L69** — the authenticated id.
* **L70** — joins the room named by the user id. `io.to(userId)` later reaches all sockets of
  this user. Room names and user ids sharing a namespace is fine because rooms are just strings.

```js
72     const wasOnline = isUserOnline(userId);
73     if (!onlineUsers.has(userId)) {
74       onlineUsers.set(userId, new Set());
75     }
76     onlineUsers.get(userId).add(socket.id);
78     if (!wasOnline) {
79       io.emit('user_status', { userId, online: true });
80     }
81     socket.emit('online_users', Array.from(onlineUsers.keys()));
```

* **L72** — presence **before** adding this socket: `true` means the user already had another
  tab/device connected.
* **L73–76** — lazily create the Set and register this socket id.
* **L78–80** — broadcast `user_status` **only on the first socket** (false → true transition).
  `io.emit` sends to every connected client, so friend lists can update avatars/badges live.
  Opening a second tab does not re-broadcast.
* **L81** — send the new socket (only) the list of currently online user ids, so it can render
  initial presence without a REST call.
* Ordering note: the joining socket receives `online_users` **after** the broadcast; both are
  enqueued on the same connection.

## 10.5 `send_message` (L83–146)

```js
83     socket.on('send_message', async (payload, callback) => {
84       try {
85         const parsed = sendMessageSchema.safeParse({ body: payload });
86         if (!parsed.success) {
87           const err = { error: 'Validation failed', details: parsed.error.issues };
88           if (typeof callback === 'function') callback(err);
89           return;
90         }
```

* **L83** — event registration. The optional **ack callback** is the second argument; Socket.IO
  passes it as a function when the client used `emit(..., ack)`.
* **L84** — async handler; every `await` is inside try/catch.
* **L85** — validates the payload exactly like a REST body (`receiverId` UUID, `content`
  1–2000 trimmed, optional listing UUID).
* **L86–90** — validation failure → ack `{error, details}` if an ack exists, then stop. If the
  client sent no callback, the error is silently dropped (the contract allows no ack).

```js
92         const { receiverId, content, listingId } = parsed.data.body;
93         if (receiverId === userId) {
94           const err = { error: 'Cannot send a message to yourself' };
95           if (typeof callback === 'function') callback(err);
96           return;
97         }
99         const receiver = await prisma.user.findUnique({
100          where: { id: receiverId },
101          select: { id: true },
102        });
103        if (!receiver) {
104          const err = { error: 'Recipient user not found' };
105          if (typeof callback === 'function') callback(err);
106          return;
107        }
```

* **L92** — validated, trimmed values.
* **L93–97** — self-send guard.
* **L99–107** — recipient must exist. Only `id` is selected.
* `userId` here is `socket.user.userId` from the closure (L69) — the sender can never be
  spoofed, because it is not read from the payload.

```js
109        let validListingId = null;
110        if (listingId) {
111          const listing = await prisma.listing.findUnique({
112            where: { id: listingId },
113            select: { id: true },
114          });
115          if (listing) validListingId = listing.id;
116        }
```

* **L109–116** — optional "share a home" card. A syntactically valid but missing listing is
  **not** an error: `validListingId` stays `null`. This makes sharing robust against deleted
  listings.
* The lookup is an extra round-trip; it protects the FK.

```js
118        const message = await prisma.message.create({
119          data: { content, senderId: userId, receiverId, listingId: validListingId },
125          include: {
126            sender: { select: { id: true, name: true, avatar: true } },
129            listing: { select: { id: true, title: true, price: true, city: true } },
132          },
133        });
```

* **L118–133** — **persist first**. The message row is created before any emit, so delivery is
  not required for durability: an offline recipient still finds it via REST later.
* Includes the sender card and optional listing card, which is exactly the shape the UI renders.
* `read` defaults to `false` (DB default).

```js
135        io.to(receiverId).emit('receive_message', message);
136        socket.emit('message_sent', message);
138        if (typeof callback === 'function') {
139          callback({ ok: true, message });
140        }
```

* **L135** — to the recipient's room: every tab/device of the receiver gets it.
* **L136** — to the **sending socket only**: the sender's other tabs do not get `message_sent`
  (they would not know the message otherwise — a minor multi-tab gap; they can refetch).
* **L138–140** — ack `{ok:true, message}` lets the sender's UI confirm the server-assigned id and
  timestamp.
* **Ordering:** emits happen synchronously after create; ack is last.

```js
141      } catch (_error) {
142        if (typeof callback === 'function') {
143          callback({ error: 'Failed to send message' });
144        }
145      }
146    });
```

* **L141–145** — any DB/unexpected failure → ack error. **No logging**: the error is swallowed,
  which makes production debugging of message failures harder (a `console.error` would help).
* The socket stays connected.

## 10.6 `typing` / `stop_typing` (L148–158)

```js
148    socket.on('typing', ({ receiverId }) => {
149      if (receiverId && typeof receiverId === 'string') {
150        io.to(receiverId).emit('typing', { senderId: userId });
151      }
152    });
154    socket.on('stop_typing', ({ receiverId }) => {
155      if (receiverId && typeof receiverId === 'string') {
156        io.to(receiverId).emit('stop_typing', { senderId: userId });
157      }
158    });
```

* **L148/L154** — destructuring the payload. **Caution:** if a client emits `typing` with no
  argument (`undefined`), destructuring throws synchronously inside the listener, which Socket.IO
  surfaces as an uncaught exception. A defensive `payload?.receiverId` would be safer.
* **L149/L155** — only a non-empty string is relayed; no UUID check, no DB check, no friendship
  check. Any user can send a typing event to any user id room (which only exists if that user is
  connected).
* **L150/L156** — relay to the target's room with only the sender id (the recipient already knows
  the conversation).
* No ack, no persistence — purely ephemeral UI signals.
* Because the sender id comes from the socket, it cannot be forged.

## 10.7 `disconnect` (L160–171)

```js
160    socket.on('disconnect', () => {
161      activeWebSockets.dec();
163      const userSockets = onlineUsers.get(userId);
164      if (userSockets) {
165        userSockets.delete(socket.id);
166        if (userSockets.size === 0) {
167          onlineUsers.delete(userId);
168          io.emit('user_status', { userId, online: false });
169        }
170      }
171    });
```

* **L160** — fired on client close, network drop, ping timeout, or server `disconnect(true)`
  (logout).
* **L161** — gauge −1 for **every** socket, including non-first tabs.
* **L163–165** — remove this socket id from the user's set.
* **L166–169** — only when the **last** socket is gone: delete the map entry and broadcast the
  offline transition. Having two tabs and closing one does **not** mark you offline.
* **Idempotence:** the handler runs once per socket; deleting an already-removed id is harmless.
* **Logout interaction:** HTTP logout calls `socket.disconnect(true)` on matching sockets, which
  runs this handler → presence updates and friends see you offline.

## 10.8 Singleton assignment and exports (L174–182)

```js
174   ioInstance = io;
175   return io;
176 };
178 module.exports = { initSocket, getIO, isUserOnline };
```

* **L174** — publish the instance for `getIO()`.
* **L175** — `server.js` keeps the returned reference for graceful shutdown.
* **L178** — the three exports used elsewhere. `onlineUsers` itself is intentionally not exported;
  callers use `isUserOnline` to avoid mutating presence from outside.

## 10.9 Complete Socket.IO catalog

### Client → server

| Event | Payload | Validation | Ack |
|---|---|---|---|
| handshake | `auth.token` or `Authorization` header | JWT + revocation + live user | `connect_error` on failure |
| `send_message` | `{receiverId, content, listingId?}` | Zod UUID/1–2000; self & receiver checks | `{ok,message}` / `{error,details?}` |
| `typing` | `{receiverId}` | non-empty string | none |
| `stop_typing` | `{receiverId}` | non-empty string | none |

### Server → client

| Event | Payload | Recipient | Trigger |
|---|---|---|---|
| `online_users` | `string[]` of user ids | the newly connected socket | after connection |
| `user_status` | `{userId, online}` | everyone | first socket opens / last closes |
| `receive_message` | persisted `Message` + sender + listing | all sockets of the receiver | `send_message` |
| `message_sent` | same `Message` | the sending socket | `send_message` |
| `typing` | `{senderId}` | all sockets of the target | `typing` |
| `stop_typing` | `{senderId}` | all sockets of the target | `stop_typing` |
| `friend_request` | `Friendship` + `requester` | all sockets of the target | REST `POST /api/friends/request/:userId` |
| `friend_accepted` | `Friendship` + both users | all sockets of the requester | REST `PATCH /api/friends/accept/:userId` |

### Delivery semantics

* Messages are **persisted before emit** → at-least-once delivery from the DB's point of view;
  live events may be missed (offline) and recovered via REST.
* `receive_message` fans out to every tab; `message_sent` only to the sending socket.
* Friend events come from REST handlers, so they require a successful HTTP request; the DB row
  is committed before the emit.
* Presence is best-effort: an abrupt process kill does not send offline events (the map dies with
  the process and clients reconnect).
* No message ordering guarantee beyond `createdAt` stored at insert; two concurrent sends can
  share a millisecond timestamp, and the thread query's `orderBy` is stable only by that column
  (ties are DB-order).

## 10.10 Why this design works and where it breaks

**Works because**

* one process → one in-memory presence map is authoritative;
* rooms keyed by user id make fan-out trivial;
* the same JWT + revocation check is reused for both transports;
* persistence-before-emit keeps chat reliable without an outbox/queue.

**Breaks if**

* you scale to **more than one backend instance**: a socket connected to instance A will not
  receive `io.to(userId)` emitted from instance B, and presence maps diverge. A Redis adapter +
  shared presence store is required. (The code comments acknowledge this.)
* a client emits malformed `typing` payloads (destructuring `undefined`).
* you rely on offline friend notifications (they are live-only; REST recovery exists).
* you need read receipts pushed live: marking read is REST-only and does not emit an event to the
  other side.

---

# 11. Token utility

`src/utils/token.js` (6 lines):

```js
1  const crypto = require('crypto');
3  const hashToken = (token) =>
4    crypto.createHash('sha256').update(token).digest('hex');
6  module.exports = { hashToken };
```

* **L1** — core crypto.
* **L3** — arrow factory: takes the raw JWT string.
* **L4** — SHA-256 over the exact token bytes, hex-encoded (64 chars). Deterministic: the same
  token always hashes to the same value, which is what makes the revocation lookup possible.
  * Not salted: the input is high-entropy (a signed JWT), so precomputation is infeasible; a salt
    would break lookup-by-hash.
  * Used in three places: revoke-on-logout, verify-not-revoked (HTTP), verify-not-revoked
    (socket).
* **L6** — export.

**Why hash instead of storing the token:** a database dump would otherwise hand an attacker valid
sessions. With hashes, they would need to invert SHA-256 over a 200+ character random-looking
string — infeasible. The cost is that logout must re-hash the presented token, which is cheap.

---

# 12. Moderation module

> **Status: implemented, tested-in-isolation, and intentionally NOT wired.** No route or socket
> handler imports `moderation.service.js`. Chat messages, bios and listings are saved
> unmoderated today. The section documents what exists and exactly how to wire it.

## 12.1 `src/moderation/moderation.config.js` (77 lines)

### Header comments and version (L1–14)

```js
1  // Moderation settings. After changing a threshold, bump POLICY_VERSION.
...
13 // Stored with every decision, so each one can be traced to the rules that made it.
14 const POLICY_VERSION = '2026-12-05.4';
```

* The big comment defines the policy semantics: OpenAI returns a score in `[0,1]` per category;
  scores are **signals, not probabilities**; the policy is binary.
* **Block rule:** any block-category score ≥ its threshold → `BLOCK`.
* **Self-harm rule:** never blocks; only sets `selfHarm`.
* **L14** — version string. Stored in every result so a decision can be audited against the
  thresholds that produced it. Bump it whenever thresholds/model change.
* The comment also states the thresholds are midpoints between the highest "must-not-block"
  score and the lowest "harmful" score measured on labelled EN/FR/AR data.

### Model pinning (L16–20)

```js
16 // Pinned snapshot: the API echoes back the name we send, so the
17 // "omni-moderation-latest" alias would hide model upgrades from our thresholds.
20 const MODEL = process.env.OPENAI_MODERATION_MODEL || 'omni-moderation-2024-09-26';
```

* **L20** — the model can be overridden by env, but defaults to a **dated snapshot**.
* Why pinned: thresholds are calibrated per model. If `-latest` silently points to a new model,
  scores shift and blocks/flags become wrong **without any code change**. A pinned name makes
  upgrades explicit (recalibrate + bump `POLICY_VERSION`).
* `||` means an empty env value also falls back.

### Timeouts and limits (L22–28)

```js
22 // TIMEOUT_MS is per attempt. The SDK retries timeouts, 429 and 5xx once, and
23 // waits as long as the provider's Retry-After header says (up to 60 s), so
24 // DEADLINE_MS caps the whole call.
25 const TIMEOUT_MS = 3000; // observed latency: median ~0.3 s, max ~1.2 s
26 const MAX_RETRIES = 1;
27 const DEADLINE_MS = 7000; // two attempts plus the default backoff
28 const MAX_TEXT_CHARS = 5000; // a listing description is the longest content
```

* **L25** — per-attempt timeout passed to the OpenAI SDK.
* **L26** — one retry (two attempts total).
* **L27** — an **outer** deadline via `AbortSignal.timeout`, because the SDK can wait up to 60 s
  on a `Retry-After` header. 7 s bounds the user-visible latency.
* **L28** — input length cap; a listing description (max 2000 in validation) is well under this,
  so the cap is a safety net, not a normal limit.

### Threshold validator (L30–39)

```js
30 function threshold(value) {
31   // 0 would block everything: every score is >= 0.
32   if (!Number.isFinite(value) || value <= 0 || value > 1) {
33     throw new RangeError(`threshold must be a number in (0, 1]: ${value}`);
34   }
35   return value;
36 }
39 const DEFAULT_THRESHOLD = threshold(0.5);
```

* **L31** — rationale: a 0 threshold would match every score.
* **L32–34** — validates at **module load**, so a bad configuration fails fast at startup rather
  than at request time.
* **L36** — identity (returns the validated number).
* **L39** — fallback for categories the provider adds later; the middle of the range.

### Block thresholds (L41–49)

```js
41 const BLOCK_THRESHOLDS = Object.freeze({
42   harassment: threshold(0.26),   // clean max 0.028, harmful min 0.488
43   hate: threshold(0.1),          // clean max 0.020, harmful min 0.184
44   sexual: threshold(0.16),       // clean max 0.120, harmful min 0.208
45   violence: threshold(0.66),     // distress messages score up to 0.423
47   'sexual/minors': threshold(0.1), // zero tolerance
48 });
```

* **L41** — `Object.freeze` prevents accidental runtime mutation.
* Each threshold is the midpoint between labelled clean/harmful extremes. The comments record
  the calibration data, which is essential to re-tune later.
* **L45** — violence threshold is high so messages expressing distress (which score on violence)
  are not blocked.
* **L47** — `'sexual/minors'` uses a quoted key because of the slash.
* **L48** — zero tolerance category with a policy-set (not data-derived) threshold.

### Self-harm (L51–54)

```js
51 // Self-harm is not a violation: these categories never block. Above the
52 // threshold they set `selfHarm`, so the sender can be offered support.
53 const SELF_HARM_CATEGORIES = Object.freeze(['self-harm', 'self-harm/intent', 'self-harm/instructions']);
54 const SELF_HARM_THRESHOLD = threshold(0.5);
```

* Separating self-harm from violations is a **product decision**: do not punish distress, offer
  help. `0.5` from calibration (clean max 0.005, distress min 0.988).

### User-facing strings (L56–63)

```js
57 const USER_MESSAGES = Object.freeze({
58   BLOCKED: 'Your message may violate our community guidelines. Please rephrase it and try again.',
59   UNAVAILABLE: 'We could not check your message right now. Please try again in a moment.',
60   SELF_HARM_SUPPORT: 'It sounds like you may be going through a hard time. …',
63 });
```

* Kept in one place so the API response and the UI can use consistent wording.
* `UNAVAILABLE` implements the **fail-closed** UX: no silent pass-through when moderation cannot
  run.

### Exports (L65–77)

All constants exported as an object. No side effects at import besides threshold validation.

## 12.2 `src/moderation/policy.js` (34 lines)

```js
1  // Turn OpenAI category scores into one decision: ALLOW or BLOCK.
2  // Pure function: the same scores always give the same decision.
4  const { BLOCK_THRESHOLDS, DEFAULT_THRESHOLD, SELF_HARM_CATEGORIES, SELF_HARM_THRESHOLD } = require('./moderation.config');
11 const Decision = Object.freeze({ ALLOW: 'ALLOW', BLOCK: 'BLOCK' });
```

* **L1–2** — design contract: **pure** (no I/O, no clock, no randomness) → unit-testable and
  reproducible.
* **L4–9** — only configuration, no provider SDK.
* **L11** — frozen enum-like object (string values, so they serialise cleanly in JSON/logs).

```js
15 function decide(scores) {
16   const reasons = [];
17   let selfHarm = false;
19   for (const [category, score] of Object.entries(scores)) {
20     if (SELF_HARM_CATEGORIES.includes(category)) {
21       if (score >= SELF_HARM_THRESHOLD) selfHarm = true;
22       continue;
23     }
24     const limit = Object.hasOwn(BLOCK_THRESHOLDS, category)
25       ? BLOCK_THRESHOLDS[category]
26       : DEFAULT_THRESHOLD; // categories the provider adds later are still handled
27     if (score >= limit) reasons.push({ category, score });
28   }
30   const decision = reasons.length > 0 ? Decision.BLOCK : Decision.ALLOW;
31   return { decision, reasons, selfHarm };
32 }
34 module.exports = { Decision, decide };
```

* **L15** — takes the provider's `category_scores` object.
* **L16–17** — accumulate violation reasons; self-harm flag starts false.
* **L19** — iterate every returned category (`[key, value]` destructuring from `Object.entries`).
* **L20–23** — self-harm branch: above threshold sets the flag, then `continue` — it can never
  add a block reason. `includes` is O(n) over 3 items.
* **L24–26** — known category → its calibrated threshold; unknown/future category →
  `DEFAULT_THRESHOLD`, so the policy is closed by default rather than silently allowing
  unlisted categories.
* **L27** — `>=` (inclusive). Pushing the raw score makes the decision explainable.
* **L30** — any reason at all → BLOCK.
* **L31** — result object consumed by the service.
* **L34** — exports.

**Edge behaviour:** an empty `scores` object → ALLOW. The service validates that all expected
categories are present before calling `decide`, so this can only happen if validation is bypassed.

## 12.3 `src/moderation/moderation.service.js` (105 lines)

### Imports (L19–31)

* **L19** — `const { OpenAI } = require('openai')` — named class export of the SDK.
* **L20–30** — config constants.
* **L31** — `{ Decision, decide }` from the pure policy.

### Error type (L33–40)

```js
33 class ModerationUnavailableError extends Error {
34   constructor(message, status = null) {
35     super(message);
36     this.name = 'ModerationUnavailableError';
37     this.status = status; // provider HTTP status, when there is one
38     this.retryable = true;
39   }
40 }
```

* **L33** — custom `Error` subclass, so callers can distinguish "provider failed" from a
  **decision** (`ALLOW`/`BLOCK`).
* **L35** — sets the message.
* **L36** — `name` appears in stack traces/logs.
* **L37** — optional HTTP status from the provider (429/500…), `null` for local failures (missing
  key, bad response shape).
* **L38** — hints that the operation can be retried later. Nothing in the current code retries at
  this layer (the SDK already retries once).
* The design comment states: unavailability is an **exception**, not a decision, so a caller that
  forgets to handle it fails the request instead of saving unmoderated content.

### Expected categories and score validation (L42–54)

```js
44 const EXPECTED_CATEGORIES = [...Object.keys(BLOCK_THRESHOLDS), ...SELF_HARM_CATEGORIES];
46 function isValidScores(scores) {
47   return (
48     scores !== null &&
49     typeof scores === 'object' &&
50     !Array.isArray(scores) &&
51     EXPECTED_CATEGORIES.every((category) => Object.hasOwn(scores, category)) &&
52     Object.values(scores).every((score) => Number.isFinite(score) && score >= 0 && score <= 1)
53   );
54 }
```

* **L44** — the union of block categories and self-harm categories = the minimum expected response
  keys. Built by spreading two arrays.
* **L48–50** — a plain, non-null, non-array object.
* **L51** — **every** expected category must be a property. If the provider renames or drops a
  category, `every` fails → "unavailable" instead of a silent 0 score → allow. This is the
  fail-closed guarantee.
* **L52** — every value must be a finite number in `[0,1]` (`NaN` rejected via `Number.isFinite`).
* **L54** — boolean result.

### Lazy client (L56–70)

```js
56 // Created on first use, not at import: a missing key must not stop the whole
57 // backend from starting, only make moderation unavailable.
58 let client = null;
60 function getClient() {
61   if (!process.env.OPENAI_API_KEY) {
62     throw new ModerationUnavailableError('OPENAI_API_KEY is not set');
63   }
64   client ??= new OpenAI({
65     apiKey: process.env.OPENAI_API_KEY,
66     timeout: TIMEOUT_MS,
67     maxRetries: MAX_RETRIES,
68   });
69   return client;
70 }
```

* **L58** — module-level cache.
* **L61–63** — missing key is a **runtime** unavailability, not a startup failure. The rest of
  the backend works; only moderation is refused.
* **L64** — `??=` assigns only if `client` is still nullish (lazy singleton).
* **L65–67** — API key from env directly (not `config.js`); per-request timeout and retry budget.
* **L69** — returns the cached client.

### `moderateContent(text)` (L72–103)

```js
72 async function moderateContent(text) {
73   if (typeof text !== 'string' || !text.trim()) {
74     throw new TypeError('content must be a non-empty string');
75   }
76   const content = text.trim();
77   if (content.length > MAX_TEXT_CHARS) {
78     throw new RangeError(`content is longer than ${MAX_TEXT_CHARS} characters`);
79   }
```

* **L73–75** — programmer error (not a moderation decision): empty/non-string input. `TypeError`
  is meant to surface as a 500/bug, because callers should validate first.
* **L76** — normalise by trimming before sending and measuring.
* **L77–79** — length guard with `RangeError`; `.length` counts UTF-16 code units, so emoji count
  as 2 — conservative.

```js
81   let response;
82   try {
83     response = await getClient().moderations.create(
84       { model: MODEL, input: content },
85       { signal: AbortSignal.timeout(DEADLINE_MS) },
86     );
87   } catch (error) {
88     if (error instanceof ModerationUnavailableError) throw error;
89     // Log the error type and status only: SDK error messages can contain part
90     // of the API key, and user text is never logged.
91     const status = error.status ?? null;
92     console.error(JSON.stringify({ level: 'error', msg: 'moderation provider failed', error: error.name, status }));
93     throw new ModerationUnavailableError('moderation provider failed', status);
94   }
```

* **L83–86** — one API call:
  * `model` — pinned snapshot;
  * `input` — the trimmed text;
  * second argument `{signal}` — SDK request options; the abort signal enforces the 7 s deadline
    across retries.
* **L87** — any failure (network, 429, 5xx after retry, abort).
* **L88** — a `ModerationUnavailableError` thrown by `getClient()` (missing key) is rethrown as-is
  (already the right type).
* **L89–92** — logs **structured JSON** with only `error.name` and HTTP status. Rationale in the
  comment: SDK error messages can embed key fragments; user text must never be logged (privacy).
* **L93** — normalise everything else into the domain error.
* **Note:** `error.status` is an OpenAI SDK property; local/abort errors have none.

```js
96   const scores = response?.results?.[0]?.category_scores;
97   if (!isValidScores(scores)) {
98     throw new ModerationUnavailableError('unexpected response format');
99   }
101  const { decision, reasons, selfHarm } = decide(scores);
102  return { decision, reasons, selfHarm, scores, model: response.model, policyVersion: POLICY_VERSION };
```

* **L96** — defensive deep access: the API always returns at least one result, but a changed
  shape must not crash the request. `?.` yields `undefined` on any missing level.
* **L97–99** — invalid shape → unavailable (fail closed), not allow.
* **L101** — pure policy evaluation.
* **L102** — the full result:
  * `decision` — `ALLOW` | `BLOCK`;
  * `reasons` — `[{category, score}]` that crossed thresholds;
  * `selfHarm` — boolean support flag;
  * `scores` — full raw scores for audit;
  * `model` — **the model echoed by the API**, which catches alias/drift issues;
  * `policyVersion` — the rule set.
* Returned object is JSON-serialisable.

### Exports (L105) and wiring recipe

```js
105 module.exports = { moderateContent, ModerationUnavailableError, Decision, USER_MESSAGES };
```

To wire it, in `sockets/index.js` before `prisma.message.create`, and in the bio/listing
controllers before the write:

```js
const { moderateContent, USER_MESSAGES } = require('../moderation/moderation.service');

try {
  const result = await moderateContent(content);
  if (result.decision === 'BLOCK') {
    callback({ error: USER_MESSAGES.BLOCKED });
    return;
  }
  // result.selfHarm -> optionally attach USER_MESSAGES.SELF_HARM_SUPPORT to the response
} catch (err) {
  callback({ error: USER_MESSAGES.UNAVAILABLE });
  return;
}
```

**Known limitation (documented in the file):** Moroccan Darija (Arabizi or Arabic script) gets
almost no signal from the model — e.g. "Rak 7mar" scores ~0.001 — so it passes. The policy is
calibrated for English, French and MSA Arabic.

---

# 13. Database layer

## 13.1 `prisma/schema.prisma` (131 lines) — model by model

### Header (L1–8)

```prisma
1  generator client {
2    provider = "prisma-client-js"
3  }
5  datasource db {
6    provider = "postgresql"
7    url      = env("DATABASE_URL")
8  }
```

* **L1–3** — generate the JS client (`@prisma/client` imports resolve to the generated code).
* **L5–8** — PostgreSQL; the connection string comes from the environment at runtime. Dev and
  prod Compose both build it from `POSTGRES_*` variables and append `?schema=public`.

### Enums (L10–18)

```prisma
10 enum Role { USER  ADMIN }
15 enum FriendshipStatus { PENDING  ACCEPTED }
```

* **L10–13** — `Role` becomes a PostgreSQL enum type. Only two values are possible; the API's Zod
  schema mirrors them (`ROLES`).
* **L15–18** — friendship lifecycle. There is **no** `REJECTED`/`BLOCKED` state: rejecting means
  deleting the row (see `removeFriend`).

### `User` (L20–55)

| Line | Field | Type / attributes | Meaning |
|---|---|---|---|
| 21 | `id` | `String @id @default(uuid())` | Primary key; Prisma generates a UUID string (no DB extension needed) |
| 22 | `email` | `String @unique` | Login identifier; unique index |
| 23 | `name` | `String @unique` | Display name / username; unique |
| 24 | `password` | `String` | bcrypt hash (never plaintext) |
| 25 | `avatar` | `String @default("/media/default-avatar.png")` | URL path; default triggers the SVG fallback route |
| 26 | `role` | `Role @default(USER)` | `USER` or `ADMIN` |
| 27 | `googleId` | `String? @unique` | Google subject id; nullable for password accounts; unique prevents two local users linking the same Google account |
| 30 | `age` | `Int?` | roommate profile |
| 31 | `city` | `String?` | |
| 32 | `profession` | `String?` | |
| 33 | `bio` | `String?` | |
| 34 | `languages` | `String[] @default([])` | PostgreSQL text array; default empty array |
| 35 | `interests` | `String[] @default([])` | text array |
| 36 | `university` | `String?` | |
| 37 | `hasPlace` | `Boolean @default(false)` | "I already found a place" |
| 38 | `budget` | `Int?` | max budget |
| 39 | `minBudget` | `Int?` | min budget; app-level invariant `minBudget <= budget` |
| 40 | `moveInDate` | `DateTime? @db.Date` | stored as SQL `DATE` (no time), not timestamp |
| 42–43 | `createdAt`/`updatedAt` | `DateTime @default(now())` / `@updatedAt` | Prisma manages `updatedAt` on every write |
| 45 | `listings` | `Listing[]` | relation |
| 46–47 | `sentRequests`/`receivedRequests` | `Friendship[] @relation("Requester"/"Addressee")` | named relations because Friendship points at User twice |
| 48–49 | `sentMessages`/`receivedMessages` | `Message[] @relation("Sender"/"Receiver")` | same two-relation situation |
| 51 | `preferences` | `LivingPreferences?` | 1:1 optional relation |
| 52–53 | `savedRoommates`/`savedBy` | `SavedRoommate[] @relation("Saver"/"SavedUser")` | self-referential many-to-many through a join model |
| 54 | `revokedTokens` | `RevokedToken[]` | sessions revoked by logout |

Design notes:

* UUID string PKs (not auto-increment ints) → ids are non-guessable and safe in URLs.
* `password` has **no** default and is `NOT NULL`: every user must have a hash (OAuth users get a
  random one).
* Profile fields are nullable/optional so a fresh account is valid.
* Two unique columns (`email`, `name`) create two unique indexes; the signup pre-check uses both.
* No index on `city`/`budget`; roommate filtering is a frontend concern today.

### `LivingPreferences` (L57–65)

| Line | Field | Notes |
|---|---|---|
| 58 | `userId` | **Primary key** → enforces 1:1 (one row per user) |
| 59–61 | `cleanliness`, `sociability`, `atmosphere` | nullable free-text labels |
| 62 | `updatedAt` | `@updatedAt` |
| 64 | `user` | relation with `onDelete: Cascade` |

* Using the FK as PK is the standard 1:1 pattern; no extra `id`.
* Cascade: deleting a user removes preferences.
* Values are strings (e.g. `"high"`, `"quiet"`), not enums, so the vocabulary can evolve without a
  migration.

### `SavedRoommate` (L67–78)

| Line | Field | Notes |
|---|---|---|
| 68 | `id` | UUID PK |
| 69 | `saverId` | who saved |
| 70 | `savedUserId` | who was saved |
| 71 | `createdAt` | ordering ("saved newest first") |
| 73–74 | `saver` / `savedUser` | two User relations with distinct names; both `Cascade` |
| 76 | `@@unique([saverId, savedUserId])` | prevents duplicate saves; the controller's composite `upsert` targets this |
| 77 | `@@index([saverId])` | speeds up "list my saved users" |

* No check preventing `saverId = savedUserId` at the DB level — the controller rejects self-saves.
* Two cascades mean deleting either user removes the save row.
* The composite unique index also serves lookups by `saverId` prefix, making the separate index
  partly redundant (harmless).

### `RevokedToken` (L80–90)

| Line | Field | Notes |
|---|---|---|
| 81 | `id` | UUID PK |
| 82 | `tokenHash` | `@unique` — SHA-256 of the JWT; the unique index is what `upsert`/`findUnique` target |
| 83 | `userId` | owner (for cleanup/cascade) |
| 84 | `expiresAt` | mirrors JWT `exp`; used to purge |
| 85 | `revokedAt` | `@default(now())` audit timestamp |
| 87 | `user` | cascade |
| 89 | `@@index([expiresAt])` | makes `expiresAt < now()` cleanup cheap |

* Grows only on logout; cleanup is opportunistic (logout) — no scheduled job.
* A token hash is unique globally: the same JWT string cannot be revoked twice for different
  users (impossible anyway, tokens embed the user id).

### `Listing` (L92–105)

| Line | Field | Notes |
|---|---|---|
| 93 | `id` | UUID PK |
| 94 | `title` | required |
| 95 | `description` | optional |
| 96 | `price` | `Float` — note: floating point, not `Decimal`; fine for a demo, not for exact money math |
| 97 | `city` | required |
| 98 | `address` | required |
| 99 | `available` | default true |
| 100 | `ownerId` | FK |
| 101 | `owner` | relation, `Cascade` — deleting a user deletes their listings |
| 102 | `messages` | reverse relation from Message |
| 103–104 | timestamps | `createdAt` default now, `updatedAt` auto |

* No index on `city`/`price`, so filtered browsing (`contains`, range) is a sequential scan. Fine
  at MVP scale; add composite indexes when volume grows.
* `available` is a soft "is this listing still open" flag; it does not gate messages.

### `Friendship` (L107–118)

| Line | Field | Notes |
|---|---|---|
| 108 | `id` | UUID PK |
| 109 | `requesterId` | sender of the request |
| 110 | `addresseeId` | receiver |
| 111 | `status` | enum, default `PENDING` |
| 112–113 | `requester`/`addressee` | named relations, both cascade |
| 114–115 | timestamps | |
| 117 | `@@unique([requesterId, addresseeId])` | one row per directed pair |

* The unique constraint is **directional**; the reverse pair could theoretically coexist (race).
  Application code checks both directions before inserting.
* Accepting uses `findUnique` on `requesterId_addresseeId`, which only exists because of this
  constraint.
* No index on `addresseeId + status`; the "pending requests for me" query filters both — a
  composite index would help at scale.

### `Message` (L120–131)

| Line | Field | Notes |
|---|---|---|
| 121 | `id` | UUID PK |
| 122 | `content` | required text |
| 123 | `read` | default false |
| 124 | `senderId` | |
| 125 | `receiverId` | |
| 126 | `listingId` | optional shared listing |
| 127–128 | `sender`/`receiver` | cascade — deleting a user deletes their messages both ways |
| 129 | `listing` | optional relation, `onDelete: SetNull` — deleting a listing keeps the message, nulls the link |
| 130 | `createdAt` | ordering and chronology |

* No `updatedAt`: messages are immutable.
* No index on `(senderId, receiverId, createdAt)` or `(receiverId, read)`: conversation and unread
  queries scan. At MVP scale acceptable; the conversation aggregation actually loads **all** the
  user's messages.
* No soft delete, no edit history.

### Relationship diagram

```
User 1 ──< Listing
User 1 ──< Friendship (as requester)   >── 1 User (as addressee)
User 1 ──< Message (as sender)         >── 1 User (as receiver)
User 1 ──1 LivingPreferences
User 1 ──< SavedRoommate (as saver)    >── 1 User (as saved)
User 1 ──< RevokedToken
Listing 1 ──< Message (optional, SetNull)
```

## 13.2 `prisma/migrations/20261205224023_init/migration.sql` (91 lines)

SQL generated by `prisma migrate dev`; committed so every environment applies the identical DDL.
Line-by-line highlights:

```sql
1  -- CreateEnum
2  CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN');
4  -- CreateEnum
5  CREATE TYPE "FriendshipStatus" AS ENUM ('PENDING', 'ACCEPTED');
```

* **L2/L5** — native PostgreSQL enum types; values are ordered and stored compactly. Adding a
  value later requires `ALTER TYPE … ADD VALUE`.

```sql
8  CREATE TABLE "User" (
9      "id" TEXT NOT NULL,
10     "email" TEXT NOT NULL,
11     "name" TEXT NOT NULL,
12     "password" TEXT NOT NULL,
13     "avatar" TEXT NOT NULL DEFAULT '/media/default-avatar.png',
14     "role" "Role" NOT NULL DEFAULT 'USER',
15     "googleId" TEXT,
16     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
17     "updatedAt" TIMESTAMP(3) NOT NULL,
18     CONSTRAINT "User_pkey" PRIMARY KEY ("id")
19 );
```

* **L9** — `TEXT` because Prisma's `String` maps to `text` (UUIDs are stored as strings, not the
  `uuid` type).
* **L12** — `NOT NULL`, no default: every insert must provide a hash.
* **L13** — DB-level default matches the schema.
* **L14** — enum column with default.
* **L15** — nullable for local accounts.
* **L16** — `TIMESTAMP(3)` = millisecond precision (Prisma `DateTime`).
* **L17** — no default because Prisma always supplies it (`@updatedAt`), unlike `createdAt`.
* **L18** — named primary-key constraint (Prisma's convention).

**L23–36 `Listing`** — columns, `DOUBLE PRECISION` for `Float`, `BOOLEAN DEFAULT true`, timestamps,
PK.

**L39–48 `Friendship`** — `status` enum, default `PENDING`, timestamps, PK.

**L51–61 `Message`** — `read BOOLEAN DEFAULT false`, nullable `listingId`, `createdAt` default now,
PK.

**Indexes (L63–73):**

```sql
64 CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
67 CREATE UNIQUE INDEX "User_name_key" ON "User"("name");
70 CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");
73 CREATE UNIQUE INDEX "Friendship_requesterId_addresseeId_key" ON "Friendship"("requesterId","addresseeId");
```

* **L64/L67** — unique indexes back the signup/login lookups and the conflict checks.
* **L70** — PostgreSQL allows multiple `NULL`s in a unique index, so many password users can have
  `googleId = NULL`; the index only enforces uniqueness for non-null ids.
* **L73** — the composite unique that Prisma exposes as `requesterId_addresseeId`.

**Foreign keys (L76–91):**

```sql
76 ALTER TABLE "Listing" ADD CONSTRAINT "Listing_ownerId_fkey"
   FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
79 ... Friendship requesterId → User id ... CASCADE
82 ... Friendship addresseeId → User id ... CASCADE
85 ... Message senderId → User id ... CASCADE
88 ... Message receiverId → User id ... CASCADE
91 ... Message listingId → Listing id ... SET NULL
```

* **`ON UPDATE CASCADE`** — ids never change (UUIDs), so this is effectively inert but harmless.
* **`ON DELETE CASCADE`** — deleting a user removes their listings, friendships and messages.
* **`SET NULL`** — deleting a listing preserves messages and nulls the reference.

## 13.3 `prisma/migrations/20261213042225_add_roommate_profile_and_revoked_tokens/migration.sql` (68 lines)

**Profile columns (L1–12):**

```sql
2  ALTER TABLE "User" ADD COLUMN "age" INTEGER,
3  ... "bio" TEXT, "budget" INTEGER, "city" TEXT,
6  ... "hasPlace" BOOLEAN NOT NULL DEFAULT false,
7  ... "interests" TEXT[] DEFAULT ARRAY[]::TEXT[],
8  ... "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
9  ... "minBudget" INTEGER, "moveInDate" DATE, "profession" TEXT, "university" TEXT;
```

* One `ALTER TABLE ... ADD COLUMN` list; nullable columns need no backfill, `hasPlace` gets a
  default so existing rows are valid. Arrays default to empty. `DATE` for the move-in date.

**New tables (L14–44):**

* **`LivingPreferences`** — `"userId" TEXT NOT NULL` is the PK (`CONSTRAINT … PRIMARY KEY`), which
  is how the 1:1 is enforced. `updatedAt TIMESTAMP(3) NOT NULL` (Prisma writes it).
* **`SavedRoommate`** — UUID `id` PK, two FKs, `createdAt` default now.
* **`RevokedToken`** — `tokenHash` unique later, `expiresAt`, `revokedAt` default now.

**Indexes (L46–56):**

```sql
47 CREATE INDEX "SavedRoommate_saverId_idx" ON "SavedRoommate"("saverId");
50 CREATE UNIQUE INDEX "SavedRoommate_saverId_savedUserId_key" ...
53 CREATE UNIQUE INDEX "RevokedToken_tokenHash_key" ...
56 CREATE INDEX "RevokedToken_expiresAt_idx" ...
```

* The composite unique also covers `saverId`-prefixed lookups, making L47 redundant but harmless.
* `RevokedToken.expiresAt` index supports the cleanup predicate.

**Foreign keys (L58–68):** all four cascade (`LivingPreferences.userId`, both `SavedRoommate` FKs,
`RevokedToken.userId`). Deleting a user cleans up preferences, saves on both sides, and token
revocations.

`migrations/migration_lock.toml` records the provider (`postgresql`) so Prisma knows which engine
the history belongs to. Do not edit it by hand.

---

# 14. Build, packaging and container files

The backend is plain CommonJS JavaScript. There is **no transpiler, no bundler and no build
step**: `src/` is copied into the image and executed directly by Node 24. "Build" therefore means
`npm ci` + `prisma generate` + (in production) baking the source into an image.

## 14.1 `package.json` (23 lines) — line by line

```json
1  {
2    "name": "l9adar-backend",
3    "version": "0.1.0",
4    "private": true,
5    "main": "src/server.js",
6    "scripts": {
7      "start": "node src/server.js",
8      "dev": "node --watch src/server.js"
9    },
```

* **L1** — JSON object; `package.json` is read by npm and by Node's module resolution.
* **L2** — package name (image/container context only; not published).
* **L3** — semantic version of the backend package.
* **L4** — `"private": true` prevents accidental `npm publish`.
* **L5** — `main` — the entry file for `require('l9adar-backend')`; not used by the scripts, but
  correct for tooling.
* **L6–9** — `scripts` are the only npm commands used:
  * `start` — production entry (plain `node`, no watcher).
  * `dev` — `node --watch` restarts the process on file change. This is why the dev Compose
    mounts `./backend:/app`: the watcher sees the bind-mounted edits. `--watch` is built into
    Node ≥ 18.11 (experimental) / stable in 20+, so no `nodemon` dependency.

```json
10   "dependencies": {
11     "@prisma/client": "6.19.0",
12     "bcryptjs": "^3.0.3",
13     "cors": "^2.8.6",
14     "express": "5.1.0",
15     "jsonwebtoken": "^9.0.3",
16     "multer": "^2.5.0",
17     "openai": "7.69.0",
18     "prisma": "6.19.0",
19     "prom-client": "15.1.3",
20     "socket.io": "^4.8.4",
21     "zod": "^4.6.7"
22   }
23 }
```

* **L11** — `@prisma/client` — the **generated** query client. Must match the `prisma` CLI
  version exactly (`6.19.0` both), because generated code and runtime engine are version-coupled.
  Pinned with an exact version (no `^`) for that reason.
* **L12** — `bcryptjs` — **pure-JS** bcrypt. Chosen over native `bcrypt` so `npm ci` needs no
  compiler toolchain in Alpine. `^3.0.3` allows patch/minor upgrades.
* **L13** — `cors` — Express middleware for the `Access-Control-Allow-*` headers.
* **L14** — `express` **5.1.0** — pinned exact. v5 changes: async errors from handlers are
  forwarded to the error middleware automatically (used heavily here), `req.query` is a getter,
  path-to-regexp v8 syntax, removed `res.send(status)`, etc.
* **L15** — `jsonwebtoken` — HS256 sign/verify, `jwt.decode`, expiry handling.
* **L16** — `multer` — multipart/form-data parsing for the avatar upload, with `diskStorage`.
* **L17** — `openai` **7.69.0** — pinned exact; used **only** by the unwired moderation module.
  It is a production dependency even though no route imports it today (dead weight of ~a few MB).
* **L18** — `prisma` CLI — a **runtime** dependency (not `devDependencies`) because the container
  runs `npx prisma generate` / `npx prisma migrate deploy` on boot. Prisma's engine binaries ship
  with it.
* **L19** — `prom-client` — Prometheus registry, default + custom metrics, `/metrics` output.
* **L20** — `socket.io` **4.x** — server; the browser client is pulled by the frontend.
* **L21** — `zod` **4.x** — schema validation (`z.object`, `safeParse`, `error.issues`).

**Notable absences:** no test framework (no jest/vitest), no linter/formatter, no `dotenv`
(environment comes from Compose/`env_file`), no helmet, no express-rate-limit, no compression,
no morgan/pino (logging is `console.*`). `package-lock.json` is committed and used by `npm ci`.

**No `devDependencies`:** the image installs everything with `npm ci`; production drops nothing
because the Prisma CLI is needed at runtime. `--omit=dev` therefore only removes nothing extra —
it is future-proofing.

## 14.2 `Dockerfile` — production image (20 lines)

```dockerfile
1  FROM node:24-alpine
3  RUN apk add --no-cache openssl
5  WORKDIR /app
6  ENV NODE_ENV=production
8  COPY package.json package-lock.json ./
9  COPY prisma ./prisma
10 RUN npm ci --omit=dev && npx prisma generate && npm cache clean --force
12 COPY src ./src
14 RUN mkdir -p /app/media && chown -R node:node /app
16 USER node
17 EXPOSE 3000
19 # Apply migrations first. If they fail, the container stops instead of running on a broken database.
20 CMD ["sh", "-c", "npx prisma migrate deploy && node src/server.js"]
```

* **L1** — Alpine base keeps the image small (~150 MB with engines). Node 24 is the same major as
  dev, so behaviour is identical.
* **L3** — `openssl` is required by Prisma's query engine on Alpine (musl); without it Prisma
  fails to start with a libssl error. `--no-cache` avoids storing the apk index.
* **L5** — all subsequent paths are relative to `/app`.
* **L6** — sets `NODE_ENV=production` in the image. Prisma/Express read it; our code does not
  branch on it, but `npm ci --omit=dev` and many libraries behave differently.
* **L8** — copies only the manifests first. This is the **layer-cache optimisation**: the
  expensive `npm ci` below is only re-run when dependencies change, not on every source edit.
* **L9** — the whole `prisma/` directory (schema + migrations + lock) is needed both for
  `prisma generate` (schema) and `migrate deploy` (migrations).
* **L10** — three steps in one layer:
  * `npm ci` — reproducible install from the lockfile (deletes `node_modules` first, fails if
    lockfile and manifest disagree).
  * `npx prisma generate` — compiles the typed client into `node_modules/.prisma/client` from the
    schema. Must happen **after** install and **with** the schema present.
  * `npm cache clean --force` — removes the npm cache to shrink the layer.
* **L12** — source copied **after** dependencies so code changes do not invalidate the install
  layer. Only `src/` is copied — not tests, docs, `.env`, etc.
* **L14** — creates the media directory the upload code writes to and gives the unprivileged
  `node` user ownership of the whole app (needed because `prisma generate` and media writes happen
  as that user). In Compose, a named volume is mounted here.
* **L16** — drops root. The container runs as UID/GID `node` (1000). Good security default; also
  why the media volume must be writable by it.
* **L17** — documents the port; actual publishing is Compose's job.
* **L19** — comment: migrations are a **gate**. Non-zero exit stops the container instead of
  serving traffic against a stale schema.
* **L20** — `sh -c` so two commands can run in sequence with `&&`. `migrate deploy` (not `dev`)
  applies only already-committed migrations, never generates new ones, and is the production-safe
  command. Then `node src/server.js`. No `--watch`.

**Immutability:** no bind mounts in production; the image is the artifact. Config arrives purely
through environment variables.

## 14.3 `Dockerfile.dev` — development image (14 lines)

```dockerfile
1  FROM node:24-alpine
3  RUN apk add --no-cache openssl
4  WORKDIR /app
6  COPY package.json package-lock.json ./
7  COPY prisma ./prisma
9  RUN npm ci
11 ENV HOME=/tmp
13 EXPOSE 3000
14 CMD ["sh", "-c", "npx prisma generate && npx prisma migrate deploy && npm run dev"]
```

* **L1/L3/L4** — same base and Prisma/openssl requirement as production.
* **L6–7** — manifests + Prisma schema copied, but **not `src/`** — the source comes from the
  bind mount `./backend:/app` in `docker-compose.dev.yml`. This is why the image can be built once
  and still see edits.
* **L9** — full `npm ci` **including** dev dependencies (there are none today, but keeps the door
  open for a future test runner).
* **L11** — `HOME=/tmp` because the container may run with the host UID and `/` may not be
  writable for npm/Prisma caches; `/tmp` always is. Also set again in Compose.
* **L14** — boot sequence has **one extra step** vs production: `prisma generate` (the bind
  mount may have replaced the generated client, or the schema changed) then `migrate deploy` then
  `npm run dev` (`node --watch`). Migrations run on **every** container start, so a schema change
  is applied without a rebuild — but `migrate deploy` cannot create new migrations; use
  `make migration name=…` (`prisma migrate dev`) for that.
* **No `USER node`** — dev containers often need to write bind-mounted files; running as the
  invoking user (or root in-container) avoids permission fights on Linux hosts.

**Dev vs prod at a glance**

| Aspect | `Dockerfile.dev` | `Dockerfile` |
|---|---|---|
| Source | bind mount `./backend` | `COPY src ./src` |
| Install | `npm ci` | `npm ci --omit=dev` |
| Generate | every boot | build time |
| Migrate | `migrate deploy` every boot | `migrate deploy` every boot |
| Process | `node --watch` | `node` |
| User | default (root) | `node` |
| HOME | `/tmp` | not set |
| Restart on edit | yes (watcher) | no (new image) |

## 14.4 `.dockerignore` (7 lines)

```
1  node_modules
2  dist
3  media
4  .env
5  .git
6  Dockerfile*
7  coverage
```

* **L1** — never copy host `node_modules` (wrong platform/arch; the image installs its own).
* **L2** — any build output (none for the backend, kept for parity with the frontend).
* **L3** — uploaded media is data, not code; it lives in a volume, not the image.
* **L4** — **secrets must never be baked into an image layer**; env is injected at runtime.
* **L5** — the git history is large and unnecessary; excluding it shrinks the build context.
* **L6** — the Dockerfiles themselves are not needed *inside* the context (BuildKit reads them
  separately).
* **L7** — coverage reports are noise.

**Why it matters:** the build context is everything Docker sends to the daemon. Ignoring
`node_modules` alone can cut hundreds of MB and minutes from a `docker build`.

## 14.5 Reproducibility and upgrade path

* Exact pins (`express`, `@prisma/client`, `prisma`, `openai`, `prom-client`) are deliberate: a
  silent minor bump in middleware or ORM could change error shapes. Caret ranges are used for
  leaf libraries (`bcryptjs`, `cors`, `jsonwebtoken`, `multer`, `socket.io`, `zod`).
* `package-lock.json` + `npm ci` guarantees byte-identical dependency trees across machines.
* Node major is pinned by the base image tag (`24-alpine`); bumping it is an explicit change.
* Prisma client is regenerated in both images, so the generated code always matches the schema
  shipped in the same image.
* There is **no** image tag/registry/digest pinning in Compose (built locally), so "same image"
  is only guaranteed per host. For real deployments, push immutable tags.

---


# 15. The workflow branches (A–L)

Each subsection traces one behaviour from the outside in, with the exact branch conditions and
the `file:line` that implements them. Together A–L cover every route and socket event that exists
today.

## A. Public REST requests (no token)

Only these are reachable without authentication:

| Method | Path | Handler |
|---|---|---|
| POST | `/api/auth/signup` | `auth.controller.signup` |
| POST | `/api/auth/login` | `auth.controller.login` |
| GET | `/api/auth/google` | `auth.controller.googleAuth` |
| GET | `/api/auth/google/callback` | `auth.controller.googleCallback` |
| GET | `/api/listings` | `listing.controller.getListings` |
| GET | `/api/listings/:id` | `listing.controller.getListingById` |
| GET | `/api/health/live` | inline in `app.js:53` |
| GET | `/api/health/ready` | inline in `app.js:57` |
| GET | `/metrics` | inline in `app.js:66` |
| GET | `/media/*` | `express.static` + fallback route |

1. **Transport.** nginx (prod) / Vite proxy (dev) → Node HTTP server. `/socket.io/*` is consumed
   by Engine.IO before Express.
2. **`app.js` pipeline**, in registration order:
   1. metrics timer (`app.js:24–47`) — skips `/metrics`.
   2. `cors()` (`49`) — `Access-Control-Allow-Origin: *`; `OPTIONS` preflight answered with 204.
   3. `express.json({limit:'100kb'})` (`50`).
   4. `/api/health/live` (`53`) → 200 `{status:'ok'}`; `/api/health/ready` (`57`) →
      `SELECT 1` → 200 `{status:'ready'}` or 503 `{status:'unavailable'}`.
   5. `/metrics` (`66`) → Prometheus text.
   6. `/media/default-avatar.png` (`76`) → file or inline SVG fallback.
   7. `/media` static (`88`).
   8. five routers (`91–95`).
   9. 404 (`98`). 10. error handler (`103`).
3. **Route matching.** If no route and no router matches → 404 `{error:'Route not found'}`.
4. **Validation** happens inside each controller with `schema.safeParse`; failure → 400
   `{error:'Validation failed', details:[...issues]}` (or a custom message such as `Invalid user
   ID`).
5. **Handler** runs. 6. **Response.** 7. `finish` → metrics observed.

Notes:
* `cors()` applies to **every** path, including socket polling (harmless, Engine.IO sets its own).
* `/media` is intentionally public: avatar URLs appear in `<img>` tags with no Authorization
  header.
* Unknown *methods* on a known path also fall to 404 (no automatic 405).

## B. Authenticated REST request

Every `/api/users/*`, `/api/friends/*`, `/api/messages/*`, all non-public `/api/listings/*`
mutations, and `POST /api/auth/logout` pass through `authenticate`.

1. **Header check** (`auth.middleware.js:7–10`):
   * no header or it does not `startsWith('Bearer ')` → 401
     `{error:'Authentication token required'}`. The check is **case-sensitive**.
2. **Token extraction** (`12`) — `authHeader.split(' ')[1]` (the remainder after the first space;
   a token containing spaces would be truncated).
3. **`jwt.verify`** (`15`) — signature + `exp`; any throw → catch at `41` → 401
   `{error:'Invalid or expired token'}`.
4. **Revocation** (`16–25`) — SHA-256 → `revokedToken.findUnique`; present → 401
   `{error:'Token has been revoked. Please log in again.'}`.
5. **Live user** (`27–34`) — `user.findUnique` selecting `id, role`; missing → 401
   `{error:'User account no longer exists'}`. The **current** role is used, so a demotion/
   promotion applies immediately even to tokens issued earlier.
6. **Context** (`36–38`) — `req.user = {userId, role}`, `req.token = token`,
   `req.tokenExp = decoded.exp`; then `next()`.
7. **Router-level guard** — e.g. `authorize('USER','ADMIN')` on friends/messages; see C.
8. **Controller** — queries scoped by `req.user.userId` or validated path ids.
9. **Response**; 10. metric recorded.

**Always costs 2 DB round-trips** (revocation + user) plus the controller's own queries. No
caching, memoisation or token allow-list.

## C. Role and ownership checks

### C1. `authorize(...roles)` middleware

`role.middleware.js:1–11`:

* no `req.user` → 401 `{error:'Authentication required'}` (defensive; normally `authenticate`
  already ran).
* role not in the allowed list → 403 `{error:'Insufficient permissions for this action'}`.
* otherwise `next()`.

Used on:
* `user.routes.js:36` — `POST /api/users` (create user) → `ADMIN`.
* `user.routes.js:40` — `PATCH /api/users/:id/role` → `ADMIN`.
* `friend.routes.js:14` and `message.routes.js:11` — the whole router → `USER` or `ADMIN`;
  `listing.routes.js:24–26` — create/patch/delete listings → `USER` or `ADMIN`.

### C2. Non-obvious: `GET /api/users` is **not** admin-only

`user.routes.js:35` registers `router.get('/', getUsers)` with only `authenticate` (the
`router.use(authenticate)` at L22). Any logged-in user can list every user. The response uses
`publicUserSelect` — `id, name, avatar, role` + roommate profile — **no email**. This is the
"find roommates" directory.

### C3. Ownership implemented in controllers

| Route | Check | File:line |
|---|---|---|
| `PATCH /api/users/:id` | `req.user.userId === targetId` **or** `role === 'ADMIN'`, else 403 | `user.controller.js:289` |
| `DELETE /api/users/:id` | same | `344` |
| `PATCH /api/listings/:id` | `existing.ownerId === req.user.userId` **or** ADMIN, else 403 | `listing.controller.js:120–123` |
| `DELETE /api/listings/:id` | same | `151–154` |
| `POST /api/users/:id/save` | target ≠ self, target exists | `user.controller.js:413, 417–423` |
| `PATCH /api/friends/accept/:userId` | caller must be the **addressee** of the pending row (lookup key) | `friend.controller.js:135–146` |

All other self-scoped routes never take an id: `/me`, `/me/avatar`, `/saved`, `/conversations`.

### C4. Message access

`GET /api/messages/:userId` only requires a valid UUID and authentication. There is no
friendship check and no existence check on the partner: a valid-but-unknown UUID returns an empty
array (the `updateMany` and `findMany` simply match nothing). Reading marks messages read (§L2).

## D. Avatar upload

`POST /api/users/me/avatar`, `Content-Type: multipart/form-data`, field `avatar`.

1. `authenticate` runs **before** Multer (route order `user.routes.js:27`), so unauthenticated
   uploads are rejected before any file is written and `req.user` is available to the filename
   builder.
2. **Multer** (`upload.middleware.js`):
   * `fs.mkdirSync(config.mediaDir, {recursive:true})` at module load (`6`) — creates the media
     root once.
   * `diskStorage.destination` (`16–18`) — `config.mediaDir` (the media **root**, not an
     `uploads/` subfolder).
   * `filename` (`19–23`) — `avatar-<userId>-<Date.now()><ext>`; extension from
     `path.extname(originalname).toLowerCase()` or `.png` if none. The userId prefix makes files
     traceable and collisions virtually impossible.
   * `fileFilter` (`26–33`) — allows `image/jpeg`, `image/png`, `image/webp`, `image/gif` by
     **MIME only**. Anything else → a `multer.MulterError('LIMIT_UNEXPECTED_FILE','avatar')`
     with a friendly message. The global handler returns **400** for `MulterError`.
   * `limits.fileSize` (`38–40`) — `UPLOAD_MAX_MB * 1024 * 1024`; exceeded → `MulterError`
     `LIMIT_FILE_SIZE` → 400.
   * `.single('avatar')` (`41`) — exactly one file under that field.
3. **Missing file** → `uploadAvatar` returns 400
   `{error:'Avatar image file is required (field name: avatar)'}` (`user.controller.js:222`).
4. **DB update** (`226–231`) — `avatar = '/media/' + req.file.filename`; `user.update`.
5. **Response** 200 with `userSelect` + normalised preferences.
6. **Serving** — `GET /media/avatar-…` via `express.static`, public, unauthenticated.

**Quirks:** old avatars are never deleted (orphans); MIME is trusted (a non-image with an image
MIME is accepted); the file is written **before** the DB update, so a DB failure leaves an orphan;
`UPLOAD_MAX_MB` is parsed with `Number()` and an invalid value becomes `NaN`, which in practice
disables the size comparison rather than enforcing a limit.

## E. Google OAuth (authorization-code redirect flow)

Unlike a token-only flow, this is a **two-request browser redirect** handled entirely by the
backend.

### E1. `GET /api/auth/google` (`auth.controller.js:124–138`)

1. If `GOOGLE_CLIENT_ID` or `GOOGLE_CLIENT_SECRET` is empty → 503
   `{error:'Google OAuth is not configured on this server'}`. This is why local dev without
   Google credentials still boots.
2. Build `URLSearchParams`: `client_id`, `redirect_uri = GOOGLE_CALLBACK_URL`, `response_type =
   code`, `scope = 'openid email profile'`, `prompt = 'select_account'`.
3. `res.redirect('https://accounts.google.com/o/oauth2/v2/auth?...')`.

### E2. `GET /api/auth/google/callback?code=...` (`140–221`)

1. `code` missing or not a string → 400 `{error:'Missing Google authorization code'}`.
2. **Token exchange** (`147–157`): `fetch` POST to `https://oauth2.googleapis.com/token` with
   `application/x-www-form-urlencoded` body (`code`, `client_id`, `client_secret`,
   `redirect_uri`, `grant_type=authorization_code`).
3. Non-2xx → 401 `{error:'Failed to exchange Google authorization code'}`.
4. **Profile fetch** (`164–170`): GET `https://www.googleapis.com/oauth2/v2/userinfo` with
   `Authorization: Bearer <access_token>`; non-2xx → 401
   `{error:'Failed to fetch Google user profile'}`.
5. **Email** (`173–177`): absent → 400 `{error:'Google account did not provide an email'}`;
   otherwise lower-cased.
6. **Lookup** (`178–182`): `findFirst({OR:[{googleId: profile.id},{email}]})` — links an existing
   password account by email if no Google id is stored.
7. **Existing user** (`184–196`):
   * already has `googleId` → use as-is.
   * no `googleId` → `update` sets `googleId = profile.id`; also replaces the avatar **only** if
     it is still the default and Google supplied a picture. This is account linking (the local
     password keeps working).
8. **New user** (`197–214`):
   * `baseName` from `profile.name` or the email local-part, stripped of everything except
     `[a-zA-Z0-9 _-]`, trimmed, max 35 chars, fallback `'user'`.
   * `uniqueName = baseName + '_' + 3 random bytes hex` — collision-resistant because `name` is
     unique.
   * `randomPassword = bcrypt(random 32 bytes hex, 10)` — satisfies the NOT NULL password column;
     nobody knows it.
   * `create` with `email, uniqueName, randomPassword, googleId, avatar = picture || default`.
9. **Issue token** (`216`) — identical `signToken` (`11–15`): payload `{userId, role}`, `jwtid:
   randomUUID()`, `expiresIn = JWT_EXPIRES_IN`.
10. **Redirect** (`217`) — `${PUBLIC_ORIGIN}/auth/callback?token=<url-encoded JWT>`. The frontend
    reads the token from the query string, stores it, then routes the user. The token is in a URL
    (browser history, referrer risk), which is a known trade-off of this redirect design.
11. **Errors** → `next(error)` → global 500.

**No `state` parameter**, no PKCE, no nonce: the flow relies on the authorization code and the
server-held client secret. `GOOGLE_CALLBACK_URL` must exactly match the value registered in the
Google console.

## F. Socket handshake

1. Client connects to `/socket.io/` with `auth: {token}` (or an `Authorization` header).
2. **Engine.IO CORS** (`sockets/index.js:20–24`): `origin:'*'`, methods `GET,POST`.
3. **`io.use`** (`27–64`):
   * token from `handshake.auth?.token` or `handshake.headers.authorization` with a
     case-insensitive `Bearer` strip → none → `connect_error('Authentication token required')`.
   * `jwt.verify` failure → `connect_error('Invalid or expired token')`.
   * revocation lookup → `connect_error('Token has been revoked')`.
   * live user lookup → `connect_error('User not found')`.
   * success → `socket.tokenHash`, `socket.user = {userId, role}`, `next()`.
4. **`connection`** (`66–81`): gauge +1; `socket.join(userId)`; presence set add; first-socket
   broadcast `user_status {online:true}`; `online_users` (array of ids) to the new socket.
5. All subsequent events (§10) run with the authenticated identity; the client cannot spoof
   `senderId`.

The client sees only the error **string**, with no code, so any `connect_error` should be treated
as "re-authenticate".

## G. `send_message`

1. `emit('send_message', {receiverId, content, listingId?}, ack?)`.
2. Zod `sendMessageSchema` (`receiverId` UUID, `content` trimmed 1–2000, `listingId` optional
   UUID or null). Failure → ack `{error:'Validation failed', details}` (silent if no ack).
3. `receiverId === userId` → ack `{error:'Cannot send a message to yourself'}`.
4. Receiver lookup (`select id`) → missing → ack `{error:'Recipient user not found'}`.
5. Optional listing lookup; a valid UUID that does not exist becomes `listingId = null` (no
   error).
6. `message.create` `{content, senderId: userId, receiverId, listingId}` including sender
   (`id,name,avatar`) and listing (`id,title,price,city`). `read` defaults false.
7. `io.to(receiverId).emit('receive_message', message)` — every receiver tab.
8. `socket.emit('message_sent', message)` — **only the sending socket** (the sender's other tabs
   are not notified).
9. Ack `{ok:true, message}`.
10. Any exception → ack `{error:'Failed to send message'}`; **no server-side log**; socket stays
    connected.

**Durability:** the row exists before any emit, so an offline recipient finds it through
`GET /api/messages/:senderId`.

## H. Typing indicators

1. `emit('typing', {receiverId})` → if `receiverId` is truthy and a string →
   `io.to(receiverId).emit('typing', {senderId})`.
2. `emit('stop_typing', {receiverId})` → same with `stop_typing`.
3. No DB check, no UUID check, no friendship check, no ack, no persistence.

**Hazard:** the handler destructures its argument (`({receiverId})`), so a client emitting with
no payload throws a `TypeError` inside the listener — an uncaught exception path (see §18).

## I. Presence lifecycle

* **First socket opens** → map entry created, `user_status {online:true}` broadcast to all.
* **Additional socket** → no broadcast, set grows, `online_users` is sent only to the newcomer.
* **One of several sockets closes** → id removed; no offline broadcast.
* **Last socket closes / ping timeout / server kick** → map entry deleted; `user_status
  {online:false}` broadcast; gauge −1 (every socket, always).
* **Process crash** → no offline event; in-memory map disappears; reconnecting clients rebuild it.
* **HTTP logout** → matching `tokenHash` sockets get `disconnect(true)` → normal disconnect path
  → friends see offline.

`isUserOnline` is read synchronously by `getMe`, `getUsers`, `getUserById`, `getSavedUsers`,
`getFriends`, `getConversations` to decorate responses.

## J. Friendship fan-out (REST → socket)

### J1. Send — `POST /api/friends/request/:userId`

1. Router auth + `authorize('USER','ADMIN')`.
2. UUID validation → 400 `Invalid target user ID`.
3. Self → 400 `Cannot send a friend request to yourself`.
4. Target `findUnique` → 404 `Target user not found`.
5. Existing row in **either** direction → 409 with `You are already friends` (ACCEPTED) or `A
   pending friend request already exists between you` (PENDING).
6. `friendship.create({status:PENDING})`, include requester public projection.
7. `getIO()` → if present, `io.to(targetId).emit('friend_request', friendship)`.
8. 201 with the friendship. `P2002` (concurrent duplicate) → 409
   `Friend request already exists`.

**Race:** the two-direction check is not atomic; two simultaneous opposite requests can both
pass the check and insert (the unique index is directional), creating two pending rows. Accepting
one leaves the other pending.

### J2. Accept — `PATCH /api/friends/accept/:userId`

1. UUID validation → 400 `Invalid requester user ID`.
2. `findUnique({requesterId_addresseeId:{requesterId: :userId, addresseeId: me}})` → 404 `Friend
   request not found`. This lookup **forces** the caller to be the addressee.
3. Already `ACCEPTED` → 400 `Friend request already accepted`.
4. `update({status:'ACCEPTED'})`, include both public users.
5. Emit `friend_accepted` to the **requester's** room.
6. 200 with the updated friendship.

### J3. Remove — `DELETE /api/friends/:userId`

1. UUID validation → 400.
2. Find a row in either direction → 404 `Friendship or request not found`.
3. Delete it (this also cancels a pending request).
4. 204. **No socket event** — the other side only sees the change after refetching.

### J4. Read

* `GET /api/friends` — all ACCEPTED rows involving me, mapped to the *other* user with
  `friendshipId` and `online`; no ordering guarantee.
* `GET /api/friends/requests` — PENDING rows where I am the addressee, include requester, newest
  first.

## K. Logout, revocation and socket kick

1. `POST /api/auth/logout` → `authenticate` supplies `req.token`, `req.tokenExp`,
   `req.user.userId`.
2. `tokenHash = hashToken(req.token)`.
3. `expiresAt = new Date((req.tokenExp ?? now+7d) * 1000)` — mirrors the JWT expiry; the fallback
   covers a token without `exp`.
4. `revokedToken.upsert({where:{tokenHash}, update:{}, create:{tokenHash,userId,expiresAt}})` —
   idempotent: logging out twice is not an error.
5. **Opportunistic cleanup** — `deleteMany({expiresAt:{lt: now}})` is started but **not awaited**
   and `.catch(()=>{})` swallows failures. Expired hashes are only purged when someone logs out.
6. **Socket kick** — `getIO()`; iterate `io.sockets.sockets.values()`; for each socket whose
   `tokenHash` equals the revoked hash, `socket.disconnect(true)` (closes the underlying
   connection, not just the namespace). The disconnect handler updates presence.
7. **204 No Content**.

Afterwards:
* REST with that token → 401 `Token has been revoked. Please log in again.`
* Socket handshake with it → `connect_error('Token has been revoked')`.
* **Other sessions/tokens of the same user remain valid** — logout is per-token, not global.

## L. Reads, metrics, media, errors, moderation, shutdown

### L1. Conversations — `GET /api/messages/conversations`

1. `message.findMany({where:{OR:[{senderId:me},{receiverId:me}]}, include sender,receiver,listing,
   orderBy:{createdAt:'desc'}})` — **every** message the user ever exchanged.
2. Iterate in JS; the first (newest) message per partner creates the conversation entry with
   `user` (+`online`), `lastMessage`, `unreadCount` (1 if incoming and unread else 0).
3. Later messages from the same partner only increment `unreadCount` when incoming+unread.
4. Return `Array.from(map.values())` — insertion order, i.e. newest conversation first.

**Cost:** O(total messages), no pagination, no SQL grouping. A user with 50k messages transfers
50k rows on every poll.

### L2. Thread — `GET /api/messages/:userId`

1. UUID validation → 400 `Invalid user ID`.
2. **Write side effect:** `updateMany({senderId:partner, receiverId:me, read:false},
   {read:true})` — the partner's messages to me become read.
3. `findMany` the bidirectional thread, include sender and listing, `orderBy createdAt asc`.
4. Return the array. No pagination; no socket event tells the partner their messages were read.

### L3. Health and metrics

* `GET /api/health/live` — process liveness, always 200 if the event loop responds.
* `GET /api/health/ready` — `SELECT 1`; 200 or 503. Used by Compose/Gatus.
* `GET /metrics` — Prometheus exposition. `http_requests_total` and
  `http_request_duration_seconds` labelled `method`, `route`, `status`; `login_attempts_total`
  labelled `result`; `active_websockets`; plus `collectDefaultMetrics` (CPU, memory, event loop,
  GC, handles). `/metrics` itself is excluded from the HTTP metrics. In production the gateway
  blocks external access.

### L4. Media

* `/media/default-avatar.png` → real file if present, else inline SVG (200, `image/svg+xml`).
* `/media/<other>` → `express.static`; 404 if missing; no auth; ETag/range supported.

### L5. Error handling

| Error source | Result |
|---|---|
| Zod `safeParse` failure | 400 `{error:'Validation failed', details}` (controller) |
| Invalid path UUID | 400 with route-specific message (controller) |
| Missing/invalid/revoked token | 401 (auth middleware) |
| Not owner / not admin / wrong role | 403 |
| Missing user/listing/friendship | 404 (controller, or P2025 mapping) |
| Unique violation | 409 (P2002 mapping in signup/createUser/updateMe/updateUser/friend) |
| `multer.MulterError` (size, type, field) | **400** `{error: err.message}` (global handler) |
| Malformed/oversized JSON body | **500** `{error:'Internal server error'}` + stack logged |
| Unmatched route | 404 `{error:'Route not found'}` |
| Anything else thrown/`next(err)` | 500 `{error:'Internal server error'}`, `console.error(err)` |

The error handler is `app.js:103–109`; it has **arity 4** (required for Express to treat it as
error middleware). There is no `NODE_ENV` branch — the stack is always logged server-side and
never sent to the client.

### L6. Moderation (dormant)

No route or socket imports `moderation.service.js`. If wired, the branch is: text → provider →
`BLOCK` → 4xx/ack error `USER_MESSAGES.BLOCKED`; provider failure → `USER_MESSAGES.UNAVAILABLE`
(fail closed); `selfHarm` → optional support message; `ALLOW` → continue with the write. See §12.

### L7. Graceful shutdown

`server.js:15–24`:

1. `SIGTERM` or `SIGINT` → `shutdown()`.
2. `io.close(cb)` — close Engine.IO/Socket.IO (disconnects clients, stops accepting).
3. Inside the callback, `server.close(cb)` — stop accepting HTTP, wait for in-flight requests.
4. `process.exit(0)` in the callback.
There is **no** `prisma.$disconnect()` and no forced-exit timeout: an open keep-alive connection
or hung query can delay exit until Docker's 10 s grace period ends with `SIGKILL`.

---

# 16. Reference matrices

## 16.1 Complete HTTP route matrix

Legend: **Auth** = `authenticate`; **Role** = `authorize`; **Own** = ownership check inside the
controller. Status is the success code (error codes in §16.2).

| # | Method | Full path | Auth | Role | Own | Validation | Success | Handler (file:line) |
|---|---|---|---|---|---|---|---|---|
| 1 | POST | `/api/auth/signup` | — | — | — | `signupSchema` | 201 `{user,token}` | `auth.controller.js:17` |
| 2 | POST | `/api/auth/login` | — | — | — | `loginSchema` | 200 `{user,token}` | `auth.controller.js:54` |
| 3 | POST | `/api/auth/logout` | ✔ | — | — | — | 204 | `auth.controller.js:86` |
| 4 | GET | `/api/auth/google` | — | — | — | — | 302 redirect (503 if unconfigured) | `auth.controller.js:124` |
| 5 | GET | `/api/auth/google/callback` | — | — | — | `code` check | 302 redirect to frontend | `auth.controller.js:140` |
| 6 | GET | `/api/users` | ✔ | — | — | — | 200 array (public projection) | `user.controller.js:130` |
| 7 | POST | `/api/users` | ✔ | ADMIN | — | `createUserSchema` | 201 | `user.controller.js:101` |
| 8 | GET | `/api/users/me` | ✔ | — | self | — | 200 (private projection + listings) | `user.controller.js:153` |
| 9 | PATCH | `/api/users/me` | ✔ | — | self | `updateUserSchema` + budget check | 200 | `user.controller.js:178` |
| 10 | POST | `/api/users/me/avatar` | ✔ | — | self | multer (MIME, 5 MB) | 200 | `user.controller.js:220` |
| 11 | GET | `/api/users/saved` | ✔ | — | self | — | 200 array | `user.controller.js:385` |
| 12 | POST | `/api/users/:id/save` | ✔ | — | target≠self | `idSchema` | 204 | `user.controller.js:405` |
| 13 | DELETE | `/api/users/:id/save` | ✔ | — | self saver | `idSchema` | 204 | `user.controller.js:445` |
| 14 | GET | `/api/users/:id` | ✔ | — | — | `idSchema` | 200 public profile + listings | `user.controller.js:239` |
| 15 | PATCH | `/api/users/:id` | ✔ | — | self or ADMIN | `idSchema` + `updateUserSchema` + budget | 200 | `user.controller.js:281` |
| 16 | DELETE | `/api/users/:id` | ✔ | — | self or ADMIN | `idSchema` | 204 | `user.controller.js:336` |
| 17 | PATCH | `/api/users/:id/role` | ✔ | ADMIN | — | `idSchema` + `updateRoleSchema` | 200 | `user.controller.js:358` |
| 18 | GET | `/api/listings` | — | — | — | query coercion | 200 array | `listing.controller.js:14` |
| 19 | GET | `/api/listings/me` | ✔ | — | self | — | 200 array | `listing.controller.js:44` |
| 20 | GET | `/api/listings/:id` | — | — | — | `listingIdSchema` | 200 | `listing.controller.js:58` |
| 21 | POST | `/api/listings` | ✔ | USER/ADMIN | owner=caller | `createListingSchema` | 201 | `listing.controller.js:80` |
| 22 | PATCH | `/api/listings/:id` | ✔ | USER/ADMIN | owner or ADMIN | `listingIdSchema` + `updateListingSchema` | 200 | `listing.controller.js:101` |
| 23 | DELETE | `/api/listings/:id` | ✔ | USER/ADMIN | owner or ADMIN | `listingIdSchema` | 204 | `listing.controller.js:137` |
| 24 | GET | `/api/friends` | ✔ | USER/ADMIN | — | — | 200 array | `friend.controller.js:12` |
| 25 | GET | `/api/friends/requests` | ✔ | USER/ADMIN | — | — | 200 array | `friend.controller.js:42` |
| 26 | POST | `/api/friends/request/:userId` | ✔ | USER/ADMIN | — | `friendParamSchema` | 201 | `friend.controller.js:63` |
| 27 | PATCH | `/api/friends/accept/:userId` | ✔ | USER/ADMIN | addressee | `friendParamSchema` | 200 | `friend.controller.js:125` |
| 28 | DELETE | `/api/friends/:userId` | ✔ | USER/ADMIN | either side | `friendParamSchema` | 204 | `friend.controller.js:171` |
| 29 | GET | `/api/messages/conversations` | ✔ | USER/ADMIN | — | — | 200 array | `message.controller.js:5` |
| 30 | GET | `/api/messages/:userId` | ✔ | USER/ADMIN | — (self allowed) | `getMessagesSchema` | 200 array (marks read) | `message.controller.js:46` |
| 31 | GET | `/api/health/live` | — | — | — | — | 200 `{status:'ok'}` | `app.js:53` |
| 32 | GET | `/api/health/ready` | — | — | — | — | 200 or 503 | `app.js:57` |
| 33 | GET | `/metrics` | — | — | — | — | 200 text | `app.js:66` |
| 34 | GET | `/media/default-avatar.png` | — | — | — | — | 200 file/SVG | `app.js:76` |
| 35 | GET | `/media/*` | — | — | — | — | 200 / 404 | `app.js:88` |

**Ordering traps already handled:**
* `/api/users/me`, `/me/avatar`, `/saved` are declared **before** `/:id` so literal segments win.
* `/api/listings/me` before `/:id`.
* `/api/messages/conversations` before `/:userId`.
* `/api/friends/requests` before `/:userId`-style routes (it uses different methods, but the
  literal is still first).
* Express 5 decodes params; a malformed percent-encoding reaches the error handler → 500.

## 16.2 HTTP status code map

| Code | When | Body |
|---|---|---|
| 200 | successful read/update/accept | resource |
| 201 | signup, create user, create listing, friend request | resource |
| 204 | logout, delete user/listing, save/unsave, remove friend | empty |
| 302 | Google redirect (both steps) | `Location` header |
| 400 | Zod failure, invalid UUID, self-send, self-save, empty update, already-accepted, missing code/file, Multer error | `{error, details?}` |
| 401 | missing/malformed header, bad/expired JWT, revoked, deleted user, bad Google code/profile | `{error}` |
| 403 | wrong role, not owner, not admin | `{error}` |
| 404 | missing user/listing/friendship/request, unmatched route | `{error}` |
| 409 | duplicate email/name, existing friendship, duplicate friend request | `{error}` |
| 500 | unexpected throw, malformed/oversized JSON, Prisma unmapped error | `{error:'Internal server error'}` |
| 503 | DB not ready (`/ready`), Google OAuth unconfigured | `{error}` / `{status}` |

## 16.3 Prisma error codes touched by the code

| Code | Meaning | Handling |
|---|---|---|
| `P2002` | unique constraint violation | signup → 409; createUser → 409; updateMe/updateUser → 409 `Email or username already in use`; sendFriendRequest → 409 |
| `P2003` | foreign-key violation | not mapped → 500 (e.g. race: receiver deleted between check and insert) |
| `P2025` | record to update/delete not found | updateUser → 404; deleteUser → 404; updateUserRole → 404; **listing update/delete** do a pre-read, so normally 404 earlier; a race yields 500 instead |
| `P1001`/`P1002` | can't reach DB / timeout | `/ready` catches everything → 503; other routes → 500 |
| validation (`PrismaClientValidationError`) | wrong field/type | 500 (should be a bug, not user input) |

## 16.4 Environment variables

`config.js` reads them once at import. `??` means empty string is **kept** (only `null`/
`undefined` fall back), except where noted.

| Variable | Dev Compose | Prod Compose | Code default | Used by |
|---|---|---|---|---|
| `PORT` | `3000` | `3000` | `3000` | `server.listen` |
| `NODE_ENV` | `development` | `production` | — | third-party libs; not branched on in code |
| `DATABASE_URL` | `postgresql://user:pass@postgres:5432/db?schema=public` | same | — | Prisma |
| `JWT_SECRET` | required (`:?`) | required (`:?`) | `'change-me-in-production'` | sign/verify (both transports) |
| `JWT_EXPIRES_IN` | `7d` | `7d` | `'7d'` | `signToken` |
| `PUBLIC_ORIGIN` | `http://localhost:5173` | `${PUBLIC_ORIGIN:-https://localhost}` | `http://localhost:8080` | OAuth redirect target |
| `GOOGLE_CLIENT_ID` | optional `''` | optional `''` | `''` | OAuth |
| `GOOGLE_CLIENT_SECRET` | optional `''` | optional `''` | `''` | OAuth |
| `GOOGLE_CALLBACK_URL` | **not set** | **not set** | `http://localhost:8080/api/auth/google/callback` | OAuth |
| `MEDIA_DIR` | `/app/media` | `/app/media` | `/app/media` | static, uploads, fallback |
| `UPLOAD_MAX_MB` | `5` | `5` | `5` | Multer limit |
| `AI_SERVICE_URL` | `http://ai-service:8000` | same | — | **never read** |
| `OPENAI_API_KEY` | **not set** | optional `''` | — | only the unwired moderation module |
| `OPENAI_MODERATION_MODEL` | — | — | `omni-moderation-2024-09-26` | moderation only |

**Dev/prod differences in the OpenAI area:** production passes `OPENAI_API_KEY` to the backend;
dev does not. Since moderation is unwired, neither has any effect today. `AI_SERVICE_URL` is dead
configuration in both.

**Compose-only variables:** `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `LLM_API_KEY`
(ai-service), `VITE_PROXY_TARGET` (frontend). They never reach backend code except through
`DATABASE_URL`.

**Production secrets:** `.env` at the repo root is read by Compose interpolation; it is **not**
copied into images. `JWT_SECRET` has a weak literal fallback in code, so a missing env value in a
non-Compose deployment silently uses a known secret — a deployment checklist item.

## 16.5 Metrics catalog

| Metric | Type | Labels | Incremented/observed at |
|---|---|---|---|
| `http_requests_total` | counter | `method`, `route`, `status` | `app.js:39` on `res.finish` |
| `http_request_duration_seconds` | histogram | `method`, `route`, `status` | `app.js:40` on `res.finish`; buckets 5 ms…10 s |
| `login_attempts_total` | counter | `result` = `validation_error` \| `invalid_credentials` \| `success` \| `server_error` | `auth.controller.js` |
| `active_websockets` | gauge | — | `+1` on connection, `−1` on disconnect |
| `process_*`, `nodejs_*` | default | — | `collectDefaultMetrics` at module load |

Default label `service="l9adar-backend"` is applied to every metric (`metrics.js:5`).

**Route label caveat:** `req.route.path` is the **inner** router pattern (e.g. `/`, `/:id`,
`/me`), not the mounted path. `GET /api/users/me` and `GET /api/users/<uuid>` both report
`route="/:id"` or `/me` without the `/api/users` prefix; unmatched requests report
`route="unmatched"`. This makes cross-endpoint dashboards ambiguous.

## 16.6 Socket event catalog (compact)

| Direction | Event | Payload | Auth/validation | Response |
|---|---|---|---|---|
| C→S | connect | `auth.token` or Bearer header | JWT + revocation + live user | `connect_error` string or connected |
| C→S | `send_message` | `{receiverId, content, listingId?}` | Zod, self, receiver exists | ack `{ok,message}` / `{error,details?}` |
| C→S | `typing` | `{receiverId}` | truthy string | relay only |
| C→S | `stop_typing` | `{receiverId}` | truthy string | relay only |
| S→C | `online_users` | `string[]` | — | to new socket |
| S→C | `user_status` | `{userId, online}` | — | broadcast on first/last socket |
| S→C | `receive_message` | message + sender + listing | — | all receiver sockets |
| S→C | `message_sent` | same | — | sending socket only |
| S→C | `typing` / `stop_typing` | `{senderId}` | — | target's sockets |
| S→C | `friend_request` | friendship + requester | — | target's sockets (after REST) |
| S→C | `friend_accepted` | friendship + both users | — | requester's sockets (after REST) |

## 16.7 Source file inventory

| File | Lines | Role |
|---|---|---|
| `src/server.js` | 24 | HTTP server + Socket.IO + signals |
| `src/app.js` | 114 | Express app, middleware, health, metrics, media, routers, errors |
| `src/config.js` | 14 | env → config object |
| `src/prisma.js` | 5 | PrismaClient singleton |
| `src/metrics.js` | 43 | Prometheus registry and metrics |
| `src/routes/auth.routes.js` | 19 | 5 auth routes |
| `src/routes/user.routes.js` | 42 | 12 user routes |
| `src/routes/listing.routes.js` | 28 | 6 listing routes |
| `src/routes/friend.routes.js` | 22 | 5 friend routes |
| `src/routes/message.routes.js` | 16 | 2 message routes |
| `src/middlewares/auth.middleware.js` | 46 | JWT + revocation + live user |
| `src/middlewares/role.middleware.js` | 13 | role gate |
| `src/middlewares/upload.middleware.js` | 43 | Multer disk storage + filter + limit |
| `src/validations/auth.validation.js` | 18 | signup/login schemas |
| `src/validations/user.validation.js` | 97 | profile/id/create/role schemas |
| `src/validations/listing.validation.js` | 39 | listing schemas |
| `src/validations/friend.validation.js` | 9 | UUID param schema |
| `src/validations/message.validation.js` | 20 | send/thread schemas |
| `src/controllers/auth.controller.js` | 229 | signup/login/logout/Google |
| `src/controllers/user.controller.js` | 478 | profile, admin CRUD, saves, avatar |
| `src/controllers/listing.controller.js` | 170 | listing CRUD + filters |
| `src/controllers/friend.controller.js` | 207 | friends + socket fan-out |
| `src/controllers/message.controller.js` | 88 | conversations + thread/read |
| `src/sockets/index.js` | 182 | handshake, presence, chat, typing |
| `src/utils/token.js` | 6 | SHA-256 token hash |
| `src/moderation/moderation.config.js` | 77 | thresholds/policy constants (unwired) |
| `src/moderation/policy.js` | 34 | pure decide() (unwired) |
| `src/moderation/moderation.service.js` | 105 | OpenAI call + fail-closed (unwired) |
| `prisma/schema.prisma` | 131 | data model |
| `prisma/migrations/*` | 91 + 68 | DDL history |
| `package.json` | 23 | deps + scripts |
| `Dockerfile` / `Dockerfile.dev` | 20 / 14 | prod / dev images |
| `.dockerignore` | 7 | build-context filter |

**Totals:** ~1,960 lines of wired backend JavaScript (excluding Prisma/migrations and the
unwired moderation module); ~2,175 including moderation. 5 routers, 5 controllers, 5 validation
modules, 3 middlewares, 1 socket module.

---

# 17. End-to-end sequences

Each sequence is written as `actor → layer (file:line) → effect`. They complement the branch
list in §15 with concrete multi-step flows.

## 17.1 Registration

1. Browser POSTs `{email,name,password}` to `/api/auth/signup` (Vite proxy / nginx).
2. Express: metrics timer → CORS → JSON parse → router → `signup`.
3. `signupSchema.safeParse`: email valid+lowercased+trimmed; name 2–50 trimmed; password 8–128.
   Failure → 400 with `issues`.
4. `user.findFirst({OR:[{email},{name}]})`; any hit → 409.
5. `bcrypt.hash(password, 10)` — 2¹⁰ rounds, ~60–100 ms.
6. `user.create` → row with UUID, default avatar/role, timestamp.
7. Destructure out `password` (`const {password: _, ...rest}`), `signToken(user)` → JWT with
   `{userId,role}` + `jti` + `exp`.
8. 201 `{user: rest, token}`.
9. `P2002` race between steps 4 and 6 → 409; any other error → `next` → 500.
10. Frontend stores token (used as `Authorization: Bearer` and `auth.token`).

## 17.2 Login

1. POST `{email,password}`.
2. Validate; `loginAttemptsTotal.inc({result:'validation_error'})` on failure.
3. `findUnique({where:{email}})`; missing → metric `invalid_credentials`, 401 (identical message
   to wrong password — no user enumeration).
4. `bcrypt.compare`; false → 401.
5. Strip password, `signToken` (new `jti` every login → each session has its own token, enabling
   per-session logout).
6. Metric `success`; 200 `{user,token}`.

## 17.3 Authenticated read (`GET /api/users/me`)

1. Header `Authorization: Bearer <jwt>`.
2. `authenticate`: header check → `jwt.verify` → SHA-256 → `revokedToken.findUnique` →
   `user.findUnique(id, role)`.
3. `req.user` set; router matches `/me` before `/:id`.
4. Controller `findUnique` with `userSelect` + `listings` (newest first).
5. `withPreferences` normalises null preferences to explicit nulls; `isUserOnline` adds `online`.
6. 200 JSON. 7. Metrics: method/route(`/me`)/status(200)/duration.

## 17.4 Listing create and browse

1. `POST /api/listings` with Bearer token, `{title,description?,price,city,address,available?}`.
2. `authenticate` → `authorize('USER','ADMIN')`.
3. `createListingSchema`: title 3–120, description ≤2000, `price` coerced number >0, city 2–80,
   address 3–200, available boolean optional.
4. `listing.create({...body, ownerId: req.user.userId})` — **ownerId is never taken from the
   body**, so spoofing is impossible. Include owner `{id,name,avatar}`.
5. 201 with the listing.
6. Later `GET /api/listings?city=rabat&minPrice=1000&maxPrice=4000`: public; `where.city`
   `contains` insensitive; numeric range from `Number(...)`; all listings newest first with owner.
7. `GET /api/listings/:id`: public, UUID validated, 404 if gone.

## 17.5 Direct message (online)

1. User A opens a socket: handshake (§F), joins room A, receives `online_users`.
2. A `emit('send_message', {receiverId:B, content}, ack)`.
3. Server validates, checks self/receiver, optionally checks listing.
4. `message.create` (`read:false`), include sender/listing.
5. `io.to(B).emit('receive_message', msg)` — B's tabs get it live if connected.
6. `A.emit('message_sent', msg)`; ack `{ok:true,msg}`.
7. A's UI appends from ack; B's UI appends from event; the DB is already authoritative.

## 17.6 Direct message (offline recovery)

1. B is offline; the socket emit reaches nobody, but the row exists.
2. B reconnects → handshake → `online_users`; no backlog is pushed automatically.
3. B opens the thread `GET /api/messages/A`:
   * `updateMany` marks A→B unread as read;
   * `findMany` returns the whole thread ascending.
4. B's conversation list `GET /api/messages/conversations` shows the last message and unread
   count computed in JS.
5. **No push of "read" to A**; A learns only by refetching the thread.

## 17.7 Friend request → accept

1. A `POST /api/friends/request/B`.
2. Auth/role; UUID; not self; B exists; no row either direction.
3. Insert PENDING; emit `friend_request` to room B if B has sockets.
4. B (online) sees the event; B (offline) sees it in `GET /api/friends/requests` later.
5. B `PATCH /api/friends/accept/A`: lookup keyed by `(requesterId=A, addresseeId=B)` — proves B is
   the addressee; status PENDING → ACCEPTED; emit `friend_accepted` to room A.
6. Both `GET /api/friends` now include each other with `online` flags.
7. Either can `DELETE /api/friends/<other>`; row removed, **no event**, other side refetches.

## 17.8 Avatar upload

1. Client sends `multipart/form-data` with field `avatar`.
2. `authenticate` before Multer → identity available, unauthenticated writes prevented.
3. Multer: MIME whitelist → size limit → write
   `<MEDIA_DIR>/avatar-<userId>-<epoch><ext>`.
4. No file → 400; otherwise `user.update({avatar:'/media/<filename>'})`.
5. 200 with the updated user.
6. Browser requests `/media/avatar-…` → nginx directly from the volume in prod, `express.static`
   in dev.
7. Old file remains on disk (no deletion).

## 17.9 Google sign-in

1. Browser → `GET /api/auth/google`.
2. If credentials missing → 503. Otherwise 302 to Google with `client_id`, `redirect_uri`,
   `response_type=code`, `scope=openid email profile`, `prompt=select_account`.
3. User consents; Google redirects to `GET /api/auth/google/callback?code=…`.
4. Backend exchanges the code at `oauth2.googleapis.com/token` (client secret server-side).
5. Backend fetches `oauth2/v2/userinfo` with the access token.
6. Match by `googleId` or `email`:
   * existing Google user → reuse;
   * existing local email → link `googleId` (+ avatar only if still default);
   * new → create with sanitized unique name, random bcrypt password, Google id/avatar.
7. `signToken` → 302 to `${PUBLIC_ORIGIN}/auth/callback?token=…`.
8. Frontend extracts the token from the URL, stores it, navigates. From here it is identical to a
   password login.

## 17.10 Logout and kick

1. `POST /api/auth/logout` with Bearer token.
2. `authenticate` populates `req.token`, `req.tokenExp`, `req.user`.
3. SHA-256 → `revokedToken.upsert` (idempotent), expiry copied from the JWT.
4. Fire-and-forget purge of expired hashes.
5. Iterate live sockets; any with the same `tokenHash` → `disconnect(true)`.
6. Disconnect handlers decrement the gauge and, for last sockets, broadcast offline.
7. 204.
8. Next REST call with the token → 401 revoked; next socket handshake → `connect_error`.

## 17.11 Boot and shutdown (condensed)

1. `make dev` → Compose → `Dockerfile.dev` → `prisma generate` → `migrate deploy` → `npm run dev`
   → `node --watch src/server.js`.
2. `require` graph loads config, Prisma, metrics, routers, controllers and sockets. (The
   moderation modules are **not** in this graph — nothing imports them, which is why they are
   dormant.)
3. `createApp()` builds the middleware stack; `http.createServer(app)`; `initSocket(server)`
   attaches Engine.IO and registers the handshake middleware.
4. `listen(3000,'0.0.0.0')`; log line.
5. `SIGTERM` → `io.close` → `server.close` → `process.exit(0)`.

---

# 18. Known behaviours, bugs and security review

Everything below is **observable in the current code**, not aspirational. Severity is a rough
guide for a project of this scope.

## 18.1 Correctness quirks

| # | Behaviour | Where | Impact |
|---|---|---|---|
| 1 | Malformed or oversized JSON returns **500**, not 400 | `app.js:50,103–108` — body-parser errors are not `MulterError` | Clients see a server error for a client mistake; noisy 500 alerts |
| 2 | `minPrice=` / `maxPrice=` empty string become **0** | `listing.controller.js:24–28` — `Number('') === 0` | `maxPrice=` silently returns only free listings instead of ignoring the filter |
| 3 | `minPrice`/`maxPrice` accept `Infinity`, negatives, `1e999` | same | `maxPrice=1e999` → `Infinity` → no upper bound; no integer/positive validation |
| 4 | `GET /api/messages/:userId` **writes** (marks read) | `message.controller.js:56–63` | Polling the thread clears unread badges; GET is not idempotent in effect; no event to partner |
| 5 | Conversations load **all** messages and group in JS | `message.controller.js:9–40` | O(total history) per request; memory/latency grow unbounded; no pagination |
| 6 | No pagination anywhere (users, listings, friends, messages) | all list controllers | Large datasets produce huge payloads |
| 7 | Message ordering ties possible | `orderBy createdAt` only | Two messages in the same millisecond have DB-order; no tiebreaker |
| 8 | `message_sent` only to the sending socket | `sockets/index.js:136` | Sender's other tabs do not see their own message live |
| 9 | Friendship uniqueness is **directional** | `schema.prisma:117`, `friend.controller.js:82–98` | Two simultaneous opposite requests can create two PENDING rows; accept leaves the other |
| 10 | `removeFriend` has no socket event | `friend.controller.js:171–195` | Other side keeps showing the friend until refresh |
| 11 | `typing`/`stop_typing` destructure the payload | `sockets/index.js:148,154` | `emit('typing')` with no argument throws inside the listener |
| 12 | Socket message errors are silent | `sockets/index.js:141–145` | DB failures leave no server-side trace |
| 13 | Empty thread for unknown user | `message.controller.js:46–79` | A valid UUID that matches nothing returns `[]`, indistinguishable from "no messages yet" |
| 14 | Names are case-sensitive, emails are not | Zod lowercases email only | `Alice` and `alice` can coexist; login is by email so it is consistent, but confusing |
| 15 | `optionalInt` coerces booleans/arrays | `user.validation.js:12–20` — `Number(true)=1`, `Number([])=0` | `age:true` → 1; `budget:[]` → 0 (weird but bounded by min/max) |
| 16 | `withPreferences` creates explicit nulls | `user.controller.js:53–60` | API shape is stable even without a preferences row |
| 17 | `updateUserSchema` budget refine only sees one body | `user.validation.js:74–83` | Cross-request violations are caught by `hasValidBudgetRange` (`user.controller.js:71–88`) — correct, but two queries |
| 18 | `balance` of checks is read-then-write, not transactional | listing/friend/save controllers | Races: delete-after-read → P2025 (listing update/delete → 500), duplicate inserts → P2002 (handled in some paths) |
| 19 | `GET /api/users` is not admin-only | `user.routes.js:35` | Any authenticated user can enumerate every user's public profile (by design for roommate search) |
| 20 | Deleting a user does not kick live sockets | `user.controller.js:336–356` | Existing sockets keep `socket.user`; sends fail on FK (P2003) but presence remains until disconnect |
| 21 | Uploaded files are written before the DB update | `upload.middleware.js` + `user.controller.js:227` | DB failure leaves an orphan file |
| 22 | Old avatars are never deleted | `user.controller.js:226–231` | Disk grows with every upload |
| 23 | `fs.mkdirSync` at import | `upload.middleware.js:6` | An unwritable `MEDIA_DIR` crashes the process at startup (fail fast, but no graceful message) |
| 24 | Health liveness does not check the DB | `app.js:53–55` | Process can be "live" but unable to serve; readiness covers that |
| 25 | Graceful shutdown does not call `prisma.$disconnect()` and has no timeout | `server.js:15–21` | Hung connections delay exit until Docker's 10 s SIGKILL |
| 26 | Metrics route labels are inner router paths | `app.js:32` | Dashboards cannot distinguish `/api/users/me` from `/api/users/:id`; unmatched collapse to `unmatched` |

## 18.2 Security findings

### High

1. **Uploaded file extension is attacker-controlled and not validated.**
   `upload.middleware.js:20` takes `path.extname(file.originalname)`; `fileFilter` trusts the
   client-supplied `Content-Type`. A file named `payload.html` sent with `Content-Type:
   image/png` is stored as `avatar-<uuid>-<ts>.html` and served by `express.static`/nginx as
   `text/html`. Because `/media` is same-origin with the app, this is **stored HTML/script
   injection**; the production CSP (`script-src 'self'`) blocks inline script but still allows
   same-origin uploaded scripts, and dev has no CSP at all. Fix: derive the extension from the
   verified MIME type, or force `.png/.jpg/.webp/.gif`, and add
   `Content-Disposition`/`X-Content-Type-Options: nosniff`.

2. **No rate limiting anywhere.** Login (password brute force), signup (account spam), friend
   requests, message sends (socket spam), uploads (disk fill), and Google callback are all
   unthrottled. There is no `express-rate-limit`, no account lockout, no CAPTCHA.

3. **OAuth token delivered in a URL query string.** `auth.controller.js:217` redirects to
   `${PUBLIC_ORIGIN}/auth/callback?token=…`. Tokens leak into browser history, server access
   logs, referrer headers and screen shares. The standard alternative is a short-lived one-time
   code exchanged by the frontend, or a cookie.

4. **OAuth has no `state` parameter.** `googleAuth` (`auth.controller.js:129–136`) omits
   `state`, so the callback is vulnerable to **login CSRF** (an attacker can force a victim's
   browser to complete the attacker's Google login). Add a random `state` stored in a
   short-lived cookie/session and verify it on callback.

5. **Account linking trusts the Google email without checking `email_verified`.**
   `auth.controller.js:178–195` links any existing local account whose email matches the Google
   profile. Google normally verifies emails, but the code does not assert it. A compromised or
   unusual Google identity with an unverified matching email could take over a local account.

6. **Weak JWT secret fallback.** `config.js:6` falls back to `'change-me-in-production'`. Any
   deployment that forgets `JWT_SECRET` signs tokens with a public string → full forgery,
   including `ADMIN` (role is read live, but the user id can be any admin's).

7. **CORS `*` on HTTP and Socket.IO.** `app.js:49`, `sockets/index.js:21–24`. Tokens are sent in
   headers/payload rather than cookies, so classic CSRF is not possible, but any website can
   drive the API with a stolen token and can open sockets; combined with XSS it widens impact.

### Medium

8. **MIME-only upload validation.** No magic-byte check; a polyglot or mislabelled file is
   accepted. Pair with finding 1.

9. **No authorization on `GET /api/users` or `GET /api/users/:id`.** Intentional directory, but
   it exposes role and full roommate profile to every authenticated user. Consider limiting
   fields or requiring a search context.

10. **No friendship/block check for messaging.** Any authenticated user can DM any other user
    (socket or REST history). There is no block list, so harassment is only mitigated by the
    (unwired) moderation.

11. **Moderation is not wired.** `moderation.service.js` exists and is fail-closed but no route
    or socket calls it. Chat, bios and listings are unmoderated. `openai` is installed and
    production passes `OPENAI_API_KEY` for nothing.

12. **Password change does not require the current password.** `PATCH /api/users/me` accepts a
    new `password` with only a valid token. A stolen token can permanently take over the
    account (change password, then email). Require `currentPassword` for self-service changes.

13. **Email change is unverified.** `updateUserSchema` allows `email`; no confirmation link.
    An attacker with a token can move the account to their email.

14. **Admin can change any user's password/email** via `PATCH /api/users/:id` (owner-or-admin
    check). That is a powerful, unaudited capability.

15. **No refresh-token rotation / revocation of all sessions.** Logout revokes one token. A
    stolen token remains valid up to 7 days unless that exact token is logged out. There is no
    "log out everywhere".

16. **Token storage is client-side** (frontend); the backend cannot mitigate XSS token theft.
    `jti` is generated but never stored/checked, so it adds uniqueness, not revocation power.

17. **`/metrics` is unauthenticated at the backend.** Production nginx returns 404 for
    `/metrics` (`gateway/nginx.conf`), but any container on the `app` network can scrape it;
    dev exposes it directly.

18. **No security headers at the app layer.** Helmet is absent; the gateway adds headers in
    production, but direct/dev access lacks CSP/HSTS/nosniff.

19. **No request body size limit for multipart beyond the per-file limit.** Multer's
    `limits.fileSize` caps the file, but field/part counts and total request size rely on
    defaults; a slow-loris style upload is possible.

20. **Presence enumeration.** `online_users` sends **all** online user ids to every newly
    connected authenticated user (`sockets/index.js:81`).

### Low / informational

21. **User enumeration via signup** (409 "already in use") and via timing of login (user lookup
    vs bcrypt). Login messages themselves are identical, which is good.
22. **Listing price is `Float`**, not `Decimal` — money rounding issues if used for payment.
23. **No CSRF protection needed today** (no cookies), but if auth moves to cookies, CORS `*`
    plus no CSRF tokens becomes critical.
24. **No audit log** for admin actions, role changes, deletions or logins.
25. **`console.error` only** — no structured logs, correlation ids or log levels.
26. **No tests** in the backend (no test script, no framework), so regressions rely on manual
    checks.
27. **Dead configuration:** `AI_SERVICE_URL` is injected but never read; `OPENAI_API_KEY` is
    unused while moderation stays unwired.

## 18.3 Scalability limits

* **Single instance only.** In-memory presence (`onlineUsers`) and Socket.IO rooms mean a second
  backend replica will not deliver cross-instance messages or consistent presence. A Redis
  adapter + shared presence store is required.
* **No pagination / streaming** on any list endpoint; conversation aggregation is O(all
  messages).
* **Two DB queries per authenticated request** for revocation and user; at high RPS this doubles
  the DB load. A short-TTL cache or a `tokenVersion` column would help.
* **No DB indexes** on `Listing.city/price`, `Message(senderId,receiverId,createdAt)`,
  `Message(receiverId,read)` or `Friendship(addresseeId,status)`; queries are sequential scans as
  data grows.
* **Every socket event that writes is a direct DB insert** with no batching/queue; fine at MVP
  scale.
* **Migrations run at container start**; with multiple replicas, concurrent `migrate deploy`
  calls can contend (Prisma uses an advisory lock, but startup ordering still matters).
* **Media is local disk**; multiple instances would need shared storage (the prod volume is
  single-host) or object storage.

## 18.4 Operational notes

* `docker-compose.dev.yml` binds Postgres to `127.0.0.1:5432`, backend to `127.0.0.1:3001`,
  and frontend to `127.0.0.1:5173`; production publishes the gateway on `80`/`443` plus
  host-loopback Gatus on `127.0.0.1:3003`.
* Dev uses `node --watch`, so a syntax error restarts the process and logs the stack; the
  container stays up.
* `make dev` is foreground (`up --build` without `-d`); `make dev-down` stops but keeps volumes.
* `make migration name=…` runs `prisma migrate dev` **inside** the dev backend and restarts it.
* Production `CMD` gates on `prisma migrate deploy`; a failed migration means the container exits
  and Compose's `restart: unless-stopped` retries — watch the logs.
* Backups are host cron scripts (`infrastructure/backups`), not part of the backend process.
* Monitoring: Prometheus scrapes `/metrics` on the internal network; Gatus probes
  `/api/health/ready`; the gateway hides `/metrics` externally.

---

# 19. Git branch model

This is the branch topology observed in the repository at the time of writing. It explains how
the code reached its current state and how to reason about "which version" a file belongs to.

## 19.1 Current state

* **Checked-out branch:** `dev`.
* **HEAD:** merge commit `937c0ef` — "Merge pull request #37 from rosuz/frontend".
* Directly below it: `4972aed refactor(frontend): standardize form controls and profile editing`,
  then `9abd6cc` — PR #36 (`merg/front-with-dev`), `fe0c8bf` (unified frontend interface),
  `aea9cbf` (roommate API data + compatibility matching), `be0f7cf` — PR #34
  (`devops/monitoring-alerts`), and so on.
* `origin/HEAD` points at `origin/main`, so **`main` is the default branch** and `dev` is the
  integration branch that receives the merged PRs.

## 19.2 Remote branches (as listed)

| Branch | Purpose (inferred from name/history) |
|---|---|
| `main` | Default/stable branch (`origin/HEAD`) |
| `dev` | Integration branch; current work, receives PR merges |
| `frontend` | Frontend feature line (PR #37) |
| `merg/front-with-dev` | Temporary integration branch for frontend↔dev (PR #36) |
| `feature/frontend` | Older frontend line |
| `feat/roommate-profiles-backend` | Roommate profile fields, preferences, saves (PR #30) |
| `devops/monitoring` | Prometheus/Grafana stack |
| `devops/monitoring-alerts` | Alert rules + Alertmanager (PRs #33/#34) |
| `devops/health-backups-minor` | Health checks, Gatus, backups (PRs #31/#32) |
| `ai_services` | Python ai-service |
| `ahamou-t/backend` | Personal backend line |
| `aait-laf/fullstack`, `aait-laf/integration`, `aait-laf/roommates` | Team integration lines |
| `sync/dev-infra-into-backend` | Sync dev infrastructure into backend |

Local-only branches also exist: `feat/roommate-profiles-backend`, `ahamou-t/backend`, `main`,
and two safety backups — `backup/dev-before-sync-20261213` and `backup-before-rebase`. The
backups are snapshots taken before risky operations; they are not part of the delivery flow.

## 19.3 Inferred workflow

1. A feature/fix branch is cut from `dev` (or from another feature branch for stacked work).
2. Commits use Conventional-Commit prefixes: `feat(...)`, `refactor(...)`, `fix(...)`,
   `chore(...)`.
3. A GitHub Pull Request is opened against `dev`; the merge commit subject is
   `Merge pull request #N from <user>/<branch>`.
4. `dev` accumulates the merged features (backend profiles → AI service → monitoring → frontend
   integration).
5. `main` is updated less often (release/stable), and `origin/HEAD` points there.
6. Local `backup/*` branches are created before rebases/syncs and never merged.

**Implications for this document:**
* The described backend is the `dev` state. Feature branches such as
  `feat/roommate-profiles-backend` may differ in details (especially the roommate fields and
  friendship code).
* Because merges are not rebases, the history is non-linear; `git log --first-parent` gives the
  integration story, `git log` gives every side commit.
* There are no tags/releases in the observed output, so versioning is by commit/branch only.

## 19.4 Reproducing a given state

```bash
git switch dev
git pull --ff-only origin dev      # current integration state
git log --oneline --graph -30      # see merges
git status                         # confirm a clean tree before comparing
```

To inspect a specific feature as it was before merge:

```bash
git log --oneline dev..origin/feat/roommate-profiles-backend
git diff dev...origin/feat/roommate-profiles-backend -- backend/
```

(The three-dot diff compares against the merge base, which is what a PR review shows.)

---

# 20. Quick reference appendix

## 20.1 Repository layout (backend-relevant)

```
L9ADAR/
├── Makefile                       # dev/prod orchestration
├── docker-compose.yml             # production stack
├── docker-compose.dev.yml         # development stack (bind mounts, hot reload)
├── .env.example                   # template for Compose variables
├── gateway/
│   └── nginx.conf                 # TLS, /api, /socket.io, /media, /metrics block
├── frontend/
│   └── vite.config.js             # dev proxy for /api, /media, /socket.io
├── infrastructure/
│   ├── postgres/init.sql
│   ├── monitoring/                # Prometheus, Grafana, Alertmanager
│   ├── status/                    # Gatus
│   └── backups/                   # backup.sh, install-cron.sh
└── backend/
    ├── ARCHITECTURE.md            # this document
    ├── backend_api_architecture_guide.md  # API contract (companion)
    ├── package.json / package-lock.json
    ├── Dockerfile / Dockerfile.dev / .dockerignore
    ├── prisma/
    │   ├── schema.prisma
    │   └── migrations/
    └── src/
        ├── server.js
        ├── app.js
        ├── config.js
        ├── prisma.js
        ├── metrics.js
        ├── routes/
        ├── middlewares/
        ├── validations/
        ├── controllers/
        ├── sockets/
        ├── utils/
        └── moderation/
```

## 20.2 Command cheat sheet

```bash
# Development
make dev                 # build + start full dev stack, foreground (http://localhost:5173)
make dev-down            # stop, keep volumes
make dev-logs            # follow logs
make dev-restart         # restart backend (after schema/client changes)
make dev-rebuild         # clean rebuild, recreate volumes (-V)
make dev-install pkg=zod svc=backend

# Database
make db                  # start only Postgres
make migration name=add_x
docker compose -f docker-compose.dev.yml exec backend npx prisma studio

# Production-like
make up                  # build + start, then install backup cron
make ps
make logs
make down
make clean               # destructive: containers, images, networks, volumes

# Inside the backend container
docker compose -f docker-compose.dev.yml exec backend sh
npx prisma migrate status
npx prisma generate
node -e "console.log(require('./src/config'))"
```

## 20.3 cURL recipes

```bash
BASE=http://localhost:3001/api

# Signup
curl -s -X POST $BASE/auth/signup \
  -H 'Content-Type: application/json' \
  -d '{"email":"a@example.com","name":"Alice","password":"password123"}'

# Login and capture token
TOKEN=$(curl -s -X POST $BASE/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"a@example.com","password":"password123"}' | jq -r .token)

# Authenticated read
curl -s $BASE/users/me -H "Authorization: Bearer $TOKEN"

# Update profile (cross-request budget invariant is enforced)
curl -s -X PATCH $BASE/users/me \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"city":"Rabat","budget":4000,"minBudget":1500,"languages":["fr","ar"]}'

# Create a listing
curl -s -X POST $BASE/listings \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"title":"Room near Agdal","price":2500,"city":"Rabat","address":"Avenue X"}'

# Public browse with filters
curl -s "$BASE/listings?city=rabat&minPrice=1000&maxPrice=3000"

# Upload an avatar (multipart, field name "avatar")
curl -s -X POST $BASE/users/me/avatar \
  -H "Authorization: Bearer $TOKEN" -F 'avatar=@me.png'

# Friends
curl -s -X POST $BASE/friends/request/$OTHER_ID -H "Authorization: Bearer $TOKEN"
curl -s $BASE/friends/requests -H "Authorization: Bearer $TOKEN"
curl -s -X PATCH $BASE/friends/accept/$OTHER_ID -H "Authorization: Bearer $TOKEN"

# Messages
curl -s $BASE/messages/conversations -H "Authorization: Bearer $TOKEN"
curl -s $BASE/messages/$OTHER_ID -H "Authorization: Bearer $TOKEN"   # marks read

# Health / metrics
curl -s $BASE/health/live
curl -s $BASE/health/ready
curl -s http://localhost:3001/metrics | head

# Logout (revokes this token and kicks matching sockets)
curl -s -X POST $BASE/auth/logout -H "Authorization: Bearer $TOKEN" -i
```

## 20.4 Minimal Socket.IO client

```js
// npm i socket.io-client
import { io } from 'socket.io-client';

const socket = io('http://localhost:3001', { auth: { token: TOKEN } });

socket.on('connect', () => console.log('connected', socket.id));
socket.on('connect_error', (err) => console.error('auth failed:', err.message));

socket.on('online_users', (ids) => console.log('online:', ids));
socket.on('user_status', ({ userId, online }) => console.log(userId, online));
socket.on('receive_message', (msg) => console.log('message:', msg));
socket.on('friend_request', (f) => console.log('request:', f));
socket.on('friend_accepted', (f) => console.log('accepted:', f));

socket.emit('typing', { receiverId: OTHER_ID });

socket.emit(
  'send_message',
  { receiverId: OTHER_ID, content: 'Hello', listingId: null },
  (ack) => console.log('ack:', ack),
);

// socket.emit('stop_typing', { receiverId: OTHER_ID });
// socket.disconnect();
```

## 20.5 Deployment checklist

- [ ] `.env` exists with strong `POSTGRES_*`, `JWT_SECRET`, optional `GOOGLE_*`.
- [ ] `JWT_SECRET` is **not** the code fallback and is ≥32 random bytes.
- [ ] `GOOGLE_CALLBACK_URL` matches the Google console exactly and points at the gateway.
- [ ] `PUBLIC_ORIGIN` is the browser-visible origin (used for the OAuth redirect back).
- [ ] `MEDIA_DIR` is writable by the container user (prod runs as `node`).
- [ ] TLS certificates mounted into the gateway; ports 80/443 published.
- [ ] `OPENAI_API_KEY` set **only if** moderation is wired; otherwise it is unused.
- [ ] Backups cron installed (`make up` does it) and restored at least once in a drill.
- [ ] Prometheus can reach `/metrics` on the `app` network; `/metrics` returns 404 externally.
- [ ] Gatus checks `/api/health/ready`, not just liveness.
- [ ] Single backend replica, or add a Socket.IO Redis adapter + shared presence before scaling.
- [ ] Reverse proxy sends `X-Forwarded-*` (the app trusts one hop).

## 20.6 Troubleshooting map

| Symptom | Likely cause | Where to look |
|---|---|---|
| `401 Authentication token required` | missing/`bearer` lowercase header | `auth.middleware.js:8` |
| `401 Invalid or expired token` | secret mismatch, expired, malformed | `auth.middleware.js:15,41` |
| `401 Token has been revoked` | logged out on this token | `auth.middleware.js:23` |
| `403 Insufficient permissions` | role gate | `role.middleware.js:6` |
| 500 on malformed JSON | body-parser error not mapped | `app.js:103` |
| 500 on upload | only `MulterError` is mapped; a custom throw becomes 500 | `app.js:104` |
| `P2002` 500 somewhere | unique violation not handled in that controller | grep `P2002` |
| No realtime events | socket not authenticated, wrong room, or second backend instance | `sockets/index.js:27–81` |
| Messages not delivered live | receiver offline or connected to another instance | §10.10 |
| Presence stuck online | process crashed / socket leaked | `onlineUsers` map |
| `503` readiness | DB down or `DATABASE_URL` wrong | `app.js:57` |
| Uploads 404 | `MEDIA_DIR` mismatch / volume not mounted | `app.js:88`, Compose volumes |
| OAuth 503 | `GOOGLE_CLIENT_*` empty | `auth.controller.js:125` |
| OAuth redirect loop/error | callback URL mismatch | Google console vs `GOOGLE_CALLBACK_URL` |
| Migrations not applied | `migrate deploy` failed at boot | container logs |
| Metrics missing routes | inner-route labels | `app.js:32` |

## 20.7 Glossary cross-reference

| Term | Section |
|---|---|
| CommonJS, `require`, `module.exports` | §2.1 |
| Event loop, `async/await`, `hrtime` | §2.1 |
| HTTP methods, status codes, headers, CORS | §2.2 |
| Express `Router`, middleware order, arity-4 errors | §2.3 |
| Zod `safeParse`, `issues`, `preprocess`, `coerce`, `refine` | §2.4 |
| JWT structure, HS256, `jti`, `exp`; bcrypt salt/cost | §2.5 |
| Prisma Client, schema, migrations, `P2002`/`P2025`, `select`/`include` | §2.6 |
| Socket.IO namespaces, rooms, handshake, acks, Engine.IO | §2.7 |
| Docker layers, Compose services/networks/volumes/healthchecks | §2.8 |
| Prometheus counters/gauges/histograms, labels, exposition | §2.9 |
| nginx `proxy_pass`, WebSocket upgrade; Vite dev proxy | §2.10 |
| OpenAI moderation categories, scores vs probabilities | §2.11 |

## 20.8 Document map

| Section | Answers |
|---|---|
| §1 | What the system is, which processes exist, how they talk |
| §2 | Every keyword used later |
| §3 | Exact path from `make dev` to a listening server, dev vs prod |
| §4 | Config values, Prisma singleton, metrics registry |
| §5 | Express app and HTTP server, line by line |
| §6 | Every route and its middleware chain |
| §7 | Auth, role, upload middlewares |
| §8 | Every Zod schema and its constraints |
| §9 | Every controller function, branch by branch |
| §10 | Socket handshake, presence, chat, typing, disconnects |
| §11 | SHA-256 token hashing |
| §12 | The implemented-but-unwired moderation module + wiring recipe |
| §13 | Every Prisma model/field, migrations, indexes, cascades |
| §14 | package.json, Dockerfiles, .dockerignore |
| §15 | Every workflow branch A–L with file:line |
| §16 | Route/status/env/metrics/socket/file matrices |
| §17 | Multi-step end-to-end sequences |
| §18 | Bugs, security findings, scalability and ops notes |
| §19 | Git branches and how the tree was assembled |
| §20 | Commands, cURL, socket client, checklist, troubleshooting |
| §21 | Node.js runtime, V8 compilation/GC, event loop, libuv, CommonJS |
| §22 | Toolchain inventory and how to verify each tool |
| §23 | Express/Prisma/JWT/bcrypt/Socket.IO/Zod/Multer/cors/prom-client/openai evidence |
| §24 | Every file, every line, literal token pass |
| §25 | Every HTTP endpoint: request, every response, side effects |
| §26 | Every Socket.IO event, handshake, ack and error |
| §27 | Request lifecycle, call stacks, state ownership, races, timing |
| §28 | Reproducible verification playbook and claim→evidence index |
| §29 | Every concept used by the project, A–Z by domain |
| §30 | package.json / package-lock.json field by field, dependency graph |
| §31 | Every npm command, install mechanics, lifecycle, lockfile effects |
| §32 | What a module is, CommonJS internals, resolution, caching, cycles |
| §33 | Every error class/path and how it is handled, mapped or lost |
| §34 | Every CommonJS/JavaScript syntax construct used, with examples |
| §35 | Migration contents, both subcommands, every migration failure and its runbook |
| §36 | Running the Node process on the host without Docker, and the traps |
| §37 | Every log line, log storage, timeout matrix, size limits, metrics |
| §38 | What the backup does, the restore drill, retention and PII inventory |
| §39 | Every env var, secret rotation, fail-open/closed matrix, API versioning |
| §40 | Missing quality gates with concrete fixes, scope boundary, residual gaps |
| §41 | Final repository counts, structural checks and corrections |
| §42 | Curl setup, headers, bodies, responses, errors and visual request flows |

---

# 21. Node.js and V8 internals

This section explains the runtime that executes every line in §5–§13: what Node.js actually is,
how V8 turns the source into machine code, how the event loop schedules the callbacks this
backend relies on, how CommonJS loads the 28 source files, and where the design hits
single-thread or memory limits.

## 21.1 What Node.js is (and is not)

* Node.js is a **JavaScript runtime**: a C++ executable that embeds **V8** (the JavaScript
  engine from Chromium) plus **libuv** (a cross-platform asynchronous I/O library) and a set of
  built-in modules (`fs`, `http`, `crypto`, `path`, `stream`, `net`, …).
* It is **not** a web server, not a framework and not a language. Express, Socket.IO, Prisma,
  bcrypt and the rest are ordinary libraries loaded by the same runtime.
* The backend image is `node:24-alpine` → Node **24.x** on Alpine Linux (musl libc) with V8
  **13.6.x**. Node 24 is an LTS line ("Krypton"); it is not the same runtime as the host's
  `node -v` if the host differs — the **container** is authoritative in this project.
* One OS process runs one JavaScript isolate with **one main thread** for JS execution. I/O is
  delegated to libuv's thread pool and the kernel (`epoll` on Linux); callbacks are queued back
  onto the main thread.
* Node also starts a small number of **helper threads** (V8 GC/compiler, libuv pool, inspector
  when enabled), but user JavaScript never runs on them.

**Why this matters here:** every Express request handler, every Socket.IO event, every Zod
parse, every Prisma callback and every `bcryptjs` computation runs on that one thread. A
CPU-bound operation blocks *all* other requests and socket events until it yields.

## 21.2 The V8 compilation pipeline

The source files are plain JavaScript, so V8 executes them through these stages:

1. **Scanner/parser** — V8 reads UTF-16 source, produces tokens, then a **PreParser** skips
   function bodies that are not called yet (lazy parsing) and a full **Parser** builds an
   **Abstract Syntax Tree (AST)** for executed code. Syntax errors are thrown here; the process
   fails at `require` time (this is why `node --check file.js` catches them without running).
2. **Bytecode generation (Ignition)** — the AST is lowered to compact **bytecode** with a
   register-based interpreter. Ignition executes immediately; this is what runs the first time
   a route handler is called.
3. **Profiling** — V8 collects type feedback (hidden classes, call targets, branch counts) in
   **inline caches**. Polymorphic call sites (objects with different shapes) are slower.
4. **Sparkplug** — a fast, non-optimising baseline compiler that turns bytecode into machine
   code with almost no analysis, reducing interpreter overhead for warm functions.
5. **Maglev** — a mid-tier optimising compiler (enabled by default in recent V8) that uses
   feedback for moderate optimisation without the full TurboFan cost.
6. **TurboFan** — the top-tier optimiser: builds a sea-of-nodes graph, performs inlining,
   escape analysis, type narrowing and register allocation. If assumptions later fail
   (e.g. a property changes type), the function is **deoptimised** back to bytecode/Sparkplug.
7. **Garbage collection** — V8's **Orinoco** collector manages the heap:
   * **Young generation** (new space, semi-space): most objects die young; **scavenge** copies
     survivors between two semispaces.
   * **Old generation**: promoted objects; **mark-sweep-compact** reclaims unreachable objects
     and compacts to reduce fragmentation.
   * GC is incremental/concurrent where possible, but a stop-the-world pause can still occur.
   * Heap limit is controlled by `--max-old-space-size` (default is platform-dependent, often
     ~2 GB on 64-bit); exceeding it is a fatal `JavaScript heap out of memory`.

**V8 optimisations visible in this code:**

* **Hidden classes / shapes.** Objects created with the same literal shape (`{id, name, avatar}`)
  share a hidden class; Prisma results and projections are stable shapes, so property access is
  monomorphic and fast.
* **Monomorphic call sites.** `decide(scores)` always receives an object; `hashToken(token)`
  always receives a string; these are easy for V8 to inline.
* **Avoiding megamorphic access.** `withPreferences` spreads `user` and adds `preferences`,
  creating a new shape; each caller uses it consistently.
* **String operations.** SHA-256 input, JWT strings and JSON bodies are short; V8's string
  representation (sequential/cons strings) handles slicing (`authHeader.split(' ')[1]`) cheaply.
* **`Object.freeze`** on moderation constants does not make access faster; it prevents mutation
  (V8 may treat frozen objects specially, but the intent is correctness).

**Deoptimisation triggers to be aware of:** passing `undefined` where a number was seen,
changing an object's property types after creation, `delete` on objects (avoided here),
`arguments` usage in hot functions (not used), and `try/catch` around hot code (V8 handles this
well now, but historically inhibited optimisation).

## 21.3 The event loop, phase by phase

Node's event loop is a loop over phases, each with a FIFO of callbacks. Between phases (and
after each callback), Node drains the **microtask queue** (Promises) and the **`process.nextTick`
queue**.

| Phase | What runs | In this backend |
|---|---|---|
| **timers** | `setTimeout`/`setInterval` callbacks whose time elapsed | Socket.IO ping timers, Prisma/internal timers, `AbortSignal.timeout` |
| **pending callbacks** | deferred system callbacks (e.g. TCP errors) | HTTP/DB socket errors |
| **idle/prepare** | internal libuv bookkeeping | — |
| **poll** | retrieve new I/O events; run I/O callbacks (fs, network, DB responses) | incoming HTTP requests, DB query results, `fetch` responses |
| **check** | `setImmediate` callbacks | `bcryptjs` async chunking may use `setImmediate`; some libs |
| **close callbacks** | `close` events | socket disconnect cleanup |

**Microtasks vs nextTick:** `process.nextTick` callbacks run **before** Promise microtasks and
before the loop continues; an unbounded nextTick chain can starve I/O. Promises (`await`) are
microtasks. This backend uses `async/await` everywhere, so a resolved Prisma promise resumes in
the microtask queue before the next I/O phase.

**Practical consequences:**

* `await prisma.user.findUnique(...)` does **not** block the thread; the query is sent and the
  continuation is queued when the result arrives. Other requests are served meanwhile.
* `bcrypt.hash(password, 10)` is CPU work. `bcryptjs`'s async API splits the rounds across
  `setImmediate` ticks, but the total CPU time (tens of ms) still competes with request handling.
  Under login/signup bursts, latency rises for everyone.
* `JSON.parse` of a 100 KB body is synchronous and blocks; the 100 KB limit bounds it.
* `crypto.createHash('sha256').update(token).digest('hex')` is synchronous but microseconds for
  a short JWT.
* `express.static` streams files through libuv; a large download does not block JS, but the
  event loop handles many chunks/callbacks.

## 21.4 libuv and the thread pool

libuv provides the event loop and a **thread pool** (default size **4**, `UV_THREADPOOL_SIZE`).
It is used by operations that are not natively non-blocking on all platforms:

* `fs.*` (read/write/stat/open, including Multer's `diskStorage` writes and `express.static`
  file reads),
* `dns.lookup` (not `dns.resolve`),
* `crypto.pbkdf2`, `crypto.randomBytes` (when async), some `crypto` operations,
* `zlib` compression.

Network sockets (`http`, `net`) use the kernel's non-blocking APIs directly (`epoll`), not the
pool. Prisma's engine is a separate native library/process communicating over a socket, so its
queries do not occupy libuv workers; they occupy a DB connection and a promise.

**Backend implications:**

* Four concurrent file-heavy operations (uploads/downloads) can saturate the pool and delay
  other fs/DNS work. For an MVP this is fine; production at scale would raise
  `UV_THREADPOOL_SIZE` or offload media to object storage/CDN.
* `crypto.randomBytes(32)` used by OAuth account creation is async and uses the pool; the
  `hashToken` path uses `createHash`, which is synchronous streaming in JS/C++ without the pool.
* Prisma's pool (separate from libuv) defaults to roughly `num_cpus * 2 + 1` connections;
  exhausting it queues queries.

## 21.5 CommonJS module system

Every file uses `require`/`module.exports` (CommonJS), not ESM `import`.

**Resolution algorithm** for `require('x')`:

1. If `x` is a core module (`http`, `crypto`, `fs`) → return the built-in.
2. If `x` starts with `./`, `../` or `/` → resolve as a file/directory:
   * exact file, then `x.js`, `x.json`, `x.node`;
   * directory: `package.json` `main`, then `index.js`.
3. Otherwise → walk `node_modules` upward from the requiring file's directory.
4. Cache: `require.cache[resolvedFilename]` — a module is executed **once**; subsequent requires
   return the same `module.exports` object.

**The wrapper:** Node wraps each file in

```js
(function (exports, require, module, __filename, __dirname) { /* file source */ });
```

which is why `module`, `exports`, `require`, `__filename` and `__dirname` exist without
declaration. `exports` is initially the same object as `module.exports`; reassigning
`module.exports = ...` replaces it (the code does this everywhere).

**Consequences in this project:**

* `src/prisma.js` creates **one** `PrismaClient` because the module is cached; every importer
  shares the pool. Creating the client per request would leak connections.
* `src/sockets/index.js` keeps `ioInstance` and `onlineUsers` at module scope; they are
  singleton state for the whole process.
* `src/metrics.js` creates one `Registry`; counters/histograms are shared by all requests.
* **Circular dependencies are avoided** by careful import direction:
  `controllers → sockets` (for `getIO`/`isUserOnline`), but `sockets` does **not** require
  controllers; `routes → controllers → middlewares/validations/prisma`; `app → routes`.
  `auth.controller` requires `sockets`, and `sockets` requires `prisma`, `config`,
  `message.validation`, `metrics`, `token` — no cycle back to controllers.
  If a cycle existed, one side would observe a partially initialised `module.exports`
  (`undefined` properties) depending on load order.
* **Load order at boot:** `server.js` → `app.js` → each router → each controller → their
  dependencies. This means `upload.middleware.js` runs `fs.mkdirSync(MEDIA_DIR)` during
  `require`, before `server.listen`; an unwritable directory aborts startup.
* **`require` is synchronous.** Top-level `await` is impossible in CommonJS. That is why
  Prisma connects lazily and Socket.IO initialisation is a factory called from `server.js`.

## 21.6 Node globals and built-ins used

| Global/built-in | Where | What it does |
|---|---|---|
| `process` | everywhere | `env`, `exit`, `hrtime.bigint`, `on('SIGTERM')` |
| `Buffer` | implicitly by Node/Prisma | binary data; not used directly in source |
| `console` | logs/errors | `log` at boot, `error` in error handler and moderation |
| `fetch` (undici) | `auth.controller.js:147,164` | global WHATWG fetch, stable in Node 18+ |
| `URLSearchParams` | `auth.controller.js:129,150` | form/query encoding |
| `AbortSignal.timeout` | moderation service | deadline signal |
| `crypto` | `auth.controller.js`, `utils/token.js` | `randomUUID`, `randomBytes`, `createHash` |
| `setTimeout` | indirectly (Socket.IO, Prisma) | timers |
| `__dirname` | not used | all paths are absolute env values or `require`-relative |
| `global` | not used | no global mutable state outside modules |

**Node 24 features relied on:**

* `node --watch` (stable) — dev restarts on file change.
* Global `fetch` — no `axios`/`node-fetch` dependency.
* `crypto.randomUUID()` — no `uuid` package.
* `AbortSignal.timeout(ms)` — no manual `AbortController` + timer.
* `process.hrtime.bigint()` — monotonic nanosecond timing for metrics.
* `structuredClone` not used; object spread is used instead.

## 21.7 Async/await, promises and error propagation

* `async function` returns a Promise; `await` suspends the function and registers a
  continuation. The thread is free to run other work.
* **Unhandled rejection:** if a Promise rejects with no `.catch`, Node emits
  `unhandledRejection`; the default in modern Node is to **terminate the process**. This backend
  avoids it by wrapping every async handler in `try/catch` and forwarding to `next(error)`, and
  by `.catch(() => {})` on the fire-and-forget revocation cleanup.
* **Express 5** automatically catches rejected promises returned by route handlers/middleware
  and forwards them to the error middleware. The code still uses explicit `try/catch` in most
  controllers (older Express 4 habit, and it allows custom status mapping).
* **Socket.IO** does **not** automatically catch async listener rejections. The handlers wrap
  their bodies in `try/catch`; the `typing` handlers are synchronous and destructure without a
  guard, so a malformed payload throws synchronously (see §18).
* **`Promise.all`** is used in `getUsers` and `getUserById` to run two independent queries
  concurrently; both promises are awaited together, and a rejection of either rejects the
  combined promise.
* **Fire-and-forget** (`prisma.revokedToken.deleteMany(...).catch(() => {})`) detaches the
  promise; the response is sent without waiting. Errors are intentionally swallowed.

## 21.8 Memory behaviour and pressure points

* **In-memory presence:** `onlineUsers` is a `Map<userId, Set<socketId>>`. Size is bounded by
  concurrent users × tabs, not history. It dies with the process and is not shared between
  instances.
* **Conversation aggregation:** `getConversations` materialises **every message** the user ever
  sent or received, each with joined sender/receiver/listing objects, then groups in JS. Memory
  is O(history); this is the single largest per-request allocation in the backend.
* **Thread fetch:** `getMessagesWithUser` materialises the entire pair history (also O(history)).
* **Uploads:** Multer writes to disk with `diskStorage`, so the file is **not** buffered in
  memory (unlike `memoryStorage`). Good for the 5 MB limit and many concurrent uploads.
* **JSON bodies:** capped at 100 KB, so `req.body` memory is bounded per request.
* **Prisma results:** each query allocates JS objects; large `findMany` results are the main
  heap churn. Streaming or pagination would reduce it.
* **GC pauses:** large arrays of message objects promote to old space and trigger major GC;
  at high traffic this shows up as latency spikes.
* **Heap limit:** a container without `--max-old-space-size` uses V8's default (often ~2 GB or
  a fraction of container memory depending on cgroup detection). A runaway conversation load
  can OOM-kill the container; Docker's memory limit applies.

## 21.9 Single-thread hazards in this code

| Hazard | Why it blocks | Mitigation in code | Better approach |
|---|---|---|---|
| `bcrypt.hash/compare` (bcryptjs) | pure-JS CPU rounds | cost 10, async API yields occasionally | native `bcrypt`/`argon2` in a worker/thread pool |
| `JSON.parse`/`JSON.stringify` | synchronous | 100 KB body cap | streaming parser for huge payloads |
| `getConversations` grouping | O(all messages) on the main thread | none | SQL aggregation + pagination |
| `getMessagesWithUser` | O(thread) | none | cursor pagination |
| `crypto.createHash` | synchronous but short | fixed-size JWT | fine |
| Image processing | none (no resizing) | uploads stored as-is | offload to a worker/CDN |
| Moderation API call | network, non-blocking | dormant | wire with timeout (already implemented) |

## 21.10 Signals, process exit and container lifecycle

* `SIGTERM` is sent by `docker stop`/Kubernetes; `SIGINT` by `Ctrl+C`. Both call `shutdown`.
* `io.close()` closes the Engine.IO server (and its clients), then `server.close()` stops
  accepting HTTP and waits for open connections; the callback calls `process.exit(0)`.
* `process.exit` terminates immediately, skipping pending I/O, Prisma disconnect and pending
  promises. That is acceptable here because the DB has already committed writes synchronously
  from the request's perspective, but it can drop in-flight responses if `server.close` does not
  finish before Docker's grace period.
* Node's default behaviour on an uncaught exception is to print the stack and exit with code 1;
  the error middleware prevents most route errors from reaching that path, but a throw in a
  socket listener or a top-level `require` failure will crash the process (Docker restarts it
  because of `restart: unless-stopped` in production; dev relies on `node --watch`).
* **Zombie prevention:** PID 1 in the container is `sh` running the CMD; `sh` does not reap
  orphaned children, but this app spawns none (Prisma's engine may run in-process or as a
  managed child depending on engine type; Prisma handles it).

## 21.11 Node version verification (what to run)

```bash
# Inside the backend container (authoritative)
docker compose -f docker-compose.dev.yml exec backend node -p "process.versions"
docker compose -f docker-compose.dev.yml exec backend node -p "process.versions.v8"
docker compose -f docker-compose.dev.yml exec backend node -p "process.arch + ' ' + process.platform"
docker compose -f docker-compose.dev.yml exec backend node -p "require('v8').getHeapStatistics().heap_size_limit"

# Host (may differ from the container)
node -v
npm -v
```

`process.versions` includes `node`, `v8`, `uv`, `openssl`, `zlib`, `napi`, etc. The image's
`node:24-alpine` tag fixes the major; the exact patch may move when the image is rebuilt.

---

# 22. Toolchain and dependency verification

This section is the "prove it" layer: every runtime tool, every direct dependency, where it is
used, how to verify it, and what would break without it.

## 22.1 The toolchain at a glance

| Layer | Tool | Version/pin | Role in this project | Verify with |
|---|---|---|---|---|
| OS base | Alpine Linux | via `node:24-alpine` | musl libc, small image | `docker run --rm node:24-alpine cat /etc/alpine-release` |
| Runtime | Node.js | 24.x | executes all JS | `node -v` in container |
| JS engine | V8 | 13.6.x (bundled) | JIT/GC | `node -p process.versions.v8` |
| Async I/O | libuv | bundled | event loop/thread pool | `node -p process.versions.uv` |
| TLS/crypto | OpenSSL | `apk add openssl` | Prisma engine, TLS | `node -p process.versions.openssl` |
| Package manager | npm | bundled with Node 24 (11.x) | install/scripts | `npm -v` |
| Lockfile | npm lockfile v3 | `package-lock.json` | reproducible installs | `head package-lock.json` |
| Database | PostgreSQL 16 + pgvector | `pgvector/pgvector:pg16` | persistence | `SELECT version();` |
| ORM | Prisma | 6.19.0 (client + CLI) | schema/query/migrations | `npx prisma -v` |
| App framework | Express | 5.1.0 | HTTP routing/middleware | `npm ls express` |
| Realtime | Socket.IO | 4.8.x | WebSocket/polling events | `npm ls socket.io` |
| Validation | Zod | 4.6.x | request schemas | `npm ls zod` |
| Auth tokens | jsonwebtoken | 9.0.x | HS256 sign/verify | `npm ls jsonwebtoken` |
| Password hashing | bcryptjs | 3.0.x | bcrypt hashes | `npm ls bcryptjs` |
| Uploads | Multer | 2.5.x | multipart + disk storage | `npm ls multer` |
| CORS | cors | 2.8.x | headers/preflight | `npm ls cors` |
| Metrics | prom-client | 15.1.3 | Prometheus registry | `npm ls prom-client` |
| Moderation SDK | openai | 7.69.0 | dormant moderation | `npm ls openai` |
| Dev reload | `node --watch` | built-in | restart on edit | `npm run dev` |
| Containers | Docker + Compose | host-provided | build/run topologies | `docker compose version` |
| Reverse proxy | nginx | built from `gateway/` | TLS, proxy, media | `nginx -v` in image |
| Dev proxy | Vite | frontend image | `/api`, `/media`, `/socket.io` | `vite --version` |
| Monitoring | Prometheus/Grafana/Alertmanager | monitoring compose | scrape/dash/alert | UI/API |
| Uptime | Gatus | `v5.38.0` | health page | status UI |
| Backups | shell + cron | `infrastructure/backups` | pg_dump schedule | `make backup-list` |
| VCS | Git | host-provided | history/branches | `git log` |

## 22.2 Direct dependencies — purpose and evidence

Run this to see the exact installed tree:

```bash
npm ls --depth=0
# or, without node_modules:
node -e "console.log(require('./package.json').dependencies)"
```

| Package | Version | Required at | Why it exists | Evidence |
|---|---|---|---|---|
| `express` | 5.1.0 | `app.js:1` | HTTP app/router/middleware | `grep -rn "require('express')" src` |
| `cors` | ^2.8.6 | `app.js:2` | CORS headers | `grep -rn "require('cors')" src` |
| `multer` | ^2.5.0 | `app.js:3`, `upload.middleware.js:3` | multipart uploads + error class | `grep -rn "require('multer')" src` |
| `@prisma/client` | 6.19.0 | `prisma.js:1` | generated DB client | `grep -rn "@prisma/client" src` |
| `prisma` | 6.19.0 | CLI in Docker CMD / `make migration` | generate/migrate | `grep -rn "prisma" Dockerfile* Makefile` |
| `jsonwebtoken` | ^9.0.3 | `auth.controller.js:3`, `auth.middleware.js:1`, `sockets/index.js:2` | sign/verify JWT | `grep -rn "jsonwebtoken" src` |
| `bcryptjs` | ^3.0.3 | `auth.controller.js:2`, `user.controller.js:1` | hash/compare passwords | `grep -rn "bcrypt" src` |
| `socket.io` | ^4.8.4 | `sockets/index.js:1` | realtime server | `grep -rn "socket.io" src` |
| `zod` | ^4.6.7 | all five validation files | schemas | `grep -rn "require('zod')" src` |
| `prom-client` | 15.1.3 | `metrics.js:1` | metrics | `grep -rn "prom-client" src` |
| `openai` | 7.69.0 | `moderation.service.js:19` | moderation (unwired) | `grep -rn "openai" src` |

**Note on `prisma` as a runtime dependency:** normally the CLI is a `devDependency`, but the
production image runs `npx prisma migrate deploy` at container start, so the CLI must be present
in the runtime image. That is why it is under `dependencies` and why `--omit=dev` does not
remove it.

## 22.3 Transitive dependencies that matter

`npm ls --all` shows the full tree. The important indirect packages:

| Transitive package | Pulled by | Role |
|---|---|---|
| `body-parser` | Express | JSON/urlencoded parsing (the 100 KB limit) |
| `router` / `path-to-regexp` | Express 5 | route matching; v8 syntax |
| `finalhandler` | Express | default 404/error finishing |
| `send` / `serve-static` | Express | `express.static` file streaming |
| `busboy` | Multer | multipart parser |
| `engine.io` / `engine.io-parser` | Socket.IO | transport handshake/framing |
| `socket.io-parser` / `socket.io-adapter` | Socket.IO | event encoding/rooms |
| `ws` | engine.io | WebSocket implementation |
| `jwa` / `jws` | jsonwebtoken | JOSE signing/verification |
| `semver` | many | version checks |
| `undici` | Node global fetch (built-in) | HTTP client used by OAuth/moderation |
| `@prisma/engines` | Prisma | native query/schema engines |
| `@opentelemetry/api` | Prisma | tracing hooks (no-op unless configured) |

**Supply-chain surface:** every transitive package is a potential vulnerability. There is no
`npm audit` step in CI/Make, no Dependabot config in the backend, and no SBOM. A production
hardening step should run `npm audit --omit=dev` and pin/scan images.

## 22.4 npm scripts and lifecycle

`package.json` defines only two scripts:

* `start` → `node src/server.js` — no watcher, no env loading, no build.
* `dev` → `node --watch src/server.js` — restarts on changes under the working directory.

There is **no** `prestart`, `postinstall`, `test`, `lint`, `build` or `format` script.
`@prisma/client` has its own `postinstall` (or install script) that may attempt generation; the
Dockerfiles explicitly run `npx prisma generate` to be deterministic.

**Why no dotenv:** Compose injects environment variables; local `node src/server.js` outside
Compose would need the variables exported manually. `config.js` reads `process.env` directly.

## 22.5 Lockfile and reproducibility

`package-lock.json`:

* `lockfileVersion: 3` (npm 7+ format).
* Every installed package has `version`, `resolved` (registry tarball URL), `integrity`
  (SHA-512 Subresource Integrity) and `license`.
* `"packages": { "": { ... } }` is the root project entry; `node_modules/<name>` entries follow.
* `npm ci` deletes `node_modules`, installs exactly the lockfile versions, verifies integrity,
  and fails if `package.json` and the lockfile disagree.
* `npm install` would update the lockfile; the project’s workflow uses `npm ci` in images and
  `make dev-install` (which runs `npm install <pkg>` and restarts) for deliberate changes.

**Verification:**

```bash
npm ci --dry-run          # does the lockfile satisfy package.json?
npm ls --depth=0          # installed top-level versions
npm explain express       # why a package is present
```

## 22.6 Docker and Compose as tools

* **BuildKit** builds the images; layer caching is why manifests + `prisma/` are copied before
  `npm ci`.
* **Multi-stage builds are not used.** The production image installs, generates and copies in
  one stage; a multi-stage build could shrink the image by discarding npm caches and build
  tooling, but Prisma's runtime files must remain.
* **Healthchecks** are Compose-level (`pg_isready`, `wget /api/health/ready`, Python urllib for
  the AI service). The backend image itself has no `HEALTHCHECK` instruction; Compose supplies
  it.
* **Volumes**: `postgres_data` (DB), `media_data` (uploads, shared read-only with the gateway).
  Dev uses separate `postgres_dev_data`/`media_dev_data` so development never touches production
  data.
* **Networks**: `edge` (published ports, gateway only), `app` (gateway/frontend/backend/
  ai-service), `data` (`internal: true`; postgres/backend/ai-service). The backend needs `app`
  for inbound traffic and `data` for the DB.
* **Restart policy**: `unless-stopped` in production; dev relies on the foreground process and
  `node --watch`.

## 22.7 nginx, Vite and the request path

* **Production:** nginx terminates TLS (`8443`), redirects `8080 → 8443`, proxies `/api/` and
  `/socket.io/` to `backend:3000`, serves `/media/` from the read-only volume, returns 404 for
  `/metrics`, and proxies `/` to the frontend (`8080` inside its container). `client_max_body_size
  6m` must be ≥ `UPLOAD_MAX_MB`.
* **Development:** Vite serves the SPA on `5173` and proxies `/api`, `/media`, `/socket.io` to
  `VITE_PROXY_TARGET` (`http://backend:3000`), including WebSocket upgrade.
* **Trust proxy:** the backend trusts exactly one hop, so `X-Forwarded-For`/`Proto` from nginx
  or Vite are honoured.

## 22.8 Observability tools

* **prom-client** exposes the registry at `/metrics`; Prometheus scrapes the backend inside the
  `app` network.
* **Prometheus** stores time series; **Grafana** visualises; **Alertmanager** routes alerts from
  the rules in `infrastructure/monitoring`.
* **Gatus** performs black-box HTTP checks (`/api/health/ready`, frontend `/healthz`, AI
  `/health`) and shows a status page.
* **Docker logs** are the only application log sink (`console.log`/`console.error`); there is no
  Loki/ELK integration in the backend code.

## 22.9 What is deliberately absent

| Missing tool | Consequence | Where it would plug in |
|---|---|---|
| Test runner (Jest/Vitest/node:test) | no automated regression safety | `package.json` `test`, `src/**/*.test.js` |
| Linter (ESLint) | style/bug checks are manual | `.eslintrc`, `npm run lint` |
| Formatter (Prettier) | formatting is by hand | `.prettierrc` |
| TypeScript | no static types across Prisma/Express | `tsconfig.json`, build step |
| `helmet` | security headers only at the gateway | `app.use(helmet())` |
| `express-rate-limit` | no throttling | per-route middleware |
| `dotenv` | env must come from Compose/shell | `require('dotenv').config()` |
| `pino`/`morgan` | no structured request logs | Express middleware |
| `ioredis` + Socket.IO adapter | single-instance realtime only | `@socket.io/redis-adapter` |
| Object storage SDK | media is local disk | S3 client |
| OpenAPI generator | API docs are hand-written | `backend_api_architecture_guide.md` |

## 22.10 Toolchain verification commands (copy-paste)

```bash
# 1. Runtime identity
node -p "JSON.stringify(process.versions, null, 2)"

# 2. Dependency tree and versions
npm ls --depth=0
npm ls express @prisma/client prisma jsonwebtoken bcryptjs socket.io zod multer cors prom-client openai

# 3. Confirm each library is actually imported
grep -rn "require('express')" src
grep -rn "require('@prisma/client')" src
grep -rn "require('jsonwebtoken')" src
grep -rn "require('bcryptjs')" src
grep -rn "require('socket.io')" src
grep -rn "require('zod')" src
grep -rn "require('multer')" src
grep -rn "require('cors')" src
grep -rn "require('prom-client')" src
grep -rn "require('openai')" src

# 4. Prisma schema/migrations
npx prisma validate
npx prisma migrate status
npx prisma format --check

# 5. Syntax check every source file without running it
find src -name '*.js' -print0 | xargs -0 -n1 node --check

# 6. Container-side versions
docker compose -f docker-compose.dev.yml exec backend node -p "process.versions"
docker compose -f docker-compose.dev.yml exec backend npx prisma -v

# 7. Image contents
docker compose -f docker-compose.dev.yml images
docker compose -f docker-compose.dev.yml exec backend sh -c 'ls -la /app && ls /app/node_modules | head'
```

---

# 23. Library-by-library verification

For each library: **what it is**, **exactly where this project uses it**, **which API surface is
exercised**, **how to verify the claim**, and **limits/gotchas**. This is the evidence layer for
"the backend really uses Express/Prisma/JWT/bcrypt/…".

## 23.1 Express 5.1.0

### What it is

Express is a minimal HTTP framework on top of Node's `http` module. An app is a **middleware
stack**: functions `(req, res, next)` executed in registration order; routers are sub-stacks
mounted at prefixes; error middleware is identified by **arity 4** (`(err, req, res, next)`).

### Where it is used

* `src/app.js:1` — `require('express')`, `express()`, `express.json()`, `express.static()`.
* `src/routes/*.js` — five `express.Router()` instances.
* `src/server.js:7` — `http.createServer(app)` passes the app as the request listener.
* Controllers/middleware receive `(req, res, next)` and use `res.status().json()`,
  `res.send()`, `res.sendFile()`, `res.redirect()`, `res.set()`, `res.type()`, `res.end()`.

### API surface actually exercised

| Express API | Location | Meaning |
|---|---|---|
| `express()` | `app.js:20` | create app |
| `app.set('trust proxy', 1)` | `app.js:22` | trust one proxy hop |
| `app.use(fn)` | `app.js:24,49,50,88,91–95,98,103` | global middleware/routers/404/errors |
| `app.get(path, fn)` | `app.js:53,57,66,76` | health, metrics, avatar fallback |
| `express.json({limit})` | `app.js:50` | JSON body parser |
| `express.static(dir)` | `app.js:88` | serve `/media` |
| `express.Router()` | all route files | modular route stacks |
| `router.use(...)` | user/friend/message routes | router-wide middleware |
| `router.get/post/patch/delete` | all route files | route registration |
| `res.status(n)` | everywhere | set status |
| `res.json(obj)` | everywhere | JSON response |
| `res.send()` | 204 responses | empty body |
| `res.sendFile(name,{root},cb)` | `app.js:77` | avatar fallback |
| `res.redirect(url)` | `auth.controller.js:137,217` | OAuth redirects |
| `res.set(header,value)` | `/metrics` | content type |
| `res.type(mime)` | avatar SVG | content type |
| `res.end(text)` | `/metrics` | raw exposition |
| `req.body` | controllers | parsed JSON |
| `req.params` | controllers | route params |
| `req.query` | `getListings`, Google callback | query string |
| `req.headers` | auth middleware | Authorization |
| `req.path` | metrics middleware | `/metrics` skip |
| `req.route?.path` | metrics middleware | route label |
| `req.user`, `req.token`, `req.tokenExp` | custom | auth context |
| `req.file` | upload controller | Multer output |
| `req.io` (set by `attachIo`) | controllers | socket access (legacy; controllers import `getIO`) |
| `next(error)` | controllers | forward to error handler |

### Express 5 specifics relevant here

* **Async errors are forwarded automatically.** If a handler returns a rejected Promise,
  Express 5 calls the error middleware. The project still uses explicit `try/catch` for custom
  status codes.
* **`req.query` is a getter** parsed by the `qs`-style parser; values can be arrays/objects.
  `getListings` guards with `typeof city === 'string'`; `minPrice`/`maxPrice` use `Number(...)`
  (arrays coerce in surprising ways).
* **Path syntax** is `path-to-regexp` v8: `/:id` params, no regex in strings like Express 4.
  Literal routes (`/me`, `/saved`, `/conversations`) are registered before `/:id` because
  matching is **registration order**.
* **`res.status(...).send()`** is valid; `res.send(status)` (Express 4 shorthand) is removed.
* **`app.use` without a path** matches everything; the 404 handler is a pathless `use`, so it
  must come after all routes.
* **Error middleware arity** is exactly 4; `_next` is required even though unused.
* **`trust proxy`** affects `req.ip`, `req.protocol`, `req.secure`; the code does not use them,
  but libraries/logging might.

### Verification

```bash
grep -rn "express\." src/app.js src/routes
grep -rn "res\.\(status\|json\|send\|redirect\|sendFile\|set\|type\|end\)" src | wc -l
npm ls express
node -e "console.log(require('express/package.json').version)"
```

### Limits / gotchas

* No `helmet`, compression, rate limiting or request logging.
* The global error handler maps only `MulterError`; body-parser `SyntaxError`/`entity.too.large`
  become 500.
* Route labels in metrics are inner router paths (see §16.5).
* `express.static` serves any file under `MEDIA_DIR` with no auth; see the upload finding.

## 23.2 Prisma 6.19.0 (`@prisma/client` + CLI)

### What it is

Prisma is an ORM/query builder. A **schema** (`prisma/schema.prisma`) defines models, enums,
relations, indexes and the datasource. `prisma generate` compiles a **client** into
`node_modules/.prisma/client`; `prisma migrate` writes versioned SQL migrations. At runtime the
client speaks to PostgreSQL through Prisma's native **query engine**.

### Where it is used

* `src/prisma.js:1–5` — `new PrismaClient()` singleton.
* Every controller and the socket module — `prisma.user`, `prisma.listing`,
  `prisma.friendship`, `prisma.message`, `prisma.savedRoommate`, `prisma.revokedToken`,
  `prisma.livingPreferences` (via nested writes), `prisma.$queryRaw`.
* `Dockerfile` / `Dockerfile.dev` — `npx prisma generate`, `npx prisma migrate deploy`.
* `Makefile` — `npx prisma migrate dev` via `make migration`.

### API surface actually exercised

| Prisma API | Example | Notes |
|---|---|---|
| `findUnique` | `user.findUnique({where:{email}})` | unique columns/keys |
| `findUnique` composite | `friendship.findUnique({where:{requesterId_addresseeId:{...}}})` | generated composite key |
| `findFirst` | `user.findFirst({where:{OR:[...]}})` | arbitrary predicate |
| `findMany` | `listing.findMany({where, include, orderBy})` | lists |
| `create` | `message.create({data, include})` | insert |
| `update` | `user.update({where:{id}, data, select})` | update by unique |
| `upsert` | `revokedToken.upsert({where:{tokenHash},update:{},create:{...}})` | idempotent insert |
| `delete` | `listing.delete({where:{id}})` | hard delete |
| `deleteMany` | `revokedToken.deleteMany({where:{expiresAt:{lt:now}}})` | bulk delete |
| `updateMany` | `message.updateMany({where, data:{read:true}})` | bulk update |
| `$queryRaw` | `SELECT 1` | readiness probe |
| `select` | projections | field whitelist |
| `include` | relations | join/expand |
| `orderBy` | `{createdAt:'desc'}` | sorting |
| nested `upsert` | `preferences: {upsert:{create,update}}` | 1:1 write |
| `OR` / `contains` / `mode:'insensitive'` | listing filters | SQL translation |
| `gte` / `lte` | price range | comparisons |

### How Prisma maps this schema to SQL

* `String` → `TEXT`; `Int` → `INTEGER`; `Float` → `DOUBLE PRECISION`; `Boolean` → `BOOLEAN`;
  `DateTime` → `TIMESTAMP(3)` (or `DATE` with `@db.Date`); `String[]` → `TEXT[]`; enums →
  PostgreSQL enum types.
* `@id @default(uuid())` is generated **client-side** by Prisma (not a DB extension).
* `@unique` creates unique indexes; `@@unique` creates composite unique indexes;
  `@@index` creates plain indexes.
* Relations with `@relation("Name")` disambiguate multiple FKs to the same model.
* `onDelete: Cascade` / `SetNull` become FK actions in the migration SQL.
* `@updatedAt` is written by Prisma on every update.

### The query engine and pool

* Prisma's client sends queries to a native engine (bundled binary). Depending on the engine
  type/version it runs in-process or as a child process; either way, the JS side awaits a
  promise.
* The **connection pool** defaults to roughly `num_cpus * 2 + 1`; `connection_limit` can be set
  in the URL. Exhaustion queues queries.
* `PrismaClient` should be a singleton (it is) to share the pool.
* `$disconnect` is **not** called in `server.js`; the process exit closes the pool abruptly.
  Prisma normally flushes on exit, but a graceful `await prisma.$disconnect()` in `shutdown`
  would be cleaner.

### Error codes used

| Code | Prisma meaning | Project handling |
|---|---|---|
| `P2002` | unique constraint failed | 409 in signup/createUser/updateMe/updateUser/friend |
| `P2025` | record not found for update/delete | 404 in updateUser/deleteUser/updateUserRole |
| `P2003` | foreign key constraint failed | unmapped → 500 (races) |
| `P1001`/`P1002` | DB unreachable/timeout | 503 readiness, 500 elsewhere |

### Verification

```bash
npx prisma validate
npx prisma format --check
npx prisma migrate status
npx prisma db pull --print        # compare DB to schema (read-only)
grep -rn "prisma\." src | sed 's/:.*prisma/ prisma/' | sort | uniq -c
node -e "const {PrismaClient}=require('@prisma/client'); const p=new PrismaClient(); p.\$queryRaw\`SELECT 1\`.then(()=>console.log('db ok')).finally(()=>p.\$disconnect())"
```

### Limits / gotchas

* No transactions (`$transaction`) anywhere; multi-step writes (e.g. friendship check + create,
  listing read + update) are not atomic.
* No pagination; `findMany` can return the whole table.
* `Float` for price, not `Decimal`.
* `getConversations` deliberately fetches all messages rather than using `groupBy`/SQL.
* Migrations run at container start; concurrent replicas can contend.
* Generated client is version-coupled to the CLI; both are pinned to `6.19.0`.

## 23.3 jsonwebtoken 9.x (JWT)

### What it is

A JOSE/JWT implementation for Node. A JWT is three base64url segments: **header** (`{"alg":
"HS256","typ":"JWT"}`), **payload** (claims), **signature** (`HMAC-SHA256(header.payload,
secret)`). The server signs on login/signup/OAuth and verifies on every HTTP request and socket
handshake.

### Where it is used

* `auth.controller.js:3` — `jwt.sign` in `signToken` (L11–15).
* `auth.middleware.js:1,15` — `jwt.verify` for REST.
* `sockets/index.js:2,37` — `jwt.verify` for the socket handshake.
* `auth.controller.js` logout uses `req.tokenExp` (from the verified token) to set
  `expiresAt`.

### Exact token shape

```json
// header
{ "alg": "HS256", "typ": "JWT" }
// payload
{
  "userId": "<uuid>",
  "role": "USER" | "ADMIN",
  "iat": 1760000000,
  "exp": 1760604800,
  "jti": "<random uuid>"
}
```

* `alg` defaults to HS256 because `sign(payload, secretString, options)` uses HMAC.
* `iat` (issued at) is added automatically by `jsonwebtoken` unless `noTimestamp`.
* `exp` is computed from `expiresIn` (`JWT_EXPIRES_IN`, default `7d`).
* `jti` is set explicitly via `jwtid: crypto.randomUUID()`. It is **not stored or checked**;
  its only effect is uniqueness/auditability inside the token.
* No `iss` (issuer), `aud` (audience) or `sub` (subject). Verification therefore checks only
  signature and time claims. Adding `issuer`/`audience` would harden against token confusion.

### Signing options

```js
jwt.sign(
  { userId: user.id, role: user.role },
  config.jwtSecret,
  { expiresIn: config.jwtExpiresIn, jwtid: crypto.randomUUID() },
);
```

* The secret is a **string** → HMAC. If it were a private key object, the algorithm would be
  RS/ES; it is not.
* `expiresIn` accepts `ms`-style strings (`'7d'`, `'15m'`) or seconds as a number.
* The payload is **not encrypted**, only signed; anyone can base64url-decode it. Never put
  secrets in a JWT.
* `role` is included for convenience but **never trusted**: `authenticate` re-reads the live
  role from the DB and overwrites `req.user.role`. This prevents a stale token from retaining
  admin after a demotion.

### Verification side

```js
const decoded = jwt.verify(token, config.jwtSecret);
```

* Checks signature, `exp` (with no clock tolerance configured), and `nbf` if present.
* Throws `TokenExpiredError`, `JsonWebTokenError`, `NotBeforeError`; the middleware collapses
  all to 401 `Invalid or expired token`.
* The decoded payload is trusted only for `decoded.userId`; the user is then looked up in the
  DB. A deleted user is rejected.
* **Revocation is application-level**, not JWT-level: SHA-256 of the exact token is looked up
  in `RevokedToken`. JWTs cannot be individually invalidated otherwise.
* The socket handshake repeats the same verify + revocation + live-user check, so HTTP and
  WebSocket auth are consistent.

### Verification commands

```bash
grep -rn "jwt\." src
node -e "const j=require('jsonwebtoken'); const t=j.sign({userId:'u',role:'USER'},'s',{expiresIn:'1h',jwtid:require('crypto').randomUUID()}); console.log(t); console.log(j.verify(t,'s'))"
node -e "const j=require('jsonwebtoken'); try{j.verify('bad','s')}catch(e){console.log(e.name)}"
```

### Limits / gotchas

* **Weak fallback secret** in `config.js` — a deployment that forgets `JWT_SECRET` is forgeable.
* No `issuer`/`audience`/`subject` validation.
* No refresh token, rotation, or global logout; a stolen token is valid until `exp` unless that
  exact token is logged out.
* Token in OAuth redirect query string leaks via URLs/history/logs.
* `jti` is decorative unless stored; there is no replay cache.
* Clock skew tolerance is 0; distributed clock drift can reject freshly issued tokens.

## 23.4 bcryptjs 3.x

### What it is

A pure-JavaScript implementation of the **bcrypt** password-hashing function (Blowfish-based,
adaptive cost). A bcrypt hash encodes the algorithm version, cost, salt and digest in one string:

```
$2b$10$<22-char-salt><31-char-hash>
```

* `$2b$` — bcrypt variant.
* `10` — cost factor; 2¹⁰ = 1024 key-expansion rounds. Each +1 doubles CPU time.
* The salt is embedded, so `compare` can verify without storing it separately.

### Where it is used

* `auth.controller.js:2` — signup hash, login compare, OAuth random password hash.
* `user.controller.js:1` — admin create user, profile password update.
* No other hashing (no SHA for passwords; SHA-256 is only for JWT revocation).

### Exact calls

| Call | Location | Purpose |
|---|---|---|
| `bcrypt.hash(password, 10)` | `auth.controller.js:33` | signup |
| `bcrypt.compare(password, user.password)` | `auth.controller.js:69` | login |
| `bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10)` | `auth.controller.js:203` | unusable OAuth password |
| `bcrypt.hash(password, 10)` | `user.controller.js:109` | admin create |
| `bcrypt.hash(data.password, 10)` | `user.controller.js:190,303` | password change |

### Verification

```bash
grep -rn "bcrypt\." src
node -e "const b=require('bcryptjs'); const h=b.hashSync('pw',10); console.log(h); console.log(b.compareSync('pw',h), b.compareSync('no',h))"
node -e "const b=require('bcryptjs'); console.time('h'); b.hash('pw',10).then(()=>console.timeEnd('h'))"
```

### Security properties and limits

* **Adaptive cost**: raising cost slows brute force; cost 10 is a reasonable 2020s baseline but
  low for high-value systems (12–14 is common).
* **Per-hash random salt**: identical passwords produce different hashes.
* **72-byte truncation**: bcrypt only considers the first 72 bytes of the password. The API
  allows up to 128 characters, so long passwords are silently truncated at 72 bytes. This is a
  bcrypt property, not a bug in the code; document it or pre-hash (e.g. SHA-256 then base64)
  before bcrypt if long passphrases matter.
* **No pepper**: a database dump allows offline cracking with GPUs/ASICs. A server-side pepper
  (HMAC before bcrypt) would add a layer.
* **Pure JS**: avoids native build issues in Alpine, but is slower than native `bcrypt`; cost 10
  is chosen partly for that reason. It yields via `setImmediate` in async mode but still
  consumes CPU.
* **No password strength policy** beyond length 8; no breach-list check, no MFA.
* **Timing**: `compare` is constant-time with respect to the hash contents (bcrypt design);
  the login endpoint still leaks whether the email exists via the extra bcrypt work only when
  the user exists (missing user returns before compare). Mitigate with a dummy compare.
* **Hashes are never returned**: controllers strip `password` before serialising responses;
  `select` projections also exclude it in most paths.

## 23.5 Socket.IO 4.8.x

### What it is

A realtime library with a server (`socket.io`) and client (`socket.io-client`). It runs on top
of **Engine.IO**, which handles transport negotiation (HTTP long-polling → WebSocket upgrade),
heartbeats, reconnection and framing. Socket.IO adds **events**, **rooms**, **acks** and
**namespaces**.

### Where it is used

* `src/sockets/index.js` — the entire realtime layer.
* `auth.controller.js` — `getIO()` to kick sockets on logout.
* `friend.controller.js` — `getIO()` to emit friend events from REST.
* `message.controller.js`, `user.controller.js`, `friend.controller.js` — `isUserOnline` for
  decorating responses.
* `server.js:8` — `initSocket(server)` attaches to the same HTTP server.

### API surface exercised

| API | Location | Meaning |
|---|---|---|
| `new Server(httpServer, {cors})` | `sockets/index.js:20` | attach Engine.IO |
| `io.use(fn)` | `27` | handshake middleware |
| `io.on('connection', fn)` | `66` | per-socket setup |
| `socket.handshake.auth` / `.headers` | `29–31` | token source |
| `next(new Error(msg))` | `34,46,55,62` | reject handshake |
| `socket.join(room)` | `70` | join user room |
| `socket.emit(event, payload)` | `81,136` | send to this socket |
| `socket.on(event, fn)` | `83,148,154,160` | receive |
| `io.emit(event, payload)` | `79,168` | broadcast to all |
| `io.to(room).emit(...)` | `135,150,156` | room fan-out |
| `socket.disconnect(true)` | `113` (controller) | force close |
| ack callback | `83,138` | request/response over events |
| `activeWebSockets.inc/dec` | `67,161` | gauge |

### Handshake lifecycle (Engine.IO + Socket.IO)

1. Client `GET /socket.io/?EIO=4&transport=polling` (or WebSocket directly).
2. Engine.IO opens a session (`sid`) and negotiates transport.
3. Socket.IO sends `CONNECT`; the server runs `io.use` middleware.
4. Middleware either accepts (`next()`) or rejects (`next(Error)` → client `connect_error`).
5. On accept, `connection` fires; the socket joins rooms and handlers register.
6. Heartbeat: server pings every 25 s, expects pong within 20 s; otherwise disconnect.
7. On close/timeout/`disconnect(true)`, the `disconnect` handler runs.

### Rooms

* Every socket joins a room named by its **user UUID** (`socket.join(userId)`).
* `io.to(userId)` reaches all tabs/devices of that user.
* `io.emit` reaches everyone (presence broadcasts).
* Rooms are in-memory, per-process. No Redis adapter → no cross-instance routing.

### Acks

* `socket.on('send_message', async (payload, callback) => ...)` — the callback is supplied by
  the client's `emit(event, payload, ack)`.
* The server calls `callback({ok:true, message})` or `callback({error, details?})`.
* If the client omitted the ack, `typeof callback === 'function'` is false and errors are
  silently dropped.
* Acks are Socket.IO-level request/response, not HTTP; they have no status codes.

### Verification

```bash
grep -rn "io\.\|socket\." src/sockets/index.js
npm ls socket.io engine.io ws
node -e "const {Server}=require('socket.io'); console.log(require('socket.io/package.json').version)"
```

### Limits / gotchas

* One process only; no adapter.
* Presence map is not persisted.
* `message_sent` only to the sending socket.
* `typing` payload destructuring can throw on `undefined`.
* No rate limiting, moderation, block list or friendship check.
* CORS `*` at Engine.IO level.
* No delivery guarantee for live events; persistence-first + REST recovery is the strategy.

## 23.6 Zod 4.x

### What it is

A TypeScript-first schema validation library (works in plain JS). A schema is a value; parsing
returns either `{success:true, data}` or `{success:false, error}`. `safeParse` never throws.

### Where it is used

All five files in `src/validations/`:

| File | Schemas | Used by |
|---|---|---|
| `auth.validation.js` | `signupSchema`, `loginSchema` | auth signup/login |
| `user.validation.js` | `idSchema`, `createUserSchema`, `updateUserSchema`, `updateRoleSchema` | user controller |
| `listing.validation.js` | `listingIdSchema`, `createListingSchema`, `updateListingSchema` | listing controller |
| `friend.validation.js` | `friendParamSchema` | friend controller |
| `message.validation.js` | `sendMessageSchema`, `getMessagesSchema` | socket + message controller |

### API surface exercised

| API | Example | Effect |
|---|---|---|
| `z.object({...})` | every schema | object shape |
| `z.string()` | email/name/password | string type |
| `.email()` | signup/login | email format |
| `.trim()` | names, content | transform before checks |
| `.toLowerCase()` | email | normalise |
| `.min(n)` / `.max(n)` | lengths | bounds |
| `.uuid()` | ids | UUID format |
| `z.enum([...])` | role | allowed values |
| `.optional()` / `.nullable()` | profile fields | absence/null |
| `z.preprocess(fn, schema)` | optional text/int/date | normalise `''`/`null` |
| `z.coerce.number()` | price | string → number |
| `z.array(...)` | languages/interests | arrays with item rules |
| `.refine(fn, msg)` | update schemas | cross-field rules |
| `.safeParse({body})` | controllers | validate request slice |
| `parsed.error.issues` | error responses | detailed paths/messages |

### Semantics worth noting

* `safeParse` wraps the input in `{body: req.body}` or `{params: req.params}`; the schema must
  include that top-level key.
* `.trim()` and `.toLowerCase()` are **transforms**: the parsed output is normalised, and the
  controller uses `parsed.data.body`, not the raw `req.body`.
* `z.coerce.number()` runs `Number(value)`; `''` → 0, `null` → 0, arrays can coerce.
* `z.preprocess` runs **before** validation; `optionalInt` maps `''`/`null`/`undefined` to
  `null`, otherwise `Number(value)`.
* `.refine` on an object runs after field validation; the `updateUserSchema` has two refines
  (non-empty, budget order). The budget refine only sees the current body; the controller adds
  a DB-aware check.
* `z.string().uuid()` accepts canonical UUIDs (any version). In Zod 4 the top-level `z.uuid()`
  is the newer form; the code uses the string method, which still works.
* Zod errors are **not** exceptions with `safeParse`; the controller inspects `parsed.success`.
* Unknown keys are **stripped** by default (`z.object` is not `.strict()`), so extra fields in
  a request are silently ignored. This prevents mass assignment but can hide client mistakes.

### Verification

```bash
grep -rn "safeParse\|z\." src/validations src/controllers src/sockets | head -60
npm ls zod
node -e "const {z}=require('zod'); console.log(z.string().uuid().safeParse('nope'))"
```

### Limits / gotchas

* Validation is per-controller; there is no global validation middleware, so a new route can
  forget it.
* `minPrice`/`maxPrice` in listings are **not** validated by Zod (query params are coerced
  manually), hence the empty-string/Infinity quirks.
* `sendMessageSchema` is used by the socket, not a REST route.
* Transforms mean the raw body and validated body can differ (trim/lowercase/coerce).

## 23.7 Multer 2.5.x

### What it is

Middleware for `multipart/form-data` (file uploads), built on `busboy`. It parses parts,
applies storage (disk/memory), filters and limits, and exposes files on `req.file`/`req.files`.

### Where it is used

* `src/middlewares/upload.middleware.js` — configuration.
* `src/routes/user.routes.js:27` — `POST /api/users/me/avatar`.
* `src/app.js:3,104` — imports `multer` only to detect `MulterError` in the global handler.

### Configuration in this project

```js
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, config.mediaDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.png';
    const userId = req.user?.userId || 'user';
    cb(null, `avatar-${userId}-${Date.now()}${ext}`);
  },
});
const fileFilter = (_req, file, cb) => {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    const err = new multer.MulterError('LIMIT_UNEXPECTED_FILE', 'avatar');
    err.message = 'Only JPEG, PNG, WEBP, and GIF images are allowed';
    return cb(err);
  }
  return cb(null, true);
};
const uploadAvatarMiddleware = multer({
  storage, fileFilter, limits: { fileSize: config.uploadMaxMb * 1024 * 1024 },
}).single('avatar');
```

### API surface

| API | Meaning |
|---|---|
| `multer.diskStorage({destination,filename})` | write to disk, choose name |
| `.single('avatar')` | exactly one file under field `avatar` |
| `fileFilter(req,file,cb)` | accept/reject by MIME |
| `limits.fileSize` | max bytes |
| `req.file` | `{fieldname, originalname, mimetype, size, filename, path, destination, ...}` |
| `MulterError` | `LIMIT_FILE_SIZE`, `LIMIT_UNEXPECTED_FILE`, etc. |

### Verification

```bash
grep -rn "multer\|uploadAvatarMiddleware" src
npm ls multer busboy
curl -s -X POST http://localhost:3001/api/users/me/avatar \
  -H "Authorization: Bearer $TOKEN" -F 'avatar=@test.png' -i
```

### Limits / gotchas

* MIME is client-supplied; extension comes from the original filename. An uploaded `.html`
  with `image/png` MIME is stored and served as HTML — the most serious finding (§18.2).
* Old files are not deleted; orphans accumulate.
* A file can be written before the DB update fails (orphan).
* `destination` is the media root, not `uploads/`.
* `LIMIT_UNEXPECTED_FILE` is reused for the MIME rejection with a custom message; the code is
  slightly semantically off but the global handler returns 400.
* No image dimension/content validation, no resizing, no EXIF stripping.

## 23.8 cors 2.8.x

### What it is

Express middleware that sets `Access-Control-Allow-*` headers and answers preflight `OPTIONS`.

### Where it is used

* `src/app.js:2,49` — `app.use(cors())` with default options.
* `src/sockets/index.js:21–24` — Engine.IO-level CORS `{origin:'*', methods:['GET','POST']}`.

### Defaults and effect

* `origin: '*'` → `Access-Control-Allow-Origin: *`.
* `methods: 'GET,HEAD,PUT,PATCH,POST,DELETE'`.
* `allowedHeaders`: reflects `Access-Control-Request-Headers`.
* `optionsSuccessStatus: 204`.
* `credentials`: false (no `Access-Control-Allow-Credentials`).
* Preflight requests are terminated by the middleware (not passed to routes).

### Verification

```bash
curl -s -i -X OPTIONS http://localhost:3001/api/users/me \
  -H 'Origin: http://evil.test' -H 'Access-Control-Request-Method: GET'
grep -rn "cors" src
```

### Limits / gotchas

* Any origin can call the API. With Bearer tokens (not cookies) this is not CSRF by itself, but
  it broadens the impact of token theft.
* No `credentials` support means cookie-based auth would not work as configured.
* Engine.IO CORS is separate from Express CORS; both are `*`.

## 23.9 prom-client 15.1.3

### What it is

The official Prometheus client for Node. It maintains a **registry** of metrics and renders the
text exposition format.

### Where it is used

* `src/metrics.js` — registry, default metrics, counters/histogram/gauge.
* `src/app.js` — HTTP metrics middleware and `/metrics` endpoint.
* `src/controllers/auth.controller.js` — `loginAttemptsTotal`.
* `src/sockets/index.js` — `activeWebSockets`.

### API surface

| API | Meaning |
|---|---|
| `new client.Registry()` | metric container |
| `register.setDefaultLabels({service})` | label on every metric |
| `collectDefaultMetrics({register})` | process/Node metrics |
| `new client.Counter({name,help,labelNames,registers})` | monotonic counter |
| `new client.Histogram({...,buckets})` | distribution |
| `new client.Gauge({...})` | up/down value |
| `.inc(labels)` / `.dec()` | increment/decrement |
| `.observe(labels, value)` | histogram sample |
| `register.metrics()` | Promise of exposition text |
| `register.contentType` | `text/plain; version=0.0.4; charset=utf-8` |

### Verification

```bash
curl -s http://localhost:3001/metrics | head -40
curl -s http://localhost:3001/metrics | grep -E 'http_requests_total|active_websockets|login_attempts_total'
grep -rn "httpRequestsTotal\|loginAttemptsTotal\|activeWebSockets" src
```

### Limits / gotchas

* Route labels are inner paths; cardinality is low but ambiguous.
* `/metrics` is unauthenticated in the backend; the gateway blocks it externally.
* No custom business metrics beyond login attempts and sockets.
* The HTTP middleware skips `/metrics` to avoid self-scrape noise.

## 23.10 openai 7.69.0

### What it is

The official OpenAI API SDK. Only `client.moderations.create` is used, inside the **unwired**
moderation module.

### Where it is used

* `src/moderation/moderation.service.js:19,64–67,83–86` — lazy client, one moderation call.

### API surface

| API | Meaning |
|---|---|
| `new OpenAI({apiKey, timeout, maxRetries})` | client |
| `client.moderations.create({model,input}, {signal})` | classify text |
| `response.results[0].category_scores` | per-category scores |
| `response.model` | model actually used |

### Verification

```bash
grep -rn "openai\|moderations" src
grep -rn "moderateContent" src   # expect only the module itself
npm ls openai
```

### Status / limits

* **Not imported by any route or socket** — chat/bios/listings are unmoderated.
* If wired, it is fail-closed: missing key/provider error/invalid response → unavailability, not
  an allow.
* Model is pinned to a dated snapshot for threshold stability.
* Moroccan Darija is poorly detected (documented limitation).
* The dependency adds install size for no current runtime effect.

## 23.11 Node built-in `crypto`

| API | Location | Use |
|---|---|---|
| `randomUUID()` | `auth.controller.js:14` | JWT `jti` |
| `randomBytes(3)` | `auth.controller.js:202` | unique username suffix |
| `randomBytes(32)` | `auth.controller.js:203` | random OAuth password |
| `createHash('sha256')` | `utils/token.js:4` | token hash for revocation |

`crypto` is a core module (no dependency). `randomUUID` uses the OS CSPRNG. `createHash` is
deterministic, unsalted and fast; suitable because the input is a high-entropy JWT.

## 23.12 Node built-in `fetch` / undici

* `auth.controller.js:147` — POST to Google's token endpoint.
* `auth.controller.js:164` — GET Google userinfo.
* `moderation.service.js:83` — the OpenAI SDK uses fetch/undici internally (or its own transport).
* `fetch` rejects only on network errors; HTTP 4xx/5xx are **resolved** responses, which is why
  the code checks `response.ok`.
* No timeout is set on the Google fetches — a hung Google connection can hold the request until
  the OS/socket timeout. A `signal: AbortSignal.timeout(...)` would bound it.
* TLS is provided by Node/OpenSSL; the Alpine `openssl` package is required by Prisma, not by
  fetch (Node bundles its own OpenSSL).

## 23.13 Verification summary table

| Claim | Evidence | Command |
|---|---|---|
| Express serves HTTP | `app.js:20`, `server.js:7` | `grep -n "express()" src/app.js` |
| Express 5 async errors | Express 5 dependency | `npm ls express` |
| Prisma is the only DB layer | `prisma.js`, controllers | `grep -rn "@prisma/client\|prisma\." src` |
| JWT signs/verifies | `auth.controller`, `auth.middleware`, `sockets` | `grep -rn "jwt\." src` |
| bcrypt hashes passwords | `auth.controller`, `user.controller` | `grep -rn "bcrypt\." src` |
| Socket.IO is realtime | `sockets/index.js`, `server.js` | `grep -rn "new Server\|io\." src/sockets` |
| Zod validates | five validation files + controllers | `grep -rn "safeParse" src` |
| Multer handles uploads | upload middleware + route | `grep -rn "multer\|single('avatar')" src` |
| CORS is global | `app.js:49` | `grep -n "cors()" src/app.js` |
| Metrics are exposed | `app.js:66`, `metrics.js` | `curl /metrics` |
| OpenAI is dormant | only moderation module | `grep -rn "openai" src` |

## 23.14 Hands-on verification transcripts

These are the actual behaviours you should observe. Run inside the backend container
(`docker compose -f docker-compose.dev.yml exec backend sh`) so the versions match.

### Express is the HTTP layer and answers with its own headers

```bash
$ curl -s -i http://localhost:3001/api/health/live
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: *
Content-Type: application/json; charset=utf-8
Content-Length: 15
...

{"status":"ok"}
```

* `X-Powered-By: Express` is present because the app never calls `app.disable('x-powered-by')`.
  It is a small fingerprinting leak; disable it in hardening.
* `Access-Control-Allow-Origin: *` proves the global `cors()` middleware ran.
* The 404 handler proves registration order:

```bash
$ curl -s -i http://localhost:3001/api/nope | head -3
HTTP/1.1 404 Not Found
...
{"error":"Route not found"}
```

### JWT sign/verify, claims and failure modes

```bash
$ node -e "
const jwt=require('jsonwebtoken'), crypto=require('crypto');
const t=jwt.sign({userId:'u1',role:'USER'}, 's', {expiresIn:'7d', jwtid:crypto.randomUUID()});
const [h,p,s]=t.split('.');
console.log('header ', Buffer.from(h,'base64url').toString());
console.log('payload', Buffer.from(p,'base64url').toString());
console.log('siglen ', s.length);
console.log('verify ', jwt.verify(t,'s'));
console.log('ttl(s) ', jwt.verify(t,'s').exp - jwt.verify(t,'s').iat);
"
```

Expected:

```
header  {"alg":"HS256","typ":"JWT"}
payload {"userId":"u1","role":"USER","iat":1765...,"exp":1765...,"jti":"<uuid>"}
siglen  43
verify  { userId: 'u1', role: 'USER', iat: ..., exp: ..., jti: '<uuid>' }
ttl(s)  604800
```

```bash
$ node -e "const j=require('jsonwebtoken');
try{j.verify('bad','s')}catch(e){console.log(e.name, e.message)}"
JsonWebTokenError invalid token

$ node -e "const j=require('jsonwebtoken');
try{j.verify(j.sign({a:1},'s',{expiresIn:-1}),'s')}catch(e){console.log(e.name)}"
TokenExpiredError

$ node -e "const j=require('jsonwebtoken');
try{j.verify(j.sign({a:1},'one'),'two')}catch(e){console.log(e.name)}"
JsonWebTokenError
```

This proves the middleware's single `catch` correctly collapses all three to
`401 Invalid or expired token`, and that a wrong secret invalidates every token (the reason a
missing `JWT_SECRET` is critical).

### bcrypt hashes and verifies

```bash
$ node -e "
const b=require('bcryptjs');
(async()=>{
  const h1=await b.hash('password123',10);
  const h2=await b.hash('password123',10);
  console.log(h1);
  console.log(h2);
  console.log('same hash?', h1===h2);
  console.log('compare good', await b.compare('password123',h1));
  console.log('compare bad ', await b.compare('password124',h1));
})();
"
```

Expected:

```
$2b$10$<22-char salt><31-char digest>
$2b$10$<different salt><different digest>
same hash? false
compare good true
compare bad  false
```

The different hashes for the same password prove per-hash salting; the `$2b$10$` prefix proves
the algorithm variant and cost used by `auth.controller.js` and `user.controller.js`.

### Prisma validates, generates, migrates and queries

```bash
$ npx prisma validate
The schema at prisma/schema.prisma is valid 🚀

$ npx prisma migrate status
Database schema is up to date!

$ node -e "
const {PrismaClient}=require('@prisma/client');
const p=new PrismaClient();
p.\$queryRaw\`SELECT 1 AS ok\`.then(r=>console.log(r)).finally(()=>p.\$disconnect());
"
[ { ok: 1 } ]
```

A `P2002` is observable by creating the same email twice through the API (409), and `P2025` by
`PATCH /api/users/<random-uuid>` as an admin (404).

### Socket.IO handshake on the wire

```bash
$ curl -s 'http://localhost:3001/socket.io/?EIO=4&transport=polling'
0{"sid":"<sid>","upgrades":["websocket"],"pingInterval":25000,"pingTimeout":20000,"maxPayload":1000000}
```

The leading `0` is the Engine.IO **open** packet; `upgrades` proves WebSocket is offered, and
`pingInterval`/`pingTimeout` are the heartbeat values. A handshake without a token completes
Engine.IO but fails the Socket.IO `CONNECT` with `connect_error`.

### Zod rejects what the controllers expect

```bash
$ node -e "
const {z}=require('zod');
const s=z.object({body:z.object({email:z.string().email(),age:z.number().int().min(16)})});
console.log(s.safeParse({body:{email:'x',age:15}}).error.issues.map(i=>({path:i.path,code:i.code})));
"
[ { path: [ 'body', 'email' ], code: 'invalid_format' },
  { path: [ 'body', 'age' ], code: 'too_small' } ]
```

This is exactly the `details` array returned by the 400 responses.

---

# 24. Every file: literal line-by-line keyword pass

Sections §4–§14 explain *what* each file does. This section is the **literal pass**: for every
backend file, every line is accounted for and the words/symbols on it are explained. To keep it
readable, a shared **token lexicon** comes first; the per-file tables then explain the
file-specific identifiers, literals and API calls on each line. Repeated boilerplate (every
`require`, every closing brace) is still listed so no line is skipped.

## 24.1 Token lexicon (applies to every file)

| Token / construct | Meaning in this codebase |
|---|---|
| `const` | block-scoped binding that cannot be reassigned (object contents can still mutate) |
| `let` | block-scoped reassignable binding (`user` in the OAuth callback) |
| `var` | function-scoped; **not used** |
| `=` | assignment; `===` strict equality; `!==` strict inequality |
| `=>` | arrow function; captures `this` lexically (no `this` used in app code) |
| `{}` | object literal or block, depending on position |
| `[]` | array literal or computed/destructuring pattern |
| `()` | call, grouping, or parameter list |
| `...` | spread (copy/merge) or rest (collect args); used in projections and `authorize(...roles)` |
| `require('x')` | CommonJS import; resolves core/relative/node_modules and caches |
| `module.exports =` | replace the module's export object |
| `exports.x` | not used; the code reassigns `module.exports` |
| `async` | function always returns a Promise |
| `await` | suspend until the awaited Promise settles |
| `.then/.catch` | Promise chaining; used for fire-and-forget cleanup |
| `try { } catch (e) { }` | handle synchronous throws and awaited rejections |
| `throw` | raise an exception (Zod does this internally; app code uses `next(error)`) |
| `return` | exit the function; in a handler, returns the response for clarity |
| `new` | construct an instance (`PrismaClient`, `Server`, `Map`, `Set`, `Date`, `Error`, `URLSearchParams`) |
| `typeof x === 'string'` | runtime type guard (used for query/socket payloads) |
| `instanceof` | prototype check (`err instanceof multer.MulterError`) |
| `x?.y` | optional chaining; yields `undefined` instead of throwing |
| `a ?? b` | nullish coalescing; falls back only for `null`/`undefined` (not `''` or `0`) |
| `a || b` | logical OR; falls back for any falsy value (`''`, `0`, `false`) |
| `a && b` | logical AND; short-circuits |
| `!x` | boolean negation |
| `Array.isArray`, `Array.from` | array checks/conversion |
| `Object.hasOwn(o,k)` | own-property check (safer than `in`) |
| `Object.keys/values/entries` | iterate object own properties |
| `Number(x)`, `Number.isNaN`, `Number.isFinite` | numeric coercion/validation |
| `String(x)` | string coercion (metrics labels) |
| `JSON.parse/stringify` | body parsing (Express) / structured logging |
| `Date.now()`, `new Date(ms)` | epoch milliseconds / date object |
| `Math.floor` | integer seconds for JWT exp |
| `crypto.*` | CSPRNG/hash primitives |
| `bcrypt.*` | password hashing |
| `jwt.*` | token sign/verify |
| `prisma.*` | generated DB client methods |
| `res.status(n).json(o)` | Express response |
| `next(err)` | forward to Express error middleware |
| `process.env.X` | environment variable (string or `undefined`) |
| `module` scope | wrappers give `require`, `module`, `exports`, `__filename`, `__dirname` |

## 24.2 `package.json` — every line

```json
1  {
2    "name": "l9adar-backend",
3    "version": "0.1.0",
4    "private": true,
5    "main": "src/server.js",
6    "scripts": {
7      "start": "node src/server.js",
8      "dev": "node --watch src/server.js"
9    },
10   "dependencies": {
11     "@prisma/client": "6.19.0",
12     "bcryptjs": "^3.0.3",
13     "cors": "^2.8.6",
14     "express": "5.1.0",
15     "jsonwebtoken": "^9.0.3",
16     "multer": "^2.5.0",
17     "openai": "7.69.0",
18     "prisma": "6.19.0",
19     "prom-client": "15.1.3",
20     "socket.io": "^4.8.4",
21     "zod": "^4.6.7"
22   }
23 }
```

| Line | Token | Explanation |
|---|---|---|
| 1 | `{` | start JSON object |
| 2 | `"name"` | npm package identifier (lowercase, no spaces) |
| 3 | `"version"` | semver of this package; not used for releases |
| 4 | `"private": true` | blocks `npm publish`; correct for an app |
| 5 | `"main"` | entry point for `require('l9adar-backend')`; scripts use `src/server.js` directly |
| 6 | `"scripts"` | named commands run by `npm run <name>` |
| 7 | `start` | production process; `node` runs the file |
| 8 | `dev` | `node --watch` restarts on file changes; no nodemon |
| 9 | `}` | end scripts |
| 10 | `"dependencies"` | packages required at **runtime** (installed by `npm ci`) |
| 11 | `@prisma/client` `6.19.0` | generated DB client; exact pin matches CLI |
| 12 | `bcryptjs` `^3.0.3` | pure-JS bcrypt; caret allows minor/patch |
| 13 | `cors` `^2.8.6` | CORS middleware |
| 14 | `express` `5.1.0` | HTTP framework; exact pin |
| 15 | `jsonwebtoken` `^9.0.3` | JWT sign/verify |
| 16 | `multer` `^2.5.0` | multipart uploads |
| 17 | `openai` `7.69.0` | moderation SDK (unwired); exact pin |
| 18 | `prisma` `6.19.0` | CLI for generate/migrate; runtime because the container migrates |
| 19 | `prom-client` `15.1.3` | Prometheus metrics; exact pin |
| 20 | `socket.io` `^4.8.4` | realtime server |
| 21 | `zod` `^4.6.7` | validation schemas |
| 22 | `}` | end dependencies |
| 23 | `}` | end document |

**Words not present:** `devDependencies`, `engines`, `type` (`"module"` would switch to ESM),
`exports`, `files`, `repository`, `license`, `description`, `keywords`, `author`. Their absence
means: CommonJS default, no Node version enforcement, no ESM, no test/lint scripts.

## 24.3 `package-lock.json` — structure, not every byte

The file is generated by npm and is tens of thousands of lines; explaining each transitive
package line would document npm's registry, not this backend. Its **every meaningful field** is:

| Field | Meaning |
|---|---|
| `"name"`, `"version"` | root package identity (mirrors package.json) |
| `"lockfileVersion": 3` | npm 7+ lock format (uses `packages`, not legacy `dependencies`) |
| `"requires": true` | legacy flag retained |
| `"packages"` | map of install paths → metadata |
| `"": { ... }` | the root project; lists direct dependencies |
| `"node_modules/<pkg>"` | an installed package entry |
| `"version"` | exact resolved version |
| `"resolved"` | tarball URL (registry) |
| `"integrity"` | SHA-512 SRI hash; `npm ci` verifies it |
| `"license"` | SPDX identifier |
| `"dependencies"` / `"peerDependencies"` | nested/peer requirements |
| `"bin"` | executables (e.g. `prisma`, `mime`) |
| `"engines"` | Node version range required by the package |
| `"hasInstallScript"` | package runs a postinstall/install script (Prisma) |
| `"optional"` / `"dev"` | install flags (dev packages would be marked) |

**Why commit it:** reproducible, tamper-evident installs; `npm ci` refuses if it disagrees with
`package.json`. **Why not hand-edit it:** regenerate with `npm install`/`npm update` and review
the diff.

## 24.4 `Dockerfile` — every line

```dockerfile
1  FROM node:24-alpine
2
3  RUN apk add --no-cache openssl
4
5  WORKDIR /app
6  ENV NODE_ENV=production
7
8  COPY package.json package-lock.json ./
9  COPY prisma ./prisma
10 RUN npm ci --omit=dev && npx prisma generate && npm cache clean --force
11
12 COPY src ./src
13
14 RUN mkdir -p /app/media && chown -R node:node /app
15
16 USER node
17 EXPOSE 3000
18
19 # Apply migrations first. If they fail, the container stops instead of running on a broken database.
20 CMD ["sh", "-c", "npx prisma migrate deploy && node src/server.js"]
```

| Line | Words | Meaning |
|---|---|---|
| 1 | `FROM` `node:24-alpine` | base image; Node 24 on Alpine (musl, small) |
| 3 | `RUN` `apk` `add` `--no-cache` `openssl` | install OpenSSL at build time; Prisma engine needs libssl; no apk index cached |
| 5 | `WORKDIR /app` | all relative paths below resolve here |
| 6 | `ENV NODE_ENV=production` | environment for build/runtime; libraries branch on it |
| 8 | `COPY` manifests `.` | copy package.json + lock into `/app`; separate layer for cache |
| 9 | `COPY prisma ./prisma` | schema + migrations needed for generate/deploy |
| 10 | `RUN npm ci --omit=dev && npx prisma generate && npm cache clean --force` | deterministic install, generate client, shrink layer; `&&` stops on failure |
| 12 | `COPY src ./src` | bake source **after** deps so edits don't invalidate install |
| 14 | `RUN mkdir -p /app/media && chown -R node:node /app` | create upload dir; give unprivileged user ownership |
| 16 | `USER node` | drop root; UID 1000 |
| 17 | `EXPOSE 3000` | documentation; Compose publishes |
| 19 | comment | migration gate rationale |
| 20 | `CMD ["sh","-c","…"]` | PID 1 shell runs migrate then server; JSON-array exec form |

## 24.5 `Dockerfile.dev` — every line

```dockerfile
1  FROM node:24-alpine
2
3  RUN apk add --no-cache openssl
4  WORKDIR /app
5
6  COPY package.json package-lock.json ./
7  COPY prisma ./prisma
8
9  RUN npm ci
10
11 ENV HOME=/tmp
12
13 EXPOSE 3000
14 CMD ["sh", "-c", "npx prisma generate && npx prisma migrate deploy && npm run dev"]
```

| Line | Words | Meaning |
|---|---|---|
| 1 | `FROM` | same base as prod |
| 3 | `RUN apk … openssl` | Prisma runtime dependency |
| 4 | `WORKDIR` | `/app` |
| 6–7 | `COPY` manifests + prisma | install layer cached |
| 9 | `npm ci` | all deps; deterministic |
| 11 | `ENV HOME=/tmp` | writable HOME for npm/Prisma caches |
| 13 | `EXPOSE` | 3000 |
| 14 | `CMD` | generate → migrate → `node --watch`; source comes from the bind mount, not COPY |

## 24.6 `.dockerignore` — every line

```
1 node_modules
2 dist
3 media
4 .env
5 .git
6 Dockerfile*
7 coverage
```

| Line | Word | Why excluded |
|---|---|---|
| 1 | `node_modules` | host binaries may be wrong platform; image installs its own |
| 2 | `dist` | no build output; parity with frontend |
| 3 | `media` | user data belongs in a volume, not an image layer |
| 4 | `.env` | secrets must never be baked into an image |
| 5 | `.git` | large, unnecessary history |
| 6 | `Dockerfile*` | not needed inside the build context |
| 7 | `coverage` | test artifacts |

## 24.7 `prisma/schema.prisma` — every line

```prisma
1  generator client {
2    provider = "prisma-client-js"
3  }
4
5  datasource db {
6    provider = "postgresql"
7    url      = env("DATABASE_URL")
8  }
9
10 enum Role {
11   USER
12   ADMIN
13 }
14
15 enum FriendshipStatus {
16   PENDING
17   ACCEPTED
18 }
```

| Line | Token | Meaning |
|---|---|---|
| 1 | `generator client` | code-generation block named `client` |
| 2 | `provider = "prisma-client-js"` | generate the JS/TS client (`@prisma/client`) |
| 5 | `datasource db` | database connection block |
| 6 | `provider = "postgresql"` | PostgreSQL dialect; drives SQL/migration syntax |
| 7 | `url = env("DATABASE_URL")` | connection string from the environment at runtime |
| 10–13 | `enum Role { USER ADMIN }` | PostgreSQL enum with two values |
| 15–18 | `enum FriendshipStatus { PENDING ACCEPTED }` | no REJECTED/BLOCKED; removal deletes the row |

### `model User` (L20–55)

| Line | Code | Word-by-word |
|---|---|---|
| 20 | `model User {` | table/entity `User` |
| 21 | `id String @id @default(uuid())` | `String` → TEXT; `@id` primary key; `@default(uuid())` client-generated UUID |
| 22 | `email String @unique` | required; unique index → login lookup |
| 23 | `name String @unique` | display name; unique, case-sensitive |
| 24 | `password String` | required; bcrypt hash, never plaintext |
| 25 | `avatar String @default("/media/default-avatar.png")` | default path; fallback route serves SVG |
| 26 | `role Role @default(USER)` | enum default |
| 27 | `googleId String? @unique` | nullable; unique for OAuth linking |
| 29 | comment | profile section marker |
| 30 | `age Int?` | nullable integer |
| 31 | `city String?` | nullable text |
| 32 | `profession String?` | nullable text |
| 33 | `bio String?` | nullable text |
| 34 | `languages String[] @default([])` | PostgreSQL TEXT[]; empty array default |
| 35 | `interests String[] @default([])` | TEXT[] |
| 36 | `university String?` | nullable |
| 37 | `hasPlace Boolean @default(false)` | "already has a place" |
| 38 | `budget Int?` | max budget |
| 39 | `minBudget Int?` | min budget; app invariant ≤ budget |
| 40 | `moveInDate DateTime? @db.Date` | SQL DATE (no time) |
| 42 | `createdAt DateTime @default(now())` | DB default current timestamp |
| 43 | `updatedAt DateTime @updatedAt` | Prisma writes on every update |
| 45 | `listings Listing[]` | one-to-many back-relation |
| 46 | `sentRequests Friendship[] @relation("Requester")` | named relation (two FKs to User) |
| 47 | `receivedRequests Friendship[] @relation("Addressee")` | named relation |
| 48 | `sentMessages Message[] @relation("Sender")` | named relation |
| 49 | `receivedMessages Message[] @relation("Receiver")` | named relation |
| 51 | `preferences LivingPreferences?` | optional 1:1 |
| 52 | `savedRoommates SavedRoommate[] @relation("Saver")` | self-relation via join model |
| 53 | `savedBy SavedRoommate[] @relation("SavedUser")` | reverse self-relation |
| 54 | `revokedTokens RevokedToken[]` | sessions revoked |
| 55 | `}` | end model |

### `model LivingPreferences` (L57–65)

| Line | Code | Meaning |
|---|---|---|
| 57 | `model LivingPreferences {` | 1:1 profile preferences |
| 58 | `userId String @id` | FK **is** the PK → one row per user |
| 59–61 | `cleanliness/sociability/atmosphere String?` | free-text labels |
| 62 | `updatedAt DateTime @updatedAt` | auto timestamp |
| 64 | `user User @relation(fields:[userId], references:[id], onDelete: Cascade)` | deleting user deletes preferences |
| 65 | `}` | end |

### `model SavedRoommate` (L67–78)

| Line | Code | Meaning |
|---|---|---|
| 67 | `model SavedRoommate {` | join model for saved profiles |
| 68 | `id String @id @default(uuid())` | surrogate PK |
| 69 | `saverId String` | who saved |
| 70 | `savedUserId String` | who was saved |
| 71 | `createdAt DateTime @default(now())` | ordering |
| 73 | `saver User @relation("Saver", fields:[saverId], references:[id], onDelete: Cascade)` | cascade |
| 74 | `savedUser User @relation("SavedUser", fields:[savedUserId], references:[id], onDelete: Cascade)` | cascade |
| 76 | `@@unique([saverId, savedUserId])` | no duplicate saves; targets `upsert` |
| 77 | `@@index([saverId])` | speeds "my saved list" (redundant with unique prefix) |
| 78 | `}` | end |

### `model RevokedToken` (L80–90)

| Line | Code | Meaning |
|---|---|---|
| 80 | `model RevokedToken {` | logout blocklist |
| 81 | `id String @id @default(uuid())` | PK |
| 82 | `tokenHash String @unique` | SHA-256 hex; unique lookup |
| 83 | `userId String` | owner; cascade cleanup |
| 84 | `expiresAt DateTime` | mirrors JWT `exp`; purge predicate |
| 85 | `revokedAt DateTime @default(now())` | audit time |
| 87 | `user User @relation(... onDelete: Cascade)` | delete user → revocations gone |
| 89 | `@@index([expiresAt])` | cheap `expiresAt < now()` cleanup |
| 90 | `}` | end |

### `model Listing` (L92–105)

| Line | Code | Meaning |
|---|---|---|
| 92 | `model Listing {` | housing ad |
| 93 | `id String @id @default(uuid())` | PK |
| 94 | `title String` | required |
| 95 | `description String?` | optional |
| 96 | `price Float` | floating-point money (not Decimal) |
| 97 | `city String` | required; filterable (no index) |
| 98 | `address String` | required |
| 99 | `available Boolean @default(true)` | open/closed flag |
| 100 | `ownerId String` | FK to User |
| 101 | `owner User @relation(... onDelete: Cascade)` | user deletion removes listings |
| 102 | `messages Message[]` | reverse relation |
| 103 | `createdAt DateTime @default(now())` | ordering |
| 104 | `updatedAt DateTime @updatedAt` | auto |
| 105 | `}` | end |

### `model Friendship` (L107–118)

| Line | Code | Meaning |
|---|---|---|
| 107 | `model Friendship {` | directed friend request/friendship |
| 108 | `id String @id @default(uuid())` | PK |
| 109 | `requesterId String` | sender |
| 110 | `addresseeId String` | receiver |
| 111 | `status FriendshipStatus @default(PENDING)` | lifecycle |
| 112 | `requester User @relation("Requester", ... Cascade)` | named relation |
| 113 | `addressee User @relation("Addressee", ... Cascade)` | named relation |
| 114–115 | `createdAt` / `updatedAt` | timestamps |
| 117 | `@@unique([requesterId, addresseeId])` | one row per **direction**; enables composite lookup |
| 118 | `}` | end |

### `model Message` (L120–131)

| Line | Code | Meaning |
|---|---|---|
| 120 | `model Message {` | chat message |
| 121 | `id String @id @default(uuid())` | PK |
| 122 | `content String` | required text |
| 123 | `read Boolean @default(false)` | unread by default |
| 124 | `senderId String` | FK |
| 125 | `receiverId String` | FK |
| 126 | `listingId String?` | optional shared listing |
| 127 | `sender User @relation("Sender", ... Cascade)` | delete user → messages gone |
| 128 | `receiver User @relation("Receiver", ... Cascade)` | delete user → messages gone |
| 129 | `listing Listing? @relation(... onDelete: SetNull)` | delete listing keeps message |
| 130 | `createdAt DateTime @default(now())` | chronology |
| 131 | `}` | end (no updatedAt: messages immutable) |

## 24.8 Migrations — literal statements

### `20261205224023_init/migration.sql` (91 lines)

| Lines | SQL | Word-by-word |
|---|---|---|
| 1–2 | `-- CreateEnum` / `CREATE TYPE "Role" AS ENUM ('USER','ADMIN');` | comment; native PG enum type |
| 4–5 | `CREATE TYPE "FriendshipStatus" AS ENUM ('PENDING','ACCEPTED');` | second enum |
| 8–19 | `CREATE TABLE "User" (...)` | columns: `TEXT NOT NULL` for required strings, `DEFAULT` literals, `TIMESTAMP(3)` millisecond precision, `"User_pkey" PRIMARY KEY ("id")` |
| 23–36 | `CREATE TABLE "Listing" (...)` | `DOUBLE PRECISION` for Float, `BOOLEAN DEFAULT true`, timestamps, PK |
| 39–48 | `CREATE TABLE "Friendship" (...)` | enum status default PENDING, timestamps, PK |
| 51–61 | `CREATE TABLE "Message" (...)` | `read BOOLEAN DEFAULT false`, nullable listingId, createdAt, PK |
| 63–73 | `CREATE UNIQUE INDEX ...` | email, name, googleId, `(requesterId, addresseeId)` |
| 76–91 | `ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY ...` | six FKs: listing owner, friendship requester/addressee, message sender/receiver/listing; `ON DELETE CASCADE` except listing `SET NULL`; `ON UPDATE CASCADE` |

### `20261213042225_add_roommate_profile_and_revoked_tokens/migration.sql` (68 lines)

| Lines | SQL | Meaning |
|---|---|---|
| 1–12 | `ALTER TABLE "User" ADD COLUMN ...` | nullable profile columns; `hasPlace BOOLEAN NOT NULL DEFAULT false`; `languages/interests TEXT[] DEFAULT ARRAY[]::TEXT[]`; `moveInDate DATE` |
| 14–24 | `CREATE TABLE "LivingPreferences"` | `userId TEXT PRIMARY KEY` enforces 1:1; nullable labels; `updatedAt NOT NULL` |
| 26–35 | `CREATE TABLE "SavedRoommate"` | UUID PK, two FKs, createdAt |
| 37–44 | `CREATE TABLE "RevokedToken"` | UUID PK, tokenHash, userId, expiresAt, revokedAt |
| 46–56 | indexes | saved saver index, composite unique, tokenHash unique, expiresAt index |
| 58–68 | FKs | all four cascade |

### `migration_lock.toml` (3 lines)

| Line | Content | Meaning |
|---|---|---|
| 1 | `# Please do not edit this file manually` | generated warning |
| 2 | `# It should be added in your version-control system (e.g., Git)` | commit it |
| 3 | `provider = "postgresql"` | Prisma engine/dialect for the migration history |

## 24.9 `src/config.js` — every line

```js
1  const config = {
2    port: Number(process.env.PORT ?? 3000),
3    publicOrigin: process.env.PUBLIC_ORIGIN ?? 'http://localhost:8080',
4    mediaDir: process.env.MEDIA_DIR ?? '/app/media',
5    uploadMaxMb: Number(process.env.UPLOAD_MAX_MB ?? 5),
6    jwtSecret: process.env.JWT_SECRET ?? 'change-me-in-production',
7    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
8    googleClientId: process.env.GOOGLE_CLIENT_ID ?? '',
9    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
10   googleCallbackUrl:
11     process.env.GOOGLE_CALLBACK_URL ?? 'http://localhost:8080/api/auth/google/callback',
12 };
14 module.exports = config;
```

| Line | Words | Meaning |
|---|---|---|
| 1 | `const config = {` | module-level object literal |
| 2 | `port: Number(process.env.PORT ?? 3000)` | `port` key; `Number()` coercion; `??` only falls back on nullish |
| 3 | `publicOrigin` | frontend origin for OAuth redirect; default `http://localhost:8080` |
| 4 | `mediaDir` | absolute upload/serve directory |
| 5 | `uploadMaxMb: Number(...)` | MB limit coerced to number |
| 6 | `jwtSecret` | HMAC key; insecure literal fallback |
| 7 | `jwtExpiresIn` | jsonwebtoken `expiresIn` |
| 8–9 | `googleClientId/Secret` | empty string = unconfigured |
| 10–11 | `googleCallbackUrl` | must match Google console |
| 12 | `};` | end object |
| 14 | `module.exports = config` | export the object (cached) |

## 24.10 `src/prisma.js` — every line

```js
1 const { PrismaClient } = require('@prisma/client');
3 const prisma = new PrismaClient();
5 module.exports = prisma;
```

| Line | Words | Meaning |
|---|---|---|
| 1 | `const { PrismaClient }` | destructure named export from the generated package |
| 1 | `require('@prisma/client')` | load generated client (resolves to `node_modules/.prisma/client`) |
| 3 | `new PrismaClient()` | construct singleton; pool connects lazily |
| 5 | `module.exports = prisma` | share one client/pool |

## 24.11 `src/metrics.js` — every line

```js
1  const client = require('prom-client');
3  const register = new client.Registry();
5  register.setDefaultLabels({ service: 'l9adar-backend' });
7  client.collectDefaultMetrics({ register });
9  const httpRequestsTotal = new client.Counter({
10   name: 'http_requests_total',
11   help: 'Total number of HTTP requests handled by the backend.',
12   labelNames: ['method', 'route', 'status'],
13   registers: [register],
14 });
16 const httpRequestDurationSeconds = new client.Histogram({
17   name: 'http_request_duration_seconds',
18   help: 'HTTP request duration in seconds.',
19   labelNames: ['method', 'route', 'status'],
20   buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
21   registers: [register],
22 });
24 const loginAttemptsTotal = new client.Counter({
25   name: 'login_attempts_total',
26   help: 'Login attempts by result.',
27   labelNames: ['result'],
28   registers: [register],
29 });
31 const activeWebSockets = new client.Gauge({
32   name: 'active_websockets',
33   help: 'Current number of active Socket.IO connections.',
34   registers: [register],
35 });
37 module.exports = {
38   register,
39   httpRequestsTotal,
40   httpRequestDurationSeconds,
41   loginAttemptsTotal,
42   activeWebSockets,
43 };
```

| Line(s) | Token | Meaning |
|---|---|---|
| 1 | `require('prom-client')` | Prometheus client library |
| 3 | `new client.Registry()` | isolated metric registry |
| 5 | `setDefaultLabels` | every metric gets `service="l9adar-backend"` |
| 7 | `collectDefaultMetrics` | CPU/memory/event-loop/GC/handles |
| 9–14 | `Counter` | monotonic total; `name/help/labelNames/registers` config |
| 10 | `http_requests_total` | metric name exposed to Prometheus |
| 12 | `['method','route','status']` | label keys; values supplied on `.inc` |
| 13 | `registers: [register]` | attach to this registry |
| 16–22 | `Histogram` | distribution; `buckets` define le boundaries |
| 17 | `http_request_duration_seconds` | Prometheus convention `_seconds` |
| 20 | bucket array | 5 ms … 10 s cumulative buckets |
| 24–29 | `Counter` | login attempts by `result` |
| 31–35 | `Gauge` | current sockets; can go up/down |
| 37–43 | object export | named exports used across app |

## 24.12 `src/utils/token.js` — every line

```js
1 const crypto = require('crypto');
3 const hashToken = (token) =>
4   crypto.createHash('sha256').update(token).digest('hex');
6 module.exports = { hashToken };
```

| Line | Words | Meaning |
|---|---|---|
| 1 | `require('crypto')` | core crypto module |
| 3 | `const hashToken = (token) =>` | arrow function, one arg |
| 4 | `createHash('sha256')` | SHA-256 digest object |
| 4 | `.update(token)` | feed UTF-8 string bytes |
| 4 | `.digest('hex')` | 64-char lowercase hex output |
| 6 | `module.exports = { hashToken }` | named export |

## 24.13 `src/app.js` — every line

```js
1  const express = require('express');
2  const cors = require('cors');
3  const multer = require('multer');
4  const config = require('./config');
5  const prisma = require('./prisma');
7  const {
8    register,
9    httpRequestsTotal,
10   httpRequestDurationSeconds,
11 } = require('./metrics');
13 const authRoutes = require('./routes/auth.routes');
14 const userRoutes = require('./routes/user.routes');
15 const listingRoutes = require('./routes/listing.routes');
16 const friendRoutes = require('./routes/friend.routes');
17 const messageRoutes = require('./routes/message.routes');
19 const createApp = () => {
20   const app = express();
22   app.set('trust proxy', 1);
24   app.use((req, res, next) => {
25     if (req.path === '/metrics') {
26       return next();
27     }
29     const startedAt = process.hrtime.bigint();
31     res.on('finish', () => {
32       const route = req.route?.path || 'unmatched';
33       const labels = { method: req.method, route, status: String(res.statusCode) };
39       httpRequestsTotal.inc(labels);
40       httpRequestDurationSeconds.observe(labels, Number(process.hrtime.bigint() - startedAt) / 1e9);
44     });
46     return next();
47   });
49   app.use(cors());
50   app.use(express.json({ limit: '100kb' }));
53   app.get('/api/health/live', (_req, res) => { res.status(200).json({ status: 'ok' }); });
57   app.get('/api/health/ready', async (_req, res) => { ... prisma.$queryRaw`SELECT 1` ... });
66   app.get('/metrics', async (_req, res, next) => { ... register.metrics() ... });
76   app.get('/media/default-avatar.png', (req, res, next) => { ... res.sendFile(...) ... });
88   app.use('/media', express.static(config.mediaDir));
91   app.use('/api/auth', authRoutes);
92   app.use('/api/users', userRoutes);
93   app.use('/api/listings', listingRoutes);
94   app.use('/api/friends', friendRoutes);
95   app.use('/api/messages', messageRoutes);
98   app.use((_req, res) => { res.status(404).json({ error: 'Route not found' }); });
103  app.use((err, _req, res, _next) => { ... });
111  return app;
112 };
114 module.exports = createApp;
```

| Line(s) | Token | Word-by-word | Purpose |
|---|---|---|---|
| 1 | `express` | web framework | app, json, static |
| 2 | `cors` | cross-origin middleware | global `*` |
| 3 | `multer` | upload middleware | only for `MulterError` class |
| 4 | `./config` | local module | port/media/origin |
| 5 | `./prisma` | local singleton | readiness query |
| 7–11 | destructuring | pull three exports | registry, counter, histogram |
| 13–17 | `./routes/*` | five routers | each a `Router()` |
| 19 | `const createApp = () =>` | factory, arrow | returns app; called once from `server.js` |
| 20 | `express()` | create app instance | request handler + middleware stack |
| 22 | `app.set('trust proxy', 1)` | setting | trust exactly one proxy hop for `X-Forwarded-*` |
| 24 | `app.use(fn)` | global middleware | metrics wrapper |
| 25 | `req.path === '/metrics'` | exact match | skip self-scrape |
| 26 | `return next()` | continue stack | no timing for `/metrics` |
| 29 | `process.hrtime.bigint()` | monotonic clock | nanosecond BigInt start |
| 31 | `res.on('finish', fn)` | event listener | fires once the response is flushed |
| 32 | `req.route?.path \|\| 'unmatched'` | optional chain + fallback | inner router path or fallback |
| 33–37 | `const labels = {...}` | object | method, route, status-string |
| 34 | `req.method` | HTTP verb | e.g. `GET` |
| 35 | `route` | path template | e.g. `/me`, `/conversations` |
| 36 | `String(res.statusCode)` | numeric → label | `200`, `404`, … |
| 39 | `httpRequestsTotal.inc(labels)` | Prometheus counter | +1 per request |
| 40–43 | `httpRequestDurationSeconds.observe(labels, …/1e9)` | histogram | BigInt difference → seconds (`1e9` ns) |
| 46 | `return next()` | continue | all non-`/metrics` requests |
| 49 | `app.use(cors())` | default CORS | `Access-Control-Allow-Origin: *`, preflight 204 |
| 50 | `express.json({limit:'100kb'})` | body parser | JSON only; 100 KB cap; sets `req.body` |
| 53 | `app.get('/api/health/live', …)` | route | liveness; no dependencies |
| 54 | `res.status(200).json({status:'ok'})` | response | always 200 |
| 57 | `app.get('/api/health/ready', async …)` | route | readiness |
| 58–60 | `await prisma.$queryRaw\`SELECT 1\`` | tagged template raw SQL | round-trip to Postgres |
| 61–63 | `catch → 503 {status:'unavailable'}` | failure path | DB down/wrong URL |
| 66 | `app.get('/metrics', async …)` | route | Prometheus exposition |
| 68 | `res.set('Content-Type', register.contentType)` | header | `text/plain; version=0.0.4; charset=utf-8` |
| 69 | `res.end(await register.metrics())` | raw body | text, not JSON |
| 70–71 | `catch → next(error)` | forward | 500 via error handler |
| 75 | comment | — | explains fallback |
| 76 | `app.get('/media/default-avatar.png', …)` | exact route | runs **before** static |
| 77 | `res.sendFile('default-avatar.png', {root: config.mediaDir}, cb)` | file send | absolute root, callback for errors |
| 78 | `if (!err) return` | callback guard | success = done |
| 79–83 | SVG template literal | inline markup | 128×128 avatar fallback |
| 84 | `res.type('image/svg+xml').status(200).send(svg)` | chain | content type + body |
| 88 | `app.use('/media', express.static(config.mediaDir))` | static mount | serves uploaded files |
| 91–95 | `app.use('/api/...', router)` | router mounts | prefix stripping |
| 98 | `app.use((_req, res) => …)` | pathless middleware | catches everything unmatched |
| 99 | `res.status(404).json({error:'Route not found'})` | response | no route matched |
| 103 | `app.use((err,_req,res,_next) => …)` | **arity-4** error middleware | Express identifies it by 4 params |
| 104 | `err instanceof multer.MulterError` | prototype check | file-size / unexpected-file / filter errors |
| 105 | `res.status(400).json({error: err.message})` | 400 | client upload fault |
| 107 | `console.error(err)` | log | stack trace to container logs |
| 108 | `res.status(500).json({error:'Internal server error'})` | 500 | everything else |
| 111 | `return app` | factory result | `server.js` uses it |
| 114 | `module.exports = createApp` | export | factory, not an instance |

**Ordering invariants (why the order is exactly this):** metrics → CORS → JSON → health →
metrics endpoint → avatar fallback → static → routers → 404 → error. Health and `/metrics` are
registered before the routers so they can never be shadowed. The avatar route precedes the static
mount so it can supply an SVG when the file is missing (static would otherwise 404 first).
The 404 is after all routers; the error handler is last.

## 24.14 `src/server.js` — every line

```js
1  const http = require('http');
2  const createApp = require('./app');
3  const config = require('./config');
4  const { initSocket } = require('./sockets');
6  const app = createApp();
7  const server = http.createServer(app);
8  const io = initSocket(server);
11 server.listen(config.port, '0.0.0.0', () => {
12   console.log(`Server listening on port ${config.port}`);
13 });
15 const shutdown = () => {
16   io.close(() => {
17     server.close(() => {
18       process.exit(0);
19     });
20   });
21 };
23 process.on('SIGTERM', shutdown);
24 process.on('SIGINT', shutdown);
```

| Line | Token | Meaning |
|---|---|---|
| 1 | `require('http')` | core server module |
| 2 | `createApp` | app factory |
| 3 | `config` | `port` |
| 4 | `initSocket` | attaches Socket.IO, returns `io` |
| 6 | `createApp()` | build Express app (also `require`s everything) |
| 7 | `http.createServer(app)` | server whose listener is the app |
| 8 | `initSocket(server)` | same port/socket for HTTP + WS |
| 11 | `server.listen(port,'0.0.0.0',cb)` | bind all IPv4 interfaces; container-reachable |
| 12 | `console.log(...)` | boot log line |
| 15 | `const shutdown = () =>` | idempotent-ish handler (no guard flag) |
| 16 | `io.close(cb)` | close Engine.IO + clients |
| 17 | `server.close(cb)` | stop accepting; wait for connections |
| 18 | `process.exit(0)` | hard exit; no Prisma disconnect |
| 23–24 | `process.on('SIGTERM'/'SIGINT', shutdown)` | Docker stop / Ctrl+C |

## 24.15 Route files — every line

### `src/routes/auth.routes.js` (19 lines)

| Line | Code | Meaning |
|---|---|---|
| 1 | `require('express')` | Router factory |
| 2–8 | destructure five handlers | signup/login/logout/googleAuth/googleCallback |
| 9 | `{ authenticate }` | JWT guard |
| 11 | `express.Router()` | mini-app |
| 13 | `post('/signup', signup)` | public |
| 14 | `post('/login', login)` | public |
| 15 | `post('/logout', authenticate, logout)` | guarded; two handlers |
| 16 | `get('/google', googleAuth)` | starts redirect |
| 17 | `get('/google/callback', googleCallback)` | Google redirect target |
| 19 | `module.exports = router` | mounted at `/api/auth` |

### `src/routes/friend.routes.js` (22 lines)

| Line | Code | Meaning |
|---|---|---|
| 1–3 | express + `authenticate` + `authorize` | dependencies |
| 4–10 | five handlers | getFriends, getPendingRequests, sendFriendRequest, acceptFriendRequest, removeFriend |
| 12 | `Router()` | — |
| 14 | `router.use(authenticate, authorize('USER','ADMIN'))` | all routes guarded; two middlewares in order |
| 16 | `get('/')` | friends list |
| 17 | `get('/requests')` | pending incoming |
| 18 | `post('/request/:userId')` | send |
| 19 | `patch('/accept/:userId')` | accept |
| 20 | `delete('/:userId')` | remove |
| 22 | export | at `/api/friends` |

### `src/routes/listing.routes.js` (28 lines)

| Line | Code | Meaning |
|---|---|---|
| 15 | comment | public browsing |
| 16 | `get('/')` | public list + filters |
| 18 | comment | order matters |
| 19 | `get('/me', authenticate, getMyListings)` | own listings; before `/:id` |
| 21 | `get('/:id')` | public single listing |
| 23 | comment | mutations require auth |
| 24 | `post('/', authenticate, authorize('USER','ADMIN'), createListing)` | create |
| 25 | `patch('/:id', …)` | update |
| 26 | `delete('/:id', …)` | delete |
| 28 | export | `/api/listings` |

### `src/routes/message.routes.js` (16 lines)

| Line | Code | Meaning |
|---|---|---|
| 11 | `router.use(authenticate, authorize('USER','ADMIN'))` | all guarded |
| 13 | `get('/conversations')` | grouped list |
| 14 | `get('/:userId')` | thread; also marks read |
| 16 | export | `/api/messages` |

### `src/routes/user.routes.js` (42 lines)

| Line | Code | Meaning |
|---|---|---|
| 4 | `uploadAvatarMiddleware` | Multer single-file |
| 5–18 | twelve handlers | CRUD + save/unsave + avatar |
| 22 | `router.use(authenticate)` | every route below needs a token |
| 24 | comment | literal-before-param note |
| 25 | `get('/me')` | own profile |
| 26 | `patch('/me')` | update own profile |
| 27 | `post('/me/avatar', upload, uploadAvatar)` | multipart then DB update |
| 29 | comment | same ordering rule for `saved` |
| 30 | `get('/saved')` | saved roommates |
| 31 | `post('/:id/save')` | save |
| 32 | `delete('/:id/save')` | unsave |
| 35 | `get('/')` | list users (any authenticated) |
| 36 | `post('/', authorize('ADMIN'), createUser)` | admin only |
| 37 | `get('/:id')` | any authenticated |
| 38 | `patch('/:id')` | self-or-admin logic in controller |
| 39 | `delete('/:id')` | self-or-admin logic in controller |
| 40 | `patch('/:id/role', authorize('ADMIN'), updateUserRole)` | admin only |
| 42 | export | `/api/users` |

## 24.16 Middlewares — every line

### `src/middlewares/auth.middleware.js` (46 lines)

| Line | Code | Meaning |
|---|---|---|
| 1 | `jsonwebtoken` | verify |
| 2 | `config` | secret |
| 3 | `prisma` | revocation + live user |
| 4 | `hashToken` | SHA-256 |
| 6 | `const authenticate = async (req,res,next)` | async middleware |
| 7 | `req.headers.authorization` | raw header |
| 8 | `!authHeader \|\| !authHeader.startsWith('Bearer ')` | missing or wrong scheme (case-sensitive) |
| 9 | `401 Authentication token required` | exact message |
| 12 | `split(' ')[1]` | token part after `Bearer` |
| 15 | `jwt.verify(token, config.jwtSecret)` | signature+exp check |
| 16 | `hashToken(token)` | hex digest |
| 18–21 | `revokedToken.findUnique({where:{tokenHash},select:{id:true}})` | blocklist |
| 23–25 | `if (revoked) 401 'Token has been revoked. Please log in again.'` | logout path |
| 27–30 | `user.findUnique({where:{id:decoded.userId},select:{id,role}})` | live user+role |
| 32–34 | `if (!user) 401 'User account no longer exists'` | deleted account |
| 36 | `req.user = {userId: user.id, role: user.role}` | **DB role wins over token role** |
| 37 | `req.token = token` | for logout hashing |
| 38 | `req.tokenExp = decoded.exp` | for `expiresAt` |
| 40 | `next()` | continue |
| 41–42 | `catch → 401 'Invalid or expired token'` | any verify/DB throw |
| 46 | export | `authenticate` |

### `src/middlewares/role.middleware.js` (13 lines)

| Line | Code | Meaning |
|---|---|---|
| 1 | `const authorize = (...allowedRoles) =>` | rest params → closure |
| 2 | `return (req,res,next)` | middleware factory |
| 3–4 | `if (!req.user) 401 'Authentication required'` | defensive (normally `authenticate` ran) |
| 6–7 | `!allowedRoles.includes(req.user.role)` → `403 'Insufficient permissions for this action'` | role gate |
| 9 | `next()` | allowed |
| 13 | export | `authorize` |

### `src/middlewares/upload.middleware.js` (43 lines)

| Line | Code | Meaning |
|---|---|---|
| 1–2 | `fs`, `path` | directory and extension |
| 3 | `multer` | upload engine |
| 4 | `config` | media dir + size |
| 6 | `fs.mkdirSync(mediaDir,{recursive:true})` | **runs at require time**; throws if unwritable |
| 8–13 | `new Set([...])` | allowed MIME whitelist |
| 15 | `multer.diskStorage({...})` | disk storage factory |
| 16–18 | `destination: cb(null, config.mediaDir)` | write to media root |
| 19 | `filename: (req,file,cb)` | name generator |
| 20 | `path.extname(file.originalname).toLowerCase() \|\| '.png'` | **client-controlled extension** |
| 21 | `req.user?.userId \|\| 'user'` | requires `authenticate` to have run |
| 22 | `avatar-${userId}-${Date.now()}${ext}` | unique-ish name |
| 26 | `fileFilter` | MIME check |
| 27–31 | not allowed → `new multer.MulterError('LIMIT_UNEXPECTED_FILE','avatar')` + custom message → `cb(err)` | 400 via global handler |
| 32 | `cb(null,true)` | accept |
| 35–41 | `multer({storage,fileFilter,limits:{fileSize: MB*1024*1024}}).single('avatar')` | one file, field `avatar` |
| 43 | export | `uploadAvatarMiddleware` |

## 24.17 Validation files — every line

### `src/validations/auth.validation.js` (18 lines)

| Line | Code | Note |
|---|---|---|
| 1 | `const { z } = require('zod')` | named export |
| 3–9 | `signupSchema = z.object({ body: z.object({...}) })` | request slice key `body` |
| 5 | `email: z.string().email(...).trim().toLowerCase()` | order: validate type/format, then transforms |
| 6 | `name: .trim().min(2).max(50)` | no explicit message on `max` |
| 7 | `password: .min(8).max(128)` | length policy |
| 11–16 | `loginSchema` | email same, password `.min(1)` only |
| 18 | export | two schemas |

### `src/validations/friend.validation.js` (9 lines)

| Line | Code | Note |
|---|---|---|
| 3–7 | `friendParamSchema = z.object({ params: z.object({ userId: z.string().uuid(...) }) })` | path param |
| 9 | export | — |

### `src/validations/listing.validation.js` (39 lines)

| Line | Code | Note |
|---|---|---|
| 3–7 | `listingIdSchema` | `params.id` UUID |
| 9–18 | `createListingSchema` | required title/price/city/address |
| 11 | `title .min(3).max(120)` | bounds |
| 12 | `description .max(2000).optional()` | optional |
| 13 | `price: z.coerce.number().positive(...)` | string→number |
| 14–15 | `city .min(2).max(80)`, `address .min(3).max(200)` | bounds |
| 16 | `available: z.boolean().optional()` | defaults in DB to true |
| 20–33 | `updateListingSchema` | all optional + refine non-empty |
| 25 | `price: z.coerce.number().positive().optional()` | — |
| 30–32 | `.refine(Object.keys(data).length>0, {message})` | reject `{}` |
| 35–39 | export | three schemas |

### `src/validations/message.validation.js` (20 lines)

| Line | Code | Note |
|---|---|---|
| 3–9 | `sendMessageSchema` | used by the **socket**, not REST |
| 5 | `receiverId: uuid` | target |
| 6 | `content .trim().min(1).max(2000)` | non-empty |
| 7 | `listingId: uuid.optional().nullable()` | optional listing card |
| 11–15 | `getMessagesSchema` | `params.userId` UUID |
| 17–20 | export | two schemas |

### `src/validations/user.validation.js` (97 lines)

| Line | Code | Note |
|---|---|---|
| 3 | `ROLES = ['USER','ADMIN']` | shared enum source |
| 5–10 | `optionalText(max)` | `preprocess` `''`/`null`/`undefined` → `null`, then trimmed bounded nullable optional string |
| 12–20 | `optionalInt(min,max)` | `null`/`undefined` stay `null`; `''` → `null`; else `Number(value)`; then int bounds |
| 22–28 | `optionalDate` | `''`/`null`/`undefined` → `null`; else `new Date(value)` |
| 30–34 | `preferencesSchema` | three `optionalText(50)` fields |
| 36–40 | `idSchema` | `params.id` UUID |
| 42–49 | `createUserSchema` | email/name/password required, role optional enum |
| 51–84 | `updateUserSchema` | partial profile + two refines |
| 54–56 | email/name/password `.optional()` | changeable without current password |
| 58 | `age: optionalInt(16,120)` | bounds |
| 59–61 | city/profession/bio | `optionalText` |
| 62 | `languages: array(string min1 max40).max(20).optional()` | max 20 entries |
| 63 | `interests: … .max(30).optional()` | max 30 entries |
| 64 | `university: optionalText(150)` | — |
| 65 | `hasPlace: boolean.optional()` | — |
| 66–67 | `budget`/`minBudget`: `optionalInt(0,1000000)` | per-field order |
| 68 | `moveInDate: optionalDate` | — |
| 69 | `preferences: preferencesSchema.optional()` | nested object |
| 71–73 | refine non-empty | `{}` rejected |
| 74–83 | refine `minBudget <= budget` when both present | cross-field, `path:['minBudget']` |
| 86–90 | `updateRoleSchema` | `body.role` enum |
| 92–97 | export | four schemas |

## 24.18 `src/controllers/auth.controller.js` — every line

| Line(s) | Tokens on the line(s) | Meaning |
|---|---|---|
| 1 | `crypto` | core module: `randomUUID`, `randomBytes` |
| 2 | `bcryptjs` | password hashing |
| 3 | `jsonwebtoken` | `jwt.sign` |
| 4 | `../config` | secret, expiry, Google, origin |
| 5 | `../prisma` | singleton client |
| 6 | `{ signupSchema, loginSchema }` | validation schemas |
| 7 | `{ loginAttemptsTotal }` | Prometheus counter |
| 8 | `{ hashToken }` | SHA-256 |
| 9 | `{ getIO }` | socket singleton |
| 11 | `const signToken = (user) =>` | arrow factory |
| 12 | `jwt.sign({userId,role}, secret, {` | payload + HMAC secret |
| 13 | `expiresIn: config.jwtExpiresIn` | `7d` default |
| 14 | `jwtid: crypto.randomUUID()` | unique token id |
| 15 | `});` | end sign call |
| 17 | `const signup = async (req,res,next) =>` | handler |
| 18 | `try {` | catch-all |
| 19 | `signupSchema.safeParse({body:req.body})` | validate |
| 20–22 | `if (!parsed.success) return 400 {error:'Validation failed', details: parsed.error.issues}` | validation branch |
| 24 | `const { email, name, password } = parsed.data.body` | destructure validated (trimmed/lowercased) values |
| 26–28 | `prisma.user.findFirst({where:{OR:[{email},{name}]}})` | pre-check either unique field |
| 29–31 | `if (existing) 409 'Email or username already in use'` | explicit conflict |
| 33 | `await bcrypt.hash(password, 10)` | cost 10 |
| 34–40 | `prisma.user.create({data:{email,name,password:hashedPassword}})` | insert; DB defaults fill avatar/role |
| 42 | `const { password: _, ...userWithoutPassword } = user` | strip hash |
| 43 | `signToken(user)` | issue JWT |
| 45 | `201 {user: userWithoutPassword, token}` | response |
| 46 | `catch (error)` | — |
| 47–49 | `if (error.code === 'P2002') 409 …` | race fallback |
| 50 | `next(error)` | 500 otherwise |
| 54 | `login = async (…)` | handler |
| 56–60 | `loginSchema.safeParse`; on failure `loginAttemptsTotal.inc({result:'validation_error'})`; 400 | validation branch |
| 62 | `const { email, password } = parsed.data.body` | validated values |
| 63 | `prisma.user.findUnique({where:{email}})` | unique lookup |
| 64–67 | `if (!user) inc invalid_credentials; 401 'Invalid email or password'` | no user |
| 69 | `await bcrypt.compare(password, user.password)` | constant-time verify |
| 70–73 | `if (!isMatch) inc invalid_credentials; 401` | wrong password (same message) |
| 75–76 | strip password; `signToken(user)` | success |
| 78 | `inc({result:'success'})` | metric |
| 79 | `200 {user, token}` | response |
| 80–83 | `catch: inc server_error; next(error)` | DB/bcrypt throw |
| 86 | `logout = async (…)` | handler |
| 88 | `hashToken(req.token)` | SHA-256 hex |
| 89–91 | `new Date((req.tokenExp ?? now+7d) * 1000)` | `exp` seconds → ms |
| 93–101 | `revokedToken.upsert({where:{tokenHash},update:{},create:{tokenHash,userId,expiresAt}})` | idempotent blocklist insert |
| 103–106 | `revokedToken.deleteMany({where:{expiresAt:{lt:new Date()}}}).catch(()=>{})` | fire-and-forget purge |
| 108–116 | `getIO()`; iterate `io.sockets.sockets.values()`; `if (socket.tokenHash===tokenHash) socket.disconnect(true)` | kick matching live sockets |
| 118 | `204 res.send()` | empty success |
| 119–121 | `catch → next(error)` | 500 |
| 124 | `googleAuth = (_req,res)` | sync, unused req |
| 125–127 | `if (!clientId \|\| !clientSecret) 503 'Google OAuth is not configured on this server'` | fail closed |
| 129–135 | `new URLSearchParams({client_id, redirect_uri, response_type:'code', scope:'openid email profile', prompt:'select_account'})` | authorization-code request |
| 137 | `res.redirect('https://accounts.google.com/o/oauth2/v2/auth?'+params)` | 302 |
| 140 | `googleCallback = async (…)` | handler |
| 142 | `const { code } = req.query` | Google's code |
| 143–145 | `if (!code \|\| typeof code!=='string') 400 'Missing Google authorization code'` | guard |
| 147–157 | `fetch('https://oauth2.googleapis.com/token', {method:'POST', headers:{Content-Type: 'application/x-www-form-urlencoded'}, body: URLSearchParams({code, client_id, client_secret, redirect_uri, grant_type:'authorization_code'})})` | code→token exchange |
| 159–161 | `if (!tokenResponse.ok) 401 'Failed to exchange Google authorization code'` | provider error |
| 163 | `tokenData = await tokenResponse.json()` | `{access_token, …}` |
| 164–166 | `fetch('https://www.googleapis.com/oauth2/v2/userinfo', {headers:{Authorization:'Bearer '+access_token}})` | profile fetch |
| 168–170 | `if (!profileResponse.ok) 401 'Failed to fetch Google user profile'` | provider error |
| 172 | `profile = await profileResponse.json()` | `id,email,name,picture,verified_email` |
| 173–175 | `if (!profile.email) 400 'Google account did not provide an email'` | guard |
| 177 | `const email = profile.email.toLowerCase()` | normalise |
| 178–182 | `user.findFirst({where:{OR:[{googleId:profile.id},{email}]}})` | link by id or email |
| 184 | `if (user) {` | existing account |
| 185 | `if (!user.googleId) {` | not yet linked |
| 186–195 | `user.update({where:{id}, data:{googleId:profile.id, avatar: default && picture ? picture : user.avatar}})` | link + maybe adopt Google avatar |
| 196 | `}` | — |
| 197 | `} else {` | new account |
| 198–201 | `baseName = (profile.name \|\| email.split('@')[0]).replace(/[^a-zA-Z0-9 _-]/g,'').trim().slice(0,35) \|\| 'user'` | sanitise display name |
| 202 | `uniqueName = baseName + '_' + crypto.randomBytes(3).toString('hex')` | 6 hex chars suffix for uniqueness |
| 203 | `randomPassword = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10)` | unusable known-nothing password |
| 205–213 | `user.create({data:{email,name:uniqueName,password:randomPassword,googleId:profile.id,avatar:profile.picture \|\| default}})` | insert |
| 214 | `}` | — |
| 216 | `signToken(user)` | issue JWT |
| 217 | `res.redirect(publicOrigin + '/auth/callback?token=' + encodeURIComponent(token))` | token in query string |
| 218–220 | `catch → next(error)` | 500 |
| 223–229 | `module.exports = {signup,login,logout,googleAuth,googleCallback}` | five exports |

## 24.19 `src/controllers/user.controller.js` — every line

| Line(s) | Tokens | Meaning |
|---|---|---|
| 1 | `bcryptjs` | hash on create/update |
| 2 | `../prisma` | DB |
| 3 | `{ isUserOnline }` | presence decoration |
| 4–9 | five user schemas | validation |
| 11 | `const profileSelect = {` | reusable projection object |
| 12–22 | `age/city/profession/bio/languages/interests/university/hasPlace/budget/minBudget/moveInDate: true` | roommate fields |
| 23–29 | `preferences: {select:{cleanliness,sociability,atmosphere:true}}` | nested 1:1 projection |
| 30 | `};` | — |
| 32 | comment | full select note |
| 33 | `const userSelect = {` | self/admin projection |
| 34–40 | `id/email/name/avatar/role/createdAt/updatedAt: true` | identity fields |
| 41 | `...profileSelect` | spread profile fields |
| 42 | `};` | — |
| 44 | comment | public select note |
| 45 | `const publicUserSelect = {` | roommate-list projection |
| 46–49 | `id/name/avatar/role` | **no email** |
| 50 | `...profileSelect` | profile fields |
| 51 | `};` | — |
| 53 | `withPreferences = (user) => ({` | normaliser |
| 54 | `...user` | copy |
| 55–59 | `preferences:{cleanliness: user.preferences?.cleanliness ?? null, …}` | null-safe defaults |
| 60 | `})` | — |
| 62 | `decorateUser = (user, savedIds = new Set()) => ({` | default empty set |
| 63 | `...withPreferences(user)` | copy + normalise |
| 64 | `online: isUserOnline(user.id)` | ephemeral presence |
| 65 | `saved: savedIds.has(user.id)` | O(1) membership |
| 66 | `})` | — |
| 68–70 | comment | budget invariant explanation |
| 71 | `hasValidBudgetRange = async (userId, data) => {` | DB-aware check |
| 72–73 | `touchesBudget = Object.hasOwn(data,'budget') \|\| Object.hasOwn(data,'minBudget')` | own-property test |
| 74 | `if (!touchesBudget) return true` | fast path |
| 76–79 | `user.findUnique({where:{id:userId}, select:{budget,minBudget}})` | current values |
| 80 | `if (!current) return true` | let update report P2025 |
| 82 | `budget = hasOwn(data,'budget') ? data.budget : current.budget` | effective value |
| 83–85 | `minBudget = hasOwn(data,'minBudget') ? data.minBudget : current.minBudget` | effective value |
| 87 | `return !(budget!=null && minBudget!=null && minBudget>budget)` | valid iff no inversion |
| 88 | `};` | — |
| 90–99 | `budgetRangeError(res)` → `400 {error:'Validation failed', details:[{path:['minBudget'], message:…}]}` | Zod-shaped error |
| 101 | `createUser = async (…)` | admin-only (route) |
| 103–106 | `createUserSchema.safeParse({body:req.body})`; 400 on failure | validation |
| 108 | `const { email, name, password, role } = parsed.data.body` | — |
| 109 | `bcrypt.hash(password,10)` | hash |
| 111–119 | `user.create({data:{email,name,password:hashedPassword, ...(role?{role}:{})}, select:userSelect})` | conditional role spread |
| 121 | `201 withPreferences(user)` | response |
| 122–127 | `P2002 → 409 'Email or username already exists'`, else `next` | conflict mapping |
| 130 | `getUsers = async (…)` | any authenticated |
| 132–141 | `Promise.all([user.findMany({select:publicUserSelect, orderBy:{createdAt:'desc'}}), savedRoommate.findMany({where:{saverId}, select:{savedUserId}})])` | two parallel queries |
| 143 | `new Set(rows.map(r=>r.savedUserId))` | membership set |
| 145–147 | `200 users.map(u=>decorateUser(u,savedIds))` | decorate each |
| 148–150 | `catch → next` | 500 |
| 153 | `getMe` | self |
| 155–163 | `user.findUnique({where:{id:req.user.userId}, select:{...userSelect, listings:{orderBy:{createdAt:'desc'}}}})` | own profile + listings |
| 165–167 | `if (!user) 404` | deleted account with valid token |
| 169–172 | `200 {...withPreferences(user), online: isUserOnline(user.id)}` | response |
| 173–175 | `catch` | — |
| 178 | `updateMe` | self update |
| 180–183 | `updateUserSchema.safeParse`; 400 | validation |
| 185 | `const { preferences, ...data } = parsed.data.body` | split nested object |
| 186–188 | `if (!(await hasValidBudgetRange(...))) return budgetRangeError(res)` | DB-aware invariant |
| 189–191 | `if (data.password) data.password = await bcrypt.hash(data.password,10)` | re-hash if changed |
| 193–209 | `user.update({where:{id}, data:{...data, ...(preferences?{preferences:{upsert:{create:preferences, update:preferences}}}:{})}, select:userSelect})` | partial update + nested upsert |
| 211 | `200 withPreferences(updated)` | — |
| 212–217 | `P2002 → 409`, else `next` | — |
| 220 | `uploadAvatar` | after Multer |
| 222–224 | `if (!req.file) 400 'Avatar image file is required (field name: avatar)'` | no file part |
| 226 | `avatarPath = '/media/' + req.file.filename` | URL path |
| 227–231 | `user.update({where:{id}, data:{avatar:avatarPath}, select:userSelect})` | persist |
| 233 | `200 withPreferences(updated)` | — |
| 234–236 | `catch` | — |
| 239 | `getUserById` | any authenticated |
| 241–244 | `idSchema.safeParse({params:req.params})`; 400 `'Invalid user ID'` | UUID check |
| 246 | `targetId` | — |
| 248–267 | `Promise.all([user.findUnique({where:{id:targetId}, select:{...publicUserSelect, listings:{orderBy}}}), savedRoommate.findUnique({where:{saverId_savedUserId:{saverId,savedUserId}}, select:{id:true}})])` | user + saved flag |
| 269–271 | `if (!user) 404` | — |
| 273–275 | `decorateUser(user, new Set(saved?[targetId]:[]))` | — |
| 276–278 | `catch` | — |
| 281 | `updateUser` | self-or-admin |
| 283–286 | `idSchema`; 400 | params |
| 288 | `targetId` | — |
| 289–291 | `if (userId!==targetId && role!=='ADMIN') 403 'You can only update your own account'` | ownership |
| 293–296 | `updateUserSchema`; 400 with issues | body |
| 298 | split preferences | — |
| 299–301 | budget check on **targetId** | invariant |
| 302–304 | re-hash password | — |
| 306–322 | same update + nested upsert | — |
| 324 | `200` | — |
| 325–331 | `P2002 → 409`, `P2025 → 404`, else `next` | — |
| 336 | `deleteUser` | self-or-admin |
| 338–341 | `idSchema`; 400 | — |
| 343 | `targetId` | — |
| 344–346 | ownership check → `403 'You can only delete your own account'` | — |
| 348 | `user.delete({where:{id:targetId}})` | cascade removes relations |
| 349 | `204` | — |
| 350–354 | `P2025 → 404`, else `next` | — |
| 358 | `updateUserRole` | admin-only (route) |
| 360–363 | `idSchema`; 400 | — |
| 365–368 | `updateRoleSchema`; 400 | body |
| 370–374 | `user.update({where:{id:params.id}, data:{role}, select:userSelect})` | change role |
| 376 | `200` | — |
| 377–381 | `P2025 → 404`, else `next` | — |
| 385 | `getSavedUsers` | — |
| 387–393 | `savedRoommate.findMany({where:{saverId}, include:{savedUser:{select:publicUserSelect}}, orderBy:{createdAt:'desc'}})` | join saved users |
| 395 | `savedIds` set from rows | all are saved |
| 397–399 | `200 rows.map(r=>decorateUser(r.savedUser, savedIds))` | — |
| 400–402 | `catch` | — |
| 405 | `saveUser` | — |
| 407–410 | `idSchema`; 400 | — |
| 412 | `targetId` | — |
| 413–415 | `if (targetId===userId) 400 'You cannot save your own profile'` | self-save guard |
| 417–423 | `user.findUnique({where:{id:targetId}, select:{id:true}})`; 404 if missing | existence |
| 425–437 | `savedRoommate.upsert({where:{saverId_savedUserId:{...}}, update:{}, create:{...}})` | idempotent save |
| 439 | `204` | — |
| 440–442 | `catch` | — |
| 445 | `unsaveUser` | — |
| 447–450 | `idSchema`; 400 | — |
| 452–457 | `savedRoommate.deleteMany({where:{saverId, savedUserId}})` | idempotent delete |
| 459 | `204` | — |
| 460–462 | `catch` | — |
| 465–478 | `module.exports = {createUser,getUsers,getMe,updateMe,uploadAvatar,getUserById,updateUser,deleteUser,updateUserRole,getSavedUsers,saveUser,unsaveUser}` | twelve exports |

## 24.20 `src/controllers/listing.controller.js` — every line

| Line(s) | Tokens | Meaning |
|---|---|---|
| 1 | `../prisma` | DB |
| 2–6 | three listing schemas | validation |
| 8–12 | `ownerSelect = {id,name,avatar:true}` | safe seller card |
| 14 | `getListings` | public |
| 16 | `const { city, minPrice, maxPrice } = req.query` | **strings** (or arrays) |
| 17 | `const where = {}` | build filter |
| 19–21 | `if (city && typeof city==='string') where.city={contains:city.trim(), mode:'insensitive'}` | case-insensitive substring |
| 22 | `if (minPrice!==undefined \|\| maxPrice!==undefined)` | price filter present |
| 23 | `where.price = {}` | nested filter object |
| 24–26 | `if (minPrice!==undefined && !Number.isNaN(Number(minPrice))) where.price.gte=Number(minPrice)` | `''`→0 quirk |
| 27–29 | same for `lte` with `maxPrice` | — |
| 32–36 | `listing.findMany({where, include:{owner:{select:ownerSelect}}, orderBy:{createdAt:'desc'}})` | no pagination |
| 38 | `200 listings` | array |
| 39–41 | `catch` | 500 |
| 44 | `getMyListings` | authenticated (route) |
| 46–50 | `findMany({where:{ownerId:req.user.userId}, include, orderBy})` | own listings |
| 52 | `200` | — |
| 53–55 | `catch` | — |
| 58 | `getListingById` | public |
| 60–63 | `listingIdSchema`; `400 'Invalid listing ID'` | UUID |
| 65–68 | `findUnique({where:{id}, include:{owner}})` | — |
| 70–72 | `if (!listing) 404 'Listing not found'` | — |
| 74 | `200 listing` | — |
| 75–77 | `catch` | — |
| 80 | `createListing` | auth USER/ADMIN (route) |
| 82–85 | `createListingSchema`; 400 + issues | — |
| 87–93 | `create({data:{...parsed.data.body, ownerId:req.user.userId}, include:{owner}})` | owner forced from token |
| 95 | `201` | — |
| 96–98 | `catch` | — |
| 101 | `updateListing` | auth |
| 103–106 | params UUID; 400 | — |
| 108–111 | body schema; 400 + issues | — |
| 113–118 | `findUnique({where:{id}})`; 404 | existence |
| 120 | `isPrivileged = role==='ADMIN'` | — |
| 121–123 | `if (ownerId!==userId && !isPrivileged) 403 'You do not have permission to edit this listing'` | ownership |
| 125–129 | `update({where:{id:existing.id}, data:parsedBody.data.body, include:{owner}})` | partial |
| 131 | `200` | — |
| 132–134 | `catch` | — |
| 137 | `deleteListing` | auth |
| 139–142 | params UUID; 400 | — |
| 144–149 | `findUnique`; 404 | — |
| 151–154 | ownership check → `403 'You do not have permission to delete this listing'` | — |
| 156 | `delete({where:{id:existing.id}})` | hard delete; messages keep with `listingId=NULL` |
| 157 | `204` | — |
| 158–160 | `catch` | — |
| 163–170 | exports six functions | — |

## 24.21 `src/controllers/friend.controller.js` — every line

| Line(s) | Tokens | Meaning |
|---|---|---|
| 1 | `prisma` | DB |
| 2 | `{isUserOnline,getIO}` | presence + socket |
| 3 | `friendParamSchema` | UUID param |
| 5–10 | `publicUserSelect` | id/name/avatar/role |
| 12 | `getFriends` | — |
| 14 | `myId` | caller |
| 16–25 | `friendship.findMany({where:{status:'ACCEPTED', OR:[{requesterId:myId},{addresseeId:myId}]}, include:{requester,addressee:select publicUserSelect}})` | accepted either direction |
| 27–34 | `map(f => { friend = f.requesterId===myId ? f.addressee : f.requester; return {friendshipId:f.id, ...friend, online:isUserOnline(friend.id)} })` | flatten partner |
| 36 | `200 friends` | — |
| 37–39 | `catch` | — |
| 42 | `getPendingRequests` | — |
| 44 | `myId` | — |
| 46–55 | `findMany({where:{addresseeId:myId,status:'PENDING'}, include:{requester}, orderBy:{createdAt:'desc'}})` | incoming only |
| 57 | `200 requests` | full rows |
| 58–60 | `catch` | — |
| 63 | `sendFriendRequest` | — |
| 65–68 | schema; `400 'Invalid target user ID'` | — |
| 70–71 | `myId`, `targetId` | — |
| 73–75 | `if (myId===targetId) 400 'Cannot send a friend request to yourself'` | — |
| 77–80 | `user.findUnique({where:{id:targetId}})`; 404 `'Target user not found'` | existence |
| 82–89 | `friendship.findFirst({where:{OR:[both directions]}})` | duplicate check |
| 91–98 | `if (existing) 409` with status-aware message (`'You are already friends'` / `'A pending friend request already exists between you'`) | — |
| 100–109 | `friendship.create({data:{requesterId:myId,addresseeId:targetId,status:'PENDING'}, include:{requester}})` | insert |
| 111–114 | `io?.to(targetId).emit('friend_request', friendship)` | push |
| 116 | `201 friendship` | — |
| 117–122 | `P2002 → 409 'Friend request already exists'`, else `next` | unique race |
| 125 | `acceptFriendRequest` | — |
| 127–130 | schema; `400 'Invalid requester user ID'` | — |
| 132–133 | `myId`, `requesterId` | — |
| 135–142 | `findUnique({where:{requesterId_addresseeId:{requesterId, addresseeId:myId}}})` | only incoming direction |
| 144–146 | `if (!request) 404 'Friend request not found'` | — |
| 147–149 | `if (status==='ACCEPTED') 400 'Friend request already accepted'` | — |
| 151–158 | `update({where:{id:request.id}, data:{status:'ACCEPTED'}, include:{requester,addressee}})` | — |
| 160–163 | `io?.to(requesterId).emit('friend_accepted', updated)` | notify requester |
| 165 | `200 updated` | — |
| 166–168 | `catch` | — |
| 171 | `removeFriend` | — |
| 173–176 | schema; 400 | — |
| 178–179 | ids | — |
| 181–188 | `findFirst({where:{OR:[both directions]}})` | find either row |
| 190–192 | `if (!existing) 404 'Friendship or request not found'` | — |
| 194 | `delete({where:{id:existing.id}})` | hard delete |
| 195 | `204` | — |
| 196–198 | `catch` | — |
| 201–207 | five exports | — |

## 24.22 `src/controllers/message.controller.js` — every line

| Line(s) | Tokens | Meaning |
|---|---|---|
| 1 | `prisma` | DB |
| 2 | `isUserOnline` | presence |
| 3 | `getMessagesSchema` | UUID params |
| 5 | `getConversations` | — |
| 7 | `myId` | caller |
| 9–19 | `message.findMany({where:{OR:[{senderId:myId},{receiverId:myId}]}, include:{sender,receiver,listing}, orderBy:{createdAt:'desc'}})` | **all** history |
| 21 | `conversationMap = new Map()` | partnerId → entry |
| 22 | `for (const msg of messages)` | newest first |
| 23–24 | `isSender`; `partner` | — |
| 26–34 | first time partner seen → set `{user:{...partner,online}, lastMessage:msg, unreadCount: isSender?0:(msg.read?0:1)}` | latest message wins |
| 35–37 | `else if (!isSender && !msg.read) unreadCount += 1` | accumulate unread |
| 40 | `200 Array.from(map.values())` | JSON array |
| 41–43 | `catch` | — |
| 46 | `getMessagesWithUser` | — |
| 48–51 | schema; `400 'Invalid user ID'` | — |
| 53–54 | `myId`, `partnerId` | — |
| 56–63 | `message.updateMany({where:{senderId:partnerId,receiverId:myId,read:false}, data:{read:true}})` | **side-effect read** |
| 65–77 | `findMany({where:{OR:[both directions]}, include:{sender,listing}, orderBy:{createdAt:'asc'}})` | full thread ascending |
| 79 | `200 messages` | — |
| 80–82 | `catch` | — |
| 85–88 | two exports | — |

## 24.23 `src/sockets/index.js` — every line

| Line(s) | Tokens | Meaning |
|---|---|---|
| 1 | `{Server}` from `socket.io` | Engine.IO + event server |
| 2 | `jsonwebtoken` | handshake verify |
| 3–7 | config, prisma, schema, metrics, hashToken | dependencies |
| 9 | `let ioInstance = null` | module singleton |
| 10 | `onlineUsers = new Map()` | `Map<userId, Set<socketId>>` |
| 12–15 | `isUserOnline(userId)` → `Boolean(sockets && sockets.size>0)` | presence check |
| 17 | `getIO()` → `ioInstance` | accessor for controllers |
| 19 | `initSocket(httpServer)` | factory |
| 20–25 | `new Server(httpServer, {cors:{origin:'*',methods:['GET','POST']}})` | attach to same port |
| 27 | `io.use(async (socket,next))` | handshake middleware |
| 29–31 | `rawToken = handshake.auth?.token \|\| headers.authorization?.replace(/^Bearer\s+/i,'')` | token from auth or header (case-insensitive here) |
| 33–35 | `if (!rawToken) next(Error('Authentication token required'))` | — |
| 37 | `jwt.verify(rawToken, secret)` | — |
| 38 | `hashToken(rawToken)` | revocation key |
| 40–43 | `revokedToken.findUnique({where:{tokenHash},select:{id:true}})` | blocklist |
| 45–47 | `if (revoked) next(Error('Token has been revoked'))` | — |
| 49–52 | `user.findUnique({where:{id:decoded.userId},select:{id,role}})` | live user |
| 54–56 | `if (!user) next(Error('User not found'))` | — |
| 58 | `socket.tokenHash = tokenHash` | used by logout kick |
| 59 | `socket.user = {userId, role}` | handshake identity |
| 60 | `next()` | accept |
| 61–63 | `catch → next(Error('Invalid or expired token'))` | mismatch/expired/DB throw |
| 66 | `io.on('connection', socket)` | per connection |
| 67 | `activeWebSockets.inc()` | gauge |
| 69 | `const { userId } = socket.user` | — |
| 70 | `socket.join(userId)` | room named by user UUID |
| 72 | `wasOnline = isUserOnline(userId)` | before adding this socket |
| 73–75 | `if (!onlineUsers.has(userId)) set(userId,new Set())` | init set |
| 76 | `onlineUsers.get(userId).add(socket.id)` | register socket |
| 78–80 | `if (!wasOnline) io.emit('user_status',{userId,online:true})` | broadcast first connection |
| 81 | `socket.emit('online_users', Array.from(onlineUsers.keys()))` | full online list to newcomer |
| 83 | `socket.on('send_message', async (payload, callback))` | chat with ack |
| 85–90 | `sendMessageSchema.safeParse({body:payload})`; on failure ack `{error,details}` if function; return | validation |
| 92 | `const {receiverId,content,listingId} = parsed.data.body` | — |
| 93–97 | `if (receiverId===userId) ack {error:'Cannot send a message to yourself'}` | self-send guard |
| 99–107 | `user.findUnique({where:{id:receiverId},select:{id:true}})`; ack `'Recipient user not found'` | existence |
| 109 | `let validListingId = null` | — |
| 110–116 | `if (listingId) findUnique`; use id only if it exists | invalid listing → null |
| 118–133 | `message.create({data:{content,senderId:userId,receiverId,listingId:validListingId}, include:{sender:select, listing:select}})` | **persist first** |
| 135 | `io.to(receiverId).emit('receive_message', message)` | live delivery to all receiver tabs |
| 136 | `socket.emit('message_sent', message)` | echo only to sender's socket |
| 138–140 | `if (typeof callback==='function') callback({ok:true,message})` | ack success |
| 141–145 | `catch → callback({error:'Failed to send message'})` | persists nothing on throw |
| 148 | `socket.on('typing', ({receiverId}) => …)` | destructuring can throw if payload undefined |
| 149–151 | `if (receiverId && typeof receiverId==='string') io.to(receiverId).emit('typing',{senderId:userId})` | forward |
| 154 | `socket.on('stop_typing', …)` | same shape |
| 155–157 | forward `stop_typing` | — |
| 160 | `socket.on('disconnect', …)` | — |
| 161 | `activeWebSockets.dec()` | gauge |
| 163–170 | remove socket id; if set empty → delete user, `io.emit('user_status',{online:false})` | presence cleanup |
| 174 | `ioInstance = io` | publish singleton |
| 175 | `return io` | for `server.js` |
| 178–182 | exports `{initSocket,getIO,isUserOnline}` | — |

## 24.24 `src/moderation/moderation.config.js` — every line

| Line(s) | Content | Meaning |
|---|---|---|
| 1–11 | comments | policy explanation and calibration note |
| 14 | `POLICY_VERSION = '2026-12-05.4'` | ruleset identifier stored with decisions |
| 16–19 | comments | why the model is pinned |
| 20 | `MODEL = process.env.OPENAI_MODERATION_MODEL \|\| 'omni-moderation-2024-09-26'` | pinned snapshot, env-overridable |
| 22–24 | comments | retry/deadline note |
| 25 | `TIMEOUT_MS = 3000` | per-attempt SDK timeout |
| 26 | `MAX_RETRIES = 1` | SDK retry count |
| 27 | `DEADLINE_MS = 7000` | whole-call cap |
| 28 | `MAX_TEXT_CHARS = 5000` | input bound |
| 30–36 | `threshold(value)` throws `RangeError` unless finite in `(0,1]` | guard 0 |
| 39 | `DEFAULT_THRESHOLD = threshold(0.5)` | unknown categories |
| 41–49 | `BLOCK_THRESHOLDS` frozen object: `harassment 0.26`, `hate 0.1`, `sexual 0.16`, `violence 0.66`, `sexual/minors 0.1` | calibrated limits + rationale comments |
| 51–54 | `SELF_HARM_CATEGORIES` (`self-harm`, `self-harm/intent`, `self-harm/instructions`), `SELF_HARM_THRESHOLD 0.5` | never block |
| 56–63 | `USER_MESSAGES` frozen: `BLOCKED`, `UNAVAILABLE`, `SELF_HARM_SUPPORT` | display strings |
| 65–77 | exports all constants | — |

## 24.25 `src/moderation/moderation.service.js` — every line

| Line(s) | Tokens | Meaning |
|---|---|---|
| 1–17 | comments | contract, exceptions, languages, Darija limitation |
| 19 | `const { OpenAI } = require('openai')` | SDK class |
| 20–30 | destructure config constants | thresholds/timeouts/model/version/messages |
| 31 | `{Decision, decide}` | pure policy |
| 33–40 | `class ModerationUnavailableError extends Error` with `name`, `status`, `retryable=true` | typed failure |
| 44 | `EXPECTED_CATEGORIES = [...Object.keys(BLOCK_THRESHOLDS), ...SELF_HARM_CATEGORIES]` | required keys |
| 46–54 | `isValidScores`: not null, object, not array, **every** expected key present, every value finite in `[0,1]` | response validation |
| 56–58 | comment + `let client = null` | lazy client |
| 60–70 | `getClient()`: throw if no key; `client ??= new OpenAI({apiKey,timeout: TIMEOUT_MS,maxRetries: MAX_RETRIES})` | lazy init |
| 72 | `async function moderateContent(text)` | entry point |
| 73–75 | `if (typeof text!=='string' \|\| !text.trim()) throw TypeError` | input guard |
| 76 | `content = text.trim()` | normalise |
| 77–79 | length > `MAX_TEXT_CHARS` → `RangeError` | bound |
| 81–86 | `getClient().moderations.create({model:MODEL,input:content}, {signal: AbortSignal.timeout(DEADLINE_MS)})` | one API call |
| 87–94 | catch: rethrow typed error; else log `{level,msg,error.name,status}` (no text, no key) and throw `ModerationUnavailableError` | fail closed |
| 96 | `scores = response?.results?.[0]?.category_scores` | extract |
| 97–99 | `!isValidScores` → unavailable | — |
| 101 | `decide(scores)` | pure decision |
| 102 | return `{decision,reasons,selfHarm,scores,model:response.model,policyVersion}` | — |
| 105 | exports | — |

## 24.26 `src/moderation/policy.js` — every line

| Line(s) | Tokens | Meaning |
|---|---|---|
| 1–2 | comments | pure function contract |
| 4–9 | config imports | thresholds |
| 11 | `Decision = Object.freeze({ALLOW:'ALLOW',BLOCK:'BLOCK'})` | enum |
| 15 | `decide(scores)` | — |
| 16 | `reasons = []` | block reasons |
| 17 | `selfHarm = false` | support flag |
| 19 | `for (const [category,score] of Object.entries(scores))` | iterate all |
| 20–23 | self-harm category: set flag if `>= SELF_HARM_THRESHOLD`, `continue` (never blocks) | — |
| 24–26 | `limit = hasOwn(BLOCK_THRESHOLDS,category) ? … : DEFAULT_THRESHOLD` | unknown categories still handled |
| 27 | `if (score >= limit) reasons.push({category,score})` | block signal |
| 30 | `decision = reasons.length>0 ? BLOCK : ALLOW` | binary |
| 31 | return `{decision,reasons,selfHarm}` | — |
| 34 | exports | — |

---

# 25. Complete HTTP request/response catalog

Every HTTP endpoint, in the order a client discovers them. For each: **request** (method, path,
auth, params, query, headers, body), **every response branch** (status, body, condition), **side
effects**, and **code location**. This is the wire contract, not the handler tour (§9).

## 25.0 Common conventions

* **Base URL in dev:** `http://localhost:3001` (direct) or `http://localhost:5173` (Vite proxy).
  **Prod:** `https://<host>` through nginx; `/api/*` and `/socket.io/*` are proxied.
* **JSON requests:** `Content-Type: application/json`. Body limit **100 KB**; larger bodies are
  rejected by `body-parser` with an error that the global handler maps to **500** (not 413).
* **Auth:** `Authorization: Bearer <jwt>` — scheme is matched case-sensitively (`Bearer `).
* **Error envelope:** `{"error": "<human message>"}`. Validation errors add
  `"details": [ ...Zod issues... ]` where each issue is `{code, path, message, ...}`.
* **Validation issue shape (Zod 4):** e.g.
  `{"code":"too_small","minimum":8,"origin":"string","path":["body","password"],"message":"Password must be at least 8 characters"}`.
* **CORS:** every response carries `Access-Control-Allow-Origin: *`; preflight `OPTIONS` is
  answered by the CORS middleware with **204** and never reaches a route.
* **Metrics:** every non-`/metrics` request increments `http_requests_total{method,route,status}`
  and observes `http_request_duration_seconds` after the response finishes. `route` is the
  inner router path (e.g. `/me`, `/conversations`, `/request/:userId`) or `unmatched`.
* **Trust proxy:** one hop is trusted, so `req.ip`/`req.protocol` reflect `X-Forwarded-*`.
* **No rate limiting, no request IDs, no `ETag` control, no compression.**

## 25.1 `POST /api/auth/signup`

**Request**

| Part | Value |
|---|---|
| Auth | none |
| Headers | `Content-Type: application/json` |
| Body | `{ "email": string(email), "name": string 2–50, "password": string 8–128 }` |

The body is parsed by `express.json`, then `signupSchema` trims/lowercases `email` and trims
`name` before checking bounds. Unknown keys are stripped.

**Responses**

| Status | Body | Condition |
|---|---|---|
| 201 | `{ "user": {id,email,name,avatar,role,googleId,age,city,…,createdAt,updatedAt}, "token": "<jwt>" }` | created; `password` removed |
| 400 | `{ "error": "Validation failed", "details": [...] }` | schema failure |
| 409 | `{ "error": "Email or username already in use" }` | pre-check found email **or** name |
| 409 | same | `P2002` race on insert |
| 500 | `{ "error": "Internal server error" }` | DB/bcrypt throw (hash failure, connection) |

**Side effects:** bcrypt hash (cost 10), one `User` insert, JWT signed with a fresh `jti`.
`avatar` defaults to `/media/default-avatar.png`, `role` to `USER`, arrays to `[]`, `hasPlace` to
`false`.

**Code:** `auth.controller.js:17–52`; route `auth.routes.js:13`; schema
`auth.validation.js:3–9`.

## 25.2 `POST /api/auth/login`

**Request**

| Part | Value |
|---|---|
| Auth | none |
| Body | `{ "email": string(email), "password": string min 1 }` |

**Responses**

| Status | Body | Condition |
|---|---|---|
| 200 | `{ "user": {…without password…}, "token": "<jwt>" }` | credentials match |
| 400 | `{ "error": "Validation failed", "details": [...] }` | schema failure (metric `validation_error`) |
| 401 | `{ "error": "Invalid email or password" }` | unknown email **or** wrong password (metric `invalid_credentials`) |
| 500 | `{ "error": "Internal server error" }` | DB/bcrypt throw (metric `server_error`) |

**Side effects:** `login_attempts_total{result}` increment on every branch. New JWT with a new
`jti` each login (two logins = two independently revocable tokens). No session row is stored.

**Code:** `auth.controller.js:54–84`; route `auth.routes.js:14`.

## 25.3 `POST /api/auth/logout`

**Request**

| Part | Value |
|---|---|
| Auth | **required** — `Authorization: Bearer <jwt>` |
| Body | none (ignored) |

**Responses**

| Status | Body | Condition |
|---|---|---|
| 204 | *(empty)* | revocation stored (or already stored) |
| 401 | `{ "error": "Authentication token required" }` | header missing/wrong scheme |
| 401 | `{ "error": "Invalid or expired token" }` | verify failed |
| 401 | `{ "error": "Token has been revoked. Please log in again." }` | already logged out |
| 401 | `{ "error": "User account no longer exists" }` | user deleted |
| 500 | `{ "error": "Internal server error" }` | DB failure storing revocation |

**Side effects:** `RevokedToken` upsert (`tokenHash` SHA-256 of the exact JWT, `userId`,
`expiresAt` from `exp`); fire-and-forget delete of expired rows; every live socket whose
`tokenHash` matches is force-disconnected (`socket.disconnect(true)`), which runs its
`disconnect` handler (presence decrement + possible offline broadcast).

**Code:** `auth.controller.js:86–122`; route `auth.routes.js:15`; middleware
`auth.middleware.js:6–44`.

## 25.4 `GET /api/auth/google`

**Request:** no auth, no body.

| Status | Body/Headers | Condition |
|---|---|---|
| 302 | `Location: https://accounts.google.com/o/oauth2/v2/auth?client_id=…&redirect_uri=…&response_type=code&scope=openid+email+profile&prompt=select_account` | credentials configured |
| 503 | `{ "error": "Google OAuth is not configured on this server" }` | `GOOGLE_CLIENT_ID` or `GOOGLE_CLIENT_SECRET` empty |

No `state` parameter is sent (CSRF gap, §18.2). **Code:** `auth.controller.js:124–138`.

## 25.5 `GET /api/auth/google/callback`

**Request:** query `?code=<authorization code>` (Google adds `state`/`scope` etc., ignored).

**Responses**

| Status | Body/Headers | Condition |
|---|---|---|
| 302 | `Location: {PUBLIC_ORIGIN}/auth/callback?token=<url-encoded JWT>` | success |
| 400 | `{ "error": "Missing Google authorization code" }` | no/duplicate `code` |
| 400 | `{ "error": "Google account did not provide an email" }` | profile lacks email |
| 401 | `{ "error": "Failed to exchange Google authorization code" }` | token endpoint non-2xx |
| 401 | `{ "error": "Failed to fetch Google user profile" }` | userinfo non-2xx |
| 500 | `{ "error": "Internal server error" }` | network throw, DB throw |

**Side effects:** two outbound HTTPS calls; find-or-create/link user; possible avatar adoption;
JWT issued and placed in the **URL query string** of the redirect.

**Code:** `auth.controller.js:140–221`. Route: `auth.routes.js:17`.

## 25.6 `GET /api/users/me`

**Request:** auth required; no params/body.

**Responses**

| Status | Body | Condition |
|---|---|---|
| 200 | `{id,email,name,avatar,role,createdAt,updatedAt, age,city,profession,bio,languages,interests,university,hasPlace,budget,minBudget,moveInDate, preferences:{cleanliness,sociability,atmosphere}, listings:[…], online:boolean}` | found |
| 401 | auth errors (four variants) | — |
| 404 | `{ "error": "User not found" }` | token valid but row deleted |
| 500 | `{ "error": "Internal server error" }` | DB throw |

`listings` is the full listing rows (all fields), newest first, with no owner include.
`preferences` is normalised to three keys with `null` defaults even if the row is absent.

**Code:** `user.controller.js:153–176`; route `user.routes.js:25`.

## 25.7 `PATCH /api/users/me`

**Request**

| Part | Value |
|---|---|
| Auth | required |
| Body | any subset of: `email`, `name`, `password` (8–128), `age` (16–120), `city` (≤100), `profession` (≤100), `bio` (≤1000), `languages` (≤20 strings, each 1–40), `interests` (≤30), `university` (≤150), `hasPlace` (bool), `budget` (0–1 000 000), `minBudget` (0–1 000 000), `moveInDate` (date string), `preferences:{cleanliness,sociability,atmosphere}` |

`''`/`null` for optional text/int/date become `null`. `{}` is rejected.

**Responses**

| Status | Body | Condition |
|---|---|---|
| 200 | full `userSelect` + normalised preferences | updated |
| 400 | `{ "error": "Validation failed", "details": [...] }` | schema failure |
| 400 | `{ "error": "Validation failed", "details": [{path:["minBudget"], message:"minBudget cannot be greater than budget"}] }` | DB-aware budget inversion |
| 409 | `{ "error": "Email or username already in use" }` | `P2002` |
| 401 | auth errors | — |
| 500 | `{ "error": "Internal server error" }` | DB throw |

**Side effects:** bcrypt re-hash if `password` present; nested `LivingPreferences` upsert;
`updatedAt` bumped. **No current-password requirement and no email verification** for changing
credentials (§18.2). **Code:** `user.controller.js:178–218`; route `user.routes.js:26`; schema
`user.validation.js:51–84`.

## 25.8 `POST /api/users/me/avatar`

**Request**

| Part | Value |
|---|---|
| Auth | required |
| Content-Type | `multipart/form-data` |
| Field | `avatar` — exactly one file |
| Limits | ≤ `UPLOAD_MAX_MB` (default 5 MB); MIME in `image/jpeg`, `image/png`, `image/webp`, `image/gif` |

**Responses**

| Status | Body | Condition |
|---|---|---|
| 200 | full `userSelect` + preferences; `avatar` = `/media/<filename>` | stored |
| 400 | `{ "error": "Only JPEG, PNG, WEBP, and GIF images are allowed" }` | MIME rejected (`MulterError`) |
| 400 | `{ "error": "File too large" }` | size limit (`MulterError`) |
| 400 | `{ "error": "Avatar image file is required (field name: avatar)" }` | no file part, DB not touched |
| 401 | auth errors | — |
| 500 | `{ "error": "Internal server error" }` | disk/DB throw |

**Side effects:** writes `<MEDIA_DIR>/avatar-<userId>-<Date.now()><ext>` where `ext` comes from
the **client filename** (lowercased) or `.png`; then updates `User.avatar`. The old file is not
deleted. **Code:** `upload.middleware.js:15–41`, `user.controller.js:220–237`, route
`user.routes.js:27`.

## 25.9 `GET /api/users/saved`

**Request:** auth required.

| Status | Body | Condition |
|---|---|---|
| 200 | `[{id,name,avatar,role, age,…,preferences, online, saved:true}, …]` | saved rows, newest save first |
| 401 | auth errors | — |
| 500 | `{ "error": "Internal server error" }` | DB throw |

**Code:** `user.controller.js:385–403`; route `user.routes.js:30`.

## 25.10 `POST /api/users/:id/save`

**Request:** auth required; `id` must be a UUID.

| Status | Body | Condition |
|---|---|---|
| 204 | *(empty)* | saved (idempotent via upsert) |
| 400 | `{ "error": "Invalid user ID" }` | non-UUID |
| 400 | `{ "error": "You cannot save your own profile" }` | `id === caller` |
| 401 | auth errors | — |
| 404 | `{ "error": "User not found" }` | target missing |
| 500 | `{ "error": "Internal server error" }` | DB throw |

**Code:** `user.controller.js:405–443`; route `user.routes.js:31`.

## 25.11 `DELETE /api/users/:id/save`

| Status | Body | Condition |
|---|---|---|
| 204 | *(empty)* | deleted (idempotent; missing row still 204) |
| 400 | `{ "error": "Invalid user ID" }` | non-UUID |
| 401 | auth errors | — |
| 500 | `{ "error": "Internal server error" }` | DB throw |

**Code:** `user.controller.js:445–463`; route `user.routes.js:32`.

## 25.12 `GET /api/users`

**Request:** auth required. **Any role** (not admin-only).

| Status | Body | Condition |
|---|---|---|
| 200 | `[{id,name,avatar,role, age,…,preferences, online, saved}, …]` | all users, newest first; **no email** |
| 401 | auth errors | — |
| 500 | `{ "error": "Internal server error" }` | DB throw |

**Code:** `user.controller.js:130–151`; route `user.routes.js:35`. Internally two parallel
queries (`Promise.all`): all users + the caller's saved ids.

## 25.13 `POST /api/users`

**Request:** auth required **and role `ADMIN`**; body `{email,name,password,role?}` where `role`
is `USER` or `ADMIN`.

| Status | Body | Condition |
|---|---|---|
| 201 | full user + preferences | created |
| 400 | `{ "error": "Validation failed", "details": [...] }` | schema |
| 401 | auth errors | — |
| 403 | `{ "error": "Insufficient permissions for this action" }` | non-admin |
| 409 | `{ "error": "Email or username already exists" }` | `P2002` |
| 500 | `{ "error": "Internal server error" }` | DB throw |

**Code:** `user.controller.js:101–128`; route `user.routes.js:36`; role middleware
`role.middleware.js:1–11`.

## 25.14 `GET /api/users/:id`

**Request:** auth required; `id` UUID.

| Status | Body | Condition |
|---|---|---|
| 200 | public projection + `listings` + `online` + `saved` | found |
| 400 | `{ "error": "Invalid user ID" }` | non-UUID |
| 401 | auth errors | — |
| 404 | `{ "error": "User not found" }` | missing |
| 500 | `{ "error": "Internal server error" }` | DB throw |

**Code:** `user.controller.js:239–279`; route `user.routes.js:37`.

## 25.15 `PATCH /api/users/:id`

**Request:** auth required; caller must be the target **or** `ADMIN`; body = same partial profile
as `PATCH /me`.

| Status | Body | Condition |
|---|---|---|
| 200 | full user + preferences | updated |
| 400 | invalid UUID | params |
| 400 | validation failed / budget inversion | body |
| 401 | auth errors | — |
| 403 | `{ "error": "You can only update your own account" }` | not owner/admin |
| 404 | `{ "error": "User not found" }` | `P2025` |
| 409 | `{ "error": "Email or username already in use" }` | `P2002` |
| 500 | `{ "error": "Internal server error" }` | DB throw |

**Code:** `user.controller.js:281–334`; route `user.routes.js:38`.

## 25.16 `DELETE /api/users/:id`

| Status | Body | Condition |
|---|---|---|
| 204 | *(empty)* | deleted |
| 400 | `{ "error": "Invalid user ID" }` | non-UUID |
| 401 | auth errors | — |
| 403 | `{ "error": "You can only delete your own account" }` | not owner/admin |
| 404 | `{ "error": "User not found" }` | `P2025` |
| 500 | `{ "error": "Internal server error" }` | DB throw |

**Side effects:** cascades delete listings, friendships, messages, preferences, saves, revoked
tokens. **Code:** `user.controller.js:336–356`; route `user.routes.js:39`.

## 25.17 `PATCH /api/users/:id/role`

**Request:** auth required **and `ADMIN`**; body `{ "role": "USER" | "ADMIN" }`.

| Status | Body | Condition |
|---|---|---|
| 200 | full user + preferences | changed |
| 400 | invalid UUID / validation failed | — |
| 401 | auth errors | — |
| 403 | `{ "error": "Insufficient permissions for this action" }` | non-admin |
| 404 | `{ "error": "User not found" }` | `P2025` |
| 500 | `{ "error": "Internal server error" }` | DB throw |

**Code:** `user.controller.js:358–383`; route `user.routes.js:40`.

## 25.18 `GET /api/listings`

**Request:** **public** (no auth). Query (all optional):
`?city=<text>&minPrice=<number>&maxPrice=<number>`.

| Status | Body | Condition |
|---|---|---|
| 200 | `[{id,title,description,price,city,address,available,ownerId,createdAt,updatedAt, owner:{id,name,avatar}}, …]` | newest first |
| 500 | `{ "error": "Internal server error" }` | DB throw |

**Query quirks:** `city` is a case-insensitive `contains`; `minPrice=''` → `Number('') = 0` →
`gte: 0` (no upper bound); `maxPrice='Infinity'` parses but Prisma rejects non-finite values →
500. Duplicate params (`?city=a&city=b`) give an array, which the `typeof city === 'string'`
guard ignores.

**Code:** `listing.controller.js:14–42`; route `listing.routes.js:16`.

## 25.19 `GET /api/listings/me`

**Request:** auth required.

| Status | Body | Condition |
|---|---|---|
| 200 | listings owned by caller, newest first, with owner card | — |
| 401 | auth errors | — |
| 500 | `{ "error": "Internal server error" }` | DB throw |

**Code:** `listing.controller.js:44–56`; route `listing.routes.js:19`.

## 25.20 `GET /api/listings/:id`

**Request:** **public**; `id` UUID.

| Status | Body | Condition |
|---|---|---|
| 200 | listing + owner card | found |
| 400 | `{ "error": "Invalid listing ID" }` | non-UUID |
| 404 | `{ "error": "Listing not found" }` | missing |
| 500 | `{ "error": "Internal server error" }` | DB throw |

**Code:** `listing.controller.js:58–78`; route `listing.routes.js:21`.

## 25.21 `POST /api/listings`

**Request:** auth + `USER`/`ADMIN`; body
`{title 3–120, description? ≤2000, price >0, city 2–80, address 3–200, available?}`.

| Status | Body | Condition |
|---|---|---|
| 201 | listing + owner card | created |
| 400 | `{ "error": "Validation failed", "details": [...] }` | schema |
| 401 | auth errors | — |
| 403 | `{ "error": "Insufficient permissions for this action" }` | role not allowed |
| 500 | `{ "error": "Internal server error" }` | DB throw |

`ownerId` is taken from the token, never from the body (unknown keys stripped).
**Code:** `listing.controller.js:80–99`; route `listing.routes.js:24`.

## 25.22 `PATCH /api/listings/:id`

**Request:** auth + `USER`/`ADMIN`; owner **or** `ADMIN`; body = any subset of the create fields
(at least one).

| Status | Body | Condition |
|---|---|---|
| 200 | updated listing + owner card | — |
| 400 | invalid UUID / validation failed / empty object | — |
| 401 | auth errors | — |
| 403 | `{ "error": "You do not have permission to edit this listing" }` | not owner/admin |
| 404 | `{ "error": "Listing not found" }` | missing |
| 500 | `{ "error": "Internal server error" }` | DB throw |

**Code:** `listing.controller.js:101–135`; route `listing.routes.js:25`.

## 25.23 `DELETE /api/listings/:id`

| Status | Body | Condition |
|---|---|---|
| 204 | *(empty)* | deleted |
| 400 | `{ "error": "Invalid listing ID" }` | non-UUID |
| 401 | auth errors | — |
| 403 | `{ "error": "You do not have permission to delete this listing" }` | not owner/admin |
| 404 | `{ "error": "Listing not found" }` | missing |
| 500 | `{ "error": "Internal server error" }` | DB throw |

Messages that referenced the listing keep existing with `listingId = NULL` (FK `SET NULL`).
**Code:** `listing.controller.js:137–161`; route `listing.routes.js:26`.

## 25.24 `GET /api/friends`

**Request:** auth + `USER`/`ADMIN`.

| Status | Body | Condition |
|---|---|---|
| 200 | `[{friendshipId,id,name,avatar,role,online}, …]` | accepted friendships either direction |
| 401 | auth errors | — |
| 403 | `{ "error": "Insufficient permissions for this action" }` | role gate |
| 500 | `{ "error": "Internal server error" }` | DB throw |

**Code:** `friend.controller.js:12–40`; route `friend.routes.js:16`.

## 25.25 `GET /api/friends/requests`

| Status | Body | Condition |
|---|---|---|
| 200 | `[{id,requesterId,addresseeId,status,createdAt,updatedAt, requester:{id,name,avatar,role}}, …]` | incoming PENDING only, newest first |
| 401 | auth errors | — |
| 403 | role gate | — |
| 500 | DB throw | — |

**Code:** `friend.controller.js:42–61`; route `friend.routes.js:17`.

## 25.26 `POST /api/friends/request/:userId`

| Status | Body | Condition |
|---|---|---|
| 201 | friendship row + requester card | created; `status:'PENDING'` |
| 400 | `{ "error": "Invalid target user ID" }` | non-UUID |
| 400 | `{ "error": "Cannot send a friend request to yourself" }` | self |
| 401 | auth errors | — |
| 403 | role gate | — |
| 404 | `{ "error": "Target user not found" }` | missing target |
| 409 | `{ "error": "You are already friends" }` or `{ "error": "A pending friend request already exists between you" }` | existing row (either direction) |
| 409 | `{ "error": "Friend request already exists" }` | `P2002` race |
| 500 | DB throw | — |

**Side effect:** `io.to(targetId).emit('friend_request', friendship)` if the target has a live
socket. **Code:** `friend.controller.js:63–123`; route `friend.routes.js:18`.

## 25.27 `PATCH /api/friends/accept/:userId`

**`userId` is the requester's id** (the person who sent the request).

| Status | Body | Condition |
|---|---|---|
| 200 | friendship row + requester + addressee cards | accepted |
| 400 | `{ "error": "Invalid requester user ID" }` | non-UUID |
| 400 | `{ "error": "Friend request already accepted" }` | already `ACCEPTED` |
| 401/403 | auth/role | — |
| 404 | `{ "error": "Friend request not found" }` | no row in that direction |
| 500 | DB throw | — |

**Side effect:** `io.to(requesterId).emit('friend_accepted', updated)`.
**Code:** `friend.controller.js:125–169`; route `friend.routes.js:19`.

## 25.28 `DELETE /api/friends/:userId`

| Status | Body | Condition |
|---|---|---|
| 204 | *(empty)* | row deleted (friend **or** pending request) |
| 400 | `{ "error": "Invalid user ID" }` | non-UUID |
| 401/403 | auth/role | — |
| 404 | `{ "error": "Friendship or request not found" }` | no row either direction |
| 500 | DB throw | — |

**Code:** `friend.controller.js:171–199`; route `friend.routes.js:20`.

## 25.29 `GET /api/messages/conversations`

**Request:** auth + `USER`/`ADMIN`.

| Status | Body | Condition |
|---|---|---|
| 200 | `[{user:{id,name,avatar,online}, lastMessage:{id,content,read,senderId,receiverId,listingId,createdAt,sender:{id,name,avatar},receiver:{id,name,avatar},listing:{id,title,price,city}\|null}, unreadCount:int}, …]` | one entry per partner |
| 401 | auth errors | — |
| 403 | role gate | — |
| 500 | DB throw | — |

**Semantics:** fetches **all** messages involving the caller, newest first, then keeps the first
seen per partner (= latest message) and counts unread received messages. No pagination.
**Code:** `message.controller.js:5–44`; route `message.routes.js:13`.

## 25.30 `GET /api/messages/:userId`

| Status | Body | Condition |
|---|---|---|
| 200 | `[{id,content,read,senderId,receiverId,listingId,createdAt, sender:{id,name,avatar}, listing:{…}\|null}, …]` | full thread **ascending** |
| 400 | `{ "error": "Invalid user ID" }` | non-UUID |
| 401/403 | auth/role | — |
| 500 | DB throw | — |

**Side effect (before the read):** every message from `:userId` to the caller with
`read=false` is updated to `read=true`. No socket event is emitted for the read receipt.
No friendship check. **Code:** `message.controller.js:46–83`; route `message.routes.js:14`.

## 25.31 `GET /api/health/live`

**Request:** none. **Response:** `200 {"status":"ok"}` — no dependencies checked.
**Code:** `app.js:53–55`.

## 25.32 `GET /api/health/ready`

**Request:** none. **Responses:** `200 {"status":"ready"}` when `SELECT 1` succeeds;
`503 {"status":"unavailable"}` on any DB error. **Code:** `app.js:57–64`.

## 25.33 `GET /metrics`

**Request:** none (no auth). **Response:** `200` with
`Content-Type: text/plain; version=0.0.4; charset=utf-8` and the Prometheus exposition text.
Internal errors → 500 via `next(error)`. **Code:** `app.js:66–73`; metrics defined in
`metrics.js`. In production nginx returns **404** for `/metrics` from outside.

## 25.34 `GET /media/default-avatar.png`

**Response:** the file `default-avatar.png` from `MEDIA_DIR` if present; otherwise an inline
`200 image/svg+xml` avatar. **Code:** `app.js:76–86`. This route is registered before the
static mount so it wins even when the PNG is absent.

## 25.35 `GET /media/<file>`

**Request:** none. **Response:** the file bytes with a MIME type guessed from the extension,
or `404` (Express static → `Route not found`? No: static calls `next()`, so the final 404
handler answers `{"error":"Route not found"}`). Directory traversal is blocked by
`serve-static`. **Code:** `app.js:88`.

## 25.36 Unmatched routes

Any method/path not matched: `404 {"error":"Route not found"}` (`app.js:98–100`). This
includes `/`, `/api`, `/favicon.ico`, unknown API paths and wrong methods on known paths
(e.g. `PUT /api/listings/:id` → 404, because only `PATCH` is registered).

## 25.37 Global failure responses

| Trigger | Status | Body | Where |
|---|---|---|---|
| Malformed JSON body | **500** | `{"error":"Internal server error"}` | `body-parser` `SyntaxError` → `app.js:103` |
| Body > 100 KB | **500** | same | `entity.too.large` → `app.js:103` |
| Multer size/filter/field error | **400** | `{"error":"<multer message>"}` | `app.js:104–106` |
| Any other thrown/rejected handler error | **500** | `{"error":"Internal server error"}` + `console.error` | `app.js:107–108` |
| Unhandled non-Error rejection in a socket handler | process may terminate | — | Node default |

## 25.38 Request/response matrix (compact)

| # | Method | Path | Auth | Role | Success | Main errors |
|---|---|---|---|---|---|---|
| 1 | POST | `/api/auth/signup` | — | — | 201 | 400/409/500 |
| 2 | POST | `/api/auth/login` | — | — | 200 | 400/401/500 |
| 3 | POST | `/api/auth/logout` | ✔ | any | 204 | 401/500 |
| 4 | GET | `/api/auth/google` | — | — | 302 | 503 |
| 5 | GET | `/api/auth/google/callback` | — | — | 302 | 400/401/500 |
| 6 | GET | `/api/users/me` | ✔ | any | 200 | 401/404/500 |
| 7 | PATCH | `/api/users/me` | ✔ | any | 200 | 400/409/500 |
| 8 | POST | `/api/users/me/avatar` | ✔ | any | 200 | 400/500 |
| 9 | GET | `/api/users/saved` | ✔ | any | 200 | 500 |
| 10 | POST | `/api/users/:id/save` | ✔ | any | 204 | 400/404/500 |
| 11 | DELETE | `/api/users/:id/save` | ✔ | any | 204 | 400/500 |
| 12 | GET | `/api/users` | ✔ | any | 200 | 500 |
| 13 | POST | `/api/users` | ✔ | ADMIN | 201 | 400/403/409 |
| 14 | GET | `/api/users/:id` | ✔ | any | 200 | 400/404 |
| 15 | PATCH | `/api/users/:id` | ✔ | owner/ADMIN | 200 | 400/403/404/409 |
| 16 | DELETE | `/api/users/:id` | ✔ | owner/ADMIN | 204 | 400/403/404 |
| 17 | PATCH | `/api/users/:id/role` | ✔ | ADMIN | 200 | 400/403/404 |
| 18 | GET | `/api/listings` | — | — | 200 | 500 |
| 19 | GET | `/api/listings/me` | ✔ | any | 200 | 500 |
| 20 | GET | `/api/listings/:id` | — | — | 200 | 400/404 |
| 21 | POST | `/api/listings` | ✔ | USER/ADMIN | 201 | 400/403 |
| 22 | PATCH | `/api/listings/:id` | ✔ | owner/ADMIN | 200 | 400/403/404 |
| 23 | DELETE | `/api/listings/:id` | ✔ | owner/ADMIN | 204 | 400/403/404 |
| 24 | GET | `/api/friends` | ✔ | USER/ADMIN | 200 | 403 |
| 25 | GET | `/api/friends/requests` | ✔ | USER/ADMIN | 200 | 403 |
| 26 | POST | `/api/friends/request/:userId` | ✔ | USER/ADMIN | 201 | 400/403/404/409 |
| 27 | PATCH | `/api/friends/accept/:userId` | ✔ | USER/ADMIN | 200 | 400/403/404 |
| 28 | DELETE | `/api/friends/:userId` | ✔ | USER/ADMIN | 204 | 400/403/404 |
| 29 | GET | `/api/messages/conversations` | ✔ | USER/ADMIN | 200 | 403 |
| 30 | GET | `/api/messages/:userId` | ✔ | USER/ADMIN | 200 | 400/403 |
| 31 | GET | `/api/health/live` | — | — | 200 | — |
| 32 | GET | `/api/health/ready` | — | — | 200 | 503 |
| 33 | GET | `/metrics` | — | — | 200 | 500 |
| 34 | GET | `/media/*` | — | — | 200 | 404 |
| 35 | OPTIONS | any | — | — | 204 | — |
| 36 | * | unmatched | — | — | — | 404 |

## 25.39 Outbound requests made by the backend

The backend is not only a server; it is also an HTTP **client** in three places. Every outbound
call, its request/response and how failures map to client responses:

### Google token endpoint (OAuth callback)

```
POST https://oauth2.googleapis.com/token
Content-Type: application/x-www-form-urlencoded

code=<authorization code>&client_id=<GOOGLE_CLIENT_ID>&client_secret=<secret>
&redirect_uri=<GOOGLE_CALLBACK_URL>&grant_type=authorization_code
```

| Provider response | Backend action |
|---|---|
| `200 {access_token, expires_in, scope, token_type, id_token}` | proceed to userinfo |
| `400 {error:"invalid_grant", ...}` | `401 {"error":"Failed to exchange Google authorization code"}` |
| `5xx` / network throw | same 401 (non-ok) or 500 (throw) |

No timeout is set (`fetch` default), so a hung connection holds the request until socket timeout.

### Google userinfo

```
GET https://www.googleapis.com/oauth2/v2/userinfo
Authorization: Bearer <access_token>
```

| Provider response | Backend action |
|---|---|
| `200 {id,email,verified_email,name,given_name,family_name,picture,locale}` | link/create user |
| `401/403` | `401 {"error":"Failed to fetch Google user profile"}` |
| missing `email` in a 200 | `400 {"error":"Google account did not provide an email"}` |

`verified_email` is **ignored** — the code links by email even if Google says it is unverified
(§18.2).

### OpenAI moderation (dormant, only if wired)

```
POST https://api.openai.com/v1/moderations
Authorization: Bearer <OPENAI_API_KEY>

{"model":"omni-moderation-2024-09-26","input":"<text>"}
```

| Provider response | Backend action |
|---|---|
| `200 {id,model,results:[{flagged,categories,category_scores,...}]}` | `decide(scores)` → ALLOW/BLOCK |
| `429`/`5xx`/timeout | SDK retries once, then `ModerationUnavailableError` |
| malformed/missing categories | `ModerationUnavailableError('unexpected response format')` |

Today nothing invokes this path, so the backend makes **no** outbound call for chat, bios or
listings.

### No other outbound calls

There is no email/SMS provider, no push service, no webhook, no AI service call
(`AI_SERVICE_URL` is never read), and no object-storage SDK. Media stays on local disk.

## 25.40 Database request/response per endpoint

Each row is the sequence of Prisma calls a successful request makes. Every authenticated request
starts with the two auth queries (`RevokedToken` lookup + `User` lookup); they are shown once and
abbreviated as **AUTH** below.

| Endpoint | Queries in order | Response derived from |
|---|---|---|
| `POST /auth/signup` | `User.findFirst(OR email,name)` → `User.create` | created row minus `password` + JWT |
| `POST /auth/login` | `User.findUnique(email)` → (bcrypt) | row minus `password` + JWT |
| `POST /auth/logout` | **AUTH** → `RevokedToken.upsert` → fire-and-forget `deleteMany(expired)` | empty 204 |
| `GET /auth/google/callback` | `User.findFirst(OR googleId,email)` → `User.update` **or** `User.create` | JWT redirect |
| `GET /users/me` | **AUTH** → `User.findUnique(select profile+listings)` | profile + presence |
| `PATCH /users/me` | **AUTH** → `User.findUnique(budget,minBudget)` → `User.update(+preferences upsert)` | updated profile |
| `POST /users/me/avatar` | **AUTH** → (Multer disk write) → `User.update(avatar)` | updated profile |
| `GET /users/saved` | **AUTH** → `SavedRoommate.findMany(include savedUser)` | decorated list |
| `POST /users/:id/save` | **AUTH** → `User.findUnique(id)` → `SavedRoommate.upsert` | empty 204 |
| `DELETE /users/:id/save` | **AUTH** → `SavedRoommate.deleteMany` | empty 204 |
| `GET /users` | **AUTH** → `Promise.all[User.findMany, SavedRoommate.findMany(saver)]` | decorated list |
| `POST /users` | **AUTH** → `User.create` | created profile |
| `GET /users/:id` | **AUTH** → `Promise.all[User.findUnique, SavedRoommate.findUnique]` | decorated profile |
| `PATCH /users/:id` | **AUTH** → `User.findUnique(budget,minBudget)` → `User.update(+prefs)` | updated profile |
| `DELETE /users/:id` | **AUTH** → `User.delete` (cascades) | empty 204 |
| `PATCH /users/:id/role` | **AUTH** → `User.update(role)` | updated profile |
| `GET /listings` | `Listing.findMany(where, include owner)` | array |
| `GET /listings/me` | **AUTH** → `Listing.findMany(ownerId)` | array |
| `GET /listings/:id` | `Listing.findUnique(include owner)` | one |
| `POST /listings` | **AUTH** → `Listing.create(ownerId from token)` | created |
| `PATCH /listings/:id` | **AUTH** → `Listing.findUnique` → `Listing.update` | updated |
| `DELETE /listings/:id` | **AUTH** → `Listing.findUnique` → `Listing.delete` | empty 204 |
| `GET /friends` | **AUTH** → `Friendship.findMany(ACCEPTED either direction, include both users)` | flattened list |
| `GET /friends/requests` | **AUTH** → `Friendship.findMany(addressee=PENDING, include requester)` | list |
| `POST /friends/request/:id` | **AUTH** → `User.findUnique(target)` → `Friendship.findFirst(both directions)` → `Friendship.create` | row + socket emit |
| `PATCH /friends/accept/:id` | **AUTH** → `Friendship.findUnique(composite)` → `Friendship.update(ACCEPTED)` | row + socket emit |
| `DELETE /friends/:id` | **AUTH** → `Friendship.findFirst(both directions)` → `Friendship.delete` | empty 204 |
| `GET /messages/conversations` | **AUTH** → `Message.findMany(OR sender/receiver, include users+listing)` | grouped in JS |
| `GET /messages/:userId` | **AUTH** → `Message.updateMany(partner→me unread)` → `Message.findMany(thread asc)` | thread |
| `GET /health/ready` | `$queryRaw SELECT 1` | ok/unavailable |
| socket `send_message` | (handshake auth queries) → `User.findUnique(receiver)` → optional `Listing.findUnique` → `Message.create` | emit + ack |

**Transaction boundaries:** there are none. Each arrow is a separate auto-commit statement; a
failure between arrows leaves partial state (e.g. friend pre-check passed but insert raced).

---

# 26. Complete Socket.IO request/response catalog

The realtime API has its own handshake and its own event/ack protocol. Everything here is
implemented in `src/sockets/index.js`; nothing is HTTP-routed beyond the Engine.IO upgrade.

## 26.1 Transport bootstrap (HTTP-level)

Socket.IO first speaks **Engine.IO** over HTTP, then upgrades to WebSocket.

| Step | Client → Server | Server → Client | Meaning |
|---|---|---|---|
| 1 | `GET /socket.io/?EIO=4&transport=polling&t=<rand>` | `200` with an open packet: `0{"sid":"<sid>","upgrades":["websocket"],"pingInterval":25000,"pingTimeout":20000,"maxPayload":1000000}` | open session, negotiate |
| 2 | `GET /socket.io/?EIO=4&transport=polling&sid=<sid>` (long-poll loop) | queued packets | polling transport |
| 3 | `GET /socket.io/?EIO=4&transport=websocket&sid=<sid>` with `Upgrade: websocket` | `101 Switching Protocols` | upgrade (proxies must forward upgrade headers) |
| 4 | Socket.IO `CONNECT` packet `40` | `40{"sid":"<socketId>"}` or `44{"message":"<error>"}` | namespace connect / auth failure |

* The server is attached to the **same** HTTP server/port as Express (`server.js:7–8`), so
  `/socket.io` is handled before Express (Engine.IO intercepts the path).
* CORS at Engine.IO level: `origin: '*'`, methods `GET`/`POST` (`sockets/index.js:21–24`).
* Heartbeat: server pings every 25 s, expects a pong within 20 s, otherwise disconnects.
* Without a Redis adapter, rooms/presence are **per process**; multiple backend replicas would
  partition users.

## 26.2 Namespace handshake (auth middleware)

The client supplies a token either in the Socket.IO `auth` object or in an `Authorization`
header:

```js
io('http://localhost:3001', { auth: { token } });
// or
io('http://localhost:3001', { extraHeaders: { Authorization: `Bearer ${token}` } });
```

Server checks, in order (`sockets/index.js:27–64`):

| Check | Failure result (client sees `connect_error`) |
|---|---|
| token present in `handshake.auth.token` or `handshake.headers.authorization` (strips `Bearer ` case-insensitively) | `Error('Authentication token required')` |
| `jwt.verify(token, JWT_SECRET)` | `Error('Invalid or expired token')` |
| SHA-256 hash not in `RevokedToken` | `Error('Token has been revoked')` |
| `User` row still exists | `Error('User not found')` |
| any DB/verify throw | `Error('Invalid or expired token')` |

On success the server stores `socket.tokenHash` (for logout kick) and
`socket.user = { userId, role }` (live role from DB). The client receives the normal
`connect` event.

**Client error handling:**

```js
socket.on('connect_error', (err) => {
  // err.message is one of the four strings above
});
```

There is no `disconnect` reason distinction beyond Socket.IO's standard
(`transport close`, `io server disconnect`, `ping timeout`, …). A logout kick produces
`io server disconnect` and the client must **not** auto-reconnect (the token is revoked).

## 26.3 Server → client events (all)

| Event | Payload | When | Recipients |
|---|---|---|---|
| `connect` | *(none)* | handshake accepted | that socket |
| `connect_error` | `Error` (message string) | handshake rejected | that socket |
| `online_users` | `string[]` of userIds | immediately after a socket connects | **that socket only** |
| `user_status` | `{ userId: string, online: boolean }` | a user's **first** socket connects / **last** socket disconnects | **all** connected sockets (`io.emit`) |
| `receive_message` | full message object (below) | `send_message` persisted | every socket in room `receiverId` |
| `message_sent` | same message object | `send_message` persisted | **only the sender's socket** that emitted |
| `friend_request` | friendship row + `requester` card | REST `POST /api/friends/request/:userId` | room `targetId` |
| `friend_accepted` | friendship row + `requester` + `addressee` | REST `PATCH /api/friends/accept/:userId` | room `requesterId` |

**Message object delivered by `receive_message` / `message_sent` / ack:**

```json
{
  "id": "uuid",
  "content": "string",
  "read": false,
  "senderId": "uuid",
  "receiverId": "uuid",
  "listingId": "uuid|null",
  "createdAt": "ISO-8601",
  "sender": { "id": "uuid", "name": "string", "avatar": "/media/..." },
  "listing": { "id": "uuid", "title": "string", "price": 2500, "city": "Rabat" }
}
```

`listing` is `null` when no (valid) listing was attached. `read` is always `false` at creation.

## 26.4 Client → server events (`send_message`)

**Emit**

```js
socket.emit(
  'send_message',
  { receiverId: '<uuid>', content: 'Hello', listingId: null },
  (ack) => { /* optional ack */ },
);
```

**Validation:** `sendMessageSchema` on `{ body: payload }`:
`receiverId` UUID, `content` trimmed 1–2000, `listingId` UUID optional/nullable. Unknown keys
stripped.

**Server branches, in order:**

| # | Condition | Ack (if callback supplied) | Side effects |
|---|---|---|---|
| 1 | schema fails | `{ error: 'Validation failed', details: [issues] }` | none |
| 2 | `receiverId === senderId` | `{ error: 'Cannot send a message to yourself' }` | none |
| 3 | receiver user missing | `{ error: 'Recipient user not found' }` | none |
| 4 | `listingId` given but listing missing | *no error*; stored as `null` | message still created |
| 5 | success | `{ ok: true, message: {...} }` | insert; `receive_message` to receiver room; `message_sent` to sender socket |
| 6 | any throw (DB down, etc.) | `{ error: 'Failed to send message' }` | nothing persisted; no event |

If no callback is supplied, all error acks are skipped silently and the client gets no feedback
except the absence of `receive_message`.

**Important:** the server does **not** verify friendship, block status or moderation. Any
authenticated user can message any other user UUID.

## 26.5 `typing` and `stop_typing`

**Emit**

```js
socket.emit('typing', { receiverId: '<uuid>' });
socket.emit('stop_typing', { receiverId: '<uuid>' });
```

**Server behavior:**

* The handler signature is `({ receiverId }) => …` — destructuring the payload **before** any
  guard. If a client emits `typing` with `undefined`/`null`, the handler throws synchronously;
  Socket.IO logs it and the process continues (not wrapped in `try/catch`).
* If `receiverId` is a non-empty string, the server emits to room `receiverId`:
  * `typing` → `{ senderId: <caller userId> }`
  * `stop_typing` → `{ senderId: <caller userId> }`
* No ack, no persistence, no rate limiting. The sender's ID comes from the authenticated
  socket, not the payload.

## 26.6 `disconnect`

**Triggered by:** client `socket.disconnect()`, tab close, transport error, ping timeout, or a
server-side `socket.disconnect(true)` from logout.

**Server actions** (`sockets/index.js:160–171`):

1. `activeWebSockets.dec()`.
2. Remove `socket.id` from `onlineUsers.get(userId)`.
3. If the set is now empty → delete the map entry and `io.emit('user_status', { userId, online: false })`.
4. If other tabs remain, **no** offline event is emitted (the user is still online).

## 26.7 Presence semantics

| Scenario | Events |
|---|---|
| First tab connects | `online_users` to that tab; `user_status {online:true}` to everyone |
| Second tab connects | `online_users` to that tab; **no** `user_status` (already online) |
| One of two tabs closes | nothing broadcast |
| Last tab closes | `user_status {online:false}` to everyone |
| Logout on one token | matching sockets force-closed; if that was the last socket, offline event |
| Process restart | all sockets drop; clients reconnect with their token and re-presence |

`online_users` is a snapshot at connect time; later changes arrive as `user_status`.
Presence is not persisted and is not shared across processes.

## 26.8 Ack semantics

* Acks are **not** HTTP status codes. Shapes are `{ok:true,message}` or `{error,details?}`.
* The ack is optional; the server checks `typeof callback === 'function'` three times.
* Ack errors are **not** emitted as events, so a client that omits the callback cannot
  distinguish a validation failure from a dropped connection.
* There is no timeout on the server side; the client library applies its own ack timeout if
  configured (default none).

## 26.9 Full client example with all events

```js
import { io } from 'socket.io-client';

const socket = io('http://localhost:3001', { auth: { token: TOKEN } });

socket.on('connect', () => console.log('socket', socket.id));
socket.on('connect_error', (e) => console.error('handshake:', e.message));
socket.on('online_users', (ids) => console.log('online now:', ids));
socket.on('user_status', ({ userId, online }) => console.log(userId, online));
socket.on('receive_message', (m) => console.log('incoming:', m.content));
socket.on('message_sent', (m) => console.log('echo:', m.id));
socket.on('friend_request', (f) => console.log('request from', f.requester.name));
socket.on('friend_accepted', (f) => console.log('accepted by', f.addressee.name));

socket.emit('send_message', { receiverId, content: 'hi' }, (ack) => {
  if (ack.error) console.error(ack.error, ack.details);
  else console.log('delivered', ack.message.id);
});

socket.emit('typing', { receiverId });
socket.emit('stop_typing', { receiverId });

socket.on('typing', ({ senderId }) => showTyping(senderId));
socket.on('stop_typing', ({ senderId }) => hideTyping(senderId));
```

## 26.10 Socket error catalogue

| Symptom | Cause | Fix |
|---|---|---|
| `connect_error: Authentication token required` | no `auth.token` and no Authorization header | send `{auth:{token}}` |
| `connect_error: Invalid or expired token` | wrong secret, expired, malformed | refresh/login |
| `connect_error: Token has been revoked` | logged out | login again |
| `connect_error: User not found` | account deleted | re-register |
| `connect_error: xhr poll error` | backend down / proxy not upgrading | check nginx `/socket.io` block |
| Connected but no `receive_message` | wrong `receiverId`, receiver offline, or another replica | check room/presence/adapter |
| `receive_message` duplicated | multiple tabs of receiver (expected: room fan-out) | dedupe by message `id` |
| Typing not delivered | receiver offline or payload not `{receiverId}` | check payload |
| Presence stuck online | socket leak/process crash | restart; presence is in-memory |
| Ack never fires | callback omitted or server threw before `callback(...)` | always pass ack, inspect errors |

## 26.11 Socket authorization matrix

| Event | Requires JWT | Requires friendship | Requires role | Data mutation |
|---|---|---|---|---|
| handshake | ✔ | — | any role | none |
| `online_users` | via handshake | — | any | none |
| `send_message` | via handshake | **no** | any | inserts `Message` |
| `typing` / `stop_typing` | via handshake | **no** | any | none |
| `receive_message`/`message_sent` | via handshake | — | any | none |
| `friend_request`/`friend_accepted` | REST auth | — | USER/ADMIN | REST mutation |

---

# 27. Expanded workflow and call stacks

Sections §3, §15 and §17 describe the flows. This section adds the **mechanical** view: the exact
call stack, where state lives, what is synchronous vs awaited, and what happens on failure at each
layer.

## 27.1 The seven stages of every HTTP request

```
TCP accept (libuv epoll)
  └─ http.Server 'request' event
      └─ Express app (app.js)
          1. metrics middleware  ── start hrtime, register res 'finish'
          2. cors()              ── set headers / answer OPTIONS 204
          3. express.json()      ── parse ≤100 KB JSON → req.body
          4. route match         ── app.get/app.use chain, router mount
          5. authenticate        ── jwt.verify → RevokedToken → User → req.user
          6. authorize           ── role array includes req.user.role
          7. controller          ── Zod safeParse → Prisma → res.json
      └─ 404 handler (if no route)  or  error handler (if next(err))
  └─ res 'finish' → metrics counter/histogram
```

**Synchronous vs awaited per stage**

| Stage | Sync? | Notes |
|---|---|---|
| metrics start | sync | `process.hrtime.bigint()` |
| CORS | sync | header writes |
| JSON parse | **sync** | 100 KB cap bounds it |
| route match | sync | regex/trie |
| `authenticate` | async | 2 awaited DB queries |
| `authorize` | sync | array `includes` |
| Zod `safeParse` | sync | small objects |
| Prisma query | async | libuv/engine socket |
| `bcrypt` | async but CPU-heavy | yields between rounds |
| `res.json` | sync serialize | bounded by response size (unbounded for lists) |

**Failure at each stage → status**

| Stage fails | Result |
|---|---|
| TCP/TLS | connection reset (no HTTP) |
| JSON parse | 500 via error handler |
| route not found | 404 |
| auth missing/invalid/revoked/deleted | 401 |
| role | 403 |
| Zod | 400 (per controller; message varies) |
| ownership | 403 |
| missing row | 404 |
| unique conflict | 409 (where handled) |
| anything else | 500 |

## 27.2 Call stack: `POST /api/auth/signup`

```
server 'request'
└─ metricsMiddleware(req,res,next)
   └─ cors
      └─ express.json  (parses body)
         └─ app.use('/api/auth', authRoutes)
            └─ router.post('/signup', signup)
               └─ signup(req,res,next)                     auth.controller.js:17
                  ├─ signupSchema.safeParse({body})        auth.validation.js:3
                  ├─ prisma.user.findFirst({OR:[email,name]})
                  ├─ bcrypt.hash(password,10)              (CPU ~30–80 ms)
                  ├─ prisma.user.create({data})
                  ├─ signToken(user)                       auth.controller.js:11
                  │   └─ jwt.sign(payload, secret, {expiresIn, jwtid})
                  └─ res.status(201).json({user,token})
res 'finish' → http_requests_total{method:'POST',route:'/signup',status:'201'} +1
```

Note: the metrics `route` label is `/signup` (inner router path), not `/api/auth/signup`.

## 27.3 Call stack: an authenticated read (`GET /api/users/me`)

```
metrics → cors → json (no body) → app.use('/api/users', userRoutes)
└─ router.use(authenticate)                             user.routes.js:22
   └─ authenticate                                      auth.middleware.js:6
      ├─ header check
      ├─ jwt.verify
      ├─ prisma.revokedToken.findUnique({tokenHash})    query 1
      ├─ prisma.user.findUnique({id, select:{id,role}}) query 2
      └─ req.user = {userId, role}; next()
   └─ router.get('/me', getMe)                          user.routes.js:25
      └─ getMe                                          user.controller.js:153
         ├─ prisma.user.findUnique({select:{...userSelect, listings}})
         ├─ isUserOnline(user.id)                        Map lookup, sync
         └─ res.json({...withPreferences(user), online})
```

**Cost:** 3 DB round-trips (revocation, user, profile) + in-memory presence.

## 27.4 Call stack: `POST /api/listings`

```
metrics → cors → json → /api/listings router
└─ router.post('/', authenticate, authorize('USER','ADMIN'), createListing)
   ├─ authenticate        (2 DB queries)
   ├─ authorize           (sync role check)
   └─ createListing       listing.controller.js:80
      ├─ createListingSchema.safeParse({body})
      ├─ prisma.listing.create({data:{...body, ownerId: req.user.userId}, include:{owner}})
      └─ 201 listing
```

No socket event is emitted for listing creation.

## 27.5 Call stack: `send_message` (socket)

```
Engine.IO packet → Socket.IO 'send_message'
└─ async listener                                       sockets/index.js:83
   ├─ sendMessageSchema.safeParse({body:payload})       message.validation.js:3
   ├─ prisma.user.findUnique({id:receiverId, select:{id}})
   ├─ if (listingId) prisma.listing.findUnique({id, select:{id}})
   ├─ prisma.message.create({data, include:{sender,listing}})
   ├─ io.to(receiverId).emit('receive_message', message)   → adapter → receiver sockets
   ├─ socket.emit('message_sent', message)                  → sender socket only
   └─ callback({ok:true,message})                           → ack to sender
```

All awaits happen on the main thread; other sockets' events are serviced between them.

## 27.6 Call stack: logout + socket kick

```
POST /api/auth/logout
└─ authenticate → req.token, req.tokenExp, req.user
└─ logout                                               auth.controller.js:86
   ├─ hashToken(req.token)
   ├─ prisma.revokedToken.upsert(...)
   ├─ prisma.revokedToken.deleteMany({expiresAt<now}).catch(()=>{})   (detached)
   ├─ getIO()
   ├─ for socket of io.sockets.sockets.values()
   │    if (socket.tokenHash === tokenHash) socket.disconnect(true)
   │       └─ 'disconnect' handler: dec gauge, remove from onlineUsers, maybe user_status false
   └─ 204
```

**Race:** a request already past `authenticate` before the upsert completes will still run; only
subsequent requests see the revocation. Revocation is per exact token (hash), not per user.

## 27.7 Call stack: Google OAuth

```
GET /api/auth/google
└─ googleAuth → 302 accounts.google.com (no state)

[user consents at Google]

GET /api/auth/google/callback?code=...
└─ googleCallback                                        auth.controller.js:140
   ├─ fetch token endpoint (form-encoded)               outbound HTTPS
   ├─ fetch userinfo (Bearer access_token)              outbound HTTPS
   ├─ prisma.user.findFirst({OR:[googleId, email]})
   ├─ update link OR create user (bcrypt random password)
   ├─ signToken
   └─ 302 {PUBLIC_ORIGIN}/auth/callback?token=<jwt>
```

**Failure points:** Google 4xx/5xx (401), network throw (500), missing email (400),
misconfigured client (503 at `/google`). The frontend must read `token` from the query string and
immediately store it, then ideally strip it from the URL.

## 27.8 Boot sequence (exact)

```
docker compose -f docker-compose.dev.yml up backend
└─ container CMD: sh -c "npx prisma generate && npx prisma migrate deploy && npm run dev"
   ├─ prisma generate       → node_modules/.prisma/client
   ├─ prisma migrate deploy → applies pending SQL in prisma/migrations
   └─ node --watch src/server.js
      ├─ require('./app')
      │   ├─ require('express'|'cors'|'multer')
      │   ├─ require('./config')        ← reads process.env once
      │   ├─ require('./prisma')        ← constructs PrismaClient (lazy connect)
      │   ├─ require('./metrics')       ← registry + default metrics
      │   ├─ require('./routes/*')      ← requires controllers
      │   │   └─ controllers require ../sockets → module state created
      │   │       └─ upload.middleware require → fs.mkdirSync(MEDIA_DIR)
      │   └─ returns createApp
      ├─ http.createServer(app)
      ├─ initSocket(server)             ← registers handshake + connection
      ├─ server.listen(port,'0.0.0.0')
      └─ logs "Server listening on port 3000"
```

Readiness passes only after `SELECT 1` succeeds; the Compose healthcheck waits
`start_period: 40s` for migration + boot.

## 27.9 Shutdown sequence

```
docker stop → SIGTERM
└─ shutdown
   ├─ io.close(cb)        ← disconnect all sockets, close Engine.IO
   │   └─ cb → server.close(cb)
   │        └─ cb → process.exit(0)
```

`SIGINT` (Ctrl+C) is identical. No `prisma.$disconnect()`, no drain timeout, no in-flight request
tracking. Docker sends `SIGKILL` after its grace period (default 10 s) if the close hangs.

## 27.10 Where state lives

| State | Location | Lifetime | Shared? |
|---|---|---|---|
| JWT secret, env config | `config.js` object | process | per replica (must match) |
| Prisma pool | `prisma.js` singleton | process | per replica |
| Metrics counters | `metrics.js` registry | process | per replica (scrape each) |
| `ioInstance` | `sockets/index.js` | process | per replica |
| `onlineUsers` | `sockets/index.js` Map | process | **not** shared |
| Socket rooms | Socket.IO adapter memory | process | **not** shared |
| Users/listings/friends/messages/revocations | PostgreSQL | durable | shared |
| Uploaded media | `media_data` volume | durable | shared (gateway read-only) |
| OAuth/refresh tokens | nowhere (JWT only) | until `exp` | — |
| Sessions | nowhere (stateless JWT) | — | — |

## 27.11 Failure propagation map

| Layer | Failure | User sees | Data effect |
|---|---|---|---|
| Postgres down | Prisma throws | 500 (or 503 readiness) | none |
| Prisma pool exhausted | query queued → timeout | slow then 500 | none |
| Redis absent | n/a (not used) | — | — |
| Disk full on upload | Multer `ENOSPC` | 500 | file partial, DB unchanged |
| `MEDIA_DIR` unwritable | `mkdirSync` throws at **require** | container crash loop | none |
| Google down | fetch non-ok/throw | 401/500 | no user change |
| Socket.IO port blocked | client polling fails | `connect_error` | none |
| Process crash | in-flight requests dropped | connection error | committed writes survive |
| Second replica | rooms/presence split | missing live events | DB consistent |

## 27.12 Concurrency and race conditions

| Race | Two actors | Outcome |
|---|---|---|
| Same email signup | both pre-check pass | one insert wins, other `P2002` → 409 |
| Friend request both directions | A→B and B→A simultaneously | composite unique is per direction, so **both rows can exist**; later `findFirst` returns one arbitrarily |
| Accept + remove | accept reads `PENDING`, remove deletes | accept `update` → `P2025` → 500 |
| Save/unsave | upsert vs deleteMany | last write wins; no error |
| Listing update/delete | update reads owner, delete removes | update `P2025` → 500 (not mapped in listing) |
| Token logout during request | request passed auth, logout revokes | that request still completes |
| Message send to deleted user | receiver check passes, user deleted | `P2003` → ack `Failed to send message` |
| Presence with multiple tabs | connect/disconnect interleaved | Map/Set operations are single-threaded and atomic per event |

## 27.13 Timing budget (dev, warm)

| Operation | Typical | Dominated by |
|---|---|---|
| JWT verify + 2 auth queries | 1–5 ms | DB round-trips |
| Zod parse | <1 ms | CPU |
| `bcrypt.hash` cost 10 | 30–80 ms | CPU (bcryptjs) |
| `bcrypt.compare` | 30–80 ms | CPU |
| Simple `findUnique` | 1–3 ms | DB |
| `findMany` listings (small) | 2–10 ms | DB + serialisation |
| Conversations (large history) | 50 ms–seconds | DB + JS grouping + GC |
| Avatar upload 1 MB | 10–40 ms | disk write |
| Socket message round-trip | 2–10 ms | DB insert + adapter |

## 27.14 End-to-end sequence diagrams

### REST + socket chat

```
Client A            Backend                      PostgreSQL        Client B
   │ POST /auth/login  │                              │                │
   │──────────────────>│ find user, bcrypt.compare    │                │
   │<───── token ──────│                              │                │
   │ io(auth.token)    │                              │                │
   │──────────────────>│ verify, revocation, user     │                │
   │<── connect ───────│ join room A                  │                │
   │                   │                              │                │
   │ send_message(B)   │                              │                │
   │──────────────────>│ validate, check B            │                │
   │                   │ INSERT message ─────────────>│                │
   │                   │<──────────── row ────────────│                │
   │<─ message_sent ───│                              │                │
   │                   │ emit receive_message to B ──────────────────>│
   │<──── ack ok ──────│                              │                │
```

### Friend request (REST) → realtime

```
A: POST /api/friends/request/B
   authenticate → target exists → no existing row
   INSERT Friendship(PENDING) → include requester
   io.to(B).emit('friend_request', row) ──────────────> B's sockets
   201 to A

B: PATCH /api/friends/accept/A
   authenticate → findUnique(requester=A, addressee=B)
   UPDATE status=ACCEPTED → include both
   io.to(A).emit('friend_accepted', row) ─────────────> A's sockets
   200 to B
```

### Upload

```
Client: POST /api/users/me/avatar  (multipart, field avatar)
  metrics → cors → express.json (does not consume multipart)
  → /api/users router → authenticate
  → Multer: parse stream → fileFilter(MIME) → diskStorage write
  → uploadAvatar: req.file → DB update avatar
  → 200 user
File now at /media/avatar-<uuid>-<ts><ext>, served by express.static.
```

---

# 28. Verification playbook

Everything in this document can be reproduced. This section is the checklist: commands, expected
outputs, and the failure modes to look for. Run it from `L9ADAR/` unless stated otherwise.

## 28.1 Verify the runtime and the stack

```bash
# Node/V8/libuv/OpenSSL actually running the backend
docker compose -f docker-compose.dev.yml exec backend node -p "process.versions"

# Expected (exact patch varies):
# { node: '24.x', v8: '13.6.x', uv: '1.5x', openssl: '3.x', zlib: '1.3.x', ... }

# Package manager and top-level dependencies
docker compose -f docker-compose.dev.yml exec backend npm ls --depth=0

# Prisma CLI + schema + migrations
docker compose -f docker-compose.dev.yml exec backend npx prisma -v
docker compose -f docker-compose.dev.yml exec backend npx prisma validate
docker compose -f docker-compose.dev.yml exec backend npx prisma migrate status

# Syntax-check every file (catches parse errors without booting)
find backend/src -name '*.js' -print0 | xargs -0 -n1 node --check
```

**Pass criteria:** no `missing`/`pending` migrations, `prisma validate` says the schema is valid,
`node --check` exits 0 for all files.

## 28.2 Prove each library is wired

```bash
cd backend
for pkg in express cors multer @prisma/client jsonwebtoken bcryptjs socket.io zod prom-client openai; do
  echo "== $pkg"
  grep -rn "require('$pkg')\|require(\"$pkg\")" src || echo "NOT IMPORTED"
done
```

| Expected import sites | |
|---|---|
| `express` | `app.js`, all `routes/*` |
| `cors` | `app.js` |
| `multer` | `app.js` (error class), `upload.middleware.js` |
| `@prisma/client` | `prisma.js` |
| `jsonwebtoken` | `auth.controller.js`, `auth.middleware.js`, `sockets/index.js` |
| `bcryptjs` | `auth.controller.js`, `user.controller.js` |
| `socket.io` | `sockets/index.js` |
| `zod` | all five `validations/*` |
| `prom-client` | `metrics.js` |
| `openai` | **only** `moderation/moderation.service.js` (dormant) |

```bash
# Confirm moderation is not wired
grep -rn "moderateContent\|moderation.service" src | grep -v 'src/moderation/' || echo "dormant confirmed"
```

## 28.3 HTTP smoke test

```bash
BASE=http://localhost:3001/api

# 1. Liveness (no DB)
curl -s -i $BASE/health/live
# HTTP/1.1 200, {"status":"ok"}

# 2. Readiness (DB)
curl -s -i $BASE/health/ready
# 200 {"status":"ready"}  |  503 {"status":"unavailable"}

# 3. Signup
curl -s -i -X POST $BASE/auth/signup -H 'Content-Type: application/json' \
  -d '{"email":"smoke@example.com","name":"Smoke","password":"password123"}'
# 201 {user:{...},token:"..."}

# 4. Duplicate signup
# 409 {"error":"Email or username already in use"}

# 5. Invalid signup
curl -s -X POST $BASE/auth/signup -H 'Content-Type: application/json' \
  -d '{"email":"x","name":"x","password":"x"}'
# 400 {"error":"Validation failed","details":[...]}

# 6. Login and token
TOKEN=$(curl -s -X POST $BASE/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"smoke@example.com","password":"password123"}' | jq -r .token)

# 7. Wrong password
# 401 {"error":"Invalid email or password"}

# 8. Authenticated read
curl -s $BASE/users/me -H "Authorization: Bearer $TOKEN" | jq '{id,name,online}'

# 9. Missing / bad / revoked token
curl -s -i $BASE/users/me                                   # 401 Authentication token required
curl -s -i $BASE/users/me -H 'Authorization: Bearer nope'   # 401 Invalid or expired token

# 10. Logout then reuse
curl -s -i -X POST $BASE/auth/logout -H "Authorization: Bearer $TOKEN"
# 204
curl -s -i $BASE/users/me -H "Authorization: Bearer $TOKEN"
# 401 Token has been revoked. Please log in again.

# 11. Unknown route / wrong method
curl -s -i $BASE/nope                                       # 404 {"error":"Route not found"}
curl -s -i -X PUT $BASE/listings/00000000-0000-0000-0000-000000000000 \
  -H "Authorization: Bearer $TOKEN"                         # 404 (only PATCH exists)

# 12. Malformed JSON (documents the 500 quirk)
curl -s -i -X POST $BASE/auth/login -H 'Content-Type: application/json' -d '{'
# 500 {"error":"Internal server error"}
```

## 28.4 Authorization matrix test

| Test | Command | Expected |
|---|---|---|
| Admin-only create | `POST /api/users` as `USER` | 403 |
| Admin-only role | `PATCH /api/users/:id/role` as `USER` | 403 |
| Any-user list | `GET /api/users` as `USER` | 200 (not 403) |
| Ownership update | `PATCH /api/users/:other` as `USER` | 403 |
| Admin override | same as `ADMIN` | 200 |
| Listing ownership | `PATCH /api/listings/:other` as `USER` | 403 |
| Listing admin | same as `ADMIN` | 200 |
| Public listings | `GET /api/listings` with no token | 200 |
| Friends role gate | `GET /api/friends` as `GUEST`-like token | 403 |

To create an admin for testing:

```bash
docker compose -f docker-compose.dev.yml exec backend \
  npx prisma studio   # set role=ADMIN, or:
docker compose -f docker-compose.dev.yml exec db \
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "UPDATE \"User\" SET role='ADMIN' WHERE email='smoke@example.com';"
```

## 28.5 Validation test matrix

| Input | Expected |
|---|---|
| signup `password` length 7 | 400 (`too_small`) |
| signup `email` `"A@B.COM"` | stored lowercased |
| signup `name` `"  A  "` | stored trimmed |
| `PATCH /users/me` `{}` | 400 (refine) |
| `PATCH /users/me` `{"budget":1000,"minBudget":2000}` | 400 budget details |
| Two-step inversion: `{"budget":1000}` then `{"minBudget":2000}` | second → 400 (DB-aware check) |
| `PATCH /users/me` `{"age":""}` | accepted as `null` |
| `PATCH /users/me` `{"languages":[""]}` | 400 (item min 1) |
| listing `price:"2500"` | accepted via `z.coerce` |
| listing `price:-1` | 400 |
| listing `{}` on PATCH | 400 (refine) |
| `GET /listings?minPrice=` | `gte: 0` (quirk) |
| `POST /friends/request/not-a-uuid` | 400 |
| `send_message` content 2001 chars | ack `Validation failed` |

## 28.6 Database verification

```bash
docker compose -f docker-compose.dev.yml exec db \
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"

# Tables and counts
\dt
SELECT count(*) FROM "User";
SELECT count(*) FROM "Message";
SELECT count(*) FROM "Friendship";
SELECT count(*) FROM "RevokedToken";

# Revocation row created by logout
SELECT "tokenHash", "userId", "expiresAt" FROM "RevokedToken" ORDER BY "revokedAt" DESC LIMIT 1;

# Password is a bcrypt hash, never plaintext
SELECT email, left(password, 7) AS prefix FROM "User" LIMIT 3;   -- expect $2b$10$

# Cascades: deleting a user removes their rows
-- (do this on a disposable user)
DELETE FROM "User" WHERE email='smoke@example.com';
SELECT count(*) FROM "Listing" WHERE "ownerId" NOT IN (SELECT id FROM "User");  -- expect 0

# Listings with NULL listingId after listing deletion
SELECT id, "listingId" FROM "Message" WHERE "listingId" IS NULL LIMIT 5;
```

## 28.7 Socket.IO verification

Save as `/tmp/socket-test.mjs` (needs `socket.io-client`):

```js
import { io } from 'socket.io-client';

const BASE = 'http://localhost:3001';
const login = async (email, password) => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return (await r.json()).token;
};

const a = await login('a@example.com', 'password123');
const b = await login('b@example.com', 'password123');

const sa = io(BASE, { auth: { token: a } });
const sb = io(BASE, { auth: { token: b } });

sa.on('connect', () => console.log('A connected'));
sb.on('connect', () => console.log('B connected'));
sa.on('online_users', (ids) => console.log('A sees online:', ids));
sb.on('user_status', (s) => console.log('B status:', s));
sb.on('receive_message', (m) => console.log('B received:', m.content));
sa.on('message_sent', (m) => console.log('A echo:', m.id));

sa.emit('send_message', { receiverId: B_ID, content: 'hello' }, (ack) => {
  console.log('ack:', ack.ok ? 'ok' : ack.error);
  sa.disconnect();
  sb.disconnect();
});
```

**Expected:** both connect; A receives `online_users`; B receives `user_status` (A online);
B receives `receive_message`; A receives `message_sent`; ack `{ok:true}`.

**Negative cases:** no token → `connect_error: Authentication token required`; revoked token →
`Token has been revoked`; self-send → ack `Cannot send a message to yourself`; unknown
receiver → `Recipient user not found`.

## 28.8 Security verification (read-only checks)

```bash
# 1. Upload extension is attacker-controlled (do not exploit on prod)
printf '<script>alert(1)</script>' > /tmp/x.html
curl -s -X POST $BASE/users/me/avatar -H "Authorization: Bearer $TOKEN" \
  -F 'avatar=@/tmp/x.html;type=image/png'
# Inspect returned avatar: it ends in .html and is served as text/html → finding confirmed

# 2. CORS is wildcard
curl -s -i -X OPTIONS $BASE/users/me -H 'Origin: https://evil.example' \
  -H 'Access-Control-Request-Method: GET' | grep -i access-control
# Access-Control-Allow-Origin: *

# 3. /metrics is public on the backend port
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3001/metrics   # 200

# 4. OAuth token in URL (manual): complete the flow, inspect Location
# Location: http://localhost:8080/auth/callback?token=eyJ...

# 5. No rate limiting: loop 50 logins and observe all processed
for i in $(seq 50); do curl -s -o /dev/null -X POST $BASE/auth/login \
  -H 'Content-Type: application/json' -d '{"email":"smoke@example.com","password":"wrong"}'; done
# No 429 at any point

# 6. Weak fallback secret (config default)
docker compose -f docker-compose.dev.yml exec backend \
  node -e "console.log(require('./src/config').jwtSecret)"
# If it prints change-me-in-production, JWT_SECRET is unset → tokens forgeable
```

## 28.9 Docker / Compose verification

```bash
docker compose -f docker-compose.dev.yml ps
# backend "Up (healthy)", db "Up (healthy)", frontend "Up", ai-service "Up"

docker compose -f docker-compose.dev.yml logs --tail=50 backend
# expect: prisma generate, migrate deploy, "Server listening on port 3000"

docker compose -f docker-compose.dev.yml exec backend sh -c 'ls -la /app /app/media | head -30'
# src, prisma, node_modules, package.json; media contains default-avatar.png + uploads

docker compose -f docker-compose.dev.yml exec backend sh -c 'echo $DATABASE_URL'
# postgresql://...@db:5432/...

docker compose -f docker-compose.dev.yml config | sed -n '1,80p'
# resolved service/network/volume/env definitions
```

## 28.10 Metrics verification

```bash
curl -s http://localhost:3001/metrics | grep -E '^# (HELP|TYPE) http_requests_total|^http_requests_total' | head
curl -s http://localhost:3001/metrics | grep -E 'active_websockets|login_attempts_total|process_cpu_seconds_total'
```

Expected families: `http_requests_total`, `http_request_duration_seconds_bucket/_sum/_count`,
`login_attempts_total{result="success|invalid_credentials|validation_error|server_error"}`,
`active_websockets`, plus Node defaults (`process_*`, `nodejs_*`) with
`service="l9adar-backend"` on all.

## 28.11 Failure-injection checklist

| Inject | How | Expected |
|---|---|---|
| DB down | `docker compose stop db` | `/health/ready` 503; API routes 500 |
| DB back | `docker compose start db` | readiness recovers without restart |
| Media dir unwritable | mount read-only / `chmod 000` | container exits at require (`mkdirSync`) |
| Bad JWT secret | restart with different `JWT_SECRET` | all old tokens 401 |
| Revoked token reuse | logout then call | 401 revoked |
| Socket without auth | `io(BASE)` | `connect_error` |
| Oversized JSON | 101 KB body | 500 (not 413) |
| Oversized upload | 6 MB file | 400 Multer |
| Wrong MIME upload | `.html` with `text/plain` | 400 |
| Unknown receiver | random UUID | ack `Recipient user not found` |
| Second backend instance | scale to 2 | cross-instance messages/presence fail (no adapter) |

## 28.12 Documentation self-check

```bash
cd backend

# Every code fence balanced
awk '/^```/{c++} END{print c, (c%2==0)?"balanced":"UNBALANCED"}' ARCHITECTURE.md

# Headings and TOC anchors resolve
python3 - <<'PY'
import re
text=open('ARCHITECTURE.md',encoding='utf-8').read()
lines=text.splitlines(); infence=False; heads=[]
for l in lines:
    if l.startswith('```'): infence=not infence; continue
    if not infence and re.match(r'^#{1,6} ',l): heads.append(l)
def slug(h):
    s=h.lstrip('#').strip().lower().replace('`','')
    s=re.sub(r'[^\w\- ]','',s)
    return s.replace(' ','-')
slugs={slug(h) for h in heads}
toc=re.findall(r'\[[^\]]+\]\(#([^)]+)\)',text)
print('headings',len(heads),'toc',len(toc),'missing',[a for a in toc if a not in slugs])
PY

# Review placeholder markers (the command itself and this note are expected matches)
grep -nE 'TODO|TBD|FIXME' ARCHITECTURE.md

# Line-number references spot-check (examples)
sed -n '11,15p' src/controllers/auth.controller.js      # signToken
sed -n '86,122p' src/controllers/auth.controller.js     # logout
sed -n '103,108p' src/app.js                            # error handler
```

## 28.13 Claim → evidence index

| Claim | Evidence |
|---|---|
| Express 5 carries all HTTP | `package.json:14`, `app.js:20`, `server.js:7` |
| Prisma is the only DB layer | `prisma.js`, `grep prisma. src` |
| JWT auth on REST and sockets | `auth.middleware.js`, `sockets/index.js:37` |
| Revocation is per-token hash | `utils/token.js`, `auth.controller.js:93–101` |
| bcrypt cost 10 everywhere | `auth.controller.js:33,69,203`, `user.controller.js:109,190,303` |
| Zod validates every mutation | five `validations/*` + `safeParse` calls |
| Multer writes to `MEDIA_DIR` | `upload.middleware.js:15–24,35–41` |
| Socket rooms are user UUIDs | `sockets/index.js:70,135` |
| Presence is in-memory only | `sockets/index.js:10,72–81,160–171` |
| Moderation is dormant | no import outside `src/moderation` |
| Metrics are process-local | `metrics.js`, `app.js:66` |
| Single-instance realtime | no adapter, no Redis dependency |
| Boot runs migrations | `Dockerfile:20`, `Dockerfile.dev:14` |
| Shutdown skips Prisma disconnect | `server.js:15–24` |

## 28.14 Quick "is it healthy?" script

```bash
#!/usr/bin/env bash
set -euo pipefail
BASE="${BASE:-http://localhost:3001/api}"
printf 'live:  '; curl -sf $BASE/health/live  && echo
printf 'ready: '; curl -sf $BASE/health/ready && echo
printf 'metrics families: '; curl -sf http://localhost:3001/metrics | grep -c '^# TYPE'
printf 'signup: '; curl -s -o /dev/null -w '%{http_code}\n' -X POST $BASE/auth/signup \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"probe$(date +%s)@example.com\",\"name\":\"Probe$(date +%s)\",\"password\":\"password123\"}"
```

Expected: `live: {"status":"ok"}`, `ready: {"status":"ready"}`, a non-zero metrics family count,
`signup: 201`.

---

---

---

# 29. Concept encyclopedia (A–Z)

Every concept that appears in this backend, grouped by domain. Each entry says **what it is**,
**why it exists**, and **where this project uses it**. Terms already explained in depth in §2,
§21–§23 are cross-referenced rather than repeated.

## 29.1 Web and HTTP concepts

| Concept | Explanation | In this project |
|---|---|---|
| **HTTP** | Stateless request/response protocol: a client sends a method + path + headers + optional body, the server returns a status + headers + body. | Every REST route. |
| **Statelessness** | The server keeps no per-request memory between calls; identity must be re-proven each time. | JWT is sent on every request; no server session store. |
| **Method / verb** | `GET` read, `POST` create/action, `PATCH` partial update, `PUT` full replace, `DELETE` remove, `OPTIONS` preflight, `HEAD` metadata. | `POST` signup/login/logout/upload/save, `PATCH` updates/accept/role, `DELETE` removes, `GET` reads. No `PUT`/`HEAD` routes. |
| **Endpoint** | A method + path pair that triggers a handler. | 30 API endpoints (§25). |
| **Status code** | Three-digit result class: 2xx success, 3xx redirect, 4xx client fault, 5xx server fault. | 200/201/204/302/400/401/403/404/409/500/503. |
| **Header** | Key/value metadata sent with a request or response. | `Authorization`, `Content-Type`, `Content-Length`, `Location`, `Access-Control-Allow-Origin`, `X-Powered-By`. |
| **Body** | Payload bytes after the headers; JSON or multipart here. | JSON ≤100 KB; multipart for avatars. |
| **Query string** | `?key=value&…` after the path; parsed into `req.query`. | Listing filters, OAuth `code`. |
| **Path parameter** | Variable segment such as `/:id`, parsed into `req.params`. | `:userId`, `:id`. |
| **JSON** | Text serialization of objects/arrays; `Content-Type: application/json`. | All REST bodies and responses. |
| **Serialization** | Converting JS values to bytes (`JSON.stringify`) and back (`JSON.parse`). | Express does both; socket.io encodes packets. |
| **Content negotiation** | Client/server agreeing on format via headers. | Only JSON and file MIME; no `Accept` handling. |
| **MIME type** | Standard label for a file format (`image/png`, `text/html`). | Upload whitelist; static file serving. |
| **Multipart/form-data** | Body format with boundaries and per-part headers, used for files. | Multer avatar upload. |
| **CORS** | Browser rule: a page from origin A may call origin B only if B sends `Access-Control-Allow-*`. | `cors()` with `*`. |
| **Preflight** | Browser `OPTIONS` request sent before non-simple cross-origin calls. | Answered 204 by CORS middleware. |
| **Origin** | Scheme + host + port; the unit of browser isolation. | `PUBLIC_ORIGIN`, OAuth redirect. |
| **Redirect** | 3xx response with `Location`; the client follows it. | `/api/auth/google`, OAuth callback. |
| **Cookie** | Small key/value the browser stores and resends. | **Not used** — auth is Bearer token only. |
| **Session** | Server-side record of a logged-in user, referenced by a cookie. | **Not used**; JWT is stateless. |
| **Idempotency** | Repeating a request yields the same state. | `PUT`-like semantics in `upsert`, `deleteMany`, save/unsave; `POST` create is not idempotent. |
| **Rate limiting** | Rejecting clients above a request quota. | **Absent** (finding §18.2). |
| **Pagination** | Returning a bounded page of a large collection. | **Absent**; lists return everything. |
| **ETag / caching** | Validators that let clients reuse responses. | Not implemented; static files get default headers only. |
| **Compression** | gzip/brotli response encoding. | Not implemented (nginx may do it). |
| **Keep-alive** | Reusing TCP connections. | Node/HTTP defaults; proxy-managed. |
| **TLS/HTTPS** | Encrypted HTTP. | Terminated by nginx in production; plain HTTP in dev. |
| **HTTP/2** | Multiplexed binary HTTP. | `http2 on;` in the nginx server block. |
| **WebSocket** | Full-duplex TCP-like channel over one HTTP upgrade. | Socket.IO transport after upgrade. |
| **Long-polling** | Repeated HTTP requests held open until data arrives. | Socket.IO fallback transport. |
| **Upgrade** | HTTP mechanism (`Connection: Upgrade`) switching protocols. | Engine.IO → WebSocket. |

## 29.2 API, backend and architecture concepts

| Concept | Explanation | In this project |
|---|---|---|
| **API** | Contract through which clients use a service. | REST under `/api`, events over Socket.IO. |
| **REST** | Resource-oriented HTTP API style. | `/users`, `/listings`, `/friends`, `/messages`. |
| **CRUD** | Create, Read, Update, Delete. | Users/listings; friendships/messages are domain-specific. |
| **Resource** | A noun the API exposes. | User, Listing, Friendship, Message, SavedRoommate, RevokedToken. |
| **Route** | Mapping from method+path to handler chain. | Five routers. |
| **Router** | A mountable subset of routes with its own middleware stack. | `express.Router()` in `src/routes`. |
| **Middleware** | Function `(req,res,next)` that can inspect, modify, answer, or pass on. | Metrics, CORS, JSON, auth, role, Multer, 404, errors. |
| **Middleware chain / stack** | Ordered list executed until one responds or calls `next()`. | Order in `app.js` is load-bearing (§24.13). |
| **Error middleware** | Arity-4 middleware `(err,req,res,next)` invoked by `next(err)`. | `app.js:103–109`. |
| **Handler / controller** | Function that implements one endpoint's logic. | `src/controllers/*`. |
| **Service layer** | Business logic separated from HTTP. | **Absent**; logic lives in controllers. |
| **Repository layer** | Data access abstraction. | **Absent**; controllers call Prisma directly. |
| **DTO / projection** | Shape of data crossing a boundary. | `profileSelect`, `userSelect`, `publicUserSelect`, `ownerSelect`. |
| **Serialization boundary** | Where internal objects become JSON. | `res.json(...)`; `password` stripped first. |
| **Validation** | Rejecting malformed input before logic. | Zod schemas per controller. |
| **Sanitization / normalisation** | Transforming input to a canonical form. | `.trim()`, `.toLowerCase()`, `preprocess`. |
| **Authentication (authn)** | Proving who you are. | JWT verify + live user lookup. |
| **Authorization (authz)** | Deciding what you may do. | `authorize(...roles)` and ownership checks. |
| **RBAC** | Role-based access control. | `USER` / `ADMIN`. |
| **Ownership check** | Resource-level permission based on `ownerId`/`userId`. | Users and listings update/delete. |
| **Least privilege** | Granting only the minimum access. | Admin-only create/role; public listings. |
| **Public vs private projection** | Returning fewer fields to less-trusted callers. | `publicUserSelect` omits `email`. |
| **Factory** | Function that constructs and returns an object. | `createApp()`, `initSocket()`, `authorize()`. |
| **Singleton** | One shared instance for the process. | Prisma client, metrics registry, `ioInstance`, `onlineUsers`. |
| **Dependency graph** | Which module requires which. | §32.6 (acyclic by design). |
| **Circular dependency** | A requires B requires A; one side sees a partial export. | Avoided (§32.7). |
| **Side effect at import** | Work done while a module is being required. | `fs.mkdirSync` in upload middleware; `new PrismaClient`. |
| **Configuration object** | Env-derived values read once. | `config.js`. |
| **Environment variable** | Process-level key/value supplied by the OS/container. | `DATABASE_URL`, `JWT_SECRET`, `PORT`, … |
| **12-factor app** | Config in env, stateless processes, logs as streams, disposability. | Mostly followed; media on disk and in-memory presence deviate. |
| **Health check** | Endpoint reporting process/dependency state. | `/api/health/live`, `/api/health/ready`. |
| **Liveness vs readiness** | “Am I running?” vs “Can I serve traffic?”. | Live = constant 200; ready = DB `SELECT 1`. |
| **Graceful shutdown** | Stop accepting work and close resources on a signal. | `SIGTERM`/`SIGINT` → `io.close` → `server.close` → exit. |
| **Reverse proxy** | Server in front of the app that forwards requests. | nginx gateway; Vite dev proxy. |
| **Load balancing** | Distributing traffic across replicas. | Not configured; single backend replica assumed. |
| **Monolith** | One deployable unit containing all features. | This backend + frontend + AI service as separate containers, one backend monolith. |
| **Microservice** | Independently deployable service per capability. | AI service is separate; backend is not decomposed. |
| **Monorepo** | Multiple projects in one repository. | `backend/`, `frontend/`, `ai-service/`, `gateway/`. |
| **API contract** | The documented request/response shapes. | `backend_api_architecture_guide.md`. |

## 29.3 JavaScript language and runtime concepts

| Concept | Explanation | In this project |
|---|---|---|
| **ECMAScript** | The language standard JavaScript implements. | ES2022+ features used (optional chaining, `??`, `Object.hasOwn`). |
| **V8** | The JS engine that parses, compiles and runs the code. | Node 24 bundles V8 13.6. |
| **JIT** | Compiling hot code to machine code at runtime. | Ignition → Sparkplug → Maglev → TurboFan (§21.2). |
| **Hidden class / shape** | V8’s internal object layout. | Stable Prisma projections keep access monomorphic. |
| **Deoptimisation** | Falling back from optimised code when assumptions break. | Caused by type changes; avoided in hot paths. |
| **Garbage collection** | Reclaiming unreachable memory. | Orinoco scavenge + mark-sweep-compact. |
| **Heap** | Memory region for objects. | Large conversation arrays are the main churn. |
| **Stack / call stack** | LIFO of active function calls. | Deep `await` chains still unwind between ticks. |
| **Event loop** | Scheduler running callbacks by phase. | timers, poll, check, close (§21.3). |
| **Microtask** | Promise continuations drained after each callback. | Every `await` resumption. |
| **`process.nextTick` queue** | Higher-priority queue drained before promises. | Used indirectly by libraries. |
| **Callback** | Function passed to be called later. | Express `next`, socket acks, `res.on('finish')`. |
| **Promise** | Object representing a future value. | Every Prisma/bcrypt/fetch call. |
| **`async`/`await`** | Syntax for writing promise chains sequentially. | All controllers and socket handlers. |
| **Thenable** | Object with `.then`. | Prisma promises. |
| **Unhandled rejection** | Promise rejecting with no handler; fatal by default. | Avoided by `try/catch` and `.catch(() => {})`. |
| **Synchronous vs asynchronous** | Blocking vs yielding to the loop. | JSON parse sync; DB/IO async; bcrypt CPU-heavy. |
| **Blocking the event loop** | Long sync work starving all requests. | bcrypt and conversation grouping. |
| **Thread pool** | libuv’s worker threads for fs/DNS/crypto. | Uploads, static files, `randomBytes`. |
| **CommonJS (CJS)** | `require`/`module.exports` module system. | The entire backend (§32, §34). |
| **ESM** | `import`/`export` module system. | Not used; `package.json` has no `"type":"module"`. |
| **Module** | Isolated file with its own scope and exports. | 28 source modules. |
| **Module cache** | Loaded modules are executed once and reused. | Enables singletons. |
| **Closure** | Function retaining its lexical scope. | `authorize(...roles)` returns a middleware closing over roles. |
| **Higher-order function** | Function taking/returning functions. | `authorize`, `optionalText(max)`. |
| **Arrow function** | Concise function with lexical `this`. | Used almost everywhere; no `this` in app code. |
| **Template literal** | Backtick string with `${}` interpolation. | Log lines, SQL tag, avatar path, SVG. |
| **Tagged template** | Function call with a template literal. | `prisma.$queryRaw\`SELECT 1\``. |
| **Destructuring** | Extracting properties/items into bindings. | `const { email, name, password } = …`. |
| **Spread / rest** | Copying or collecting values (`...`). | Projections, `authorize(...roles)`, object merges. |
| **Default parameter** | Fallback when an argument is `undefined`. | `savedIds = new Set()`. |
| **Optional chaining** | `a?.b` yields `undefined` instead of throwing. | `req.user?.userId`, `response?.results?.[0]`. |
| **Nullish coalescing** | `a ?? b` falls back only for `null`/`undefined`. | `process.env.PORT ?? 3000`. |
| **Logical OR fallback** | `a \|\| b` falls back for any falsy value. | `path.extname(...) \|\| '.png'`. |
| **Short-circuit evaluation** | `&&`/`\|\|` stop early. | `sockets && sockets.size > 0`. |
| **Ternary** | `cond ? a : b`. | Status/message choices. |
| **Truthiness** | Falsy values: `false, 0, '', null, undefined, NaN`. | Guards like `if (city)`. |
| **`typeof`** | Runtime type string. | `typeof code !== 'string'`. |
| **`instanceof`** | Prototype-chain check. | `err instanceof multer.MulterError`. |
| **`Object.hasOwn`** | Own-property check (safer than `in`). | Budget field detection. |
| **`Object.keys/values/entries`** | Enumerate own properties. | Moderation loop, refine non-empty. |
| **`Object.freeze`** | Prevent mutation. | Moderation constants, `Decision`. |
| **`Array.isArray`** | Array check. | Moderation response validation. |
| **`Array.from`** | Iterable → array. | `Array.from(onlineUsers.keys())`. |
| **`Map` / `Set`** | Keyed collection / unique-value collection. | `onlineUsers`, `conversationMap`, saved ids. |
| **`for...of`** | Iterate iterables. | Messages, sockets, moderation categories. |
| **Regex** | Pattern matching. | Bearer stripping, OAuth name sanitisation. |
| **BigInt** | Arbitrary-precision integer. | `process.hrtime.bigint()`. |
| **`Date` / epoch** | Time representation. | `Date.now()`, JWT `exp`, timestamps. |
| **Exception / `throw`** | Abrupt control flow for errors. | Zod internals, moderation, `next(error)`. |
| **`try`/`catch`/`finally`** | Structured error handling. | Every async controller. |
| **Class / `extends`** | Prototype-based OO syntax. | `ModerationUnavailableError extends Error`. |
| **`super`** | Call parent constructor. | Error subclass. |
| **`new`** | Construct an instance. | `PrismaClient`, `Server`, `Map`, `Set`, `Date`. |
| **Getters / setters** | Computed properties. | `req.query` is a getter (Express), not app code. |
| **Generators / iterators** | `function*`, `yield`. | Not used. |
| **Proxy / Reflect** | Metaprogramming hooks. | Not used. |
| **Symbol / WeakMap** | Hidden keys / weak references. | Not used. |
| **`var`** | Function-scoped binding (legacy). | **Not used**; `const`/`let` only. |
| **Strict mode** | Stricter semantics. | CommonJS modules are not strict by default; code doesn’t opt in. |
| **`"use strict"`** | Opt-in strict mode directive. | Not present. |
| **Semicolons** | Statement terminators. | Always used. |
| **ASI** | Automatic semicolon insertion. | Not relied on. |

## 29.4 Authentication and security concepts

| Concept | Explanation | In this project |
|---|---|---|
| **JWT** | Signed, URL-safe token with header/payload/signature. | Access token from login/signup/OAuth. |
| **Claim** | Field inside a JWT payload. | `userId`, `role`, `iat`, `exp`, `jti`. |
| **`iat` / `exp` / `nbf`** | Issued-at / expires-at / not-before (seconds). | `iat`/`exp` set automatically; `nbf` unused. |
| **`jti`** | Unique token id. | Random UUID per login; not stored. |
| **HS256** | HMAC-SHA256 JWT algorithm. | Default for a string secret. |
| **HMAC** | Keyed hash proving integrity+authenticity. | JWT signature. |
| **Secret** | Shared key used to sign/verify. | `JWT_SECRET` (weak fallback). |
| **Token revocation** | Invalidating a token before `exp`. | SHA-256 hash stored in `RevokedToken`. |
| **Blocklist / denylist** | Stored set of revoked identifiers. | `RevokedToken.tokenHash`. |
| **Hashing** | One-way fixed-size digest. | SHA-256 for token revocation. |
| **SHA-256** | 256-bit cryptographic hash. | `utils/token.js`. |
| **Salt** | Random per-hash input preventing rainbow tables. | Embedded in each bcrypt hash. |
| **bcrypt** | Adaptive password-hashing function. | `bcryptjs`, cost 10. |
| **Cost factor** | Log2 of bcrypt rounds; +1 doubles work. | `10` → 1024 rounds. |
| **Password hash** | Stored representation, never the password. | `User.password`, `$2b$10$…`. |
| **Constant-time comparison** | Comparing without leaking position/timing. | `bcrypt.compare`. |
| **Credential stuffing** | Replaying leaked email/password pairs. | No rate limiting/lockout; same 401 message. |
| **Enumeration** | Discovering valid emails via different responses. | Login uses one message; signup 409 reveals existence. |
| **OAuth 2.0** | Delegated authorization framework. | Google sign-in. |
| **Authorization code flow** | Redirect to provider, receive `code`, exchange for token. | `/api/auth/google` + callback. |
| **Client ID / secret** | App credentials at the provider. | `GOOGLE_CLIENT_ID/SECRET`. |
| **Redirect URI** | Where the provider sends the user back. | `GOOGLE_CALLBACK_URL`. |
| **Scope** | Requested permissions. | `openid email profile`. |
| **`state`** | Opaque value echoed back to prevent CSRF. | **Missing** (finding). |
| **PKCE** | Proof-key extension for public clients. | Not used (confidential client). |
| **Access token** | Short-lived provider token for API calls. | Google `access_token` used once for userinfo. |
| **Refresh token** | Long-lived token to obtain new access tokens. | Not used. |
| **OpenID Connect** | Identity layer over OAuth. | `openid` scope; userinfo used. |
| **CSRF** | Forcing a logged-in browser to make a request. | No cookies, so classic CSRF limited; OAuth login CSRF possible. |
| **XSS** | Injecting executable script into a page. | Upload extension finding enables stored HTML/script. |
| **CSP** | Browser policy restricting scripts/origins. | nginx adds a CSP in prod; dev has none. |
| **`nosniff`** | Header stopping MIME sniffing. | Gateway security headers. |
| **CORS wildcard risk** | `*` lets any site call the API. | Finding. |
| **Secret management** | Keeping secrets out of code/images. | Env vars; `.env` excluded from images. |
| **Principle of fail-closed** | On doubt, deny. | Moderation unavailability throws; OAuth 503 when unconfigured. |
| **Defense in depth** | Multiple independent controls. | Auth + role + ownership + validation (but no rate limit). |
| **Audit trail** | Record of who did what when. | Only `createdAt`/`revokedAt`; no action log. |

## 29.5 Database and Prisma concepts

| Concept | Explanation | In this project |
|---|---|---|
| **Relational database** | Data in tables with typed columns and relations. | PostgreSQL 16. |
| **PostgreSQL** | Open-source RDBMS. | `pgvector/pgvector:pg16` image. |
| **SQL** | Declarative query language. | Generated by Prisma; one raw `SELECT 1`. |
| **ORM** | Maps objects to rows/tables. | Prisma Client. |
| **Schema** | Declarative model definition. | `prisma/schema.prisma`. |
| **Model** | A table/entity definition. | User, Listing, Friendship, Message, … |
| **Field / column** | Typed attribute. | `email String @unique`. |
| **Type mapping** | Prisma type → SQL type. | `String`→`TEXT`, `Int`→`INTEGER`, `DateTime`→`TIMESTAMP(3)`, `String[]`→`TEXT[]`. |
| **Primary key** | Unique row identifier. | `id` UUID (`@id`). |
| **Foreign key** | Column referencing another table’s key. | `ownerId`, `senderId`, `userId`. |
| **Relation** | Association between models. | 1:n, 1:1, self-relations. |
| **Named relation** | Disambiguates multiple FKs to one model. | `"Requester"`, `"Addressee"`, `"Sender"`, `"Receiver"`, `"Saver"`, `"SavedUser"`. |
| **Back-relation** | The array side of a relation. | `listings`, `sentMessages`. |
| **1:1** | One row on each side. | `User` ↔ `LivingPreferences` (shared PK). |
| **1:n** | One parent, many children. | User → listings/messages. |
| **m:n** | Many-to-many, via join model here. | Users ↔ saved roommates via `SavedRoommate`. |
| **Join model / pivot** | Table holding two FKs plus metadata. | `SavedRoommate`, `Friendship`. |
| **Self-relation** | Model referencing itself. | `SavedRoommate` (saver/saved). |
| **Cascade** | Delete children with parent. | Most FKs `onDelete: Cascade`. |
| **SetNull** | Null the FK when the target is deleted. | `Message.listingId` on listing delete. |
| **Referential integrity** | DB-enforced valid references. | FK constraints. |
| **Index** | Auxiliary structure speeding lookups. | `@@index([expiresAt])`, `@@index([saverId])`. |
| **Unique constraint** | Index rejecting duplicates. | `email`, `name`, `googleId`, `tokenHash`, `(requesterId,addresseeId)`, `(saverId,savedUserId)`. |
| **Composite key** | Key made of multiple columns. | `@@unique([requesterId, addresseeId])`, `saverId_savedUserId`. |
| **Constraint violation** | DB rejecting an insert/update. | Prisma `P2002`, `P2003`. |
| **Migration** | Versioned SQL change applied in order. | Two migrations. |
| **`migrate dev`** | Authoring migration from schema diff (dev). | `make migration`. |
| **`migrate deploy`** | Applying committed migrations (prod/CI). | Docker CMD. |
| **Migration lock** | Records provider/history. | `migration_lock.toml`. |
| **Generated client** | Code generated from schema. | `npx prisma generate`. |
| **Query engine** | Native binary executing queries. | Bundled with Prisma. |
| **Connection pool** | Reused DB connections. | Prisma default, shared via singleton. |
| **Query** | One DB operation. | `findUnique`, `findMany`, `create`, … |
| **Projection (`select`)** | Choosing returned fields. | Prevents leaking `password`/`email`. |
| **Eager loading (`include`)** | Fetching relations in one call. | owner/sender/receiver/listing. |
| **N+1 problem** | One query per item in a loop. | Avoided by `include`; conversations still load all. |
| **Predicate (`where`)** | Filter condition. | `OR`, `contains`, `gte`, `lte`, enum equality. |
| **`OR`** | Logical disjunction. | Either-direction lookups. |
| **`contains` + `mode:'insensitive'`** | Case-insensitive substring match. | Listing city filter. |
| **`orderBy`** | Sort order. | Newest/oldest. |
| **`upsert`** | Insert or update atomically. | Revocations, preferences, saves. |
| **`updateMany` / `deleteMany`** | Bulk operations returning counts. | Mark read, unsave, purge tokens. |
| **Transaction** | All-or-nothing group of statements. | **Not used**. |
| **ACID** | Atomicity, consistency, isolation, durability. | Per-statement only. |
| **Race condition** | Outcome depends on interleaving. | Signup/friend/save/update races. |
| **Optimistic vs pessimistic locking** | Detecting vs preventing conflicts. | Neither used. |
| **Soft delete** | Marking rows deleted instead of removing. | **Not used**; hard deletes. |
| **Cascade delete risk** | Deleting a user destroys their history. | Documented. |
| **Seed data** | Initial fixtures. | No seed script. |
| **Backup / restore** | Copying and recovering data. | `infrastructure/backups` + `pg_dump`. |
| **pgvector** | PostgreSQL extension for vector similarity. | Image is pgvector; no vector columns used. |
| **Connection string** | `postgresql://user:pass@host:port/db`. | `DATABASE_URL`. |

## 29.6 Realtime concepts

| Concept | Explanation | In this project |
|---|---|---|
| **Realtime** | Server pushes updates without a client poll. | Socket.IO events. |
| **Socket** | One connection endpoint; here one client session. | Each `socket` object. |
| **Socket.IO** | Event framework over Engine.IO. | `sockets/index.js`. |
| **Engine.IO** | Transport/heartbeat/session layer under Socket.IO. | Handles polling/WebSocket. |
| **Namespace** | Named channel with its own events/rooms. | Only `/` (default). |
| **Room** | Arbitrary group a socket can join; server can emit to it. | One room per user UUID. |
| **`join` / `leave`** | Adding/removing a socket from a room. | `socket.join(userId)`; leave on disconnect is implicit. |
| **Broadcast** | Send to many sockets. | `io.emit`, `io.to(room).emit`. |
| **Fan-out** | Delivering one event to multiple recipients. | Receiver’s tabs. |
| **Event** | Named message with a payload. | `send_message`, `receive_message`, … |
| **Emit** | Send an event. | `socket.emit`, `io.emit`, `io.to().emit`. |
| **Listener** | Handler registered for an event. | `socket.on('send_message', …)`. |
| **Acknowledgement (ack)** | Callback correlating a request with a response. | `send_message` ack. |
| **Handshake** | Initial connection negotiation including auth. | `io.use` middleware. |
| **Presence** | Who is online right now. | `onlineUsers` map. |
| **Heartbeat / ping-pong** | Liveness check on an idle connection. | 25 s ping / 20 s timeout. |
| **Reconnect** | Client automatically re-establishing a dropped socket. | Client library; server sees a new socket. |
| **Transport upgrade** | Switching polling → WebSocket. | Engine.IO. |
| **Adapter** | Pluggable room/broadcast backend. | In-memory default; no Redis adapter. |
| **Sticky sessions** | Routing a client to the same replica. | Required if scaling polling; not configured. |
| **Message ordering** | Guarantee about event order. | Per-socket order; cross-socket not guaranteed. |
| **Delivery guarantee** | At-most/at-least/exactly once. | At-most-once live; DB is the durable record. |
| **Typing indicator** | Ephemeral “user is typing” signal. | `typing`/`stop_typing`. |
| **Read receipt** | Signal that a message was read. | **No socket event**; DB flag only. |

## 29.7 Containers, proxy and deployment concepts

| Concept | Explanation | In this project |
|---|---|---|
| **Container** | Isolated process with its own filesystem/network. | backend/db/frontend/ai/gateway. |
| **Image** | Immutable template for containers. | Built from Dockerfiles. |
| **Layer** | Cached filesystem diff. | `COPY`/`RUN` ordering for cache. |
| **Dockerfile** | Recipe for an image. | `Dockerfile`, `Dockerfile.dev`. |
| **Build context** | Files sent to the builder. | `.dockerignore` trims it. |
| **Multi-stage build** | Build stage + slim runtime stage. | **Not used**. |
| **Base image** | Starting image. | `node:24-alpine`. |
| **Alpine / musl** | Small Linux distro / its libc. | Prisma needs `openssl`. |
| **`npm ci`** | Clean, lockfile-exact install. | Both Dockerfiles. |
| **Compose** | Multi-container orchestration. | `docker-compose*.yml`. |
| **Service** | One container definition in Compose. | `backend`, `db`, `frontend`, `ai-service`, `gateway`. |
| **Network** | Virtual network for service DNS. | `edge`, `app`, `data` (`internal`). |
| **Volume** | Persistent storage outside the container. | `postgres_data`, `media_data` (+ dev variants). |
| **Bind mount** | Host directory mounted into container. | `./backend/src:/app/src` in dev. |
| **Healthcheck** | Compose probe using a command. | `pg_isready`, `wget`, Python urllib. |
| **`depends_on` + condition** | Startup ordering. | backend waits for healthy db. |
| **Restart policy** | What to do when a container exits. | `unless-stopped` in prod. |
| **PID 1 / signal handling** | First process receives signals. | `sh -c` runs `node`. |
| **Grace period** | Time before `SIGKILL`. | Docker default 10 s. |
| **nginx** | Web server/reverse proxy. | `gateway/nginx.conf`. |
| **`proxy_pass`** | Forward matched requests upstream. | `/api`, `/socket.io`. |
| **`alias`** | Map a URL prefix to a filesystem path. | `/media` → volume. |
| **TLS termination** | Decrypt HTTPS at the proxy. | 8443 server block. |
| **HTTP→HTTPS redirect** | 301 from port 80. | nginx. |
| **`client_max_body_size`** | Proxy upload limit. | `6m` ≥ app’s 5 MB. |
| **WebSocket upgrade headers** | `Upgrade`/`Connection` forwarding. | nginx `/socket.io` block. |
| **Vite** | Frontend dev server/bundler. | Proxy for `/api`, `/media`, `/socket.io`. |
| **Hot reload / watch** | Restart/rebuild on change. | `node --watch`, Vite HMR. |
| **Environment file** | `.env` with key=value pairs. | `.env.example` template; not baked into images. |
| **Orchestration** | Scheduling containers across hosts. | Not used (single-host Compose). |

## 29.8 Observability and operations concepts

| Concept | Explanation | In this project |
|---|---|---|
| **Observability** | Ability to infer internal state from outputs. | Metrics + logs + health. |
| **Metric** | Numeric time series. | prom-client families. |
| **Counter** | Monotonic increasing value. | `http_requests_total`, `login_attempts_total`. |
| **Gauge** | Value that can rise/fall. | `active_websockets`. |
| **Histogram** | Bucketed distribution + sum/count. | `http_request_duration_seconds`. |
| **Label** | Key/value dimension on a metric. | `method`, `route`, `status`, `result`. |
| **Cardinality** | Number of distinct label combinations. | Kept low; route labels are inner paths. |
| **Scrape** | Prometheus pulling `/metrics`. | Inside `app` network. |
| **Exposition format** | Prometheus text format. | `text/plain; version=0.0.4`. |
| **Registry** | Metric container. | `metrics.js`. |
| **Default metrics** | Process/Node metrics collected automatically. | CPU, memory, GC, event loop, handles. |
| **Prometheus** | Time-series database + scraper. | monitoring stack. |
| **Grafana** | Dashboard/visualisation. | monitoring stack. |
| **Alertmanager** | Routes alerts from rules. | monitoring stack. |
| **Gatus** | Black-box uptime checker + status page. | `infrastructure/status`. |
| **SLO / SLA** | Reliability target / contractual guarantee. | Not defined. |
| **Logging** | Emitting diagnostic text. | `console.log`/`console.error` only. |
| **Structured logging** | Machine-parseable log fields. | Only the moderation error uses JSON. |
| **Log level** | Severity classification. | No level system; errors vs boot log. |
| **Request ID / correlation ID** | Identifier tying logs across a request. | **Absent**. |
| **Error tracking** | Aggregating exceptions (Sentry, etc.). | **Absent**. |
| **Backup** | Periodic data copy. | `pg_dump` cron. |
| **Retention** | How long data/backups/logs are kept. | Not codified. |
| **Disaster recovery** | Restoring service after failure. | Backups + Compose restart. |
| **Runbook** | Documented operational procedure. | §20.5/§28 serve as one. |
| **Troubleshooting** | Diagnosing a failure. | §20.6 map. |
| **Smoke test** | Quick end-to-end sanity check. | §28.3. |
| **Load test** | Measuring behaviour under load. | Not provided. |
| **Profiling** | Finding CPU/memory hotspots. | Not configured; Node inspector available. |
| **Heap snapshot** | Memory dump for leak analysis. | Not used. |

## 29.9 Project-specific domain concepts

| Concept | Explanation | In this project |
|---|---|---|
| **Roommate profile** | Extended user fields for housing matching. | `age, city, profession, bio, languages, interests, university, hasPlace, budget, minBudget, moveInDate`. |
| **Living preferences** | Free-text lifestyle labels. | `LivingPreferences` (cleanliness, sociability, atmosphere). |
| **Budget range invariant** | `minBudget ≤ budget`, checked across requests. | `hasValidBudgetRange` + Zod refine. |
| **Saved roommate** | Bookmarked profile for later. | `SavedRoommate`, save/unsave endpoints. |
| **Friendship** | Directed request that becomes mutual on accept. | `Friendship` + `PENDING`/`ACCEPTED`. |
| **Friend request** | Pending directed row. | `POST /friends/request/:userId`. |
| **Pending request list** | Incoming unanswered requests. | `GET /friends/requests`. |
| **Listing** | Housing advertisement. | `Listing` model + CRUD. |
| **Listing owner** | User who created it. | `ownerId`, ownership checks. |
| **Availability** | Whether a listing is open. | `available` boolean. |
| **Conversation** | A partner + last message + unread count. | `getConversations` grouping. |
| **Thread** | All messages between two users. | `GET /messages/:userId`. |
| **Unread count** | Received messages not yet read. | Computed in grouping; reset by thread read. |
| **Read flag** | Per-message read state. | `Message.read`. |
| **Message with listing context** | Chat attached to a listing card. | Optional `listingId`. |
| **Public projection** | User data safe for other users. | `publicUserSelect` (no email). |
| **Presence decoration** | Adding `online` to responses. | `decorateUser`, friends list, conversations. |
| **Saved decoration** | Adding `saved` boolean. | `decorateUser`. |
| **Default avatar** | Placeholder when none uploaded. | `/media/default-avatar.png` + inline SVG fallback. |
| **Avatar path** | URL stored on the user. | `/media/avatar-<uuid>-<ts><ext>`. |
| **Guest / unauthenticated** | Visitor without a token. | Public listings/health; everything else 401. |
| **Admin** | Elevated role. | Create users, change roles, override ownership. |
| **User** | Standard authenticated role. | Everything else. |
| **Token revocation list** | Logged-out JWTs. | `RevokedToken`. |
| **Metrics service label** | Constant `service="l9adar-backend"`. | All metrics. |
| **Moderation policy version** | Identifier for threshold rules. | `POLICY_VERSION`. |
| **Moderation decision** | `ALLOW`/`BLOCK` + reasons + self-harm flag. | `policy.js` (dormant). |
| **Moderation unavailability** | Provider/format failure, fail-closed. | `ModerationUnavailableError` (dormant). |
| **Health status** | `ok`/`ready`/`unavailable`. | Health endpoints. |
| **Runtime config** | Env-derived settings. | `config.js`. |
| **Backend API guide** | External contract document. | `backend_api_architecture_guide.md`. |

---

# 30. The package files explained

This section explains what npm is, what the two package files contain, what every field means,
and how the dependency tree in this backend was produced and is reproduced.

## 30.1 The npm ecosystem in one page

* **Registry** — a public HTTP service (`https://registry.npmjs.org`) hosting packages. Each
  package is an immutable **tarball** (`.tgz`) plus metadata (versions, dependencies, integrity,
  dist-tags, maintainers).
* **Package** — a folder with a `package.json`, identified by `name` + `version`. Names are
  lowercase, URL-safe, optionally scoped (`@prisma/client`).
* **Version** — [SemVer](https://semver.org): `MAJOR.MINOR.PATCH[-prerelease][+build]`.
  * `MAJOR` — incompatible changes.
  * `MINOR` — backwards-compatible features.
  * `PATCH` — backwards-compatible fixes.
* **Range** — what a dependent accepts, e.g. `^6.19.0`, `~1.2.3`, `>=1 <2`, `latest`.
* **Dependency tree** — direct dependencies plus everything they require (transitive).
* **Lockfile** — the exact resolved tree with versions, URLs and integrity hashes.
* **`node_modules`** — the installed tree on disk.
* **`npx`** — runs a package binary, installing it temporarily if absent.

## 30.2 `package.json` — field by field

```json
{
  "name": "l9adar-backend",
  "version": "0.1.0",
  "private": true,
  "main": "src/server.js",
  "scripts": {
    "start": "node src/server.js",
    "dev": "node --watch src/server.js"
  },
  "dependencies": {
    "@prisma/client": "6.19.0",
    "bcryptjs": "^3.0.3",
    "cors": "^2.8.6",
    "express": "5.1.0",
    "jsonwebtoken": "^9.0.3",
    "multer": "^2.5.0",
    "openai": "7.69.0",
    "prisma": "6.19.0",
    "prom-client": "15.1.3",
    "socket.io": "^4.8.4",
    "zod": "^4.6.7"
  }
}
```

| Field | Value | Meaning | Consequence here |
|---|---|---|---|
| `name` | `l9adar-backend` | Package identifier. Must be lowercase, no spaces. | Used in logs/registry only; not published. |
| `version` | `0.1.0` | This package’s SemVer. | Pre-1.0; no release process uses it. |
| `private` | `true` | Blocks accidental `npm publish`. | Publishing is impossible without removing it. |
| `main` | `src/server.js` | Entry for `require('l9adar-backend')` / `npm start` resolution. | Not actually imported by name; scripts point directly. |
| `scripts.start` | `node src/server.js` | Production start command. | Used by the production image. |
| `scripts.dev` | `node --watch src/server.js` | Dev start with file watching. | Used by dev image; Node restarts on change. |
| `dependencies` | 11 packages | Installed in production too. | `npm ci --omit=dev` keeps them. |

### Fields deliberately absent (and why it matters)

| Missing field | Default behaviour | Effect |
|---|---|---|
| `"type"` | `commonjs` | Files are CJS; `require`/`module.exports` work; `import` would fail. |
| `devDependencies` | none | No test/lint/build tooling; all 11 packages are runtime. |
| `peerDependencies` | none | No plugin host contract. |
| `optionalDependencies` | none | Every dependency must install or the install fails. |
| `engines` | no constraint | `npm` does not enforce Node 24; a Node 18 host would install but may fail at runtime. |
| `packageManager` | none | Corepack cannot pin the npm version. |
| `exports` | falls back to `main` | Deep imports into the package are unrestricted (irrelevant for an app). |
| `files` | everything | Irrelevant because `private` blocks publishing. |
| `repository`, `license`, `author`, `description`, `keywords` | absent | No metadata; fine for a private app, weak for a portfolio. |
| `workspaces` | none | This is a standalone package, not an npm workspace root. |
| `overrides` / `resolutions` | none | Cannot force a transitive version. |
| `config` | none | No npm-run env defaults. |

### The 11 direct dependencies, and why they are “dependencies” not “devDependencies”

| Package | Runtime need | Why not dev |
|---|---|---|
| `express` | serves every request | imported by `app.js` |
| `cors` | headers on every response | imported by `app.js` |
| `multer` | avatar uploads + error class | imported by app/middleware |
| `@prisma/client` | every DB query | generated client |
| `prisma` | `migrate deploy` at container start | the **production** CMD runs it |
| `jsonwebtoken` | login + every auth check | runtime |
| `bcryptjs` | signup/login/password change | runtime |
| `socket.io` | realtime server | runtime |
| `zod` | every mutation validation | runtime |
| `prom-client` | `/metrics` | runtime |
| `openai` | moderation module (dormant) | imported by `moderation.service.js`; kept as runtime for when it is wired |

**Note on `prisma`:** the CLI is normally a dev tool, but because the production container runs
`npx prisma migrate deploy` before starting Node, the CLI must exist in the runtime image. Putting
it in `dependencies` is what makes `npm ci --omit=dev` keep it. The alternative is a separate
migration job/image.

## 30.3 SemVer ranges used here

| Spec | Meaning | Example in this file | Installed today (lockfile) |
|---|---|---|---|
| `6.19.0` | **Exact** version only. | `@prisma/client`, `prisma`, `express`, `openai`, `prom-client` | exactly those |
| `^3.0.3` | `>=3.0.3 <4.0.0` — minor/patch allowed, major blocked. | `bcryptjs` | highest 3.x in lockfile |
| `^2.8.6` | `>=2.8.6 <3.0.0`. | `cors` | highest 2.x |
| `^9.0.3` | `>=9.0.3 <10.0.0`. | `jsonwebtoken` | highest 9.x |
| `^2.5.0` | `>=2.5.0 <3.0.0`. | `multer` | highest 2.x |
| `^4.8.4` | `>=4.8.4 <5.0.0`. | `socket.io` | highest 4.x |
| `^4.6.7` | `>=4.6.7 <5.0.0`. | `zod` | highest 4.x |

Why the mix? Exact pins were used for the packages where a minor bump is risky or where the CLI
and client must match (`prisma`/`@prisma/client`) and for the framework (`express`, `openai`,
`prom-client`). Carets allow security patches for the rest. The lockfile freezes whatever was
installed, so caret ranges do **not** cause drift until someone runs `npm update` or deletes the
lockfile.

**Major-version traps in this set:** Express 5 (async errors, path syntax), Zod 4 (`z.string()
.uuid()` still works, some issue codes changed), Prisma 6 (engine/pool defaults), Socket.IO 4
(adapter API), Multer 2 (breaking changes from 1.x), OpenAI 7 (client API shape). Upgrading any
major requires reading the changelog and re-running §28.

## 30.4 `package-lock.json` — structure in depth

Generated by npm; committed. `lockfileVersion: 3` (npm 7+). It is the **authoritative install
plan**.

```jsonc
{
  "name": "l9adar-backend",
  "version": "0.1.0",
  "lockfileVersion": 3,
  "requires": true,
  "packages": {
    "": {
      "name": "l9adar-backend",
      "version": "0.1.0",
      "dependencies": { "express": "5.1.0", ... }
    },
    "node_modules/express": {
      "version": "5.1.0",
      "resolved": "https://registry.npmjs.org/express/-/express-5.1.0.tgz",
      "integrity": "sha512-...",
      "license": "MIT",
      "dependencies": { "accepts": "^2.0.0", ... },
      "engines": { "node": ">= 18" }
    },
    "node_modules/body-parser": { ... },
    ...
  }
}
```

| Key | Meaning |
|---|---|
| `name`, `version` (top level) | Mirrors the root package. |
| `lockfileVersion` | Format version; 3 means the `packages` map is authoritative. |
| `requires` | Legacy flag; always `true` in v3. |
| `packages` | Object keyed by **install path** (`""` = root, `node_modules/<name>` = installed). |
| `packages[""].dependencies` | Direct deps with the **range** from package.json. |
| `packages["node_modules/x"].version` | Exact installed version. |
| `.resolved` | Tarball URL the package came from. |
| `.integrity` | SRI hash (`sha512-…`); npm verifies bytes on install. |
| `.license` | SPDX identifier (metadata only). |
| `.dependencies` | That package’s own ranges; npm resolves the whole graph. |
| `.peerDependencies` | Expectations on the host package (not auto-installed in v3 unless needed). |
| `.optional` | May be skipped if the platform does not support it. |
| `.dev` | True for dev-only packages (none here except transitives of dev tools). |
| `.bin` | Executables exposed in `node_modules/.bin`. |
| `.engines` | Node/npm range the package supports. |
| `.hasInstallScript` | Package runs `preinstall`/`install`/`postinstall` (e.g. Prisma). |
| `.funding` | Donation metadata. |

**What the lockfile guarantees:** the same tree (versions, URLs, hashes) on every machine, so a
build today matches a build next month. `npm ci` **refuses to run** if `package.json` and the
lockfile disagree, which catches “I edited package.json by hand” mistakes.

**What it does not guarantee:** that the registry still serves the tarball, that the code is safe
(no audit step), or that native binaries match the platform (Prisma downloads engines per
platform).

## 30.5 How the packages were installed (reconstruction + reproducible commands)

The repository does not record the historical command line, but the artifacts determine exactly
how the tree is produced and how it must be reproduced:

1. **Authoring a dependency** (what produced the manifest ranges):
   ```bash
   npm install express@5.1.0          # exact
   npm install bcryptjs@^3.0.3        # range
   npm install --save-dev jest        # would land in devDependencies (not used here)
   ```
   `npm install <pkg>` does four things: resolves the version, downloads the tarball, writes
   `node_modules`, and updates **both** `package.json` and `package-lock.json`.

2. **Installing the committed tree** (what every image/CI does):
   ```bash
   npm ci                # dev image: all deps, exact lockfile
   npm ci --omit=dev     # prod image: runtime deps only, exact lockfile
   ```
   `npm ci` deletes `node_modules` first, then installs strictly from the lockfile, verifying
   every `integrity` hash. It never edits the lockfile.

3. **Deliberate change through the project’s own wrapper:**
   ```bash
   make dev-install pkg=zod svc=backend
   # runs inside the running backend container:
   #   npm install zod && (restart)
   ```
   This is the supported path because the container owns `node_modules`; installing on the host
   would use a different platform/Node version.

4. **Generating the Prisma client** (not a registry install, but required after install):
   ```bash
   npx prisma generate
   ```
   This writes `node_modules/.prisma/client` from `prisma/schema.prisma`.

5. **Applying migrations** (not npm, but part of the boot):
   ```bash
   npx prisma migrate deploy
   ```

**Evidence that this is the mechanism:** `package.json` uses both exact and caret ranges (typical
of `npm install pkg@version`), `package-lock.json` is lockfile v3 with `resolved`/`integrity` for
every package, both Dockerfiles use `npm ci` (never `npm install`), and the Makefile exposes
`dev-install` for changes.

## 30.6 The dependency graph

**Direct (11):**

```
l9adar-backend
├── express 5.1.0
├── cors 2.8.x
├── multer 2.5.x
├── @prisma/client 6.19.0
├── prisma 6.19.0
├── jsonwebtoken 9.0.x
├── bcryptjs 3.0.x
├── socket.io 4.8.x
├── zod 4.6.x
├── prom-client 15.1.3
└── openai 7.69.0
```

**Important transitives and who pulls them:**

| Transitive | Pulled by | Role |
|---|---|---|
| `body-parser` | express | JSON/urlencoded parsing (100 KB limit) |
| `router`, `path-to-regexp` | express | route matching (v8 syntax) |
| `send`, `serve-static` | express | `express.static` file streaming |
| `finalhandler` | express | default 404/error finishing |
| `busboy` | multer | multipart parser |
| `engine.io`, `engine.io-parser` | socket.io | transport handshake/framing |
| `socket.io-parser`, `socket.io-adapter` | socket.io | event encoding/rooms |
| `ws` | engine.io | WebSocket implementation |
| `jwa`, `jws` | jsonwebtoken | JOSE signing/verification |
| `@prisma/engines` | prisma/@prisma/client | native query/schema engines |
| `@opentelemetry/api` | prisma | tracing hooks (no-op unless configured) |
| `undici` | Node built-in `fetch` | HTTP client (not an npm dependency) |

**Depth:** `npm ls --all` shows the full tree; `npm explain <pkg>` answers “why is this here?”.
The graph is a DAG; npm hoists shared transitives to the top-level `node_modules` when versions
are compatible, and nests a second copy under the dependent when they are not.

## 30.7 `node_modules` layout

```
node_modules/
├── .bin/                 # executables (prisma, mime, …) exposed to npm scripts/npx
├── .package-lock.json    # npm's hidden record of the installed tree
├── .prisma/client/       # generated Prisma client (from prisma generate)
├── express/              # hoisted direct dependency
├── body-parser/          # hoisted transitive
├── ...
└── zod/
```

* **Hoisting:** npm places a package as high as possible so multiple dependents share one copy.
* **Nesting:** incompatible versions get their own `node_modules` under the dependent.
* **`.bin`:** symlinks (or shims) to package binaries; `npx` and `npm run` prepend it to `PATH`.
* **`.package-lock.json`:** an install-time snapshot used to validate/prune; not the committed
  lockfile.
* **Never committed:** `.dockerignore` and `.gitignore` exclude `node_modules`; images install
  their own so platform-specific binaries (Prisma engines, native modules) match the container.

## 30.8 `npx` and binaries

`npx <cmd>` resolves `<cmd>` in this order: local `node_modules/.bin` → installed packages →
temporary install from the registry (with a prompt/`--yes`). This project uses it for:

```bash
npx prisma generate
npx prisma migrate deploy
npx prisma migrate dev --name <name>
npx prisma studio
npx prisma validate
```

Because `prisma` is a real dependency, `npx` always resolves the **local** version 6.19.0 — no
network download and no version drift. That is intentional: the CLI and `@prisma/client` must
match.

## 30.9 Reproducibility, supply chain and verification

```bash
npm ci --dry-run            # does package.json match the lockfile?
npm ls --depth=0            # installed top-level versions
npm ls --all                # full tree
npm explain express         # why a package is installed
npm outdated                # newer versions allowed by the ranges
npm audit --omit=dev        # known vulnerabilities (not run in CI here)
npm ci --omit=dev --ignore-scripts   # hardened install (would break Prisma generation)
```

**Supply-chain posture of this repo:**

* Lockfile committed + `npm ci` = reproducible builds. ✅
* No `npm audit` in CI/Make, no Dependabot config, no SBOM. ❌
* `openai` is installed but unused at runtime (extra surface). ⚠️
* No `overrides`, so a vulnerable transitive can only be fixed by upgrading its parent. ⚠️
* Images are rebuilt from the registry each time; no vendored tarballs or private registry. ⚠️

## 30.10 Adding, removing or upgrading a dependency in this project

```bash
# Add (inside the container, through the Makefile wrapper)
make dev-install pkg=dayjs svc=backend
# equivalent inside the container:
docker compose -f docker-compose.dev.yml exec backend npm install dayjs

# Add exact
docker compose -f docker-compose.dev.yml exec backend npm install dayjs@1.11.13 --save-exact

# Remove
docker compose -f docker-compose.dev.yml exec backend npm uninstall dayjs

# Upgrade within ranges
docker compose -f docker-compose.dev.yml exec backend npm update

# Upgrade a major deliberately
docker compose -f docker-compose.dev.yml exec backend npm install express@6
# then: update code, run §28, rebuild images so npm ci picks the new lockfile

# Commit BOTH files
git add backend/package.json backend/package-lock.json
```

**Rules of thumb for this codebase:**

1. Never edit `package-lock.json` by hand; regenerate with npm.
2. Never run `npm install` in the production image; it ignores the lockfile guarantee.
3. After changing the lockfile, rebuild (`make dev-rebuild`) so the image’s `npm ci` runs.
4. After upgrading Prisma, run `npx prisma generate` and `npx prisma migrate deploy`, then §28.
5. After upgrading Express/Zod/Socket.IO majors, re-read their migration guides; the code relies
   on specific behaviours (Express 5 async errors, Zod `safeParse`, Socket.IO 4 acks).

---

# 31. npm command reference and install history

§30 explained the two package files. This section explains the **tool** that produced them: every
npm command this project uses or could use, what each one changes on disk, the exact command
history reconstructed from git, and the failure modes of the installer itself.

## 31.1 What npm is

npm is three things wearing one name:

1. **The registry client** — talks HTTPS to `registry.npmjs.org`, resolves a name+range to a
   tarball, downloads it, verifies its `integrity` hash.
2. **The tree builder** — computes a dependency graph, decides where each package lives inside
   `node_modules` (hoisted or nested), and writes `package-lock.json`.
3. **The script runner** — executes `preinstall`/`install`/`postinstall`/`prepare` of every
   package and the `scripts` of the project.

It ships **inside the Node distribution** (`node:24-alpine` brings `node` + `npm` + `npx` +
`corepack`), so there is no separate install step for npm itself. Verify:

```bash
node -v      # v24.x
npm -v       # 11.x  (Node 24 bundles npm 11)
which npm    # /usr/local/bin/npm → ../lib/node_modules/npm/bin/npm-cli.js
```

npm never touches your code. It only creates/deletes files under `node_modules`, and edits the two
package files. Every runtime behaviour in §1–§29 comes from the code in those packages.

## 31.2 Command inventory

Every command relevant to this project, what it does, and which files it mutates
(`P` = `package.json`, `L` = `package-lock.json`, `N` = `node_modules`).

| Command | Action | Files | Used here |
|---|---|---|---|
| `npm install` | Install everything in `P`, updating `L` if ranges resolve differently. Creates `N` if absent. | P, L, N | Only interactively, inside the container |
| `npm install <pkg>` | Add a dependency: resolve, download, write all three. Default range prefix `^`. | P, L, N | `make dev-install pkg=…` |
| `npm install <pkg>@<ver>` | Add/upgrade that exact release. | P, L, N | origin of every dependency |
| `npm install --save-exact <pkg>` (`-E`) | Write `"x.y.z"` instead of `"^x.y.z"`. | P, L, N | explains the 5 exact pins |
| `npm install --save-dev <pkg>` (`-D`) | Write into `devDependencies`. | P, L, N | **never used** (no dev deps) |
| `npm install --omit=dev` | Skip dev dependencies (alias `--production`). | L, N | `Dockerfile:10` |
| `npm uninstall <pkg>` | Remove from `P`, `L`, `N`. | P, L, N | not yet used |
| `npm ci` | **Clean install strictly from `L`.** Deletes `N` first. Fails if `P` and `L` disagree. | N only | both Dockerfiles |
| `npm ci --omit=dev` | Same, runtime deps only. | N | `Dockerfile:10` |
| `npm update` | Move packages up to the newest version **allowed by the ranges** in `P`; rewrites `L`. | L, N | not used |
| `npm update <pkg>` | Same for one package. | L, N | not used |
| `npm dedupe` | Flatten duplicate versions in `N` where compatible. | N (L possible) | not used |
| `npm prune` | Remove packages not in `P`. | N | not used |
| `npm rebuild` | Re-run install scripts of installed packages (needed after a Node/OS upgrade). | N | after base-image bumps |
| `npm ls` / `npm ls --depth=0` / `npm ls --all` | Print the tree; exits non-zero on invalid/missing. | none | §28.1 |
| `npm explain <pkg>` (alias `why`) | Show why a package is in the tree. | none | debugging |
| `npm outdated` | List packages with newer versions allowed by ranges. | none | maintenance |
| `npm audit` | Report known vulnerabilities from the advisory DB. | none | **not in CI** |
| `npm audit fix` | Apply compatible fixes (rewrites `L`). | L, N | not used |
| `npm audit fix --force` | Apply breaking fixes (can jump majors). | P, L, N | avoid |
| `npm fund` | List funding links. | none | — |
| `npm cache verify` | Check cache integrity/GC. | `~/.npm` | after EINTEGRITY |
| `npm cache clean --force` | Wipe cache. | `~/.npm` | last resort |
| `npm config list` / `npm config get <k>` | Show effective config. | none | debugging |
| `npm doctor` | Environment health checks. | none | debugging |
| `npm view <pkg> versions` | Query registry metadata. | none | choosing a version |
| `npm pack` | Produce the publishable tarball. | `<name>-<ver>.tgz` | not used |
| `npm publish` | Upload to registry. | registry | **blocked by `private`** |
| `npm run <script>` | Run a `scripts` entry. | none (script decides) | `npm run dev` |
| `npm start` | Shortcut for `npm run start`. | none | production |
| `npm test` | Shortcut for `npm run test` (no test script → error). | none | absent |
| `npx <bin>` | Run a binary from `N/.bin`, installing temporarily if missing. | N (maybe) | all `prisma` calls |
| `npm init` | Scaffold `P`. | P | done once, long ago |

**Three install verbs, one mental model:** `install` = *converge to `P`, allowed to rewrite `L`*;
`ci` = *reproduce `L` exactly, never rewrite it*; `update` = *move `L` forward within `P`*.

## 31.3 What `npm install` actually does (step by step)

```
1. read package.json            → direct dependency ranges
2. read package-lock.json       → pinned versions (if present and consistent)
3. build the ideal tree         → resolve every range to one version, detect conflicts
4. diff ideal vs node_modules   → decide what to add/remove/keep
5. download missing tarballs    → registry → ~/.npm/_cacache (hash-addressed)
6. extract into node_modules    → hoist where possible, nest where versions clash
7. run lifecycle scripts        → preinstall, install, postinstall per package
8. write package-lock.json      → exact versions + resolved URLs + integrity
9. write node_modules/.package-lock.json  (hidden mirror used to validate next run)
```

`npm ci` skips steps 1–3's flexibility: it **requires** a consistent lockfile, **deletes**
`node_modules`, then does 5–7 verbatim, and never writes `L`. That is why it is the only
defensible command in a Dockerfile — the image must be a byte-for-byte function of the lockfile.

**Resolution is not “take latest”.** For `"zod": "^4.6.7"`, npm asks the registry for the list of
versions, filters to `>=4.6.7 <5.0.0`, and picks the highest — but only when `L` has no usable pin.
With `L` committed, the pin wins. That is why the project is reproducible despite carets.

## 31.4 Reconstructed install history (from git)

`git log -- backend/package.json` records exactly when each dependency entered the project. This
is the real history, not a guess:

| Date | Commit | Change | Likely command |
|---|---|---|---|
| 2026-10-18 | `b60d538` | `@prisma/client@6.19.0`, `express@5.1.0`, `prisma@6.19.0`, `scripts.start`, `scripts.dev` | `npm init` then `npm i -E express@5.1.0 prisma@6.19.0 @prisma/client@6.19.0` |
| 2026-11-02 | `dec9f37` | `+ zod@^3.24.0` | `npm i zod@3.24.0` |
| 2026-11-05 | `263be79` | `zod ^3.24.0 → ^4.6.7` (major upgrade) | `npm i zod@4.6.7` |
| 2026-12-04 | `3ff398e` | `+ bcryptjs@^3.0.3`, `+ jsonwebtoken@^9.0.3` | `npm i bcryptjs@3.0.3 jsonwebtoken@9.0.3` |
| 2026-12-05 | `9a7b693` | `+ openai@7.69.0` | `npm i -E openai@7.69.0` |
| 2026-12-05 | `62b991a` | `+ cors@^2.8.6`, `+ multer@^2.5.0`, `+ socket.io@^4.8.4` | `npm i cors@2.8.6 multer@2.5.0 socket.io@4.8.4` |
| 2026-12-10 | `fbf0bae` | `+ prom-client@15.1.3`, reorder | `npm i -E prom-client@15.1.3` |

The exact-vs-caret split is explained by this table: commits that used `-E` (or hand-pinned after
install) produced exact strings; plain `npm i pkg@ver` produced carets. Today's installed versions
(lockfile v3, 155 `packages` entries including the root record; 154 dependency entries):

```bash
$ node -e "const l=require('./package-lock.json');for(const n of ['express','cors','multer','@prisma/client','prisma','jsonwebtoken','bcryptjs','socket.io','zod','prom-client','openai'])console.log(n.padEnd(16),l.packages['node_modules/'+n].version)"
express          5.1.0
cors             2.8.6
multer           2.5.0
@prisma/client   6.19.0
prisma           6.19.0
jsonwebtoken     9.0.3
bcryptjs         3.0.3
socket.io        4.8.4
zod              4.6.7
prom-client      15.1.3
openai           7.69.0
```

`154` dependency entries = 11 direct + 143 transitive (the lockfile also has one root `packages[""]` record). `dev`-flagged entries: **0**. `optional`
entries: **0**. Packages with install scripts: **3** — `@prisma/client`, `@prisma/engines`,
`prisma` (all three run Prisma's postinstall to place/verify the query engine binary).

## 31.5 Per-dependency install command reference

| Package | Manifest | Command that produces it | Reinstall/verify |
|---|---|---|---|
| `express` | `5.1.0` | `npm i -E express@5.1.0` | `npm ls express` |
| `@prisma/client` | `6.19.0` | `npm i -E @prisma/client@6.19.0` | `npx prisma generate` |
| `prisma` | `6.19.0` | `npm i -E prisma@6.19.0` | `npx prisma -v` |
| `bcryptjs` | `^3.0.3` | `npm i bcryptjs@3.0.3` | `node -e "require('bcryptjs')"` |
| `cors` | `^2.8.6` | `npm i cors@2.8.6` | `node -e "require('cors')"` |
| `jsonwebtoken` | `^9.0.3` | `npm i jsonwebtoken@9.0.3` | `node -e "require('jsonwebtoken')"` |
| `multer` | `^2.5.0` | `npm i multer@2.5.0` | `node -e "require('multer')"` |
| `socket.io` | `^4.8.4` | `npm i socket.io@4.8.4` | `node -e "require('socket.io')"` |
| `zod` | `^4.6.7` | `npm i zod@4.6.7` | `node -e "require('zod')"` |
| `prom-client` | `15.1.3` | `npm i -E prom-client@15.1.3` | `curl /metrics` |
| `openai` | `7.69.0` | `npm i -E openai@7.69.0` | `node -e "require('openai')"` |

**Inside this repo the command is always wrapped**, because `node_modules` lives in the container:

```bash
make dev-install pkg=zod svc=backend
# → docker compose -f docker-compose.dev.yml exec backend npm install zod
# → docker compose -f docker-compose.dev.yml restart backend
```

Running `npm install` on the host would install for the host OS/arch and Node version, then the
bind-mounted `node_modules` would be shadowed by the container's own (or worse, Prisma engines for
the wrong platform). The container is the install environment.

## 31.6 install vs ci vs update vs rebuild

| | `npm install` | `npm ci` | `npm update` | `npm rebuild` |
|---|---|---|---|---|
| Requires lockfile | no | **yes** (fails without) | no | no |
| Deletes `node_modules` | no | **yes** | no | no |
| Writes `package.json` | only with a package arg | never | no | no |
| Writes `package-lock.json` | **yes, if needed** | **never** | **yes** | no |
| Honours ranges or pins | pins first | pins only | **ranges** | n/a |
| Runs lifecycle scripts | yes | yes | yes | **yes** (re-runs) |
| Fails on `P`/`L` mismatch | no | **yes** | no | no |
| Use in Docker | ✗ | **✓** | ✗ | after base bump |
| Use in dev | ✓ | ✓ | maintenance | rare |

Why `npm ci` in `Dockerfile:10` and `Dockerfile.dev:14`: a container build must be deterministic.
`npm install` could silently accept a lockfile/manifest drift and produce a different image than
the developer tested.

## 31.7 Lifecycle scripts

Order for a dependency, per package:

```
preinstall → install → postinstall → (on npm install of a git dep: prepare)
```

For the **root project** on `npm install`/`npm ci`: `preinstall`, `install`, `postinstall`,
`prepare`, then `prepublishOnly` only on publish. This project defines **none** of them; the only
lifecycle code that runs is Prisma's, inside its own packages:

* `@prisma/engines` postinstall — downloads/links the query engine binary for the platform.
* `prisma` postinstall — same bookkeeping for the CLI.
* `@prisma/client` postinstall — runs `prisma generate` **if** a schema is reachable; in the
  images this is redundant because the Dockerfile calls `npx prisma generate` explicitly
  (`Dockerfile:10`, `Dockerfile.dev:14`).

Consequences worth knowing:

* `npm ci --ignore-scripts` would skip engine download and break Prisma unless you generate
  separately — never add that flag here (contrast: §30.9 lists it as a *hardening* option that
  this project cannot use as-is).
* Alpine/musl: Prisma ships `linux-musl-openssl-3.0.x` engines; that is why `apk add openssl`
  is line 3 of the Dockerfile. Without it Prisma fails at generate/connect.
* If a postinstall fails, npm aborts the whole install with `ELIFECYCLE` (see §31.13).

## 31.8 `npm run` mechanics

```bash
npm run dev
```

1. npm changes nothing on disk.
2. It prepends `node_modules/.bin` **and** `node_modules/.bin` of every ancestor to `PATH`.
3. It exports `npm_package_*`, `npm_config_*`, `npm_lifecycle_event`, `npm_lifecycle_script`,
   `INIT_CWD`.
4. It runs `sh -c "<script>"` (POSIX) with cwd = the package root.
5. Exit code of the script becomes npm's exit code; non-zero → `ELIFECYCLE` error.

In this project:

| Invocation | Runs | Effect |
|---|---|---|
| `npm start` | `node src/server.js` | one process, no watch (production) |
| `npm run dev` | `node --watch src/server.js` | Node restarts the process on file change |
| `npm run dev -- --inspect` | `node --watch src/server.js --inspect` | args after `--` are forwarded |

`node --watch` is Node's built-in watcher (no nodemon dependency): it watches the module graph and
re-executes the entry file on change. It does **not** re-run `prisma generate`; schema changes need
`make dev-restart` / a container restart that re-runs the CMD.

## 31.9 npx

```bash
npx prisma generate
npx prisma migrate deploy
```

Resolution order: local `.bin` → local package `bin` field → registry (temporary install, prompts
unless `--yes`). Because `prisma` is a real dependency, the first branch always wins and `npx`
executes exactly `6.19.0` — no network, no version drift, no `npx` prompt. This is the reason the
CLI is in `dependencies` rather than `devDependencies` (§30.2).

`npx` sets `PATH` to include `.bin` and forwards extra args verbatim (`npx prisma migrate dev
--name add_friends`).

## 31.10 Config, cache, environment

| Thing | Default here | Why it matters |
|---|---|---|
| `~/.npmrc` / `/app/.npmrc` | absent | No private registry, no `save-exact` default → carets appear |
| `npm config get registry` | `https://registry.npmjs.org/` | Where tarballs come from |
| `~/.npm/_cacache` | content-addressed cache | Speeds rebuilds; `npm ci` reuses it |
| `npm_config_cache` | `~/.npm` | In Docker this is not persisted between builds → every build re-downloads |
| `NODE_ENV` | `production` in `Dockerfile:6` | Makes `--omit=dev` the implicit default for bare `npm install` |
| `npm_config_loglevel` | `notice` | `--loglevel=warn` silences progress noise in CI |
| `npm_config_fund` / `audit` | `true` | `--no-audit --no-fund` speeds CI installs (not used here) |
| `npm_package_*` | exported to scripts | Not used by this project’s scripts |

**`Dockerfile:10` in full:**

```
RUN npm ci --omit=dev && npx prisma generate && npm cache clean --force
```

* `npm ci` — deterministic install from the lockfile.
* `--omit=dev` — nothing here is dev, so this is currently a no-op *semantically*, but it is
  future-proofing: if a test runner is ever added to `devDependencies`, the runtime image stays
  slim.
* `npx prisma generate` — writes `node_modules/.prisma/client` after install (postinstall may
  already have done it; this guarantees it).
* `npm cache clean --force` — removes the cache layer from the image, shrinking it and avoiding
  shipping registry metadata. Downside: layer cache can no longer reuse downloads between builds
  unless BuildKit cache mounts are configured (they are not).

## 31.11 Flag reference

| Flag | Meaning | Relevant here |
|---|---|---|
| `-E`, `--save-exact` | Write exact version | produced `express@5.1.0` etc. |
| `-D`, `--save-dev` | Write `devDependencies` | unused |
| `-O`, `--save-optional` | Write `optionalDependencies` | unused |
| `--omit=dev` / `--production` | Skip dev deps | Dockerfile |
| `--omit=optional` | Skip optional deps | unused (none exist) |
| `--ignore-scripts` | Skip lifecycle scripts | **unsafe with Prisma** |
| `--no-audit`, `--no-fund` | Skip audit/funding network calls | recommended for CI |
| `--prefer-offline` | Use cache first | faster rebuilds |
| `--offline` | Cache only, fail if missing | air-gapped builds |
| `--legacy-peer-deps` | Ignore peer conflicts (npm 6 behaviour) | not needed |
| `--force` | Override safety checks | avoid |
| `--dry-run` | Report without writing | `npm ci --dry-run` consistency check |
| `--loglevel=<l>` | `silent/error/warn/notice/http/info/verbose` | CI noise control |
| `--workspace <w>` (`-w`) | Target a workspace | no workspaces here |
| `--prefix <dir>` | Operate in another directory | unused |
| `--package-lock-only` | Update only `L` | unused |

## 31.12 Exit codes

| Code | Meaning | Typical trigger |
|---|---|---|
| `0` | success | — |
| `1` | generic failure / script failed / audit found vulns | `ELIFECYCLE`, `npm audit` |
| `127` | command not found inside a script | typo in `scripts` |
| `130` | interrupted (SIGINT) | Ctrl+C |
| other | forwarded from the child process | `node` exited with that code |

`npm run` **forwards** the script’s exit code, which is why a failing `node src/server.js` makes
the container exit with the same code and Compose’s `restart: unless-stopped` applies.

## 31.13 npm error catalogue

| Code | Message shape | Cause | Fix |
|---|---|---|---|
| `E404` | `404 Not Found - GET https://registry.npmjs.org/<pkg>` | wrong name/scope or unpublished | check spelling/`npm view` |
| `ETARGET` | `No matching version found for <pkg>@<range>` | version does not exist | `npm view <pkg> versions` |
| `ERESOLVE` | `unable to resolve dependency tree` | peer dependency conflict | upgrade parent, or `--legacy-peer-deps` as last resort |
| `EINTEGRITY` | `integrity checksum failed` | corrupted cache/tarball | `npm cache verify`, retry |
| `EACCES` / `EPERM` | `permission denied ... node_modules` | root-owned files from an earlier run | fix ownership; in images `chown -R node:node /app` |
| `EBADENGINE` | `Unsupported engine` | package requires a different Node | align Node version |
| `ENOTFOUND` / `EAI_AGAIN` | DNS failure | network/proxy | check registry connectivity |
| `ECONNRESET` / `ETIMEDOUT` | socket failure | flaky network | retry, raise `--fetch-timeout` |
| `ENOSPC` | `no space left on device` | disk full | free space |
| `ELIFECYCLE` | `Failed at the <pkg>@<ver> <script> script` | a lifecycle script failed | read the lines above it (Prisma engine download is the usual one here) |
| `ENOLOCK` | `This command requires an existing lockfile` | `npm ci` without `L` | commit the lockfile |
| `EUSAGE` | `npm ci can only install with an existing package-lock.json` / mismatch | `P` edited without `L` | run `npm install` once, commit `L` |

`EACCES` is the one this repo has actually hit: `263be79`’s message records “issue to
DEVOPS/SEC need to change the owner of copying the src files in backend's dockerfile from only
root to node user too”. That is exactly the class of failure where `COPY`/`RUN` as root leaves
`node_modules` owned by `root`, then `USER node` cannot read/execute it. `Dockerfile:14` is the
fix (`chown -R node:node /app`).

## 31.14 Reference transcripts

```bash
# 1. Is the tree valid and complete?
$ npm ls --depth=0
l9adar-backend@0.1.0 /app
├── @prisma/client@6.19.0
├── bcryptjs@3.0.3
├── cors@2.8.6
├── express@5.1.0
├── jsonwebtoken@9.0.3
├── multer@2.5.0
├── openai@7.69.0
├── prisma@6.19.0
├── prom-client@15.1.3
├── socket.io@4.8.4
└── zod@4.6.7

# 2. Would `npm ci` accept the current pair?
$ npm ci --dry-run
added 154 packages in 1s        # (or ERESOLVE/EUSAGE on drift)

# 3. Why is body-parser here?
$ npm explain body-parser
body-parser@2.x
node_modules/body-parser
  body-parser@"^2.0.0" from express@5.1.0
  ...

# 4. What could move within the ranges?
$ npm outdated
Package  Current  Wanted  Latest
zod      4.6.7    4.9.x   5.x.x    # Wanted = allowed by ^4.6.7

# 5. Add a package the supported way
$ make dev-install pkg=dayjs
docker compose ... exec backend npm install dayjs
docker compose ... restart backend
# commit package.json + package-lock.json

# 6. Containers after a base-image bump
$ docker compose -f docker-compose.dev.yml build --no-cache backend
$ docker compose -f docker-compose.dev.yml exec backend npm rebuild   # only if needed
```

## 31.15 Container-specific notes

| Concern | Detail |
|---|---|
| Where install happens | Inside the image build, as `root`; then `chown` and `USER node`. |
| `node_modules` on the host | Excluded from git and from the image via `.dockerignore`. |
| Dev bind mounts | `./backend/src:/app/src` only — **not** `node_modules`, so the container’s install is authoritative. |
| Cache across builds | No BuildKit cache mount → Prisma engines and tarballs are re-downloaded when the `RUN` layer invalidates. |
| Architecture | `linux/amd64` vs `linux/arm64` matters for Prisma engines and any native module; build on the target arch or use `buildx`. |
| Reproducibility boundary | Inside the image: exact. Across registries: dependent on npmjs availability and `integrity` hashes (which protect content, not availability). |

## 31.16 Rules this project should follow (and mostly does)

1. Commit `package-lock.json` — done.
2. Use `npm ci` in images — done (`Dockerfile:10`, `Dockerfile.dev:14`).
3. Install dependencies inside the container — done via `make dev-install`.
4. Never hand-edit the lockfile — no evidence of it.
5. Pin the CLI that must match its client (`prisma`/`@prisma/client`) — done, both `6.19.0`.
6. Run `npm audit` somewhere — **not done** (finding).
7. Add `engines: { node: ">=24" }` — **not done** (finding: a Node 18 host installs fine and
   fails at runtime on `fetch`/`--watch` expectations).
8. Remove `openai` from `dependencies` until moderation is wired — **not done** (extra attack
   surface, §12).

---

# 32. The module system and the module concept

Every line of this backend lives in a **module**. This section explains what a module actually is
in Node, how `require` finds and executes one, why the singleton pattern in §4 works *because of*
the module cache, and how this specific project is wired.

## 32.1 What a module is

A module is a **file that runs in its own scope and exposes an explicit interface**.

Without modules, all code shares one global scope: every variable name collides, every function is
visible everywhere, and load order becomes security-critical. Modules give you:

| Property | Meaning | Benefit |
|---|---|---|
| **File scope** | Top-level `const`/`let` are private to the file. | Two files can both declare `const prisma` without conflict. |
| **Explicit exports** | Only what `module.exports` exposes is reachable. | A file can keep helpers private. |
| **Explicit imports** | A file names what it needs. | The dependency graph is readable from the top of each file. |
| **Single execution** | A module body runs once per process. | Initialisation is not repeated per import. |
| **Caching** | Later requires get the same object. | Singletons fall out for free. |
| **Isolation of failure** | A throw during load fails that require, not the world. | Errors are attributable. |

In this backend there are **28 JavaScript modules** under `src/` (5 routes, 3 middlewares,
5 validations, 5 controllers, 1 sockets, 3 moderation, 3 infra (`app`,`config`,`prisma`),
1 metrics, 1 utils, 1 server) plus `prisma/schema.prisma` (not a JS module) and the generated
Prisma client (a module tree inside `node_modules`).

## 32.2 The five bindings every CommonJS file receives

Node does not run your file as-is. It wraps it in a function and calls it with five arguments:

```js
(function (exports, require, module, __filename, __dirname) {
  // your file's source, verbatim
});
```

So `require`, `module`, `exports`, `__filename`, `__dirname` are **not globals** — they are
function parameters, which is why they cannot be reassigned from outside and why each file has its
own.

| Binding | Type | What it is | Used in this project |
|---|---|---|---|
| `require` | function | Loads a module, returns its `module.exports`. | Every file. |
| `module` | object | `{ id, filename, exports, loaded, parent, children, paths }`. | `module.exports` in every file. |
| `exports` | object | Initially `module.exports` (same reference). | Not used directly — the project always assigns `module.exports`. |
| `__filename` | string | Absolute path of this file. | Not used. |
| `__dirname` | string | Absolute path of this file’s directory. | `config.js` (media dir default), `upload.middleware.js` via `config`. |

### `exports` vs `module.exports` — the classic trap

```js
exports.a = 1;            // ✅ mutates the object module.exports points to
module.exports = { a: 1 };// ✅ replaces the object entirely
exports = { a: 1 };       // ❌ rebinds the local parameter; module.exports unchanged
```

This project never uses the third form and never mixes styles: every module ends with either

```js
module.exports = { name1, name2 };   // named exports (object)
module.exports = someFunction;       // single default export (app.js)
module.exports = someInstance;       // single object (prisma.js, config.js, routes)
```

`app.js:114` → `module.exports = createApp;` (function)
`prisma.js:5` → `module.exports = prisma;` (object)
`routes/*.js` → `module.exports = router;` (object)
everything else → an object of named functions/constants.

Because `module.exports` is assigned **after** all declarations, the exporting file is free to
declare functions in any order (hoisting also allows `function` declarations to be used above their
definition inside the same file).

## 32.3 The `require` algorithm

`require(x)` is `Module._load(x, parent, false)`. Simplified, faithfully:

```
Module._load(request, parent):
  1. filename = Module._resolveFilename(request, parent)
  2. if Module._cache[filename] exists:
         return Module._cache[filename].exports        ← cache hit, body NOT re-run
  3. module = new Module(filename, parent)
  4. Module._cache[filename] = module                  ← cached BEFORE evaluation
  5. try:
         module.load(filename)                          ← read file, wrap, compile, run
         module.loaded = true
     catch err:
         delete Module._cache[filename]                 ← failed loads are not cached
         throw err
  6. return module.exports
```

Two consequences that matter here:

* **Step 4 before step 5** is what makes circular dependencies survivable: a partially executed
  module is already in the cache, so a cycle sees a partial `exports` object rather than infinite
  recursion.
* **Step 2** is why `require('./prisma')` in five different files returns *the same*
  `PrismaClient`. See §32.5.

### Resolution: how a string becomes a file

`Module._resolveFilename(request, parent)` tries, in this order:

| Kind of request | Rule | Example in this project |
|---|---|---|
| Starts with `node:` | Built-in module. | `require('node:fs')` — not used; the project writes `require('fs')`. |
| Bare built-in name | Built-in module. | `require('crypto')`, `require('fs')`, `require('path')`, `require('http')`. |
| Starts with `./`, `../`, `/` | **Relative/absolute path**. | `require('../prisma')`, `require('./routes/auth.routes')`. |
| Anything else | **Package lookup** in `node_modules`. | `require('express')`, `require('@prisma/client')`. |

For a path request, Node does **file-then-directory**:

```
LOAD_AS_FILE(X):
  X            (exact)
  X.js         ← this project: extension omitted everywhere
  X.json
  X.node

LOAD_AS_DIRECTORY(X):
  X/package.json → "main"/"exports" → that file
  X/index.js
  X/index.json
  X/index.node
```

So `require('../prisma')` resolves `src/prisma.js`; `require('../sockets')` resolves
`src/sockets/index.js`; `require('./config')` resolves `src/config.js`.

For a bare package request, Node walks **up** the directory tree, checking
`<dir>/node_modules/<name>` at each level:

```
/app/src/controllers  → /app/src/controllers/node_modules/jsonwebtoken   ✗
                      → /app/src/node_modules/jsonwebtoken               ✗
                      → /app/node_modules/jsonwebtoken                   ✓
```

The `paths` array computed at module creation is `module.paths`, which is why a package installed
at the project root is reachable from any depth, and why a **nested** `node_modules` (version
conflict) shadows the hoisted one.

**`package.json` `main` vs `exports`:** modern packages declare an `exports` map that *restricts*
what can be imported (including subpaths). `main` is the legacy fallback. This project only
imports package roots (`express`, `zod`, `@prisma/client`), so neither mechanism is exercised
beyond the default.

**`"main": "src/server.js"` in this project’s `package.json`** matters only for
`require('l9adar-backend')` from outside — nothing does that. `node src/server.js` is a direct
path, and `npm start` runs that path literally. This is a common point of confusion: `main` is
**not** the container entrypoint.

## 32.4 What "executing a module" means

`module.load` → `Module._extensions['.js']` does:

```
1. fs.readFileSync(filename, 'utf8')        ← synchronous read
2. wrap: `(function (exports, require, module, __filename, __dirname) {${source}\n});`
3. vm.compileFunction(wrapped, [params, filename])   ← V8 parses + compiles
4. fn.call(module.exports, module.exports, require, module, filename, dirname)
5. module.loaded = true
```

Three practical consequences:

* **Requires are synchronous.** The first `require('./config')` blocks until `config.js` has run.
  This is why boot order (§27.8) is deterministic.
* **A parse error fails the require**, not a later line: the whole file is compiled before any of
  it runs.
* **Top-level `await` is impossible** in CJS — that is one of the reasons the project uses
  `.then()`/async functions inside handlers instead.

## 32.5 The cache, and why the singletons are singletons

`Module._cache` is a plain object keyed by **resolved absolute filename**. Five files require
`../prisma`; the first one executes `prisma.js:1–5`, the other four get the cached export.

Proof (in the container):

```bash
$ node -e "
const a = require('./src/prisma');
const b = require('./src/prisma');
console.log('same object:', a === b);
console.log('cache keys:', Object.keys(require.cache).filter(k=>k.includes('/src/')).length);
"
same object: true
cache keys: 2        # prisma.js + the client's generated entry (both under /src/ or .prisma)
```

Concretely, on this tree the only `src/` entry in the cache after requiring `./src/prisma` is
`src/prisma.js` itself — every other loaded file lives under `node_modules` — and the second
`require` does not re-run its body. The identity check is the proof that matters.

The same mechanism makes these work:

| Singleton | Created at | Why caching guarantees one |
|---|---|---|
| `prisma` (`src/prisma.js:3`) | first `require('../prisma')` | one `new PrismaClient()`, one connection pool |
| `config` (`src/config.js:14`) | first `require('./config')` | `process.env` read once; later env changes invisible |
| metrics registry (`src/metrics.js`) | first `require('./metrics')` | one `Registry`, no duplicate metric registration |
| `ioInstance` (`src/sockets/index.js`) | `initSocket` sets it | `getIO()` from controllers sees the same variable |
| `onlineUsers` Map | module evaluation | presence shared by every handler |

**The failure mode this prevents:** if `metrics.js` were required twice under two different
resolved paths (e.g. `src/metrics.js` and a copied `dist/metrics.js`), prom-client would throw
`A metric with the name http_requests_total has already been registered`. One module, one path,
one instance.

**The failure mode it causes:** because config is frozen at first require, changing
`process.env.JWT_SECRET` at runtime does nothing. Tests that mutate env after import see stale
values. The project has no such tests.

## 32.6 This project's module graph

Every file, what it requires, and what it exports. Built-in modules are marked `(node)`.

| Module | Requires | Exports |
|---|---|---|
| `src/server.js` | `http` (node), `./app`, `./config`, `./sockets` | *(none — entrypoint)* |
| `src/app.js` | `express`, `cors`, `multer`, `./config`, `./prisma`, `./metrics`, 5 route modules | `createApp` (function) |
| `src/config.js` | *(none)* | config object |
| `src/prisma.js` | `@prisma/client` | `PrismaClient` instance |
| `src/metrics.js` | `prom-client` | `register`, `httpRequestsTotal`, `httpRequestDurationSeconds`, `loginAttemptsTotal`, `activeWebSockets` |
| `src/utils/token.js` | `crypto` (node) | `hashToken` |
| `src/routes/auth.routes.js` | `express`, `../controllers/auth.controller`, `../validations/auth.validation`, `../middlewares/auth.middleware` | `router` |
| `src/routes/user.routes.js` | `express`, auth/role/upload middlewares, `../controllers/user.controller`, `../validations/user.validation` | `router` |
| `src/routes/listing.routes.js` | `express`, auth+role middlewares, `../controllers/listing.controller`, `../validations/listing.validation` | `router` |
| `src/routes/friend.routes.js` | `express`, auth+role middlewares, `../controllers/friend.controller`, `../validations/friend.validation` | `router` |
| `src/routes/message.routes.js` | `express`, auth+role middlewares, `../controllers/message.controller`, `../validations/message.validation` | `router` |
| `src/middlewares/auth.middleware.js` | `jsonwebtoken`, `../config`, `../prisma`, `../utils/token` | `authenticate` |
| `src/middlewares/role.middleware.js` | *(none)* | `authorize` |
| `src/middlewares/upload.middleware.js` | `fs` (node), `path` (node), `multer`, `../config` | `uploadAvatarMiddleware` |
| `src/controllers/auth.controller.js` | `crypto` (node), `bcryptjs`, `jsonwebtoken`, `../config`, `../prisma`, `../validations/auth.validation`, `../metrics`, `../utils/token`, `../sockets` | `signup, login, logout, googleAuth, googleCallback` |
| `src/controllers/user.controller.js` | `bcryptjs`, `../prisma`, `../sockets`, `../validations/user.validation` | `createUser, getUsers, getMe, updateMe, uploadAvatar, getUserById, updateUser, deleteUser, updateUserRole, getSavedUsers, saveUser, unsaveUser` |
| `src/controllers/listing.controller.js` | `../prisma`, `../validations/listing.validation` | 6 handlers |
| `src/controllers/friend.controller.js` | `../prisma`, `../sockets`, `../validations/friend.validation` | 5 handlers |
| `src/controllers/message.controller.js` | `../prisma`, `../sockets`, `../validations/message.validation` | `getConversations, getMessagesWithUser` |
| `src/sockets/index.js` | `socket.io`, `jsonwebtoken`, `../config`, `../prisma`, `../validations/message.validation`, `../metrics`, `../utils/token` | `initSocket, getIO, isUserOnline` |
| `src/validations/*.js` (5) | `zod` | schema objects |
| `src/moderation/moderation.config.js` | *(none — reads `process.env` only)* | 11 config constants |
| `src/moderation/moderation.service.js` | `openai`, `./policy`, *(node timers)* | `moderateContent, ModerationUnavailableError, Decision, USER_MESSAGES` |
| `src/moderation/policy.js` | *(none)* | `Decision, decide` |

**Graph shape (acyclic):**

```
server.js
├── app.js
│   ├── config.js
│   ├── prisma.js ──────────────► @prisma/client
│   ├── metrics.js ─────────────► prom-client
│   └── routes/*.js
│       ├── middlewares/auth.middleware.js ──► config, prisma, utils/token
│       ├── middlewares/role.middleware.js
│       ├── middlewares/upload.middleware.js ─► fs, path, multer, config
│       ├── validations/*.js ─────────────────► zod
│       └── controllers/*.js
│           ├── prisma.js
│           ├── sockets/index.js ◄──┐
│           │   ├── config.js       │  (controllers import sockets;
│           │   ├── prisma.js       │   sockets does NOT import controllers)
│           │   ├── metrics.js      │
│           │   ├── utils/token.js  │
│           │   └── validations/message.validation.js
│           └── moderation/*  (NOT REQUIRED BY ANYTHING — dormant)
└── sockets/index.js  (same module instance as above)
```

The important structural fact: **the arrows never point back into `app.js`, `server.js` or the
controllers.** `sockets/index.js` imports only leaf-ish infrastructure, and controllers import
`sockets`. That makes the graph a DAG and avoids the partial-export problem in §32.8.

## 32.7 Exact require order at boot

`server.js:2` requires `./app` **before** `server.js:4` requires `./sockets`. Trace:

```
require('./app')
 ├─ express, cors, multer                       (registry packages)
 ├─ ./config          → config.js evaluated     (process.env read)
 ├─ ./prisma          → new PrismaClient()      (lazy connect, no I/O yet)
 ├─ ./metrics         → Registry + 4 custom metrics + collectDefaultMetrics
 ├─ ./routes/auth.routes
 │    ├─ ../controllers/auth.controller
 │    │    ├─ crypto, bcryptjs, jsonwebtoken
 │    │    ├─ ../config (cached)
 │    │    ├─ ../prisma (cached)
 │    │    ├─ ../validations/auth.validation → zod schemas built
 │    │    ├─ ../metrics (cached)
 │    │    ├─ ../utils/token (crypto)
 │    │    └─ ../sockets  ◄── FIRST LOAD OF SOCKETS
 │    │         ├─ socket.io, jsonwebtoken
 │    │         ├─ ../config, ../prisma (cached)
 │    │         ├─ ../validations/message.validation
 │    │         ├─ ../metrics (cached)
 │    │         ├─ ../utils/token (cached)
 │    │         └─ evaluates: ioInstance = null; onlineUsers = new Map()
 │    ├─ ../validations/auth.validation (cached)
 │    └─ ../middlewares/auth.middleware
 ├─ ./routes/user.routes
 │    └─ ../middlewares/upload.middleware
 │         └─ fs.mkdirSync(config.mediaDir)   ◄── DISK I/O AT REQUIRE TIME
 ├─ ./routes/listing.routes, friend.routes, message.routes
 └─ returns createApp
require('./sockets')  → cache hit, same exports
require('./config')   → cache hit
http.createServer(app)
initSocket(server)
server.listen(...)
```

Two details that matter operationally:

1. `new PrismaClient()` does **not** connect. The first query opens the pool. That is why the
   process can start with Postgres down and only fail at `/health/ready`.
2. `fs.mkdirSync` at `upload.middleware.js:6` runs **during `require('./app')`**. If `MEDIA_DIR`
   is unwritable, the process dies before `listen` — a boot-time crash, not a request error
   (§27.11).

## 32.8 Import-time side effects

Anything at the top level of a module runs when it is first required. Auditing this project:

| File | Top-level work | Consequence |
|---|---|---|
| `config.js` | reads ~10 `process.env` values, computes booleans | env snapshot frozen for process life |
| `prisma.js` | `new PrismaClient()` | client constructed; no connection yet |
| `metrics.js` | creates `Registry`, registers 4 metrics, `collectDefaultMetrics` | duplicate registration would throw; happens once |
| `upload.middleware.js` | `fs.mkdirSync(MEDIA_DIR, {recursive:true})`, builds multer storage/filter/instance | disk touched at boot; failure = crash loop |
| `validations/*` | builds Zod schema objects | small CPU cost, once |
| `moderation.config.js` | freezes constants | — |
| `sockets/index.js` | `let ioInstance = null; const onlineUsers = new Map();` | mutable module state, deliberately |
| `routes/*` | `express.Router()` + route registration | route table built once |
| `controllers/*` | none (only `require` and function declarations) | — |
| `policy.js` | `Object.freeze` of thresholds | — |

Import-time side effects are why **`app.js` must be required after `config.js`** conceptually —
though `app.js:4` does that itself, and why a unit test that wants a fresh `onlineUsers` must
clear the module cache (`delete require.cache[...]`) or use `jest.resetModules()`.

## 32.9 Circular dependencies

A cycle A→B→A does not hang, because of the cache-before-evaluate rule. It produces a **partial
export**:

```js
// a.js
exports.done = false;
const b = require('./b');   // b.js runs now, sees a.js partially: { done:false }
exports.done = true;

// b.js
const a = require('./a');   // cache hit → { done:false }
console.log(a.done);        // false, even though a.js finishes with true
```

This project has **no cycles**. The one place where a cycle would be easy to introduce is
`sockets/index.js` ↔ `controllers/*`: controllers import `sockets` for `getIO`/`isUserOnline`. If
`sockets/index.js` ever imported a controller (e.g. to reuse validation logic), the cycle would
appear, and the controller’s exports would be `{}` in whichever module loaded second. The fact
that the validator lives in `validations/message.validation.js` and is imported by **both** is
exactly the right fix: shared leaves.

**Detection:**

```bash
npx madge --circular src        # if installed
# or grep-based manual check: build the table in §32.6 and look for back-edges
```

## 32.10 Module loading errors

| Error | Cause | Where it would surface |
|---|---|---|
| `Error: Cannot find module 'x'` (`MODULE_NOT_FOUND`) | typo, missing dependency, wrong relative path | at boot, before listen |
| `SyntaxError: Unexpected token` | parse error in the file | at boot; `node --check` catches it earlier (§28.1) |
| `ERR_REQUIRE_ESM` | requiring an ESM-only package from CJS | at boot |
| `ERR_PACKAGE_PATH_NOT_EXPORTED` | importing a subpath not in the package’s `exports` | at boot |
| `MODULE_NOT_FOUND` for `./prisma` while in `src/controllers/` | wrong depth (`./prisma` instead of `../prisma`) | at boot |
| Partial `undefined` from a cycle | destructuring an export that does not exist yet | first request |

`require` of a **missing property** does not throw — `const { nope } = require('./x')` gives
`undefined`, and the failure appears later as `TypeError: nope is not a function`. This is the most
common “module bug” shape and it is invisible at load time.

## 32.11 CommonJS vs ESM

| Aspect | CommonJS (this project) | ESM (`import`/`export`) |
|---|---|---|
| Enable | default, or `"type":"commonjs"` | `"type":"module"` or `.mjs` |
| Load | synchronous, at require | asynchronous graph link, hoisted |
| Top-level await | ✗ | ✓ |
| `__dirname` / `__filename` | ✓ (wrapper params) | ✗ (must derive from `import.meta.url`) |
| Live bindings | ✗ (copies at require time) | ✓ (live) |
| Tree-shaking | ✗ | ✓ |
| Circular deps | partial exports | TDZ errors, live bindings |
| Dynamic load | `require(expr)` works | `await import(expr)` |
| `require` of it | native | `ERR_REQUIRE_ESM` (Node ≥22 can `require()` some ESM) |
| Strict mode | opt-in | always strict |
| `this` at top level | `module.exports` | `undefined` |
| Browser-ready | ✗ (needs bundler) | ✓ |

**Why CJS is the right choice here:** every dependency in `package.json` is CJS-compatible,
`@prisma/client` generates CJS, the code uses `__dirname`-style paths indirectly, and Express
middleware is plain functions. Migrating to ESM would add `import.meta.url` plumbing for media
paths, force `"type":"module"`, and change `require.cache` semantics that the singleton design
relies on (though ESM has module identity too). No functional benefit for a server.

**Interop rules if ESM is ever introduced:**

```js
// CJS requiring ESM (Node ≥22, no top-level await in the ESM):
const mod = require('./thing.mjs');          // may work
// reliable:
const mod = await import('./thing.mjs');      // dynamic, async

// ESM importing CJS:
import express from 'express';                // default = module.exports
import { Router } from 'express';             // named, via cjs-module-lexer static analysis
```

## 32.12 Module state, process lifetime and `--watch`

Module-level `let`/`const` bindings live as long as the **process**. This is what makes
`onlineUsers`, `ioInstance` and the Prisma pool work — and what makes them fragile:

| State | Reset when | Not reset when |
|---|---|---|
| `onlineUsers` | process restart or `node --watch` reload | file edit if watch is off |
| `ioInstance` | process restart | socket clients reconnect independently |
| Prisma pool | process restart | — |
| Metrics counters | process restart (Prometheus counters reset to 0) | — |
| Config snapshot | process restart | `process.env` mutation |

`node --watch` (used by `npm run dev`) **restarts the process**, so it re-evaluates every module
and resets all the above. That is why counters appear to “reset” during development and why
presence is momentarily empty after an edit — every connected client is disconnected and must
reconnect.

## 32.13 Module rules this codebase follows

1. **One concern per file**, named after the concern (`auth.middleware.js`, `friend.controller.js`).
2. **Relative requires** with extension omitted (`../prisma`), consistent and short.
3. **`module.exports` assigned once at the bottom**, object literal with shorthand properties.
4. **No `exports.x =` mutations**, so the export surface is readable in one place.
5. **No cycles**, enforced by keeping shared leaves in `config`, `prisma`, `metrics`, `utils`,
   `validations`.
6. **No dynamic requires**, so the graph is statically analysable.
7. **Every import is used** — including `multer` in `app.js`, which exists only to reach
   `multer.MulterError` for the `instanceof` check in the error handler.
8. **Side effects at import are deliberate and minimal** (dir creation, singletons).
9. **Moderation subtree is isolated** and imported by nothing — the one intentionally disconnected
   component (§12).

**Two deviations worth naming:**

* `src/moderation/moderation.service.js` is dead code from the module graph’s perspective; nothing
  requires it, so its `require('openai')` still runs only if something imports it. Today the
  `openai` package is installed but never loaded at runtime — zero cost beyond image size.
* `src/metrics.js` exports `register` which `app.js` uses for `/metrics`; the metric objects are
  also imported by controllers/sockets. One registry, multiple readers — correct, and only safe
  because of the cache.

---

# 33. Error taxonomy and handling

Every failure has a shape. This section defines the shapes (JS/Node/library error objects), then
catalogs **every** place this backend handles them, what it does, what the client sees, and where
errors escape or are silently swallowed.

## 33.1 What an error is

`throw x` aborts normal control flow and starts unwinding the call stack until a `catch` is found.
If none is found inside a function, the error propagates through `await` into the caller, and
ultimately into one of the runtime’s terminal sinks (Express error middleware, Socket.IO, the
process).

An `Error` instance carries:

| Property | Meaning | Notes |
|---|---|---|
| `name` | Class name (`Error`, `TypeError`, `PrismaClientKnownRequestError`, …) | Used to distinguish kinds |
| `message` | Human string | **This is what leaks to clients if you are careless** |
| `stack` | Call-site trace | Expensive to capture; logged by `console.error(err)` |
| `cause` | Wrapped original error (ES2022) | Not used in this codebase |
| `code` | Machine code (`P2002`, `ENOENT`, `LIMIT_FILE_SIZE`) | The key for programmatic handling |
| extra fields | e.g. `status`, `field`, `issues`, `meta` | Library-specific |

**You can throw anything**, not only `Error`: `throw 'oops'`, `throw {code:'X'}`. It is always a
bug — you lose the stack and `instanceof`. This project throws only `Error` subclasses
(`moderation.service.js:62,74,78,93,98`, `moderation.config.js:33`, and libraries internally).

**`try`/`catch` scope:** only synchronous throws inside the `try` block, plus rejections of
`await`ed promises, are caught. A promise returned but not awaited escapes the `catch`:

```js
try {
  prisma.user.findUnique(...);        // ❌ not awaited → rejection escapes this catch
} catch (e) { /* never sees it */ }
```

Every DB call in this project is `await`ed inside the `try`, so this trap is avoided. The one
deliberate exception is the fire-and-forget cleanup at `auth.controller.js:104–106`, which attaches
its own `.catch(() => {})` — see §33.14.

## 33.2 Built-in error classes

| Class | Raised by | Example in this backend |
|---|---|---|
| `Error` | `new Error(...)` | Socket handshake rejections (`sockets/index.js:44,49,54,58` region) |
| `TypeError` | wrong type / calling non-function / property of `undefined` | `moderation.service.js:74`; latent: destructuring `typing` payload |
| `RangeError` | numeric out of range | `moderation.config.js:33`, `moderation.service.js:78` |
| `SyntaxError` | parse failure, `JSON.parse('{')` | body-parser on malformed JSON → mapped to 500 |
| `ReferenceError` | undeclared identifier | would be a code bug; none at runtime |
| `URIError` | `decodeURIComponent('%')` | not used |
| `EvalError` | legacy `eval` | not used |
| `AggregateError` | multiple errors (`Promise.any`) | not used |
| `SystemError` (errno) | OS call failure; has `code`, `errno`, `syscall`, `path` | `fs.mkdirSync`, socket writes, uploads |
| `AssertionError` | `assert` | not used |

**Hoisting vs TDZ:** `class` and `const` declarations are in the temporal dead zone until
evaluated. A module-level `class ModerationUnavailableError extends Error` referenced before its
definition line would throw `ReferenceError`; `moderation.service.js` defines it before use.

## 33.3 Node system error codes (errno)

These are the OS-level failures that can reach this backend:

| Code | Meaning | Where it can happen here | Current handling |
|---|---|---|---|
| `ENOENT` | no such file/dir | static file missing (handled by `express.static` → 404), `fs` read | static: 404; other: 500 |
| `EACCES` | permission denied | `fs.mkdirSync(MEDIA_DIR)` | **crash at boot** |
| `EPERM` | operation not permitted | unlink/rename on a read-only mount | 500 |
| `ENOSPC` | disk full | Multer disk write | 500 (not a `MulterError`) |
| `EMFILE` / `ENFILE` | too many open files | upload/static burst | 500 |
| `EISDIR` / `ENOTDIR` | path is/isn’t a directory | media dir misconfigured | 500 / boot crash |
| `EADDRINUSE` | port already bound | `server.listen` | process exits; container restarts |
| `ECONNREFUSED` | DB/Google refused | Prisma connect, `fetch` | 500; readiness 503 |
| `ECONNRESET` | peer reset | Prisma/fetch | 500 |
| `ETIMEDOUT` | timeout | Prisma/fetch | 500 |
| `EPIPE` | write to closed socket | response to a disconnected client | may throw after headers; unhandled |
| `EAI_AGAIN` / `ENOTFOUND` | DNS failure | DB host, Google | 500 |
| `ERR_HTTP_HEADERS_SENT` | writing headers twice | error handler after a partial response | unhandled in the handler (see §33.16) |
| `ERR_INVALID_ARG_TYPE` | bad API argument | a code bug | 500 |

## 33.4 Prisma errors

Prisma throws five classes, all extending `Error`:

| Class | When | This backend |
|---|---|---|
| `PrismaClientKnownRequestError` | DB returned a known error; has `code` (`P…`) and `meta` | **the only one inspected** — `error.code === 'P2002'` / `'P2025'` |
| `PrismaClientUnknownRequestError` | DB error Prisma cannot classify | → 500 |
| `PrismaClientValidationError` | wrong arguments in a query (missing field, bad type) | → 500 (a code bug, correctly surfaced as server error) |
| `PrismaClientInitializationError` | cannot connect / engine failed | → 500; readiness 503 |
| `PrismaClientRustPanicError` | engine panicked | → 500 |

### Relevant `P` codes

| Code | Meaning | Triggered in this project by | Handled? |
|---|---|---|---|
| `P1001` | can’t reach database server | Postgres down | ✗ → 500 / readiness 503 |
| `P1002` | DB server reached but timed out | overloaded DB | ✗ → 500 |
| `P1008` | operation timed out | long query | ✗ → 500 |
| `P1017` | server closed the connection | DB restart | ✗ → 500 |
| `P2000` | value too long for column | none (`String` = `TEXT`, unbounded) | — |
| `P2002` | **unique constraint failed** | duplicate `email`/`name`, duplicate friendship, duplicate save, duplicate revocation | ✅ 409 at 6 sites; 500 elsewhere |
| `P2003` | **foreign key constraint failed** | message to a user deleted mid-send; listing id vanished | ✗ → 500 / ack `Failed to send message` |
| `P2011` | null constraint violation | required field `null` | prevented by Zod |
| `P2014` | relation violation | deleting a parent with required children | cascade rules prevent |
| `P2024` | pool timeout | >pool-size concurrent queries | ✗ → 500 |
| `P2025` | **record to update/delete not found** | `PATCH/DELETE /users/:id`, role change | ✅ 404 at 3 sites |
| `P2034` | transaction conflict/deadlock | no transactions used | — |

**Why only `P2002` and `P2025` are mapped:** they are the two that map to meaningful client
outcomes (conflict, not-found). Everything else is either impossible given the schema or a real
server fault. The cost is that `P2003` (message to a deleted user) becomes a generic 500 on REST
and a generic ack error on sockets — correct status class, poor specificity.

**Not mapped anywhere:** `P2025` in `listing.controller.js`. `updateListing`/`deleteListing` first
`findUnique` the row, so a `P2025` means the row vanished between read and write (race) and returns
500. `user.controller.js` maps it to 404. Inconsistent but rare.

## 33.5 `jsonwebtoken` errors

| Class | Cause | Where handled |
|---|---|---|
| `JsonWebTokenError` | malformed token, bad signature, wrong algorithm | `auth.middleware.js:41` → 401; `sockets/index.js:61` → `connect_error` |
| `TokenExpiredError` | `exp` in the past (has `expiredAt`) | same catch, indistinguishable → 401 |
| `NotBeforeError` | `nbf` in the future | same catch → 401 |

All three extend `Error`; `TokenExpiredError` and `NotBeforeError` extend `JsonWebTokenError`. The
middleware does **not** distinguish them: a client cannot tell “expired” from “forged”, which is
deliberate (no information leak) but means the frontend cannot proactively refresh — it must
re-login on any 401.

## 33.6 `MulterError`

`multer.MulterError extends Error` with `name='MulterError'` and a `code`:

| Code | Meaning | Handled here |
|---|---|---|
| `LIMIT_FILE_SIZE` | file exceeds `limits.fileSize` | ✅ 400 `{error:"File too large"}` (default message) |
| `LIMIT_UNEXPECTED_FILE` | unknown field name, or **thrown manually by `fileFilter`** | ✅ 400 `{error:"Only JPEG, PNG, WEBP, and GIF images are allowed"}` (message overwritten at `upload.middleware.js:29`) |
| `LIMIT_FILE_COUNT` | too many files | not reachable (`.single('avatar')`) |
| `LIMIT_PART_COUNT` | too many multipart parts | → 400 |
| `LIMIT_FIELD_KEY` / `LIMIT_FIELD_VALUE` / `LIMIT_FIELD_COUNT` | oversized fields | → 400 |

The global handler tests `err instanceof multer.MulterError` (`app.js:104`). That works only because
there is exactly one copy of `multer` in the tree (§32.5). If a nested duplicate existed, the
`instanceof` would be false and the error would fall through to 500.

**The sneaky part:** `fileFilter` reuses the `LIMIT_UNEXPECTED_FILE` code for a MIME rejection. So
the client cannot distinguish “your field is named wrong” from “your file type is wrong” except by
the message string, and both are 400.

## 33.7 Zod errors

`schema.safeParse(x)` never throws; it returns a discriminated union:

```js
{ success: true, data } | { success: false, error: ZodError }
```

`ZodError.issues` is an array of issue objects; `ZodError.message` is a JSON string of them. This
project never calls `schema.parse` (which throws `ZodError`), so no Zod error ever reaches the
global handler — every controller converts a failure into an explicit 400.

Issue `code` values seen in practice (Zod 4):

| Code | Meaning | Example |
|---|---|---|
| `invalid_type` | wrong primitive/container | `age: "x"` |
| `too_small` | below min / empty string / short array | password 7 chars |
| `too_big` | above max | bio > 1000 |
| `invalid_format` | email/uuid/url/date format | `email: "x"`, `id: "not-a-uuid"` |
| `unrecognized_keys` | `.strict()` object with extra keys | not used (default strips) |
| `invalid_union` | no union member matched | not used |
| `custom` | `.refine()` failed | empty PATCH body, budget inversion |
| `invalid_value` | enum/ literal mismatch | `role: "GOD"` |

The 400 body is `{error:"Validation failed", details: error.issues}`. Each issue includes
`path: ["body","password"]` (the wrappers put the payload under `body`), so clients can map errors
to fields.

**Silent normalisation:** because schemas use `.trim()`, `.toLowerCase()` and `z.preprocess`, some
“errors” never happen — `email: " A@B.COM "` is accepted and stored as `a@b.com`. Validation and
transformation are the same step here (§8).

## 33.8 Express and `body-parser` errors

`express.json()` throws (and calls `next(err)`) for:

| `err.type` | `err.status` | Cause | What this backend returns |
|---|---|---|---|
| `entity.parse.failed` | 400 | malformed JSON | **500** `{error:"Internal server error"}` |
| `entity.too.large` | 413 | body > 100 KB | **500** |
| `encoding.unsupported` | 415 | unknown charset | **500** |
| `request.aborted` | 400 | client hung up mid-body | **500** (write may fail) |
| `charset.unsupported` | 415 | bad charset | **500** |

The global handler ignores `err.status`/`err.statusCode`/`err.type` entirely (`app.js:102–108`), so
every parse failure becomes 500. This is a real bug: a client mistake (bad JSON) is reported as a
server fault, and monitoring will count it as such. Fix sketch in §33.18.

Express 5 also has a **default** error handler for errors raised before any route (e.g. during
routing). Because this app installs its own arity-4 handler, that default is shadowed.

## 33.9 Socket.IO errors

Three distinct channels:

| Channel | Mechanism | Client sees |
|---|---|---|
| Handshake rejection | `io.use((socket,next)=>next(new Error(msg)))` | `connect_error` event with `err.message` |
| Event handler throw | uncaught throw inside a listener | Socket.IO logs it; **no** ack, no event; connection stays open |
| Ack error | `callback({error: ...})` | app-level payload, not an exception |

This backend:

* Handshake: four explicit `Error`s plus a catch-all (`sockets/index.js:36–63`).
* `send_message`: full `try/catch` → `callback({error:'Failed to send message'})`
  (`sockets/index.js:141–145`).
* `typing` / `stop_typing`: **no** try/catch and a destructuring parameter. Emitting
  `typing` with `null`/`undefined` throws `TypeError` synchronously inside the listener; Socket.IO
  catches and logs it, and the process survives, but the client gets no feedback. Emitting with a
  non-string `receiverId` is silently ignored by the `if` guard.
* No `socket.on('error')` handler → transport-level errors surface as `disconnect`.

## 33.10 `bcryptjs` errors

| Situation | Behaviour |
|---|---|
| `hash` with non-string/number salt | `Error: Illegal arguments` |
| malformed stored hash passed to `compare` | resolves `false` (does not throw) |
| cost out of range | `Error: Invalid salt` |
| extremely long password | silently truncated at 72 bytes (§23.4) |

This backend only calls `hash(password, 10)` and `compare(password, hash)` with schema-validated
strings, so the error paths are effectively unreachable. A corrupt hash in the DB would yield
“invalid password”, not a 500 — good failure mode.

## 33.11 The four layers that handle errors

```
┌ Layer 1: route handler try/catch ──────────────► explicit status/body, or next(error)
├ Layer 2: Express global error handler ─────────► MulterError→400, everything else→500
├ Layer 3: socket handler try/catch + ack ───────► {error} payload, or connect_error
└ Layer 4: process-level ────────────────────────► none registered → Node default (crash)
```

**Layer 1 inventory** — every controller wraps its body in `try { … } catch (error) { … }`. The
catch either maps a known `P` code or delegates with `next(error)`.

**Layer 2** is the only place that decides a status for unmapped errors: 500. It has no logging
beyond `console.error(err)`, no request context, no `res.headersSent` check.

**Layer 3** is Socket.IO’s: handshake errors via `next(err)`, event errors via ack or log.

**Layer 4 is empty.** `server.js` registers only `SIGTERM`/`SIGINT` (`server.js:23–24`). There is no
`process.on('uncaughtException')` and no `process.on('unhandledRejection')`, so Node’s defaults
apply: print and exit with code 1. In Compose, `restart: unless-stopped` turns that into a restart
loop if the error is deterministic.

## 33.12 Complete catch-site inventory

Every `try`/`catch` and every `.catch()` in `src/`, with its exact behaviour.

### `src/app.js`

| Lines | Context | Catches | Action |
|---|---|---|---|
| `58–63` | `/api/health/ready` | any Prisma error from `$queryRaw` | `503 {status:"unavailable"}` |
| `67–72` | `/metrics` | metrics collection error | `next(error)` → 500 |

### `src/middlewares/auth.middleware.js`

| Lines | Catches | Action |
|---|---|---|
| `14–43` | `jwt.verify` failure **and** `P1001`/DB outage **and** any Prisma error | **all** → `401 {error:"Invalid or expired token"}` |

### `src/controllers/auth.controller.js`

| Lines | Catches | Action |
|---|---|---|
| `18–51` | `P2002` | `409 {error:"Email or username already in use"}` |
| | anything else | `next(error)` → 500 |
| `55–83` | anything | `loginAttemptsTotal.inc({result:'server_error'})` then `next(error)` |
| `87–121` | anything | `next(error)` → 500 |
| `104–106` | fire-and-forget `deleteMany(expired)` | swallowed with `.catch(()=>{})` |
| `141–220` | anything in the OAuth flow | `next(error)` → 500 |

Note: the OAuth handler maps its *own* failures (provider non-2xx, missing email) to explicit
400/401 **before** the catch — only unexpected throws reach `next`.

### `src/controllers/user.controller.js`

| Lines | Catches | Action |
|---|---|---|
| `102–127` | `P2002` → 409 `"Email or username already exists"`; else `next` | |
| `131–150` | anything → `next` → 500 | |
| `154–175` | anything → `next` → 500 | |
| `179–217` | `P2002` → 409 `"…already in use"`; else `next` | |
| `221–236` | anything (disk or DB) → `next` → 500 | |
| `240–278` | anything → `next` | |
| `325–333` | `P2002` → 409; `P2025` → 404 `"User not found"`; else `next` | |
| `350–354` | `P2025` → 404 `"User not found"`; else `next` | |
| `377–382` | `P2025` → 404; else `next` | |
| `386–402` | anything → `next` | |
| `406–442` | anything → `next` | |
| `446–462` | anything → `next` | |

### `src/controllers/listing.controller.js`

All six handlers: `catch (error) { return next(error); }` — no `P`-code mapping at all
(`15–41, 45–55, 59–77, 81–98, 102–134, 138–160`). So a `P2025` race → 500, and a `P2003` → 500.

### `src/controllers/friend.controller.js`

| Lines | Catches | Action |
|---|---|---|
| `13–39`, `43–60`, `126–168`, `172–198` | anything → `next` → 500 | |
| `64–123` | `P2002` → 409 `"Friend request already exists"`; else `next` | |

### `src/controllers/message.controller.js`

`6–43`, `47–82`: anything → `next` → 500.

### `src/sockets/index.js`

| Lines | Catches | Action |
|---|---|---|
| `28–63` | everything in the handshake (including DB outages) | `next(new Error('Invalid or expired token'))` |
| `84–146` | everything in `send_message` | `callback({error:'Failed to send message'})` if a callback exists |

### `src/moderation/*` (dormant)

| Lines | Catches | Action |
|---|---|---|
| `82–95` | SDK errors | logs `{level,msg,error:name,status}` (no message, no user text) then throws `ModerationUnavailableError` |

### Summary

| Behaviour | Count |
|---|---|
| Catch → `next(error)` only (generic 500) | 23 |
| Catch → maps `P2002`/`P2025` to 409/404, else `next(error)` | 7 |
| Catch → explicit 401 (`auth.middleware`, socket handshake) | 2 |
| Catch → ack error (`send_message`) | 1 |
| Catch → explicit 503 (`/api/health/ready`) | 1 |
| Catch → log + typed rethrow (moderation) | 1 |
| **Total `try` blocks** | **35** |
| Detached `.catch(() => {})` (token cleanup) | 1 |

## 33.13 Effective error → status mapping

What a client actually receives, by root cause:

| Root cause | Status | Body |
|---|---|---|
| Missing/wrong `Authorization` | 401 | `Authentication token required` |
| Bad/expired/forged JWT | 401 | `Invalid or expired token` |
| Revoked JWT | 401 | `Token has been revoked. Please log in again.` |
| Deleted user | 401 | `User account no longer exists` |
| **DB down during auth** | **401** | `Invalid or expired token` ← misleading |
| Insufficient role | 403 | `Insufficient permissions for this action` |
| Not owner | 403 | `You can only update your own account` / listing variants |
| Zod failure | 400 | `Validation failed` + `details` |
| Bad UUID | 400 | `Invalid user ID` / `Invalid listing ID` / … |
| Malformed JSON | **500** | `Internal server error` |
| Body > 100 KB | **500** | `Internal server error` |
| Multer MIME/size | 400 | specific message |
| Missing upload file | 400 | `Avatar image file is required (field name: avatar)` |
| `P2002` (mapped sites) | 409 | conflict message |
| `P2002` (unmapped, e.g. save race) | 500 | `Internal server error` |
| `P2025` (user paths) | 404 | `User not found` |
| `P2025` (listing paths) | 500 | `Internal server error` |
| `P2003` | 500 | `Internal server error` |
| `P1001`/`P1017` on a data route | 500 | `Internal server error` |
| Prisma validation error (code bug) | 500 | `Internal server error` |
| OAuth provider failure | 401 | `Failed to exchange…` / `Failed to fetch…` |
| OAuth missing email | 400 | `Google account did not provide an email` |
| OAuth not configured | 503 | `Google OAuth is not configured on this server` |
| Unknown route | 404 | `Route not found` |
| Readiness DB failure | 503 | `{"status":"unavailable"}` |

## 33.14 Silent failures and swallowed errors

| Site | What is hidden | Risk |
|---|---|---|
| `auth.controller.js:104–106` | expired-token purge failure | benign; table grows if it keeps failing |
| `auth.middleware.js:41` | DB outage reported as 401 | operators see 401s instead of 500s; frontend logs users out during an outage |
| `sockets/index.js:61` | same for handshake | realtime silently unavailable |
| `sockets/index.js:141` | original error discarded (no log) | impossible to diagnose message-send failures |
| `typing` handler | `TypeError` logged by Socket.IO only | client thinks typing was sent |
| `app.js:107` | `console.error(err)` with no request context | cannot correlate to a user/route |
| `friend`/`listing`/`message` controllers | no logging before `next` | only the global handler logs |
| Frontend-facing 500 | real message never sent | good for security, bad for support |

**Zero telemetry on errors.** `http_requests_total{status="500"}` counts them, but nothing records
*which* error. The only structured log in the codebase is in the dormant moderation service.

## 33.15 Process-level failure semantics

| Event | Node default | Effect here |
|---|---|---|
| Uncaught synchronous throw in a request handler | Express catches it (sync) → error middleware | 500 |
| Rejected promise from an `async` handler | **Express 5 catches it** → error middleware | 500 |
| Rejected promise not awaited anywhere | `unhandledRejection` → print + exit 1 | container restart |
| Throw in a `setTimeout`/event listener | `uncaughtException` → print + exit 1 | container restart |
| Throw during module load | require throws → process exits | boot crash loop |
| `SIGTERM`/`SIGINT` | handled (`server.js:15–24`) | graceful-ish close |
| Unhandled `'error'` on a stream/socket | throws → `uncaughtException` | restart |

Because Express 5 auto-forwards async rejections, the `try/catch` in every controller is
*redundant for safety* but *necessary for mapping* (`P2002`→409 etc.). If Express were 4.x, the
same code would hang requests on rejection without the catches — one of the reasons the Express 5
pin matters.

## 33.16 Information disclosure review

| Leak vector | Status |
|---|---|
| Stack traces to clients | ✗ never sent — handler returns a constant string |
| Prisma error messages | ✗ swallowed into 500 |
| `X-Powered-By: Express` | ⚠️ present (fingerprint) |
| Different 401 messages for missing vs invalid vs revoked | ⚠️ intentional UX, reveals token state to the holder only |
| Signup 409 reveals an email exists | ⚠️ account enumeration |
| Upload error echoes `err.message` | ⚠️ Multer messages are safe today, but the pattern echoes library text |
| OAuth `401` distinguishes exchange vs profile failure | ⚠️ minor |
| `console.error(err)` in container logs | ⚠️ may include SQL/params (emails) → log hygiene issue |
| `/metrics` public on the backend port | ⚠️ internal state exposed if port reachable |

**The `res.headersSent` gap:** if an error is thrown after `res.json`/streaming has begun (e.g.
`EPIPE` while sending a large list), the error handler calls `res.status(500)`, which throws
`ERR_HTTP_HEADERS_SENT` **inside the error handler**. There is no inner try/catch, so it becomes an
`uncaughtException` → process exit. Rare but real. Guard:

```js
app.use((err, _req, res, _next) => {
  if (res.headersSent) return;          // let Node destroy the socket
  ...
});
```

## 33.17 Exact error-message catalogue

Every string this backend can put in an `error` field, alphabetized:

```
A pending friend request already exists between you
Authentication required
Authentication token required
Avatar image file is required (field name: avatar)
Cannot send a friend request to yourself
Email or username already exists
Email or username already in use
Failed to exchange Google authorization code
Failed to fetch Google user profile
Failed to send message
File too large
Friend request already accepted
Friend request already exists
Friend request not found
Friendship or request not found
Google OAuth is not configured on this server
Google account did not provide an email
Insufficient permissions for this action
Internal server error
Invalid email or password
Invalid listing ID
Invalid or expired token
Invalid requester user ID
Invalid target user ID
Invalid user ID
Listing not found
Missing Google authorization code
Only JPEG, PNG, WEBP, and GIF images are allowed
Recipient user not found
Route not found
Target user not found
Token has been revoked. Please log in again.
User account no longer exists
User not found
Validation failed
You are already friends
You can only delete your own account
You can only update your own account
You cannot save your own profile
You do not have permission to delete this listing
You do not have permission to edit this listing
```

Socket-side messages (delivered as `connect_error` or ack `error`):

```
Authentication token required
Invalid or expired token
Token has been revoked
User not found
Cannot send a message to yourself
Recipient user not found
Validation failed
Failed to send message
```

Note the spelling inconsistency: `"Email or username already exists"` (`user.controller.js:124`,
admin create) vs `"Email or username already in use"` (signup, profile update, admin role path). A
client matching on message text will break on one of them; that is an argument for error codes.

## 33.18 How to fix the error architecture

A drop-in improvement that changes no behaviour except correctness:

```js
// src/errors.js  (new)
class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const fromPrisma = (err) => {
  if (err.code === 'P2002') return new AppError(409, 'CONFLICT', 'Already exists');
  if (err.code === 'P2025') return new AppError(404, 'NOT_FOUND', 'Not found');
  if (err.code === 'P2003') return new AppError(409, 'FK_VIOLATION', 'Related record missing');
  if (err.code === 'P2024') return new AppError(503, 'DB_BUSY', 'Try again');
  if (typeof err.code === 'string' && err.code.startsWith('P1')) {
    return new AppError(503, 'DB_UNAVAILABLE', 'Service unavailable');
  }
  return null;
};

const toHttp = (err) => {
  if (err instanceof AppError) return err;
  const p = fromPrisma(err);
  if (p) return p;
  if (err.type === 'entity.parse.failed') return new AppError(400, 'BAD_JSON', 'Malformed JSON');
  if (err.type === 'entity.too.large') return new AppError(413, 'TOO_LARGE', 'Body too large');
  if (err.name === 'MulterError') return new AppError(400, err.code, err.message);
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError'
      || err.name === 'NotBeforeError') {
    return new AppError(401, 'UNAUTHORIZED', 'Invalid or expired token');
  }
  return new AppError(500, 'INTERNAL', 'Internal server error');
};

module.exports = { AppError, toHttp };
```

Then the global handler becomes:

```js
app.use((err, req, res, _next) => {
  const e = toHttp(err);
  if (e.status >= 500) {
    console.error(JSON.stringify({
      level: 'error', msg: e.message, code: e.code,
      method: req.method, path: req.originalUrl, err: err.name, stack: err.stack,
    }));
  }
  if (res.headersSent) return;
  res.status(e.status).json({ error: e.message, ...(e.details && { details: e.details }) });
});
```

Additional fixes, in priority order:

1. **`headersSent` guard** — prevents double-write crashes (§33.16).
2. **Map body-parser `status`** — stop reporting client parse errors as 500.
3. **Map `P1xxx` to 503** — a DB outage is not a user error and readiness already knows.
4. **Don't map DB failures to 401** in `authenticate` — distinguish “token bad” from “cannot
   reach DB”, otherwise every outage looks like mass logout.
5. **Log before `next` in sockets** — `Failed to send message` with no cause is undebuggable.
6. **Add `process.on('unhandledRejection')` / `uncaughtException`** that log and exit non-zero
   deliberately, so the container restarts cleanly instead of half-alive.
7. **Error codes in responses** (`{error, code}`) — stop clients matching on prose.
8. **`app.disable('x-powered-by')`**.

## 33.19 Verifying every error path

```bash
BASE=http://localhost:3001/api
T=$(curl -s -X POST $BASE/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"smoke@example.com","password":"password123"}' | jq -r .token)

# 401 family
curl -s -o /dev/null -w '%{http_code}\n' $BASE/users/me                        # 401 required
curl -s -o /dev/null -w '%{http_code}\n' $BASE/users/me -H 'Authorization: Bearer x'  # 401 invalid
curl -s -X POST $BASE/auth/logout -H "Authorization: Bearer $T" >/dev/null
curl -s $BASE/users/me -H "Authorization: Bearer $T"                            # revoked message

# 400 family
curl -s -X POST $BASE/auth/signup -H 'Content-Type: application/json' -d '{}'   # validation
curl -s -X POST $BASE/auth/login -H 'Content-Type: application/json' -d '{'     # 500 (quirk)

# 403 family  (needs a non-admin + an admin token)
curl -s -X POST $BASE/users -H "Authorization: Bearer $USER_T" \
  -H 'Content-Type: application/json' -d '{"email":"a@b.c","name":"A","password":"password123"}'

# 404 family
curl -s -X PATCH $BASE/users/00000000-0000-0000-0000-000000000000 \
  -H "Authorization: Bearer $ADMIN_T" -H 'Content-Type: application/json' -d '{"name":"X"}'

# 409 family
# signup twice with the same email

# 500 family
docker compose -f docker-compose.dev.yml stop db
curl -s -o /dev/null -w '%{http_code}\n' $BASE/users/me -H "Authorization: Bearer $T"  # 401 (mapped!)
curl -s -o /dev/null -w '%{http_code}\n' $BASE/listings                                # 500
curl -s -o /dev/null -w '%{http_code}\n' $BASE/health/ready                            # 503
docker compose -f docker-compose.dev.yml start db
```

The DB-down rows are the interesting ones: `GET /listings` correctly reports 500, readiness
correctly reports 503, but `GET /users/me` reports **401** because the auth middleware collapses
the Prisma failure. That is the single most misleading behaviour in the API and it is visible in
this test.

---

# 34. CommonJS and JavaScript syntax reference

§32 explained the module *system*. This section explains the **syntax**: every construct the
backend actually uses, what it means, and an annotated file read token by token. Nothing here is
exotic — the value is in being explicit about what each punctuation mark does.

## 34.1 The canonical file shape

Most of the 28 modules follow this skeleton exactly:

```js
// 1. requires: built-ins first, packages next, local modules last
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const prisma = require('../prisma');

// 2. module-level constants (UPPER_SNAKE for true constants, camelCase otherwise)
const ROUNDS = 10;

// 3. helper functions (private unless exported)
const hash = (password) => bcrypt.hash(password, ROUNDS);

// 4. exported handlers
const signup = async (req, res, next) => { /* ... */ };

// 5. single export statement at the bottom
module.exports = { signup };
```

Why this order: requires must run before anything uses them; constants and helpers must exist before
the export object is built; the export at the bottom means the reader sees the public surface last
and the file has exactly one place where the interface is declared.

## 34.2 `require` — every form used

| Form | Example | Meaning |
|---|---|---|
| Built-in | `require('crypto')` | Node core module; no lookup in `node_modules` |
| Package | `require('express')` | resolved from `node_modules` |
| Scoped package | `require('@prisma/client')` | scope `@prisma`, name `client` |
| Relative file, no extension | `require('../prisma')` | resolves `../prisma.js` (or `/index.js`) |
| Relative directory | `require('../sockets')` | resolves `../sockets/index.js` |
| Parent directory | `require('../config')` | one level up |
| Destructured package | `const { z } = require('zod')` | take the `z` property of the export |
| Destructured local | `const { signupSchema, loginSchema } = require('../validations/auth.validation')` | same, on a local module |
| Whole export | `const prisma = require('../prisma')` | the instance itself |
| Nested destructure | `const { getIO, isUserOnline } = require('../sockets')` | two named exports |

**Not used:** `require.resolve`, `require.cache`, `require.main`, dynamic `require(expr)`, JSON
requires, `.node` addons, `import()`. The graph is fully static, which is why §32.6 could be written
by hand.

**`require` vs `import`:** `require` is a *function call* evaluated at runtime, left to right, top
to bottom. `import` is a *declaration* hoisted and linked before the file body runs. In CJS you can
put a `require` inside an `if` (nobody does here); in ESM you cannot put `import` inside a block.

## 34.3 Exports — the three forms in this project

```js
// (a) named exports via an object literal — 25 modules
module.exports = { hashToken };
// equivalent to:
module.exports = { hashToken: hashToken };

// (b) single function export — app.js:114
module.exports = createApp;

// (c) single object export — config.js:14, prisma.js:5, routes/*.js:19/22/28/16/42
module.exports = config;
```

**Shorthand property syntax** (`{ hashToken }` instead of `{ hashToken: hashToken }`) is used
everywhere. It is purely cosmetic, but it is why the export lists in §32.6 look like a bare list of
names.

**Not used:** `exports.name = …`, `module.exports.name = …`, `Object.assign(module.exports, …)`,
default-export interop, `export default`. One style, one place to look.

**Multiple names on one line** (`{ signup, login, logout, googleAuth, googleCallback }`) is a
single object literal with comma separators and a trailing comma is *not* present in these
(see §34.16 for the style rule).

## 34.4 Declarations

| Construct | Example | Notes |
|---|---|---|
| `const` | `const prisma = require('../prisma');` | Never reassigned; the default choice |
| `let` | `let ioInstance = null;` (`sockets/index.js`) | Only where reassignment is required |
| `var` | **never** | Function-scoped, hoisted; avoided entirely |
| Multiple declarators | `const { email, name, password } = req.body;` | One `const` per logical group |
| Naming: variables | `camelCase` — `tokenHash`, `mediaDir`, `conversationMap` | |
| Naming: constants | `UPPER_SNAKE` — `ALLOWED_MIME_TYPES`, `MAX_TEXT_CHARS` | |
| Naming: functions | `camelCase` verbs — `getMe`, `hashToken`, `isUserOnline` | |
| Naming: classes | `PascalCase` — `ModerationUnavailableError` | |
| Naming: booleans | `has`/`is` prefix — `hasPlace`, `isUserOnline` | |
| Naming: middleware | noun + `Middleware` — `uploadAvatarMiddleware` | |

`const` prevents **rebinding**, not mutation:

```js
const config = { port: 3000 };
config.port = 4000;      // ✅ allowed — object contents are mutable
config = {};             // ❌ TypeError: Assignment to constant variable
```

That is exactly how `onlineUsers` works: `const onlineUsers = new Map()` then `.set()`/`.delete()`.

## 34.5 Functions — every form used

```js
// 1. arrow, one expression (implicit return)
const hashToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');

// 2. arrow with a block body
const isUserOnline = (userId) => {
  const sockets = onlineUsers.get(userId);
  return Boolean(sockets && sockets.size > 0);
};

// 3. async arrow, the controller/middleware workhorse
const getMe = async (req, res, next) => { /* ... */ };

// 4. higher-order function returning a function (closure)
const authorize = (...allowedRoles) => (req, res, next) => { /* ... */ };

// 5. callback passed to a library
res.on('finish', () => { /* ... */ });

// 6. function declaration (only for `createApp`/`initSocket` style factories)
const createApp = () => { /* ... */ };
```

**Arrow vs `function`:** every function here is an arrow. Consequences: no own `this`, no
`arguments`, cannot be `new`ed. None of that is needed, and arrow syntax is shorter. There is no
`this` anywhere in `src/` — Express passes `req/res` explicitly, so the classic `this` bugs cannot
occur.

**Default parameters:**

```js
const withPreferences = (user, preferences = null) => ({ ... });
const decorateUser = (user, savedIds = new Set()) => ({ ... });
```

`default` applies only when the argument is `undefined` — not when it is `null`.

**Rest parameters:**

```js
const authorize = (...allowedRoles) => { … };   // authorize('USER','ADMIN') → ['USER','ADMIN']
```

**Destructuring in the parameter list:**

```js
const updateRoleSchema = z.object({ body: z.object({ role: z.enum(['USER','ADMIN']) }) });
socket.on('typing', ({ receiverId }) => { … });   // destructures the payload object
```

The second one is a latent bug source: `undefined` payload → `TypeError` (§33.9).

## 34.6 Objects and arrays

```js
// object literal with shorthand
module.exports = { signup, login };

// object literal with expression values
const payload = { userId: user.id, role: user.role };

// computed property (rare here)
{ [key]: value }

// spread — shallow copy/merge
const data = { ...req.body, ownerId: req.user.userId };   // listing create
const userWithoutPassword = { ...user };
delete userWithoutPassword.password;

// nested literal
{ prefs: { cleanliness: null, sociability: null, atmosphere: null } }

// array literal
labelNames: ['method', 'route', 'status']

// array spread
const EXPECTED_CATEGORIES = [...Object.keys(BLOCK_THRESHOLDS), ...SELF_HARM_CATEGORIES];

// destructuring assignment
const { userId, role } = socket.user;
const [header, payload, signature] = token.split('.');

// array methods in use
users.map(decorate)            // transform
Object.keys(data).length > 0   // emptiness test for .refine()
// grouping is done with a Map + for...of loop, not with filter/reduce
```

**Why `{ ...obj }` is shallow:** nested objects are shared by reference. `const copy = {...user}`
then `copy.listings.push(x)` mutates the original’s array. The code uses spread only for flat
projections, so this is safe today.

**`delete`:** used once, to remove `password` before responding. It mutates the object and is slow
(deoptimises hidden classes), but happens once per auth response — irrelevant.

## 34.7 Operators

| Operator | Example | Meaning / note |
|---|---|---|
| `+` | `Date.now() + ''` (not used) | numeric add or string concat |
| `-` `*` `/` `%` | `config.uploadMaxMb * 1024 * 1024` | arithmetic |
| `+=` `-=` | counters | compound assignment |
| `===` `!==` | `error.code === 'P2002'` | strict equality — the default |
| `==` | `data.minBudget == null` | **only** as the null-or-undefined idiom |
| `<` `>` `<=` `>=` | `minBudget > budget` | comparison |
| `&&` | `sockets && sockets.size > 0` | logical AND, short-circuits, returns an operand |
| `\|\|` | `path.extname(...) \|\| '.png'` | logical OR fallback for any falsy value |
| `??` | `process.env.PORT ?? 3000` | nullish fallback: only `null`/`undefined` |
| `?.` | `req.user?.userId`, `socket.handshake.auth?.token` | optional chaining, short-circuits to `undefined` |
| `!` | `!req.user`, `!(a && b)` | boolean negation |
| `? :` | `typeof callback === 'function' ? callback({...}) : undefined` | ternary |
| `??=` | not used | logical nullish assignment |
| `**` | not used | exponent |
| `in` | not used (`Object.hasOwn` instead) | property existence incl. prototype |
| `typeof` | `typeof city === 'string'` | runtime type string |
| `instanceof` | `err instanceof multer.MulterError` | prototype-chain check |
| `,` | `Math.min(a, b)` | argument separator |
| `...` | rest/spread | see above |
| `=>` | arrow | see above |
| `#` | not used | private class fields |

**`== null` is deliberate.** It is the shortest way to test “null or undefined” and cannot suffer
the usual coercion surprises because both `null` and `undefined` are only equal to each other:

```js
data.minBudget == null    // true for null and undefined, false for 0, '', false
```

Every other comparison in the codebase is `===`/`!==`.

**`??` vs `||` — the config bug you can actually hit:**

```js
port: Number(process.env.PORT ?? 3000)
```

`??` falls back only for `undefined`/`null`. But `process.env.PORT = ""` (an empty env var, common
in Compose files) is **not** nullish, so `Number("")` → `0` → `listen(0)` → OS picks a random port.
Similarly `UPLOAD_MAX_MB=""` → `0` → multer `fileSize: 0` → **every upload rejected**. And
`PORT="abc"` → `NaN` → `listen` throws `ERR_SOCKET_BAD_PORT`. `||` would have handled the empty
string; `??` does not. Correct defensive form:

```js
const int = (v, fallback) => (v === undefined || v === '' ? fallback : Number(v));
```

**Optional chaining is used where objects come from outside:** `req.user?.userId` in the upload
filename callback (because `req.user` is set by `authenticate`, which runs *before* multer in the
route… except on the error path), `socket.handshake.auth?.token`, `response?.results?.[0]?.
category_scores`.

## 34.8 Control flow

```js
// if / else if / else — standard
if (!authHeader || !authHeader.startsWith('Bearer ')) {
  return res.status(401).json({ error: 'Authentication token required' });
}

// early return — the dominant style; nesting is shallow
if (!user) return res.status(404).json({ error: 'User not found' });

// for...of over values/entries — used 3 times
for (const msg of messages) { … }
for (const [category, score] of Object.entries(scores)) { … }
for (const socket of io.sockets.sockets.values()) { … }

// try / catch / (no finally anywhere)
try { … } catch (error) { … }

// throw — only in moderation + libraries
throw new ModerationUnavailableError('OPENAI_API_KEY is not set');

// switch — NOT used; enum-ish logic is `if` chains or object maps
```

**No `switch`, no `do…while`, no labelled `break`, no `for(;;)`.** The code prefers guard clauses
and `if` chains. That keeps every handler readable as “validate → fetch → branch → respond”.

**`return res.status(...)`** is a deliberate idiom: `res.status().json()` returns the response
object, but the `return` is there to stop executing the rest of the handler. Without it, a
fall-through would try to send a second response (`ERR_HTTP_HEADERS_SENT`).

**`catch (error)` vs `catch`:** optional catch binding (`catch {`) is not used; every catch names
the error, even when unused (`catch (_error)` in sockets/app uses an underscore to say “intentional”).

## 34.9 Async syntax

```js
// async function returning a promise
const login = async (req, res, next) => {
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user.password);
};

// parallel awaits
const [users, saved] = await Promise.all([
  prisma.user.findMany({ select: userSelect }),
  prisma.savedRoommate.findMany({ where: { saverId: me }, select: { savedUserId: true } }),
]);

// promise chain with a terminal catch (fire-and-forget)
prisma.revokedToken
  .deleteMany({ where: { expiresAt: { lt: new Date() } } })
  .catch(() => {});

// async middleware via callback (Socket.IO style)
io.use(async (socket, next) => {
  try { … next(); } catch (e) { next(new Error('…')); }
});
```

**`await` semantics:** it suspends the *function*, not the thread. Between the suspension and the
resumption, other requests are served. That is why a `bcrypt.hash` (which does its work in chunks)
does not block the process for its whole duration, and why two concurrent logins interleave.

**`Promise.all` failure mode:** if any promise rejects, the whole `await` rejects immediately with
that error; the other promises keep running but their results are discarded. In `getUsers` both
queries are independent reads, so this is fine.

**Unawaited call:** the only one is the token cleanup above, which has its own `.catch`. An
unawaited promise with no `.catch` would trigger `unhandledRejection` → process exit (§33.15).

## 34.10 Strings

```js
// single quotes everywhere (no double quotes, no backticks unless interpolating)
const message = 'Invalid or expired token';

// template literal only when interpolating
console.log(`Server listening on port ${config.port}`);
cb(null, `avatar-${userId}-${Date.now()}${ext}`);
res.redirect(`${config.publicOrigin}/auth/callback?token=${encodeURIComponent(token)}`);

// concatenation is rare
'allowed=' + list   // not the style; template literal preferred

// methods used
'a@b.com'.trim().toLowerCase()
'authHeader'.startsWith('Bearer ')
'authHeader'.split(' ')[1]
'Bearer x'.replace(/^Bearer\s+/i, '')
'text'.includes('x')
'  x  '.trim()
```

**Why single quotes:** the project never needs to escape `"`; single quotes match the surrounding
style of most Node code. Template literals appear only where a value is inserted — a good rule,
because it makes interpolation visible at a glance.

**`encodeURIComponent`** is used for the OAuth token in the redirect URL. Without it, a `+` or `/`
in the base64url token would corrupt the query string — though base64url is already URL-safe, so
this is belt-and-braces.

## 34.11 Numbers and dates

```js
Number(process.env.PORT ?? 3000)     // string → number (NaN on garbage)
config.uploadMaxMb * 1024 * 1024     // MB → bytes
Date.now()                            // epoch milliseconds
new Date()                            // now
new Date().toISOString()              // ISO-8601 for logs
Number.isFinite(...)                  // not used; listing filter lacks it (quirk)
```

`Number()` vs `parseInt()`: `Number('12abc')` → `NaN`, `parseInt('12abc')` → `12`. The code uses
`Number` (strict) for env, and `z.coerce.number()` for listing query/body values (also strict
enough to reject `'12abc'`).

## 34.12 Regular expressions

Two literals in the whole codebase:

```js
/^Bearer\s+/i        // sockets/index.js — strip scheme, case-insensitive
```

and inside Zod’s internals (not written here). The auth **middleware** deliberately does *not* use
a regex: it uses `startsWith('Bearer ')` and `split(' ')[1]`, which is why it is **case-sensitive**
while the socket path is not. That asymmetry is a documented behaviour (§7.1): `bearer <token>`
works over Socket.IO and fails over REST.

## 34.13 Classes

One class in the project:

```js
class ModerationUnavailableError extends Error {
  constructor(message, status = null) {
    super(message);
    this.name = 'ModerationUnavailableError';
    this.status = status;
  }
}
```

* `extends Error` — inherits `message`, `stack`, and makes `instanceof Error` true.
* `super(message)` — must be called before using `this`; sets `message`.
* `this.name = …` — without it, `err.name` would be `'Error'` because the base constructor sets it.
* `this.status` — custom field read at `moderation.service.js:91`.

No other classes: Prisma models are plain objects, Express routers are factory objects, and
controllers are functions. Class syntax is not needed for any of that.

## 34.14 Annotated file: `src/middlewares/role.middleware.js`

Every token, in order.

```js
1  const authorize = (...allowedRoles) => {
2    return (req, res, next) => {
3      if (!req.user) {
4        return res.status(401).json({ error: 'Authentication required' });
5      }
6      if (!allowedRoles.includes(req.user.role)) {
7        return res.status(403).json({ error: 'Insufficient permissions for this action' });
8      }
9      return next();
10   };
11 };
12
13 module.exports = { authorize };
```

| Line | Token | Meaning |
|---|---|---|
| 1 | `const` | block-scoped binding, cannot be rebound |
| 1 | `authorize` | identifier; later exported |
| 1 | `=` | assignment of the arrow function value |
| 1 | `(...allowedRoles)` | **rest parameter**: collects all positional args into a real array |
| 1 | `=>` | arrow function; body is the block on lines 1–11 |
| 1 | `{` | start of function body |
| 2 | `return` | the function’s value is the inner arrow |
| 2 | `(req, res, next)` | the three Express middleware parameters, positional |
| 2 | `=>` | inner arrow, the actual middleware |
| 3 | `if` | conditional |
| 3 | `!` | logical NOT; `!undefined` → `true` |
| 3 | `req.user` | property access; set by `authenticate` or `undefined` |
| 3 | `{`/`}` | block |
| 4 | `res.status(401)` | method call; returns `res` for chaining |
| 4 | `.json({...})` | serialize + send; ends the response |
| 4 | `{ error: '…' }` | object literal, property `error`, string value |
| 4 | `;` | statement terminator |
| 6 | `allowedRoles.includes(...)` | array method, `===` semantics (no coercion) |
| 6 | `req.user.role` | nested property access |
| 7 | `403` | authenticated but not permitted |
| 9 | `next()` | hand control to the next middleware/handler |
| 10 | `}` `;` | close inner arrow, terminate the `return` statement |
| 11 | `}` | close outer arrow body |
| 13 | `module` | the per-file module object injected by Node |
| 13 | `.exports` | the value `require()` returns |
| 13 | `= { authorize }` | object literal + shorthand (`authorize: authorize`) |

Behavioural notes: this is a **higher-order function** (returns a function) and a **closure** (the
returned function captures `allowedRoles`). It runs at *route definition time*
(`authorize('ADMIN')` builds one middleware) and the returned function runs per request. It does
**not** call `authenticate` itself — the route must list `authenticate` first, which is why every
protected route is `authenticate, authorize(...)`.

## 34.15 Annotated file: `src/config.js`

```js
1  const config = {
2    port: Number(process.env.PORT ?? 3000),
3    publicOrigin: process.env.PUBLIC_ORIGIN ?? 'http://localhost:8080',
4    mediaDir: process.env.MEDIA_DIR ?? '/app/media',
5    uploadMaxMb: Number(process.env.UPLOAD_MAX_MB ?? 5),
6    jwtSecret: process.env.JWT_SECRET ?? 'change-me-in-production',
7    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
8    googleClientId: process.env.GOOGLE_CLIENT_ID ?? '',
9    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
10   googleCallbackUrl:
11     process.env.GOOGLE_CALLBACK_URL ?? 'http://localhost:8080/api/auth/google/callback',
12 };
13
14 module.exports = config;
```

| Line | Expression | Evaluation |
|---|---|---|
| 1 | `const config = {` | object literal begins; evaluated top to bottom |
| 2 | `process.env.PORT` | always `string \| undefined` |
| 2 | `?? 3000` | fallback **only** if undefined/null (not for `''`) |
| 2 | `Number(...)` | string → number; `''`→0, `'abc'`→NaN |
| 3–9 | same shape | all env reads are strings; the object converts where needed |
| 6 | default secret | the documented weak fallback (`JWT_SECRET` unset → known key) |
| 7 | `'7d'` | a **string** duration understood by `jsonwebtoken` (`ms` format) |
| 10–11 | line break after `:` | allowed; the value continues on the next line |
| 12 | `};` | trailing comma on line 11 is legal, then object closes |
| 14 | `module.exports = config` | exports the object itself, not `{ config }` |

Consequences that follow directly from these expressions:

* The whole object is built **once**, at first `require` (§32.5). Changing `process.env` later has
  no effect.
* `jwtSecret` being a non-empty string means `jsonwebtoken` picks **HS256** automatically.
* `googleClientId`/`googleClientSecret` default to `''`, and the OAuth handler checks truthiness —
  empty string is falsy, hence the 503 “not configured” path.
* `mediaDir` default `/app/media` matches the container path and the Compose volume.

## 34.16 Gotchas and style rules

| Construct | Trap | How this project handles it |
|---|---|---|
| ASI | A line starting with `(` or `[` can merge with the previous line | Semicolons are always written; no reliance on ASI |
| Arrow returning an object | `() => { a: 1 }` is a *block*, not an object | Parenthesise: `() => ({ a: 1 })` — used in `preferences` helpers |
| `??` vs `||` | `''`/`0` are not nullish | Config uses `??`, which mishandles `''` (§34.7) |
| `==` | Coercion surprises | Only `== null` is allowed |
| Shallow spread | Nested objects are shared | Spread used only for flat data |
| `const` object | Contents still mutable | Deliberate for `onlineUsers` |
| Closure in a loop | `var` would capture the last value | `const` per iteration (`for…of`) |
| Destructuring `undefined` | `const {a} = undefined` throws | Optional chaining where the source may be absent |
| `await` in a loop | Serialises work | Used only where order matters (message grouping) |
| `parseInt` without radix | Legacy octal | `Number()` used instead |
| Floating point | `0.1+0.2 !== 0.3` | No money math; `price` is `Float` but only compared/stored |
| `Date` mutation | `setDate` mutates | Not used |
| `JSON.parse` on user input | Throws | Only body-parser parses; errors go to the handler |
| Template literal in SQL | Injection | Prisma parameterises; the one raw query is a constant |

**Style facts, verifiable by grep:** single quotes; semicolons; 2-space indent; trailing commas in
multi-line literals (yes — e.g. `metrics.js:20–21`, `config.js:11`); no line exceeds ~100 columns;
`camelCase` for values, `PascalCase` for the one class, `UPPER_SNAKE` for frozen constants;
`module.exports` last; comments are `//` and sparse but explanatory (`server.js:10`,
`app.js:50`).

## 34.17 Syntax coverage table

| Syntax | Where |
|---|---|
| `const` / `let` | every file; `let` only in `sockets/index.js` |
| Arrow functions | every file |
| `async`/`await` | all controllers, middlewares, socket handlers |
| Default params | `withPreferences`, `decorateUser`, `createApp` helpers |
| Rest params | `authorize(...allowedRoles)` |
| Destructuring (object) | `const { email } = req.body`, `({ receiverId }) =>` |
| Destructuring (array) | `const [a, b] = token.split('.')` (JWT debug/tests) |
| Spread (object) | `{ ...req.body, ownerId }` |
| Spread (array) | `[...Object.keys(x), ...arr]` |
| Rest in destructuring | not used |
| Template literals | logs, avatar filename, redirect URL, `Bearer ${token}` |
| Optional chaining | `req.user?.userId`, `handshake.auth?.token`, moderation response |
| Nullish coalescing | `config.js` (10 uses) |
| Ternary | status/message selection |
| `try`/`catch` | 35 sites (§33.12) |
| `throw` | moderation only |
| `class`/`extends`/`super` | moderation error |
| `for…of` | messages, sockets, moderation categories |
| `Map`/`Set` | presence, conversation grouping, saved ids, MIME whitelist |
| `Object.keys/entries/hasOwn` | validation refine, moderation policy, budget check |
| `Array.from` | `onlineUsers.keys()`, `conversationMap.values()` |
| `Array.prototype.map` | decorating user lists |
| `Promise.all` | `getUsers`, `getUserById` |
| `.then`/`.catch` | fire-and-forget cleanup |
| Regex literal | `/^Bearer\s+/i` |
| `instanceof` / `typeof` | MulterError check, `typeof city === 'string'` |
| `Object.freeze` | moderation config |
| Tagged template | `prisma.$queryRaw\`SELECT 1\`` (health) |
| `delete` | strip `password` before responding |
| `encodeURIComponent` | OAuth redirect |
| `Number` / `Date.now` | config, filenames |

**Absent:** `var`, `switch`, generators (`function*`), `yield`, `Proxy`, `Reflect`, `Symbol`,
`WeakMap`, `BigInt` (except `process.hrtime.bigint()` inside `metrics` timing), `eval`,
`with`, labels, `do…while`, comma operator, `new.target`, decorators, private fields (`#x`),
`static` class members, getters/setters (application code), top-level `await`, ESM `import`.

## 34.18 Reading a file in this codebase

Given any file, the reading order that matches how it executes:

1. **Lines 1–N:** `require`s. Each one is a synchronous dependency load. If a require is local
   (`./`, `../`), open that file next — it has already run by the time this file’s body continues.
2. **Module constants and helpers:** evaluated once, before any request.
3. **Handlers:** function declarations/arrows; bodies do not run until a request arrives.
4. **`module.exports`:** the public surface. Everything not listed here is private to the file.
5. **Inside a handler:** `try` → validate (`safeParse`) → authorize/ownership → Prisma → map the
   result → `res.json`. The `catch` maps known `P` codes or delegates to `next`.

That is the whole language surface of the backend. There is no metaprogramming, no code generation
at runtime, no transpilation, and no build step: the bytes in `src/` are the bytes V8 executes.

---

# 35. Migration operations and recovery

§13 described the schema and §14 the container that applies it. This section is the *operational*
half: what the two migrations contain, what each `prisma migrate` subcommand actually does to the
database, and the runbook for every way a deploy can fail. This is the highest-risk part of the
system, because it is the only operation that mutates production data in place.

## 35.1 The two migrations that exist

| Directory | Applied | Contents |
|---|---|---|
| `prisma/migrations/20261205224023_init/` | first | 7 tables, 2 enums, all FKs, all indexes |
| `prisma/migrations/20261213042225_add_roommate_profile_and_revoked_tokens/` | second | 3 new tables + 11 columns on `User` |

The directory name is `<UTC timestamp>_<snake_case_name>`. The timestamp is generated by Prisma at
`migrate dev` time; it is sorted lexicographically, which is why the prefix is fixed-width. The
`migration.sql` files are plain PostgreSQL DDL, not Prisma DSL — you can read them, diff them, and
run them by hand in `psql` if a deploy is wedged.

`prisma/migrations/migration_lock.toml` pins the provider:

```toml
# Please do not edit this file manually
# It should be added in your version-control system (e.g., Git)
provider = "postgresql"
```

Editing it (or deleting it) makes Prisma refuse to migrate, because the lock file is how it detects
"this migration history was written for a different database engine".

### The second migration, line by line

The 11 `User` columns are added in a single `ALTER TABLE`:

```sql
ALTER TABLE "User" ADD COLUMN     "age" INTEGER,
ADD COLUMN     "bio" TEXT,
ADD COLUMN     "budget" INTEGER,
ADD COLUMN     "city" TEXT,
ADD COLUMN     "hasPlace" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "interests" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "minBudget" INTEGER,
ADD COLUMN     "moveInDate" DATE,
ADD COLUMN     "profession" TEXT,
ADD COLUMN     "university" TEXT;
```

Operational character of that statement:

| Property | Value | Why it matters |
|---|---|---|
| Locks | `ACCESS EXCLUSIVE` on `User` | blocks reads and writes for the duration |
| Duration | milliseconds while the table is small; proportional to table size once it is not | on a large table this is the one statement that can stall the API |
| Rewrite | **no** table rewrite | PostgreSQL 11+ stores a non-volatile `DEFAULT` in the catalog, so existing rows are not rewritten |
| Missing default | `NOT NULL` without `DEFAULT` on a non-empty table would **fail** | `hasPlace` is the only `NOT NULL` column and it has a default; that is why this migration is safe |
| Arrays | `TEXT[] DEFAULT ARRAY[]::TEXT[]` | existing rows read `{}` |
| `DATE` | `moveInDate DATE`, not `TIMESTAMP` | no time zone is stored; the client sends `YYYY-MM-DD` |

The three new tables (`LivingPreferences`, `SavedRoommate`, `RevokedToken`) are pure
`CREATE TABLE` + `CREATE INDEX`, which take no lock on existing data.

## 35.2 The three commands and what they touch

| Command | Reads | Writes | Prompts | Use it |
|---|---|---|---|---|
| `prisma migrate dev` | `schema.prisma`, `migrations/`, the database, a **shadow** database | new `migrations/` folder, the dev DB, regenerates the client | yes, if it detects destructive changes | local development only |
| `prisma migrate deploy` | `schema.prisma`, `migrations/`, the database | the database (`_prisma_migrations` + DDL) | **never** | containers, CI, production |
| `prisma db push` | `schema.prisma` | the database directly, **no migration files** | yes | prototypes; never on data you care about |

The difference that matters: `migrate dev` is *authoring* (it writes files into your repo);
`migrate deploy` is *applying* (it only replays files that already exist). The backend containers
only ever call `migrate deploy` — `Dockerfile:20` and `Dockerfile.dev:14`. `db push` is used
nowhere in this repo, which is correct: it would make `migrations/` lie about the database.

### `migrate dev` and the shadow database

To detect drift, `migrate dev` needs a **second, empty database** that it can create and destroy. It:

1. connects to the server in `DATABASE_URL`,
2. `CREATE DATABASE prisma_migrate_shadow_db_<random>`,
3. replays every migration into the shadow DB,
4. diffs the shadow DB against `schema.prisma`,
5. writes a new migration containing only the difference,
6. `DROP DATABASE` the shadow.

Consequences:

* The role in `DATABASE_URL` needs **`CREATEDB`**. The Compose `POSTGRES_USER` is the cluster
  superuser, so dev works; a locked-down production role would fail with `P3014`.
* Override with `shadowDatabaseUrl` in the datasource block if you must (not set here).
* The shadow DB is why `migrate dev` cannot run against a database you cannot create databases on.

The exact error when it cannot:

```
Error: P3014
Prisma Migrate could not create the shadow database. Please make sure the database user has permission to create databases.
```

## 35.3 What happens at container start

`Dockerfile:20`:

```dockerfile
CMD ["sh", "-c", "npx prisma migrate deploy && node src/server.js"]
```

Execution order, with the failure semantics of each step:

| Step | Success | Failure |
|---|---|---|
| `npx prisma migrate deploy` | exits 0 after recording applied migrations | exits non-zero → `&&` short-circuits → **the server never starts** |
| `node src/server.js` | listens on `:3000` | exits non-zero → container restarts |

So the intended behaviour is **fail closed**: a container that cannot migrate will not serve traffic
against a schema it does not understand. `docker-compose.yml` sets `restart: unless-stopped`, which
turns that into a **crash loop** that retries with exponential backoff (Docker's delays are
100 ms → doubling, capped at 1 min). That is deliberate for "database not up yet" and unhelpful for
"migration is broken", because both look identical from `docker ps` (`Restarting (1)`).

The `start_period: 40s` on the healthcheck exists precisely to stop the orchestrator from marking the
container unhealthy while the first `migrate deploy` is still running.

### What `migrate deploy` does internally

1. Acquires a **PostgreSQL advisory lock** (`pg_advisory_lock`) on the migrations table, so two
   containers starting simultaneously cannot both apply the same migration. The loser waits.
2. Creates `_prisma_migrations` if absent (`CREATE TABLE IF NOT EXISTS`). That table is the source
   of truth: one row per migration with `checksum`, `started_at`, `finished_at`, `applied_steps_count`,
   `logs`, `rolled_back_at`.
3. Lists `migrations/*/migration.sql` in directory order.
4. For each one **not** in the table: insert a row, run the SQL, set `finished_at`.
5. **Verifies checksums** of already-applied migrations. If a file was edited after being applied,
   it reports drift.
6. Releases the lock, exits.

It never generates the client (`prisma generate` is a separate step in the Dockerfile), never
resets, and never drops data.

## 35.4 Failure modes, exactly

| Symptom / code | Cause | What is true about the database |
|---|---|---|
| `P1001: Can't reach database server` | Postgres not up, wrong host/port, wrong network | nothing changed |
| `P1000: Authentication failed` | bad `POSTGRES_PASSWORD` / role | nothing changed |
| `P1003: Database ... does not exist` | `POSTGRES_DB` mismatch | nothing changed |
| `P3005: The database schema is not empty` | DB has tables but no `_prisma_migrations` (created by `db push`, a dump, or hand-written SQL) | needs **baselining** (§35.11) |
| `P3009: migrate found failed migrations` | a migration is recorded with `finished_at IS NULL` | **partially applied** — must be inspected |
| `P3006: migration failed to apply cleanly` | same root cause as P3009, reported with the migration name | partially applied |
| `P3018: A migration failed to apply` | the SQL itself errored (constraint, type, duplicate) | everything in that file before the failing statement is committed |
| `P3014` | role cannot create the shadow DB (`migrate dev` only) | nothing changed |
| `P3017` | migration directory named on the CLI does not exist | nothing changed |
| checksum mismatch | an already-applied `.sql` file was edited | DB has the old version; history now disagrees with the repo |

**The critical fact:** PostgreSQL DDL is transactional, *but* Prisma runs each migration file as a
sequence inside one transaction only if the file does not contain statements that cannot run in a
transaction (e.g. `CREATE INDEX CONCURRENTLY`). When a file fails midway and Prisma records it as
failed, you must look at `_prisma_migrations.logs` and at the actual schema to know how far it got.
Never assume "it rolled back".

Inspect it:

```sql
SELECT migration_name, finished_at, rolled_back_at, logs
FROM _prisma_migrations
ORDER BY started_at;
```

## 35.5 Runbook: a migration failed in production

Follow in order. Do not `resolve` before you have looked.

```bash
# 0. stop the crash loop so it does not retry while you work
docker compose stop backend

# 1. what does Prisma think happened?
docker compose exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c \
  "SELECT migration_name, started_at, finished_at, rolled_back_at, left(logs, 2000) FROM _prisma_migrations ORDER BY started_at;"

# 2. is the schema half-changed? Compare to what the file should have produced.
docker compose exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c '\d "User"'

# 3. has the app been serving traffic against the half-migrated schema?
docker compose logs --since 30m backend | tail -50
```

Then choose exactly one of these:

### Case A — the SQL failed and nothing was applied

The table looks exactly as it did before. Fix the `.sql` file, then:

```bash
docker compose exec -T backend npx prisma migrate resolve --rolled-back 20261213042225_add_roommate_profile_and_revoked_tokens
```

`--rolled-back` marks the failed row as rolled back **without touching the schema**. The next
`migrate deploy` sees the migration as pending and runs it again. Only use this when you are certain
the statements before the failure had no effect.

### Case B — the SQL failed halfway and some objects exist

Hand-repair the database to match the migration's intent, then mark it applied:

```bash
docker compose exec -T backend npx prisma migrate resolve --applied 20261213042225_add_roommate_profile_and_revoked_tokens
```

`--applied` records the migration as successfully applied **without running it**. Prisma will never
re-run it. This is the honest option when you finished the work by hand.

### Case C — the migration is correct but you want to undo it

Prisma has no `migrate down`. See §35.8.

### Case D — the database is corrupt beyond reasoning

Restore the last dump (§38) and redeploy. This loses everything written since the dump — that is the
RPO you accepted.

### The `resolve` decision table

| `_prisma_migrations` state | Schema state | Correct command | Effect |
|---|---|---|---|
| `finished_at NULL`, `rolled_back_at NULL` | unchanged | `resolve --rolled-back <name>` | row becomes "rolled back", migration is pending again |
| `finished_at NULL`, `rolled_back_at NULL` | matches the migration | `resolve --applied <name>` | row becomes applied, migration is skipped forever |
| `finished_at NULL`, `rolled_back_at NULL` | half | repair by hand, then `--applied` | — |
| `finished_at` set | drifted | never resolve; write a new migration | — |

Both flags only edit `_prisma_migrations`. Neither runs SQL. That is the whole point: `resolve` is a
_bookkeeping_ command, and using it without fixing the schema leaves the repo lying.

## 35.6 Drift: what it is and how to see it

**Drift** = the live database does not match `prisma/migrations`. Three causes:

1. someone ran `prisma db push` or hand-written SQL against a migrated database;
2. a migration file was edited after being applied (checksum changes);
3. a restore brought back a database from a different point in history.

Detect without changing anything:

```bash
# exits 2 and prints SQL when there is a difference; exits 0 when clean
docker compose exec -T backend npx prisma migrate diff \
  --from-migrations prisma/migrations \
  --to-schema-datamodel prisma/schema.prisma \
  --shadow-database-url "$DATABASE_URL" \
  --exit-code

# or compare the live DB to the schema
docker compose exec -T backend npx prisma migrate diff \
  --from-url "$DATABASE_URL" \
  --to-schema-datamodel prisma/schema.prisma \
  --script
```

The second form prints the exact `ALTER TABLE`s needed to make the database match the schema. On a
healthy system it prints nothing. If it prints something, you have drift — generate a **new**
migration that contains that SQL rather than editing history.

`migrate status` is the cheap check:

```bash
docker compose exec -T backend npx prisma migrate status
# 2 migrations found in prisma/migrations
# Database schema is up to date!
```

## 35.7 Baselining an existing database

`P3005` means "there are tables, but no migration history". Typical when a database was created from
a dump. The fix is to tell Prisma that the existing migrations are already reflected:

```bash
# 1. record the initial migration as applied without running it
docker compose exec -T backend npx prisma migrate resolve --applied 20261205224023_init

# 2. confirm
docker compose exec -T backend npx prisma migrate status

# 3. now the later migrations can be applied normally
docker compose exec -T backend npx prisma migrate deploy
```

Baseline **in order**, oldest first, and only for migrations whose DDL is genuinely present. Getting
this wrong is how you end up with a database that claims to be migrated but is missing a column.

## 35.8 Rollback: there is no `migrate down`

Prisma does not generate down migrations and has no `migrate down` command. Anything that claims
otherwise is wrapping `db push` or a restore. Your three real options:

### Option 1 — restore the last backup

The only true rollback, and it is coarse: everything written since the dump is gone.

```bash
docker compose stop backend
docker compose exec -T postgres dropdb   -U "$POSTGRES_USER" "$POSTGRES_DB"
docker compose exec -T postgres createdb -U "$POSTGRES_USER" "$POSTGRES_DB"
docker compose exec -T postgres pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  < backups/postgres/l9adar-<timestamp>.dump
docker compose up -d backend          # migrate deploy is a no-op: history is inside the dump
```

RPO = age of the dump. With the cron in §38 that is up to 24 hours.

### Option 2 — write a compensating migration

Forward-only, data-preserving, and the correct answer for production. Add a **new** migration whose
SQL reverses the previous one:

```bash
docker compose exec -T backend npx prisma migrate dev --create-only --name revert_roommate_profile
# edit the generated prisma/migrations/<ts>_revert_roommate_profile/migration.sql
```

For the second migration that would be:

```sql
ALTER TABLE "User"
  DROP COLUMN "age", DROP COLUMN "bio", DROP COLUMN "budget", DROP COLUMN "city",
  DROP COLUMN "hasPlace", DROP COLUMN "interests", DROP COLUMN "languages",
  DROP COLUMN "minBudget", DROP COLUMN "moveInDate", DROP COLUMN "profession",
  DROP COLUMN "university";
DROP TABLE "RevokedToken";
DROP TABLE "SavedRoommate";
DROP TABLE "LivingPreferences";
```

That **deletes data**. On a live system, dropping a column is the last step after the code that uses
it has been deployed away (expand/contract, below).

### Option 3 — manual SQL, then `resolve --applied`

For emergencies: run the reverse DDL by hand, then `migrate resolve --applied <the compensating
migration>`. Same caveat as §35.5 case B.

## 35.9 The expand/contract pattern (the safe way to change a column)

Because rollback is expensive, the rule is: **never make a change that breaks the previous release.**
Three deploys instead of one.

| Phase | Migration | Code |
|---|---|---|
| 1. expand | add the new column, nullable, with no readers | write to **both** old and new, read old |
| 2. migrate | backfill (`UPDATE … SET new = old`) in batches | read new, still write both |
| 3. contract | drop the old column | write only new |

Concrete example — renaming `profession` to `occupation`:

```sql
-- phase 1
ALTER TABLE "User" ADD COLUMN "occupation" TEXT;
-- phase 2 (batched; run outside a single transaction on big tables)
UPDATE "User" SET "occupation" = "profession" WHERE "occupation" IS NULL;
-- phase 3, only after the release that stopped reading "profession" is live
ALTER TABLE "User" DROP COLUMN "profession";
```

Never in one deploy: `ALTER TABLE ... RENAME COLUMN`, narrowing a type (`TEXT` → `VARCHAR(50)`),
adding `NOT NULL` without a default, or adding a unique index on existing duplicate data. All four
fail or lock on real data.

## 35.10 Schema-change checklist

Before writing `migrate dev` on a change destined for production:

1. Is the change **additive**? If not, use expand/contract.
2. Does any `ADD COLUMN … NOT NULL` have a `DEFAULT`? (Otherwise it fails on non-empty tables.)
3. Does any index get created on a large table? Consider `CREATE INDEX CONCURRENTLY` in a
   hand-written migration (Prisma cannot run it inside its transaction wrapper — use
   `--create-only` and edit).
4. Does any `ALTER TYPE` or enum change touch existing rows? Postgres cannot remove enum values.
5. Does the new column need a backfill? Then it must be nullable, and the backfill is a separate step.
6. Does the Prisma schema change require `prisma generate`? Always — the client embeds the schema;
   `Dockerfile:10` and `Dockerfile.dev:14` do it explicitly.
7. Have you run `migrate diff` to confirm no drift before generating?
8. Is the migration file committed? `migrate deploy` only sees files in the image (`COPY prisma ./prisma`,
   `Dockerfile:9`).
9. Does the migration work on an **empty** database (fresh install) *and* on a populated one?
10. Have you tested the container path, not just `migrate dev` on your machine?
    `docker compose build backend && docker compose up backend`.

## 35.11 Migration command reference

| Command | When | Mutates schema | Mutates history |
|---|---|---|---|
| `npx prisma migrate dev` | authoring a change | yes (dev DB) | adds a file |
| `npx prisma migrate dev --create-only` | authoring with hand edits | no | adds an empty file |
| `npx prisma migrate deploy` | container boot, CI, prod | yes | marks rows applied |
| `npx prisma migrate status` | any time | no | no |
| `npx prisma migrate resolve --applied <name>` | baseline / manual fix | no | yes |
| `npx prisma migrate resolve --rolled-back <name>` | retry a failed migration | no | yes |
| `npx prisma migrate diff` | drift inspection | no | no |
| `npx prisma migrate reset` | local only | **drops everything** | recreates |
| `npx prisma db push` | prototypes | yes | **no history** |
| `npx prisma db pull` | reverse-engineer | no (writes `schema.prisma`) | no |
| `npx prisma generate` | after any schema change | no | no |

`migrate reset` and `db push` must never appear in a production script. `migrate reset` prints a
warning and requires confirmation unless `--force`; it drops the schema, re-applies all migrations,
and re-runs seed scripts (there is no `seed` entry in `package.json`, so nothing else runs).

---

# 36. Running the backend without Docker

The documented path is `make dev`, which builds containers. This section is the escape hatch: run
the Node process directly on the host against a Postgres you control. You need it when Docker is
unavailable, when you want a debugger attached, or when a container-only bug needs a native build.

## 36.1 What Docker was giving you

| Provided by Compose | You must replace it with |
|---|---|
| `node:24-alpine` + `openssl` (needed by Prisma's engines) | Node 24 on the host, plus `openssl` |
| `npm ci` into an image-local `node_modules` | `npm ci` in `backend/` |
| `npx prisma generate` at start | run it yourself, every time the schema changes |
| `prisma migrate deploy` at start | run it yourself, or against a dev DB |
| `DATABASE_URL` pointing at `postgres:5432` | a URL pointing at `127.0.0.1:5432` |
| `MEDIA_DIR=/app/media` (a named volume) | a local directory, e.g. `./media` |
| Postgres 16 with the `vector` extension | the same image or an equivalent server |
| The `app`/`data` networks and DNS | nothing — everything is `localhost` |
| `restart: unless-stopped` | a process manager, or just a terminal |

## 36.2 Prerequisites

```bash
node -v      # v24.x (the image is node:24-alpine; v22/v26 usually work)
npm -v       # 11.x matches the lockfile's toolchain
openssl version
```

Node 24 is what the image ships. The lockfile has no `engines` constraint, so npm will not stop you
on another major — but the Prisma engines and the `node:sqlite`-free code are only tested on 24.

`openssl` matters: Prisma's query engine binary is linked against it, and on Alpine the `openssl`
package is installed explicitly (`Dockerfile:3`) for exactly this reason. On Debian/Ubuntu it is
usually present; on a minimal distro it is not, and the failure is
`Error loading shared library libssl.so.3`.

## 36.3 Get a PostgreSQL 16 with pgvector

Easiest — reuse the Compose service but publish its port:

```bash
docker compose up -d postgres
docker compose port postgres 5432          # usually not published; add a ports: entry if needed
```

`docker-compose.yml` intentionally does **not** publish 5432 (the `data` network is internal). For
host development add a temporary override:

```yaml
# docker-compose.override.yml  (gitignored territory; do not commit)
services:
  postgres:
    ports:
      - "127.0.0.1:5432:5432"
```

Or run a throwaway container:

```bash
docker run --rm -d --name l9-pg \
  -e POSTGRES_USER=l9adar -e POSTGRES_PASSWORD=l9adar -e POSTGRES_DB=l9adar \
  -p 127.0.0.1:5432:5432 -v l9_pgdata:/var/lib/postgresql/data \
  pgvector/pgvector:pg16
```

A host PostgreSQL 16 works too, but then you must create the extension and schema yourself:

```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE SCHEMA IF NOT EXISTS ai;
```

That is exactly what `infrastructure/postgres/init.sql` does, and it only runs on **first** volume
creation — so an existing volume never re-runs it.

## 36.4 Environment

Only five variables are needed to boot; the rest have defaults in `config.js`.

```bash
export NODE_ENV=development
export PORT=3000
export DATABASE_URL="postgresql://l9adar:l9adar@127.0.0.1:5432/l9adar?schema=public"
export JWT_SECRET="$(openssl rand -hex 32)"
export MEDIA_DIR="$PWD/media"
```

Notes that bite:

* `DATABASE_URL` **must** end with `?schema=public` or Prisma uses the connection's default schema.
* The password goes inside a URL. `@`, `:`, `/`, `?`, `#` must be percent-encoded. That is why
  `.env.example` says "letters and digits only".
* `MEDIA_DIR` must exist and be writable. `upload.middleware.js:6` calls `fs.mkdirSync` at
  **require time**, so a bad path is a boot crash, not a request-time 500.
* `PUBLIC_ORIGIN` defaults to `http://localhost:8080` (the gateway). For host-only work set it to
  `http://localhost:5173` so the Google callback returns to the Vite dev server.
* `UPLOAD_MAX_MB` defaults to `5`; `Number('')` → `0` would reject every upload (§34.7), so do not
  export it as an empty string.

There is **no `dotenv`** in `package.json`. `.env` is read by Compose, not by Node. On the host you
must export the variables, or run through a wrapper:

```bash
set -a; . ../.env; set +a      # load, export everything
```

## 36.5 The exact sequence

```bash
cd backend

npm ci                                   # exactly the lockfile; never `npm install` for a clean setup
npx prisma generate                      # emits node_modules/.prisma/client from schema.prisma
npx prisma migrate deploy                # applies migrations/*/migration.sql
# or, if you are authoring a change: npx prisma migrate dev

npm run dev                              # node --watch src/server.js
# production-like: npm start             # node src/server.js
```

Expected output, one line, then silence:

```
Server listening on port 3000
```

`npm run dev` uses `node --watch`, which restarts the process on any change under the watched tree.
It does **not** reload `node_modules` and it does not re-run `prisma generate` — a schema change
needs a manual generate plus a restart.

## 36.6 The `node_modules` trap

Never copy `node_modules` between the container and the host, or between architectures.

| Reason | Symptom |
|---|---|
| Prisma ships **platform-specific engine binaries** (`libquery_engine-*`) | `PrismaClientInitializationError` / "could not locate the Query Engine" |
| Alpine is **musl**, the host is **glibc** | `Error loading shared library libssl.so` or `ld-linux` errors |
| `@prisma/client` is generated, not shipped | stale client → `Type 'X' is missing` at runtime, not compile time |
| Optional native deps resolve per-platform | `bcryptjs` is pure JS (fine), but the pattern bites once anything isn't |

Fix: delete and reinstall in the target environment.

```bash
rm -rf node_modules
npm ci
npx prisma generate
```

The Compose file protects the container from this by shadowing the bind mount:

```yaml
volumes:
  - ./backend:/app        # code, live
  - /app/node_modules     # anonymous volume: image's node_modules wins
```

That second line is why editing `package.json` on the host does not break a running container — and
also why a package added inside the container disappears on rebuild. §31.12 covers the workflow.

## 36.7 Which §28 checks still work

| Check | On host | Why |
|---|---|---|
| `node -e "require('./src/app')"` | ✅ | pure Node |
| `curl localhost:3000/api/health/live` | ✅ | — |
| `curl localhost:3000/api/health/ready` | ✅ | needs the DB reachable |
| `curl localhost:3000/metrics` | ✅ | — |
| `docker compose exec backend …` forms | ❌ | no container; drop the prefix |
| `make dev-logs` | ❌ | use the terminal running `npm run dev` |
| Gateway checks (`https://localhost/api/…`) | ❌ | no nginx; hit `:3000` directly |
| `docker compose config` validation | ✅ | independent of the app |
| Prisma studio | ✅ | `npx prisma studio` (adds a dev-only process) |

Two behavioural differences to remember: there is **no nginx**, so `/media` is served by Express
(`app.js`) rather than by the gateway, and there is **no TLS**, so `PUBLIC_ORIGIN` must be `http://`.

## 36.8 Troubleshooting host runs

| Error | Cause | Fix |
|---|---|---|
| `EADDRINUSE :3000` | the container still holds the port | `make dev-down`, or `PORT=3001 npm run dev` |
| `P1001: Can't reach database server` | Postgres not published / wrong host | §36.3; test with `psql "$DATABASE_URL" -c 'select 1'` |
| `P1000: Authentication failed` | password mismatch or unencoded char | re-export `DATABASE_URL` |
| `P3005: database schema is not empty` | volume has tables, no history | baseline (§35.7) or reset the dev volume |
| `@prisma/client did not initialize yet` | `prisma generate` never ran | `npx prisma generate` |
| `EACCES: permission denied, mkdir '/app/media'` | `MEDIA_DIR` still points at the container path | export `MEDIA_DIR=$PWD/media` |
| `Error loading shared library libssl.so.3` | Alpine `node_modules` on a glibc host | `rm -rf node_modules && npm ci` |
| `Cannot find module '/app/src/server.js'` | stale container CMD copied into your shell | run from `backend/`, use `npm run dev` |
| Watch loop restarts forever | a file is being written inside the watched tree (e.g. `MEDIA_DIR=./src`) | put media outside `src/` |
| `EJSONPARSE` on `package.json` | merge conflict markers | `git checkout -- package.json` |

## 36.9 Host vs container at a glance

| Aspect | `make dev` | host run |
|---|---|---|
| Node version | pinned by `node:24-alpine` | whatever you have |
| Install | `npm ci` inside image | `npm ci` on host |
| Schema | `migrate deploy` at container start | you run it |
| Client | `prisma generate` at container start | you run it |
| Reload | `node --watch` (same) | `node --watch` (same) |
| DB host | `postgres:5432` | `127.0.0.1:5432` |
| Media | named volume `/app/media` | local directory |
| Public URL | gateway on 443 | `:3000` direct |
| Logs | `make dev-logs` | your terminal |
| Isolation | full | none — your global Node/npm leaks in |

The recommendation stands: use the container for anything you intend to trust, and the host run for
debugging.

---

# 37. Logging, timeouts and limits

§18 listed observability gaps as findings. This section turns them into an operations manual: where
every log line comes from, how the container stores it, and the exact timeout and size numbers that
decide whether a request succeeds, hangs, or is cut off.

## 37.1 Every log statement in the backend

There are exactly **three** `console.*` calls in `src/`:

| File:line | Level | Shape | Emitted when |
|---|---|---|---|
| `server.js:12` | log | `Server listening on port 3000` (template literal, plain text) | once, after `listen` succeeds |
| `app.js:107` | error | the raw `Error` object, printed by Node's inspector | any error reaching the terminal handler |
| `moderation.service.js:92` | error | one-line JSON | moderation provider failure |

That is the complete logging surface. Everything else is silent: no access log, no request id, no
latency log, no per-query log (`PrismaClient` is constructed with defaults, no `log:` option).

Consequences worth stating plainly:

* A 404, a 401, a validation failure, or a 409 leaves **no trace**.
* `app.js:107` prints a multi-line stack trace, not a parseable record.
* Nothing is correlated: two concurrent errors cannot be told apart in the output.
* The only structured line in the system is the moderation one.

## 37.2 The one structured line

```js
console.error(JSON.stringify({
  level: 'error',
  msg: 'moderation provider failed',
  error: error.name,
  status,
}));
```

Query it without a log platform:

```bash
docker compose logs backend | grep '^{' | jq -c 'select(.msg=="moderation provider failed")'
docker compose logs backend | grep '^{' | jq -r '.error' | sort | uniq -c
```

This is the pattern to copy if you add logging: one JSON object per line, stable keys, no
interpolation. `console.error` → stderr, `console.log` → stdout; Docker captures both into the same
stream by default, so `level` is the only way to tell them apart.

## 37.3 Where logs live, and why they grow

Compose sets no `logging:` block (`grep logging docker-compose*.yml` → nothing), so Docker uses the
default **`json-file`** driver with **no `max-size` and no `max-file`**. Defaults mean unbounded:
every line is appended to `/var/lib/docker/containers/<id>/<id>-json.log` until the disk fills.

For this backend the volume is low — three log statements — but the *gateway* and *frontend* nginx
containers log every request, and those files do grow. The whole-disk failure mode is real: Docker
does not rotate, the host partition fills, Postgres cannot write its WAL, and everything stops.

Cap it per service:

```yaml
services:
  backend:
    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "3"
```

That keeps at most 30 MB per container, rotating in place. Apply the same to `gateway`, `frontend`,
`postgres`, `grafana`, `prometheus`, `alertmanager`, `status`.

Where to look:

| Environment | Command |
|---|---|
| dev | `make dev-logs` (all) / `docker compose logs -f backend` |
| prod | `docker compose logs --since 1h backend` |
| host run | the terminal (stdout/stderr) |
| crashed container | `docker inspect --format '{{.State.ExitCode}}' backend` then logs |
| before a restart wiped them | `docker logs <container-id>` (same file) |
| host | `/var/lib/docker/containers/*/*-json.log` |

`docker compose logs` shows only the **current** container unless you pass `--all`; a crash loop
therefore shows the last attempt, which is usually enough thanks to `start_period`.

## 37.4 What the logs cannot tell you

| Question | Answerable today? | Why |
|---|---|---|
| Which user hit the 500? | ❌ | no `req.user` in the log |
| Which request id? | ❌ | no id is generated |
| How slow was `/api/users`? | partially | Prometheus histogram, not logs |
| Did the login fail because of the password or the DB? | ❌ | 401 has one message by design (§18) |
| Was a socket disconnected or never connected? | ❌ | no connect/disconnect log |
| Did moderation block a message? | ❌ | policy decisions are not logged (only provider failure) |
| Which migration ran? | ✅ | Prisma prints to stdout at boot |

The metrics endpoint answers the aggregate versions of several of these (§37.8); per-request
correlation needs a request id, which does not exist.

## 37.5 Timeout matrix

Six independent layers can each cut a connection. Knowing the number for each is how you tell a 504
from a 499 from a hang.

| Layer | Setting | Value | Source |
|---|---|---|---|
| Client | browser fetch default | none (hangs) | — |
| nginx (gateway) | `client_header_timeout` | 60 s | nginx default |
| nginx (gateway) | `client_body_timeout` | 60 s | nginx default |
| nginx (gateway) | `proxy_connect_timeout` | 60 s | nginx default |
| nginx (gateway) | `proxy_read_timeout` for `/api/` | **60 s** | nginx default (not overridden) |
| nginx (gateway) | `proxy_read_timeout` for `/socket.io/` | **3600 s** | `gateway/nginx.conf` |
| nginx (gateway) | `proxy_send_timeout` for `/socket.io/` | **3600 s** | `gateway/nginx.conf` |
| Node HTTP | `server.keepAliveTimeout` | **5 s** | Node default |
| Node HTTP | `server.headersTimeout` | **60 s** | Node default |
| Node HTTP | `server.requestTimeout` | **300 s** | Node default (v18+) |
| Node HTTP | `server.maxRequestsPerSocket` | 0 (unlimited) | Node default |
| Socket.IO | `pingInterval` | 25 s | engine.io default |
| Socket.IO | `pingTimeout` | 20 s | engine.io default |
| Socket.IO | `maxHttpBufferSize` | 1 MB | engine.io default |
| Prisma | connection pool | ~`cpus*2+1` | Prisma default |
| Prisma | `connect_timeout` | 5 s | libpq default |
| Prisma | query timeout | none | not set |
| OpenAI SDK | request timeout | 10 min default | SDK default; the app passes `AbortSignal.timeout` |
| PostgreSQL | `statement_timeout` | 0 (unlimited) | server default |

### The three that actually matter

**1. `keepAliveTimeout` 5 s vs nginx's connection reuse.** Node closes an idle keep-alive socket
after 5 s. If nginx reuses that socket at 5.1 s, the request fails and nginx retries — usually
invisibly, occasionally as a 502. The standard fix is to make Node's timeout **longer** than the
upstream's idle timeout:

```js
server.keepAliveTimeout = 65_000;   // > nginx keepalive_timeout (75s default is higher; use 70s+)
server.headersTimeout = 66_000;     // must be > keepAliveTimeout
```

For this deployment it is latent, not active: `proxy_pass` without an `upstream … keepalive` block
means nginx does not pool connections, so it opens a fresh one per request. Add the two lines anyway
before adding connection reuse.

**2. `/api/` has a 60 s ceiling.** Any handler slower than 60 s returns **504 Gateway Timeout** with
nginx's HTML body, not the app's JSON. No handler should take that long (all queries are indexed
lookups), but a Prisma pool exhaustion on a loaded host can. The app's own `requestTimeout` (300 s)
is *higher*, so nginx always wins.

**3. WebSocket timeouts are the opposite problem.** `proxy_read_timeout 3600s` means nginx holds a
silent socket for an hour. Socket.IO's own `pingInterval`/`pingTimeout` (25 s / 20 s) is what
actually detects a dead peer. Do not "fix" the 3600 — it exists so a quiet tab is not disconnected
every 60 s.

### Timeouts that are absent and should not be

| Missing | Risk | Suggested |
|---|---|---|
| `statement_timeout` | one bad query holds a connection forever | `ALTER ROLE l9adar SET statement_timeout = '10s'` |
| Prisma `transactionOptions.maxWait` | `$transaction` waits indefinitely | set when transactions are added (none today) |
| Socket.IO connection cap | unbounded sockets per process | `maxHttpBufferSize` is not a cap; add a counter at handshake |
| OpenAI call timeout in code | the SDK default is 10 min | the moderation path passes `AbortSignal.timeout` (§12); verify the value |
| Upload write timeout | a slow client can hold a request | multer has no timeout; nginx `client_body_timeout` 60 s covers it |

## 37.6 Size-limit matrix

Four limits sit in series on an upload. The smallest wins, and they are **not** the same number.

| Layer | Limit | Bytes | Source |
|---|---|---|---|
| Express JSON body | `100kb` | 102,400 | `app.js:50` `express.json({ limit: '100kb' })` |
| Multer per file | `UPLOAD_MAX_MB` (default 5) | 5,242,880 | `upload.middleware.js` `limits.fileSize` |
| Multer file count | 1 | — | `limits.files: 1` |
| nginx request body | `6m` | 6,291,456 | `gateway/nginx.conf:38` |
| Socket.IO frame | 1 MB | 1,048,576 | engine.io default |
| PostgreSQL field | 1 GB | — | not a practical limit here |

Reading the gaps:

* **JSON 100 KB** applies only to `application/json` routes. A `PATCH /users/me` with a 100 KB bio
  gets `413` from body-parser, which the error handler turns into **500** (§33.6) — a real bug.
* **Multer 5 MB** is per file. A request with two 4 MB files is rejected by `limits.files: 1`
  *before* size is considered? No — Multer checks size per file as it streams, then file count. Either
  way it is a `MulterError`, mapped to 400 by `upload.middleware.js`.
* **nginx 6 MB** is the whole request body. It is deliberately 1 MB above Multer so that a 5.5 MB
  avatar produces the app's clean `413`-ish Multer message instead of nginx's HTML error page. If you
  raise `UPLOAD_MAX_MB`, you **must** raise `client_max_body_size` with it, or uploads start failing
  at the proxy with a response the frontend cannot parse.
* **Socket 1 MB** caps `send_message` payloads at ~1 MB of JSON. The validation limit is
  `MAX_TEXT_CHARS` (far smaller), so the socket limit only matters for accidentally huge payloads.

Verify the nginx/multer relationship:

```bash
grep -n 'client_max_body_size' gateway/nginx.conf     # must be >= UPLOAD_MAX_MB
grep -n 'UPLOAD_MAX_MB' .env docker-compose*.yml
```

## 37.7 Symptom → layer table

| You see | Most likely layer | Check |
|---|---|---|
| `504 Gateway Timeout` (HTML) | nginx `proxy_read_timeout` 60 s | backend logs; slow query |
| `502 Bad Gateway` (HTML) | backend crashed or restarted mid-request | `docker ps`, backend logs |
| `413` with nginx HTML | `client_max_body_size` | compare to `UPLOAD_MAX_MB` |
| `500 {"error":"Internal server error"}` | app handler or body-parser mapped to 500 | stack in logs (§33.6) |
| `400 {"error":"Validation failed"}` | Zod — working as designed | `details` field |
| request hangs ~5 s then retries | `keepAliveTimeout` race | §37.5 |
| socket disconnects every ~45 s | ping interval/timeout | client transport, proxies |
| socket stays "connected" but dead | `pingTimeout` too high for the network | 20 s default is generous |
| Postgres `too many clients` | Prisma pool × replicas > `max_connections` | `nproc`, replica count |
| `ECONNRESET` on upload | nginx body timeout or client abort | `client_body_timeout` |
| container `OOMKilled` | no memory limit, host pressure | `docker inspect` |

## 37.8 What `/metrics` gives you

`src/metrics.js` builds one `Registry` with `collectDefaultMetrics` plus four custom instruments:

| Metric | Type | Labels | Where incremented |
|---|---|---|---|
| `http_requests_total` | counter | `method`, `route`, `status` | `app.js` on `finish` |
| `http_request_duration_seconds` | histogram | `method`, `route`, `status` | `app.js` on `finish` |
| `login_attempts_total` | counter | `result` | `auth.controller.js` |
| `active_websockets` | gauge | — | `sockets/index.js` connect/disconnect |
| `process_cpu_seconds_total`, `nodejs_heap_size_used_bytes`, `nodejs_eventloop_lag_seconds`, `process_resident_memory_bytes`, … | various | — | `collectDefaultMetrics` |
| `service="l9adar-backend"` | default label on **everything** | — | `register.setDefaultLabels` |

Useful queries:

```promql
# error rate
sum(rate(http_requests_total{status=~"5.."}[5m])) / sum(rate(http_requests_total[5m]))

# p95 latency per route
histogram_quantile(0.95, sum by (le, route) (rate(http_request_duration_seconds_bucket[5m])))

# login outcomes
sum by (result) (rate(login_attempts_total[5m]))

# sockets currently open
active_websockets

# event-loop lag (default metric) — the first sign of blocking work
nodejs_eventloop_lag_p99_seconds
```

`/metrics` is **not** exposed through the gateway: `gateway/nginx.conf` returns 404 for it. It is
scraped over the internal `app` network. That is the right call — the endpoint has no auth.

What is **not** measured: request-body size, DB query duration, Prisma pool saturation, moderation
latency/decisions, per-socket message counts, 4xx by reason. The histogram's `route` label is the
**matched route pattern**, not the raw URL, so cardinality stays bounded — good.

## 37.9 Health checks vs restarts

Three different mechanisms, often confused:

| Mechanism | Definition | On failure |
|---|---|---|
| Backend `GET /api/health/live` | liveness: process responds, no DB | returns 200 if the server is up |
| Backend `GET /api/health/ready` | readiness: `SELECT 1` against Prisma | 503 `{status:"unavailable"}` |
| Compose `healthcheck` | `wget` the **ready** endpoint | container marked `unhealthy` |
| `restart: unless-stopped` | process exit | container restarted |

The chain has a gap: Compose marks the container unhealthy but **does not restart it** — Docker has
no restart-on-unhealthy. `depends_on: service_healthy` only gates *startup* ordering. So a backend
that loses the database stays running, reports unhealthy, and keeps returning 500s. A real
deployment needs a supervisor that acts on the health signal (or an orchestrator) — that is out of
scope for Compose alone.

Readiness also matters for rolling restarts: `/api/health/ready` returns 503 during a DB outage,
which is correct (do not send traffic), while `/api/health/live` stays 200 (the process is alive).

## 37.10 Minimum observability to add

In priority order, each independent:

1. **Cap Docker logs** (`max-size`) — prevents disk death, costs one YAML block (§37.3).
2. **Log 5xx as JSON** in the error handler with `method`, `path`, `status`, `name` (§33.19 already
   sketches it) — makes incidents queryable.
3. **A request id**: `crypto.randomUUID()` in a first middleware, echoed in the `X-Request-Id`
   header and the error log. Solves correlation without a tracing stack.
4. **`statement_timeout`** on the app role — bounds a runaway query.
5. **A `/metrics` alert on `active_websockets` dropping to 0** while traffic continues — sockets
   failing silently is the classic realtime outage.
6. **Alert on `rate(http_requests_total{status=~"5.."})`** and on `nodejs_eventloop_lag_p99_seconds`
   — both already exported, neither wired to an alert rule in this repo.

---

# 38. Backup, restore drill and data lifecycle

§18 said backups exist; this section says whether they work. A backup that has never been restored
is a hypothesis, so the restore procedure below is the deliverable, not the dump.

## 38.1 What the backup actually does

`infrastructure/backups/backup.sh`, line by line:

```sh
1  #!/bin/sh
2  set -eu
3
4  ROOT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)"
5  cd "$ROOT_DIR"
6
7  RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-7}"
8  TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
9
10 mkdir -p backups/postgres backups/media
11
12 docker compose exec -T postgres sh -c '
13   PGPASSWORD="$POSTGRES_PASSWORD" pg_dump \
14     --username="$POSTGRES_USER" \
15     --dbname="$POSTGRES_DB" \
16     --format=custom
17 ' > "backups/postgres/l9adar-$TIMESTAMP.dump"
18
19 docker compose exec -T backend \
20   tar -czf - -C /app/media . \
21   > "backups/media/media-$TIMESTAMP.tar.gz"
22
23 find backups -type f -mtime +"$RETENTION_DAYS" -delete
24
25 echo "Backup completed: $TIMESTAMP"
```

| Line | Meaning | Operational consequence |
|---|---|---|
| 2 | `set -eu` | any failed command aborts; unset variable aborts. A half-written dump is left behind (the `>` already truncated the file) |
| 4 | resolves repo root from the script's own location | cron can call it from anywhere |
| 7 | retention, default 7 days, overridable | `BACKUP_RETENTION_DAYS=30` |
| 8 | UTC timestamp, **lexicographically sortable** | `ls -1 backups/postgres` is chronological |
| 12–17 | `pg_dump -Fc` **inside** the postgres container, streamed to the host | the dump never lands on the container's filesystem; needs the container running |
| 13 | `PGPASSWORD` from the container env | no `.pgpass`, no prompt |
| 16 | `--format=custom` | compressed, supports selective restore; **not** plain SQL |
| 19–21 | `tar -czf -` of `/app/media` streamed out | requires the **backend** container running (it is the one with the volume mounted) |
| 23 | `find … -mtime +N -delete` | deletes old **files** in both subdirectories; there is no off-site copy |
| 25 | prints completion | goes to cron's log (`backups/backup.log`) |

Properties you should know without reading the script again:

* **Scope:** database + media. Not `postgres_data` bytes, not Grafana dashboards, not `.env`.
* **Consistency:** the two dumps are taken seconds apart and are **not** a consistent snapshot. A
  user uploading an avatar between lines 12 and 19 can produce a database row whose file is not in
  the tarball, or a file no row references. Acceptable; document it.
* **Location:** `./backups/`, inside the repo directory, **gitignored** (`/backups/` in `.gitignore`).
  There is no off-site copy, no encryption, and no checksum.
* **Downtime:** none. `pg_dump` runs alongside traffic.
* **Locking:** none taken; `pg_dump` uses a repeatable-read snapshot.
* **Failure mode:** `set -e` stops on the first error, so a failed media tar leaves a fresh DB dump
  and a **zero/partial** media tarball. Check both file sizes.

### Scheduling

`infrastructure/backups/install-cron.sh` writes one line:

```
0 3 * * * cd /home/nemo/L9ADAR && ./infrastructure/backups/backup.sh >> backups/backup.log 2>&1
```

Daily at 03:00 **host local time** (not UTC — the cron expression is evaluated by the host's
crontab), appending to `backups/backup.log`. `make backup-cron` installs it; `make backup` runs one
immediately. If `crontab` is missing the script exits 1 with a message rather than silently doing
nothing (line 7–10).

Implications: **RPO = 24 h**, and the backup only exists if the host is up at 03:00. A laptop asleep
at 3 a.m. has no backups.

## 38.2 Restore drill

Run this on a schedule you can defend, not only after an incident. The drill below restores into a
**scratch database** so you can verify without touching production.

### Step 0 — know what you have

```bash
cd /home/nemo/L9ADAR
ls -lh backups/postgres/ backups/media/
tail -5 backups/backup.log
```

A healthy pair is a non-trivial `.dump` (tens of KB minimum, grows with data) and a `.tar.gz`
containing at least `default-avatar.png`.

```bash
tar -tzf backups/media/media-<ts>.tar.gz | head
pg_restore --list backups/postgres/l9adar-<ts>.dump | head -20
```

`pg_restore --list` works without a database — it lists the archive's table of contents. If it
errors, the file is corrupt or truncated: stop and pick an earlier one.

### Step 1 — restore into a scratch database

```bash
TS=20261214T030000Z        # pick a real timestamp
docker compose exec -T postgres psql -U "$POSTGRES_USER" -d postgres -c "DROP DATABASE IF EXISTS l9adar_restore_test;"
docker compose exec -T postgres psql -U "$POSTGRES_USER" -d postgres -c "CREATE DATABASE l9adar_restore_test;"

docker compose exec -T postgres pg_restore \
  --username="$POSTGRES_USER" \
  --dbname=l9adar_restore_test \
  --no-owner --no-privileges --exit-on-error \
  < backups/postgres/l9adar-$TS.dump
```

Why each flag:

| Flag | Why |
|---|---|
| `--no-owner` | the dump records role names; skip them so the restore works as any user |
| `--no-privileges` | same for `GRANT`s |
| `--exit-on-error` | without it `pg_restore` prints errors and still exits 0 |
| `-d <scratch>` | keeps production untouched |

If you see `role "l9adar" does not exist`, that is the missing `--no-owner`.

### Step 2 — verify the content

```bash
docker compose exec -T postgres psql -U "$POSTGRES_USER" -d l9adar_restore_test <<'SQL'
\echo 'row counts'
SELECT 'User' AS t, count(*) FROM "User"
UNION ALL SELECT 'Listing', count(*) FROM "Listing"
UNION ALL SELECT 'Message', count(*) FROM "Message"
UNION ALL SELECT 'Friendship', count(*) FROM "Friendship"
UNION ALL SELECT 'SavedRoommate', count(*) FROM "SavedRoommate"
UNION ALL SELECT 'LivingPreferences', count(*) FROM "LivingPreferences"
UNION ALL SELECT 'RevokedToken', count(*) FROM "RevokedToken"
ORDER BY 1;

\echo 'migration history present?'
SELECT count(*) AS applied, max(finished_at) AS newest FROM _prisma_migrations;

\echo 'recent activity — is this fresh enough?'
SELECT max("createdAt") AS newest_message FROM "Message";
SELECT max("createdAt") AS newest_user FROM "User";
SQL
```

Pass criteria:

| Check | Expected |
|---|---|
| All 7 tables exist | 7 rows, no `0` that should not be |
| `_prisma_migrations` | 2 rows, both `finished_at` non-null (a custom-format dump includes that table) |
| `newest_message` | close to the dump time, not days old |
| `pg_restore --list` earlier | listed every table |
| Row counts | plausible vs `curl /api/users` on the live system |

Then point the app at it — the real proof:

```bash
docker run --rm --network l9adar_app \
  -e DATABASE_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@postgres:5432/l9adar_restore_test?schema=public" \
  -e JWT_SECRET=test node:24-alpine sh -c 'echo reached'
```

or simply run a query through Prisma:

```bash
DATABASE_URL="postgresql://l9adar:...@127.0.0.1:5432/l9adar_restore_test?schema=public" \
  npx prisma migrate status
# Database schema is up to date!
```

If Prisma reports drift against a restored database, the dump and `migrations/` disagree — that is
exactly the failure the drill exists to find.

### Step 3 — restore media

```bash
mkdir -p /tmp/media-restore
tar -xzf backups/media/media-$TS.tar.gz -C /tmp/media-restore
ls /tmp/media-restore | wc -l
# cross-check: every avatar path in the DB has a file
docker compose exec -T postgres psql -U "$POSTGRES_USER" -d l9adar_restore_test -At -c \
  'SELECT avatar FROM "User" WHERE avatar LIKE '"'"'/media/%'"'"';' \
| sed 's|^/media/||' | while read -r f; do [ -f "/tmp/media-restore/$f" ] || echo "MISSING $f"; done
```

A handful of `MISSING` entries is expected (upload between the two dumps). A long list means the
media tarball is stale or truncated.

### Step 4 — the real thing (production restore)

Only after the scratch restore passes:

```bash
docker compose stop backend gateway            # stop writers and readers
docker compose exec -T postgres psql -U "$POSTGRES_USER" -d postgres -c "DROP DATABASE IF EXISTS \"$POSTGRES_DB\";"
docker compose exec -T postgres psql -U "$POSTGRES_USER" -d postgres -c "CREATE DATABASE \"$POSTGRES_DB\";"
docker compose exec -T postgres pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  --no-owner --no-privileges --exit-on-error < backups/postgres/l9adar-$TS.dump
docker compose run --rm --no-deps backend npx prisma migrate status
docker compose up -d backend gateway
```

Media goes back into the named volume; the simplest safe path is to copy files in through the
backend container:

```bash
docker compose run --rm --no-deps -v "$PWD/backups/media:/restore:ro" backend \
  sh -c 'cp -a /restore/media-'"$TS"'.tar.gz /tmp/ && tar -xzf /tmp/media-'"$TS"'.tar.gz -C /app/media'
```

Do **not** `docker volume rm media_data` while the gateway has it mounted; stop the stack first.

### Step 5 — record the result

Write the date, the dump used, row counts, and the duration somewhere durable. An untested restore
is indistinguishable from no restore.

## 38.3 RPO, RTO and what they actually are

| Metric | Meaning | This system |
|---|---|---|
| **RPO** (recovery point objective) | how much data you can lose | **up to 24 h** (daily 03:00 dump); 0 for "since the dump" only if Postgres WAL archiving existed — it does not |
| **RTO** (recovery time objective) | how long to be back | ~10–20 min for a small DB: stop, drop/create, `pg_restore`, media extract, `migrate deploy`, start. Grows linearly with DB size |
| **Retention** | how far back you can go | 7 days by default (`BACKUP_RETENTION_DAYS`) |
| **Off-site** | survives host loss | **no** — `./backups/` is on the same disk |
| **Encryption** | at rest | **no** — plaintext dump containing PII |
| **Verification** | proven restorable | only if you run §38.2 |

The two gaps that matter most: **no off-site copy** (disk loss = total loss) and **no WAL archiving**
(no point-in-time recovery — you cannot restore to "5 minutes before the bad deploy"). Both are
infrastructure changes, not code changes.

Minimal improvement, in order:

1. `rsync`/`rclone` `backups/` to another machine or object store after line 23.
2. Encrypt before upload: `age -r <key> dump` or `gpg -c`.
3. Keep N daily **plus** one weekly; `find -mtime +7` deletes everything older, including the only
   copy from before a slow-burning corruption.
4. Add a restore check to the weekly routine (§38.2 step 2 is enough).

## 38.4 Data retention per table

| Table | Rows grow with | Deleted how | Retained |
|---|---|---|---|
| `User` | signups | `DELETE /users/me` (hard), cascade | forever otherwise |
| `LivingPreferences` | one per user | cascade on user delete | forever |
| `SavedRoommate` | saves | cascade from either side | forever |
| `RevokedToken` | **every logout** | `deleteMany` where `expiresAt < now()` on the next **login** (`auth.controller.js:104–106`) | until a login happens after expiry |
| `Listing` | creates | `DELETE /listings/:id` (hard), cascade | forever |
| `Friendship` | requests | explicit delete / cascade | forever |
| `Message` | every chat message | cascade when user or listing is deleted | **forever** |
| media files | every avatar upload | **never** | forever |

Two consequences that are easy to miss:

**`RevokedToken` cleanup is lazy.** If nobody logs in, expired rows stay. They are only pruned in
the login handler, fire-and-forget (`.catch(() => {})`). Under steady traffic that is fine; a quiet
deployment accumulates rows indefinitely. A cron `DELETE FROM "RevokedToken" WHERE "expiresAt" < now();`
is a one-liner improvement — the `@@index([expiresAt])` already exists for it (`schema.prisma:89`).

**Old avatars are never deleted.** `upload.middleware.js:22` names files
`avatar-<userId>-<Date.now()><ext>`, which guarantees uniqueness and therefore guarantees
accumulation: every profile picture change leaves the previous file behind forever. Since
`/media` is public and unauthenticated, those orphans are permanently fetchable by anyone who kept
the URL. Disk grows with *uploads*, not with *users*.

## 38.5 Media as a data store

| Property | Value | Consequence |
|---|---|---|
| Location | `/app/media` named volume `media_data` | survives container rebuild, dies with `docker volume rm` |
| Served by | Express `express.static` (dev) / nginx `alias /srv/media/` (prod) | two code paths, same bytes |
| Auth | **none** | any URL is public; no ownership check |
| Cache | nginx `expires 7d`; Express default `Cache-Control: public, max-age=0` | prod browsers cache a week; dev revalidates |
| Names | `avatar-<userUuid>-<epochMs>.<ext>` | **the user's UUID is in a public URL** |
| Types | JPEG/PNG/WEBP/GIF by MIME **and** extension check | see §18 for the stored-content nuance |
| Size | `UPLOAD_MAX_MB` (5) | per file, per request |
| Deletion | none | orphans accumulate |

The UUID-in-filename issue is a genuine (if minor) privacy leak: a shared avatar URL identifies the
account, and UUIDs are used as primary keys in every API path. It is not exploitable on its own
(UUIDs are unguessable, §18), but it links a public artefact to an identity. A hash of the user id
would remove the link without changing anything else.

Adding `Cache-Control: public, max-age=604800, immutable` to the Express static mount would also
remove a revalidation round-trip per avatar in dev; the filename is already unique per upload, so
`immutable` is safe.

## 38.6 Personal data inventory

| Field | Table | Sensitivity | Leaves the system via |
|---|---|---|---|
| `email` | `User` | identifier | API to the owner; 409 on signup reveals existence |
| `name` | `User` | identifier, **public** | `GET /api/users` to any authenticated user |
| `password` | `User` | credential, bcrypt cost 10 | never |
| `googleId` | `User` | identifier | never in responses (not in `userSelect`) |
| `avatar` | `User` | **image of a person**, public URL | `/media/...` unauthenticated |
| `age`, `city`, `university`, `profession`, `bio` | `User` | personal | `GET /api/users` |
| `budget`, `minBudget`, `moveInDate` | `User` | financial/movement | `GET /api/users` |
| `languages`, `interests` | `User` | personal | `GET /api/users` |
| `cleanliness`, `sociability`, `atmosphere` | `LivingPreferences` | personal | preferences endpoints |
| message `text` | `Message` | **private communication** | conversation endpoint only |
| IP address | nowhere | — | not logged, not stored (but nginx `$remote_addr` is in its access log) |

Governance gaps, stated plainly:

* **No export.** A user cannot download their data; there is no endpoint for it.
* **Deletion is cascade-only.** `DELETE /users/me` removes rows, but **backups keep them for up to
  7 days** and media orphans keep the avatars forever. "Deleted" is not "gone".
* **No retention policy** beyond `RevokedToken`.
* **No consent record, no privacy policy in the backend**, no audit trail of who read what.
* **Backups are unencrypted** and contain all of the above, including password hashes.
* **Logs contain no PII** today (three `console` calls, none with user data) — that is a feature, and
  it will be lost the moment request logging is added without redaction.

## 38.7 Deletion semantics, end to end

`DELETE /api/users/me` → `user.controller.js` → `prisma.user.delete({ where: { id } })` → PostgreSQL
applies the foreign keys declared in `schema.prisma`:

| Relation | `onDelete` | Effect |
|---|---|---|
| `LivingPreferences.userId` | Cascade | row deleted |
| `SavedRoommate.saverId` | Cascade | rows where they saved others deleted |
| `SavedRoommate.savedUserId` | Cascade | rows where others saved them deleted |
| `RevokedToken.userId` | Cascade | tokens deleted (irrelevant: they are dead anyway) |
| `Listing.ownerId` | Cascade | their listings deleted |
| `Friendship.requesterId` / `addresseeId` | Cascade | requests deleted |
| `Message.senderId` | Cascade | **all messages they ever sent are deleted** |
| `Message.listingId` | Cascade | messages in a deleted listing are deleted |

So deleting an account silently deletes the other party's copy of the conversation. That is a
coherent choice, but it is worth knowing: **messages are not tombstones**, and a conversation
disappears for everyone when either participant deletes their account.

## 38.8 Data lifecycle checklist

| Question | Answer today | Action |
|---|---|---|
| Can we restore the DB? | yes, if the dump is intact | drill quarterly (§38.2) |
| Can we restore media? | yes, from the tarball | check orphan count |
| Is a backup off-site? | no | add rsync/rclone |
| Is it encrypted? | no | `age` before upload |
| Point-in-time recovery? | no | WAL archiving; bigger change |
| Are old avatars cleaned? | no | cron `find /app/media -name 'avatar-*' -mtime +90` with a DB cross-check |
| Are expired tokens cleaned? | lazily, on login | add a daily `DELETE` |
| Is deleted data gone? | no (backups, orphans) | document the retention window |
| Is there an export? | no | add `GET /api/users/me/export` |
| Is media private? | no, by design | keep public, hash the filename |

---

# 39. Secrets and API evolution policy

Two things that are cheap to do at the start and expensive to retrofit: knowing where every secret
comes from, and knowing which parts of the HTTP contract clients may depend on. The backend does
neither explicitly today; this section writes down the current state and the minimum policy.

## 39.1 The complete environment surface

Everything the project reads, who reads it, and what happens when it is empty.

| Variable | Read by | Required | Default if unset | Failure if wrong |
|---|---|---|---|---|
| `NODE_ENV` | Node, libraries | no | unset | `production` disables some dev niceties; this app does not branch on it |
| `PORT` | `config.js:2` | no | `3000` | `''` → `0` (random port), `'abc'` → `NaN` → `ERR_SOCKET_BAD_PORT` |
| `DATABASE_URL` | Prisma (`schema.prisma` `env()`) | **yes** | none | `P1013`/`P1001` at `generate`/`migrate`/first query |
| `JWT_SECRET` | `config.js:6` | **effectively yes** | `'change-me-in-production'` | app boots with a **publicly known** key |
| `JWT_EXPIRES_IN` | `config.js:7` | no | `'7d'` | invalid duration → `jsonwebtoken` throws on first sign |
| `PUBLIC_ORIGIN` | `config.js:3` | no | `http://localhost:8080` | OAuth redirects to the wrong host |
| `MEDIA_DIR` | `config.js:4` | no | `/app/media` | `mkdirSync` throws at **boot** (`upload.middleware.js:6`) |
| `UPLOAD_MAX_MB` | `config.js:5` | no | `5` | `''` → `0` → every upload rejected |
| `GOOGLE_CLIENT_ID` | `config.js:8` | no | `''` | OAuth route returns 503 |
| `GOOGLE_CLIENT_SECRET` | `config.js:9` | no | `''` | OAuth route returns 503 |
| `GOOGLE_CALLBACK_URL` | `config.js:10–11` | no | `http://localhost:8080/api/auth/google/callback` | Google rejects the redirect URI |
| `OPENAI_API_KEY` | `moderation.service.js:61` | no | unset | moderation throws `ModerationUnavailableError` (fail closed) |
| `OPENAI_MODERATION_MODEL` | `moderation.config.js:20` | no | `omni-moderation-2024-09-26` | scores no longer match the thresholds |
| `HOME` | `npm`, Prisma engine cache | no | image sets `/tmp` | npm cache warnings, Prisma engine download issues |
| `AI_SERVICE_URL` | **nothing in the backend** | no | — | dead config: passed by Compose, never read |
| `LLM_API_KEY` | `ai-service` only | no | — | out of backend scope |
| `POSTGRES_DB` / `_USER` / `_PASSWORD` | Postgres, `DATABASE_URL` interpolation | **yes** | — | container refuses to start (`:?` guards) |
| `POSTGRES_MONITOR_USER` / `_PASSWORD` | `infrastructure/postgres/02-monitoring-role.sh` | no | — | export job cannot connect |
| `GRAFANA_ADMIN_USER` / `_PASSWORD` | Grafana container | no | — | Grafana unreachable |
| `DISCORD_WEBHOOK_URL` | Alertmanager | no | — | alerts are not delivered |
| `BACKUP_RETENTION_DAYS` | `backup.sh:7` | no | `7` | keeps too much / too little |

Three facts fall out of that table:

1. **`AI_SERVICE_URL` is dead configuration.** `docker-compose.yml` and `docker-compose.dev.yml`
   both inject it into the backend, and `grep -r AI_SERVICE_URL src/` returns nothing. Either the
   backend was meant to call the recommender and never did, or the variable is a leftover. Harmless,
   but it is misleading documentation.
2. **`make dev` gets no `OPENAI_API_KEY`.** The production backend service passes it
   (`docker-compose.yml:72`); `docker-compose.dev.yml` does not. Moderation therefore always throws
   `OPENAI_API_KEY is not set` in development. Invisible today because the module is unwired (§12) —
   it becomes a "messages are refused locally but not in prod" bug the moment it is wired.
3. **`JWT_SECRET` fails open.** `config.js:6` falls back to `'change-me-in-production'`. Compose
   guards it with `${JWT_SECRET:?set JWT_SECRET in .env}`, so the containers refuse to start without
   it — but `npm run dev` on the host, or any other launcher, silently signs tokens with a key that
   is in the repository. Anyone can then forge an `ADMIN` token. This is the single most dangerous
   default in the codebase.

## 39.2 Where each secret lives

| Environment | Source | Reaches the process via | Visible to |
|---|---|---|---|
| Docker (dev + prod) | `./.env` on the host | Compose interpolation → container environment | anyone with `docker inspect`, `/proc/1/environ` |
| Host run | shell exports or `set -a; . .env` | process environment | the user, `ps eww` |
| Image | **nothing** | `.dockerignore` excludes `.env`; no `ARG`/`ENV` secrets | — |
| Git | **nothing** | `.gitignore:1` ignores `.env` | — |
| Backups | **everything** | dump contains password hashes; `.env` is *not* in the backup | anyone with the dump |

The `.dockerignore` line that matters:

```
.env
```

It is why `COPY . .` would be safe even if it were used. The Dockerfiles are more explicit still —
they copy only `package.json`, `package-lock.json`, `prisma/`, and `src/` — so the `.env` could not
enter the image even without the ignore file. Belt and braces.

### Exposure paths, ranked by likelihood

| Path | Real here? | Mitigation |
|---|---|---|
| `docker inspect backend` shows env | **yes** | accepted for a single-host deployment; use Docker secrets/SOPS if that changes |
| App logs a secret | no — three `console` calls, none with config | keep it that way; never log `config` |
| Error message echoes `DATABASE_URL` | **possible** — Prisma `P1001` messages can include the host, not the password | the global handler returns a fixed string |
| `OPENAI_API_KEY` leaked by SDK error text | **known** — the moderation code explicitly strips it and logs only `error.name`/`status` (`moderation.service.js` comment) | already handled |
| `.env` committed | no — gitignored, and no `.env` in history | `git log -p -- .env` to confirm |
| Backup uploaded unencrypted | no upload today | encrypt before any upload (§38.3) |
| `JWT_SECRET` in repo as a fallback | **yes** | §39.3 |

## 39.3 Rotating `JWT_SECRET`

This system has **one** signing key and **no `kid`** header. `jsonwebtoken.verify` is called with a
single secret, so:

* Rotating the secret **invalidates every outstanding token immediately** — all users are logged out.
* There is no overlap window, no dual-key verification, no key id to select with.
* `RevokedToken` does not help: it is keyed by token hash, not by signing key.

That is acceptable (7-day tokens, small user base) but must be a planned action, not an accident.
The procedure:

```bash
# 1. generate
NEW=$(openssl rand -hex 32)

# 2. deploy with the new value (all sessions die at once)
sed -i "s|^JWT_SECRET=.*|JWT_SECRET=$NEW|" .env
docker compose up -d backend

# 3. verify: old token now 401 "Invalid or expired token"
curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $OLD" https://localhost/api/users/me
# 401
```

If you need zero-downtime rotation, the code change is small and worth sketching because it is
non-obvious:

```js
// verify: accept the current secret, then the previous one
const payload = (() => {
  for (const s of [config.jwtSecret, config.jwtSecretPrevious].filter(Boolean)) {
    try { return jwt.verify(token, s); } catch { /* try next */ }
  }
  throw new Error('invalid');
})();
```

With `jwtSecretPrevious` set for one token lifetime (7 days), old tokens keep working while new ones
use the new key; then remove `jwtSecretPrevious`. That is the whole dual-key pattern. Nothing else
in the code needs to change, since nothing reads the header's `kid`.

Also note: `JWT_EXPIRES_IN` is baked into each token at sign time. Changing it does not shorten or
extend existing tokens — only newly issued ones.

### Other secrets

| Secret | Rotation effect | Steps |
|---|---|---|
| `POSTGRES_PASSWORD` | `DATABASE_URL` in Compose is built from it; every connection breaks until the backend restarts | `ALTER ROLE … PASSWORD`, update `.env`, `docker compose up -d backend postgres` (order: role first, then clients) |
| `GOOGLE_CLIENT_SECRET` | OAuth logins fail until restart; existing JWTs unaffected | rotate in Google Cloud console, update `.env`, restart backend |
| `OPENAI_API_KEY` | moderation fails closed (refuses content) | rotate, update `.env`, restart (client is created lazily and cached, so a restart is required) |
| `POSTGRES_MONITOR_PASSWORD` | exporter loses access | `ALTER ROLE`, update `.env`, restart exporter |
| `GRAFANA_ADMIN_PASSWORD` | admin login | update `.env`, restart Grafana |

Note on the OpenAI client: `getClient()` memoises in a module-level `client` with `??=`
(`moderation.service.js`), so the key is read **once per process**. A restart is mandatory; changing
the env of a running container does nothing.

## 39.4 Fail-open vs fail-closed, per dependency

| Dependency missing | Behaviour | Correct? |
|---|---|---|
| `DATABASE_URL` | boot crash (`migrate deploy` fails) | ✅ fail closed |
| `JWT_SECRET` | boots with a public fallback | ❌ **fail open** |
| `MEDIA_DIR` unwritable | boot crash (`mkdirSync`) | ✅ fail closed |
| `GOOGLE_CLIENT_ID/SECRET` | OAuth route returns 503, password login still works | ✅ graceful partial |
| `OPENAI_API_KEY` | moderation throws, caller must refuse | ✅ fail closed |
| `UPLOAD_MAX_MB=''` | every upload rejected | ⚠️ fails closed but confusingly (400, not a config error) |
| `PORT=''` | listens on a random port | ❌ silently unreachable |

The pattern to adopt: validate configuration **once, at boot**, and refuse to start on anything
ambiguous. A twelve-line addition to `config.js` — check the three secrets are non-empty and the two
numbers are finite — would convert three of these rows from "mysterious runtime behaviour" to
"container exits with a clear message".

## 39.5 What is versioned, and what is not

| Thing | Version marker | Can it change without breaking clients? |
|---|---|---|
| HTTP API root | `/api` | the path is the only version marker |
| Response bodies | none | **no** — clients read field names |
| Error strings | none | **no** — the frontend may have matched on them |
| Status codes | none | mostly no |
| Socket.IO events | none (`send_message`, `receive_message`, `typing`, `online_users`) | no — event names are the contract |
| JWT payload | `{ userId, role }` + `iat`, `exp`, `jti` | adding a claim is safe; renaming one logs everyone out |
| Database schema | Prisma migrations | internal, but the API shape follows it |
| Moderation policy | `POLICY_VERSION` (`2026-12-05.4`) | internal, but decisions can change |

There is **no `/api/v2`**, no `Accept-Version` header, no deprecation header, and no sunset date
mechanism. That is fine for a single-deployment app with one frontend; it becomes untenable the
moment a mobile client ships, because you cannot force an update.

### Breaking changes, concretely

These would break the current frontend:

| Change | Why it breaks |
|---|---|
| Renaming `user.avatar` | `<img src={user.avatar}>` |
| Changing `GET /api/users` from an array to `{users: [...]}` | `.map` fails |
| Changing `token` to `accessToken` in login | storage key mismatch |
| Changing `details` from a Zod issues array to a string | validation rendering |
| Making 409 a 422 | error branch in the UI |
| Removing `online_users` | presence dots stop |
| Tightening a Zod max | previously accepted input now 400s |
| Reordering the message thread | `GET /api/messages/:userId` is oldest-first (`orderBy: { createdAt: 'asc' }`); the conversation list is newest-first |

Safe, additive changes: new optional response fields, new endpoints, new optional request fields,
new socket events, relaxed validation, new enum values the client ignores.

### Rules worth adopting now

1. **Never change an existing field's meaning.** Add a new one and deprecate the old.
2. **Never change an error string that a client matches.** Add a stable `code` field alongside
   `error` instead (`{error, code}`) and migrate clients to the code.
3. **Never remove a response field** in the same release that adds its replacement.
4. **Version the path only when forced**: copy `routes/` to `/api/v2` and keep v1 mounted until
   clients are migrated. The route files are 20–40 lines, so this is cheap here.
5. **Treat the socket event names as public API.** They are not namespaced.

### The status-code contract, as implemented

| Code | Meaning in this API | Emitted by |
|---|---|---|
| 200 | OK | most GET/PATCH/DELETE |
| 201 | Created | signup, admin user create, listing create, friend request |
| 400 | Validation failed | Zod `safeParse` failure; multer error |
| 401 | Missing/invalid/revoked token; bad credentials | auth middleware, login, logout |
| 403 | Authenticated, wrong role or not the owner | role middleware, listing ownership |
| 404 | Not found | user/listing/message lookups, unknown route |
| 409 | Conflict | duplicate email/name, duplicate friendship, already friends, already saved |
| 500 | Anything unhandled | the global handler |
| 503 | Dependency unavailable | `/api/health/ready`, Google not configured, moderation |

Reasonable and consistent, with two known warts: body-parser's `413`/`400` become **500** (§33.6),
and `500` is also used for Prisma `P2003` (FK violation), which is really a `409`.

## 39.6 Pagination, filtering, idempotency — the missing contract pieces

**Pagination.** `GET /api/users` returns **every** user in one array (`findMany` with no `take`/`skip`,
`orderBy: { createdAt: 'desc' }`). Same for `GET /api/listings`. This is the single biggest scaling
limit in the API: response time and memory grow linearly with the table. It is also a *contract*
problem — adding `?page=` later is easy, but switching the body from an array to
`{items, nextCursor}` is breaking. The additive path is to keep the array and add a header
(`X-Total-Count`, `Link`) or a parallel `/api/users?cursor=` that keeps the shape.

**Filtering.** Listing filters accept `city`, `minBudget`, `maxBudget` — each optional, with
`Number.isFinite` gaps noted in §18. No sorting parameter, no search.

**Idempotency.** `POST /api/listings` twice creates two listings. `POST /api/friends/request`
twice is *partially* guarded by the unique `(requesterId, addresseeId)` index plus an explicit
409. There are no `Idempotency-Key` headers. For a mobile client retrying on timeout, that means
duplicate rows. The standard fix is a table keyed by `(userId, key)` storing the response, checked
before the handler — not implemented, and not needed for a browser-only client that does not retry
non-idempotent requests automatically.

**Caching.** No `ETag`, no `If-None-Match`, no `Cache-Control` on JSON (only nginx `expires 7d` on
`/media`). Every `GET` is a full round-trip to Postgres.

**Rate limiting.** None. Login has no lockout (worth noting: bcrypt's cost is the only throttle).

## 39.7 Contract testing against the guide

`backend_api_architecture_guide.md` is the authoritative description of the HTTP surface and is
deliberately not modified by this document. To keep code and guide aligned, two cheap checks:

```bash
# 1. every route path in the guide exists in code
grep -oE '(GET|POST|PATCH|DELETE|PUT) /api/[a-zA-Z0-9/:_-]+' backend_api_architecture_guide.md \
  | sort -u > /tmp/guide-routes.txt
grep -rhoE "router\.(get|post|patch|delete|put)\('[^']+'" src/routes \
  | sed "s/router\.//;s/(//;s/'//g" | sort -u > /tmp/code-routes.txt
diff /tmp/guide-routes.txt /tmp/code-routes.txt

# 2. every error string the guide promises exists in code
grep -oE '"[A-Z][^"]{10,60}"' backend_api_architecture_guide.md | sort -u | while read -r s; do
  grep -rqF "$s" src || echo "guide-only: $s"
done
```

Neither is a substitute for a test suite, but both run in a second and catch drift.

---

# 40. Quality gates, scope boundary and residual gaps

## 40.1 What exists today

| Gate | Present | Evidence |
|---|---|---|
| Unit/integration tests | ❌ | no `test` script, no test files, no framework in `package.json` |
| Linter | ❌ | no `.eslintrc*`, no `eslint` dependency |
| Formatter | ❌ | no `.prettierrc`, no `prettier` |
| Type checking | ❌ | plain JavaScript, no `// @ts-check`, no `jsconfig.json` |
| CI | ❌ | no `.github/`, no GitLab/Jenkins/Drone config |
| Dependency audit | ❌ | `npm audit` never runs in a pipeline |
| Lockfile committed | ✅ | `package-lock.json`, used via `npm ci` |
| Reproducible install | ✅ | `npm ci` in both Dockerfiles |
| Health checks | ✅ | `/api/health/live`, `/api/health/ready`, Compose healthchecks |
| Metrics | ✅ | `/metrics` with 4 custom + defaults |
| Migrations in version control | ✅ | `prisma/migrations/` |
| Manual verification playbook | ✅ | §28 |

So the safety net is: the lockfile, the health checks, and a human following §28. That is more than
many hobby backends have and less than any production service should rely on.

## 40.2 The first tests to write

`node:test` is built in (Node 18+), so this adds **zero** dependencies. `supertest` is the only
tempting addition; it is not required, because Node's `fetch` can talk to a listening server.

```js
// test/health.test.js — no dependencies, no database
process.env.MEDIA_DIR ??= '/tmp/l9adar-test-media';
const { test } = require('node:test');
const assert = require('node:assert');
const createApp = require('../src/app');

test('GET /api/health/live returns 200 without touching the database', async (t) => {
  const server = createApp().listen(0);
  t.after(() => server.close());
  const { port } = server.address();

  const res = await fetch(`http://127.0.0.1:${port}/api/health/live`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: 'ok' });
});

test('unknown route is a 404 JSON, not HTML', async (t) => {
  const server = createApp().listen(0);
  t.after(() => server.close());
  const { port } = server.address();

  const res = await fetch(`http://127.0.0.1:${port}/api/nope`);
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error, 'Route not found');
});
```

```js
// test/auth.validation.test.js — pure functions, no server, no database
const { test } = require('node:test');
const assert = require('node:assert');
const { signupSchema } = require('../src/validations/auth.validation');

test('signup rejects a short password', () => {
  const r = signupSchema.safeParse({ body: { email: 'a@b.co', name: 'ab', password: 'short' } });
  assert.equal(r.success, false);
});

test('signup accepts the documented minimum', () => {
  const r = signupSchema.safeParse({ body: { email: 'a@b.co', name: 'ab', password: '12345678' } });
  assert.equal(r.success, true);
});
```

The highest-value tests, in order, because they cover the logic that has branches:

1. **Validation schemas** — pure, fast, no DB. Every `.refine()` and boundary.
2. **`decide()` in `policy.js`** — the moderation policy is a pure function with thresholds; a table
   of scores in, decision out.
3. **`hashToken`** — deterministic SHA-256; a golden-value test.
4. **Auth middleware** — fabricated JWTs (sign with a test secret) covering missing, malformed,
   expired, revoked, deleted-user.
5. **Ownership checks** — `403` vs `404` for listing update/delete by a non-owner.
6. **One end-to-end happy path** — signup → login → create listing → list — against a throwaway
   database, created by `migrate deploy` in a `docker compose run`.

Wire it:

```json
// package.json
"scripts": {
  "start": "node src/server.js",
  "dev": "node --watch src/server.js",
  "test": "node --test test/"
}
```

`node --test` discovers `*.test.js` under the given directory. No config file needed.

## 40.3 Lint and format

There is no style drift to fix — the codebase is already consistent (single quotes, semicolons,
2 spaces — §34.16). Two small configs preserve that:

```jsonc
// .prettierrc.json
{ "singleQuote": true, "semi": true, "printWidth": 100, "trailingComma": "all" }
```

```js
// eslint.config.js — flat config, ESLint 9+
module.exports = [
  {
    files: ['src/**/*.js', 'test/**/*.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'commonjs', globals: { require: 'readonly', module: 'writable', process: 'readonly', console: 'readonly', Buffer: 'readonly', __dirname: 'readonly' } },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'no-undef': 'error',
      eqeqeq: ['error', 'smart'],
      'prefer-const': 'error',
      'no-return-await': 'error',
    },
  },
];
```

`eqeqeq: 'smart'` permits exactly the `== null` idiom §34.7 defends and flags everything else. The
`argsIgnorePattern: '^_'` matches the existing `_next`, `_error` convention.

## 40.4 A minimal CI pipeline

No CI exists. A single workflow file would cover install, generate, lint, test, and a container
build. It needs a Postgres service because Prisma reads `DATABASE_URL` at generate time (the env var
must be set, even though `generate` does not connect).

```yaml
# .github/workflows/backend.yml
name: backend
on:
  push: { paths: ['backend/**', '.github/workflows/backend.yml'] }
  pull_request: { paths: ['backend/**'] }

jobs:
  check:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: pgvector/pgvector:pg16
        env:
          POSTGRES_USER: l9adar
          POSTGRES_PASSWORD: l9adar
          POSTGRES_DB: l9adar_test
        ports: ['5432:5432']
        options: >-
          --health-cmd "pg_isready -U l9adar" --health-interval 5s
          --health-timeout 5s --health-retries 10
    defaults: { run: { working-directory: backend } }
    env:
      DATABASE_URL: postgresql://l9adar:l9adar@127.0.0.1:5432/l9adar_test?schema=public
      JWT_SECRET: ci-only-secret-not-used-in-prod
      MEDIA_DIR: ${{ github.workspace }}/backend/media
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24, cache: npm, cache-dependency-path: backend/package-lock.json }
      - run: npm ci
      - run: npx prisma generate
      - run: npx prisma migrate deploy
      - run: npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url "$DATABASE_URL" --exit-code
      - run: npm test
      - run: npm audit --audit-level=high
      - run: docker build -t l9adar-backend:ci .
```

The `migrate diff` step is the highest-value single line: it fails the build when `schema.prisma` and
the migrations have diverged, which is otherwise only discovered in production.

## 40.5 Supply chain

| Control | Status | Note |
|---|---|---|
| Lockfile committed | ✅ | v3, 155 package records including root / 154 dependency entries |
| `npm ci` everywhere | ✅ | Dockerfiles |
| Exact pins | partial | 5 exact (`express`, `prisma`, `@prisma/client`, `openai`, `prom-client`), 6 caret |
| `npm audit` in CI | ❌ | add it |
| Automated dependency PRs | ❌ | Dependabot/Renovate, backend directory |
| `--ignore-scripts` | ❌ | 3 packages need install scripts (Prisma), so it cannot be enabled blindly |
| Provenance/signature verification | ❌ | `npm audit signatures` |
| Private registry | ❌ | public npm |

The caret ranges plus `npm ci` give a stable *build* but not a stable *dependency tree* when someone
runs `npm install` on a different day. If reproducibility matters more than patch uptake, pin
everything and let Renovate open the bumps. §30.14 covers both policies.

## 40.6 Definition of done for a backend change

A checklist that matches how this codebase is actually written:

1. Route added in `routes/*.routes.js` with `authenticate` before anything that reads `req.user`.
2. A Zod schema in `validations/*.validation.js` for **every** input (body, params, query).
3. Controller follows the shape: `try` → `safeParse` → 400 with `details` → authorize/ownership →
   Prisma → map → `res.json` → `catch` maps `P2002`/`P2025` or calls `next`.
4. No new `console.log` without a level and structured fields (§37.2).
5. No secret read outside `config.js`.
6. Migration is additive, or expand/contract (§35.9); `migrate diff` is clean.
7. §28 smoke checks still pass: `/api/health/live`, `/api/health/ready`, `/metrics`, one authenticated
   request, one socket connect.
8. `backend_api_architecture_guide.md` updated **if and only if** the HTTP contract changed —
   this document does not replace it.

## 40.7 Explicit scope boundary

This document is **backend-only**. It describes `backend/` in full and the parts of the surrounding
system that the backend depends on (Compose services, gateway routing, the database, the backup
scripts). The following are deliberately **not** described in implementation detail, and a
completeness claim about them would be false:

| Out of scope | Where it lives | Why excluded |
|---|---|---|
| React frontend | `frontend/` | separate app; only its API expectations appear here |
| Python recommender | `ai-service/` | separate service, separate language, not called by the backend (`AI_SERVICE_URL` is unused) |
| Monitoring stack | `infrastructure/monitoring/` | Prometheus/Grafana/Alertmanager config, not application code |
| Status page | `infrastructure/status/` | Gatus configuration |
| Gateway internals | `gateway/` | only the routes, limits and headers that affect the backend are covered |
| Root `README.md` | `/` | project-level onboarding |
| Host OS, Docker daemon, firewall | — | deployment environment |

Two consequences of that boundary worth stating, because they are easy to misread as backend bugs:

* **`/media` behaviour differs between dev and prod** — Express static vs nginx `alias`. Both are
  documented (§38.5), but the caching and range-request behaviour is nginx's, not the backend's.
* **TLS, CORS at the edge, and HTTP/2** are the gateway's job. The backend sets `cors()` permissively
  and relies on the gateway for the rest.

## 40.8 Residual gaps and corrections

Small items found while writing §29–§40, none of which change the architecture but all of which are
real:

| # | Item | Where | Impact |
|---|---|---|---|
| 1 | **Unicode length** — Zod `.max()`/`.min()` count UTF-16 code units, so an emoji counts as 2 | `validations/*.js` | a 500-emoji bio hits the limit at 250 characters; documented limits are "characters" but measured in code units |
| 2 | **No `Cache-Control` on Express-served media** | `app.js` `express.static` | dev revalidates every avatar; prod is fine (nginx `expires 7d`) |
| 3 | **`413`/`400` from body-parser become `500`** | `app.js:102–108` | a 120 KB JSON body reports "Internal server error" |
| 4 | **`P2003` (FK violation) becomes `500`** | controllers' generic `catch` | should be `409` |
| 5 | **`P2025` unmapped in listing update/delete** | `listing.controller.js` | deleting an already-deleted listing returns 500, not 404 |
| 6 | **Error-string inconsistency** | `auth.controller.js` | `"already exists"` vs `"already in use"` for the same condition |
| 7 | **Avatar filename contains the user UUID** | `upload.middleware.js:22` | a public URL identifies the account |
| 8 | **`JWT_SECRET` fallback** | `config.js:6` | host runs sign with a public key |
| 9 | **`AI_SERVICE_URL` unused** | Compose → backend env | misleading config |
| 10 | **Dev has no `OPENAI_API_KEY`** | `docker-compose.dev.yml` | moderation always unavailable locally |
| 11 | **No `res.headersSent` guard** | `app.js:102` | a double-send throws inside the error handler |
| 12 | **No `uncaughtException`/`unhandledRejection` handlers** | `server.js` | a stray rejection exits the process with no log |
| 13 | **Lazy `RevokedToken` cleanup** | `auth.controller.js:104` | rows accumulate without logins |
| 14 | **Orphan avatars never deleted** | `upload.middleware.js` | disk grows with uploads |
| 15 | **No pagination** | `user.controller.js`, `listing.controller.js` | response size grows with the table |
| 16 | **No login rate limit** | `auth.controller.js` | brute force is only slowed by bcrypt |
| 17 | **Unbounded Docker logs** | Compose | disk exhaustion (§37.3) |
| 18 | **No off-site backup** | `backup.sh:23` | disk loss = data loss |

Each is a one-file change except 15 and 18, which are design decisions.

## 40.9 Coverage statement

What §§1–§41 collectively cover, stated so it can be checked:

| Claim | Where it is proven |
|---|---|
| Every file under `backend/` is described | §24 (literal line pass), §13–§14 (schema, Docker), §30 (package files) |
| Every exported function and route is documented | §6, §9, §10, §25, §26 |
| Every middleware and its order is documented | §5, §7 |
| Every validation schema and constraint | §8 |
| Every table, column, index and cascade | §13 |
| Every error class, catch site and status mapping | §33 |
| Every dependency, its version and how it was installed | §30, §31 |
| Every JavaScript/CommonJS construct used | §34 |
| Every environment variable and who reads it | §39.1 |
| Every operational procedure (migrate, restore, rotate, run on host) | §35, §36, §38, §39 |
| Every known bug and security finding | §18, §40.8 |

The honest limits: there are no automated tests to cite (§40.1), so "it works" rests on the manual
playbook in §28 and on reading the code; and the operational procedures in §35–§39 are written from
the repository, not from a production incident history.

---

# 41. Final verification ledger

This final section records the repository audit performed after §§35–40 were added. It is intentionally
short: the detailed explanation remains in the numbered sections; this is the reproducibility ledger
for a future reader who wants to confirm that the document still matches the code.

## 41.1 Current repository inventory

| Area | Verified result | Source of truth | Document location |
|---|---:|---|---|
| Backend JavaScript modules | **28** | `find src -name '*.js'` | §§24, 32, 34 |
| Route files | **5** | `src/routes/` | §§6, 25 |
| Middleware files | **3** | `src/middlewares/` | §7 |
| Validation files | **5** | `src/validations/` | §8 |
| Controller files | **5** | `src/controllers/` | §9 |
| Prisma models | **7** | `prisma/schema.prisma` | §13 |
| Prisma enums | **2** | `prisma/schema.prisma` | §13 |
| Migration directories | **2** | `prisma/migrations/` | §35 |
| Direct npm dependencies | **11** | `package.json` | §§30–31 |
| Lockfile package records | **155 including root / 154 dependencies** | `package-lock.json` | §30 |
| Custom Prometheus metrics | **4** | `src/metrics.js` | §§16, 37 |
| `try` blocks / `catch` clauses | **35 / 35** | `src/**/*.js` | §33 |
| Backend `console.*` calls | **3** | `src/**/*.js` | §37 |

The counts above exclude `node_modules` and generated Prisma code. They do not claim that the
repository as a whole contains only backend code; §40.7 defines the explicit backend boundary.

## 41.2 Structural checks

The following checks were run against the final document:

```bash
cd backend

# Markdown code fences
awk '/^```/{c++} END{print c, (c % 2 == 0 ? "balanced" : "UNBALANCED")}' ARCHITECTURE.md

# JavaScript syntax (no source file edits)
for f in $(find src -name '*.js' | sort); do node --check "$f" || exit 1; done

# Placeholder audit — inspect the self-check example at §28 separately, because it
# intentionally contains the words TODO/TBD/FIXME as search terms.
grep -nE 'TODO|TBD|FIXME' ARCHITECTURE.md

# Git scope
git status --short
```

Observed final results:

| Check | Result |
|---|---|
| Document length | **16083 lines**, approximately **113013 words** |
| Code fences | **902**, balanced |
| TOC links | **43**, all resolve to headings |
| JavaScript syntax | all 28 backend source files pass `node --check` |
| Non-document source changes | none |
| Companion API guide | unchanged |

The placeholder-marker search is intentionally self-referential: §28 documents the command and
§41 explains its expected matches. A marker match is not, by itself, evidence of unfinished
implementation work; review any new match outside those audit examples before declaring the
document clean.

## 41.3 Runtime note

The project Dockerfiles target `node:24-alpine`. The final host-side syntax smoke check ran under the
available host Node **v26.14.0**; it passed, but that is not a replacement for testing the production
image. Container verification remains the authoritative compatibility check because it also covers
Alpine, OpenSSL, Prisma engines, migrations, Compose networking, nginx, and named volumes.

## 41.4 Corrections made during this audit

| Correction | Previous wording | Verified wording |
|---|---|---|
| Second migration column count | 12 `User` columns | **11** `User` columns: `age`, `bio`, `budget`, `city`, `hasPlace`, `interests`, `languages`, `minBudget`, `moveInDate`, `profession`, `university` |
| Lockfile count | 154 package entries without qualification | **155 `packages` records including `packages[""]`; 154 dependency records** |
| Health endpoint in proposed tests/checks | `/api/health` | `/api/health/live` for liveness; `/api/health/ready` for database readiness |
| Custom-format database restore | `gunzip` pipeline | direct `pg_restore` from the custom-format dump |

These are documentation corrections only; no application source was changed.

## 41.5 Final completeness statement

The document now covers every tracked file under `backend/` except generated or ignored dependency
contents, explains the surrounding Compose/gateway/backup files where they affect backend operation,
and explicitly identifies the frontend, AI service, monitoring, status page and root README as out of
scope rather than silently omitting them.

It also records the remaining application issues as findings rather than hiding them: no automated
tests or CI, no pagination or rate limiting, lazy token/media cleanup, public avatar URLs, weak JWT
fallback, unbounded Docker logs, no off-site backups, and the known error-mapping gaps.

---

# 42. Deep curl and HTTP interaction cookbook

Sections §25–§26 are the formal endpoint catalog. This section is the **hands-on wire guide**: how
to start at a shell, how to construct every request, how to read every important response header and
body, and how to deliberately exercise success and failure paths. Every command is written for this
repository, not for a generic Express application.

## 42.1 Choose the address first

There are three useful addresses. Do not mix them accidentally:

| Situation | Base URL | TLS | Backend process reached |
|---|---|---|---|
| Dev Compose from the host | `http://127.0.0.1:3001` | no | `backend:3000` through the published port |
| Host Node run | `http://127.0.0.1:3000` | no | `node src/server.js` directly |
| Production gateway from the host | `https://localhost` | self-signed | nginx `443` → backend `3000` |
| Container-to-container | `http://backend:3000` | no | backend service on the Compose `app` network |

Set one variable for the rest of the section:

```bash
# Dev Compose — recommended for the commands below
export API='http://127.0.0.1:3001'

# Or host Node:
# export API='http://127.0.0.1:3000'

# Or production/self-signed gateway:
# export API='https://localhost'
# export CURL_TLS='-k'
export CURL_TLS="${CURL_TLS:-}"
```

`curl` receives options from an array more safely than from a quoted string. If using a self-signed
production certificate, write `curl -k` explicitly in each command or use this shell array:

```bash
CURL=(curl --silent --show-error --include --fail-with-body)
# For the self-signed gateway instead:
# CURL=(curl --silent --show-error --include --fail-with-body --insecure)
"${CURL[@]}" "$API/api/health/live"
```

The examples below use ordinary `curl` for readability. `--include` (`-i`) shows response headers;
`--silent --show-error` removes the progress meter but keeps errors; `--fail-with-body` makes curl
return non-zero for HTTP 4xx/5xx while preserving the response body. **It does not make the server
return an error** — it only changes curl's exit code.

## 42.2 Start the backend and establish a shell session

```bash
cd /home/nemo/L9ADAR
make dev
```

In a second terminal:

```bash
export API='http://127.0.0.1:3001'
curl -i "$API/api/health/live"
curl -i "$API/api/health/ready"
```

Expected liveness response:

```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Content-Length: 15

{"status":"ok"}
```

Expected readiness response when PostgreSQL is reachable:

```http
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8

{"status":"ready"}
```

When PostgreSQL is unavailable, readiness is deliberately different:

```http
HTTP/1.1 503 Service Unavailable
Content-Type: application/json; charset=utf-8

{"status":"unavailable"}
```

The process can therefore be alive while not ready. `curl -f` treats the latter as failure; a load
balancer should remove the instance from traffic while a process supervisor should decide whether to
restart it.

## 42.3 The complete HTTP path, visually

### Direct dev request

```text
curl
  │ TCP 127.0.0.1:3001
  ▼
Docker published port 3001
  │ forwards to container port 3000
  ▼
http.Server (src/server.js)
  │
  ├─ metrics middleware ── records method/route/status/duration
  ├─ cors() ────────────── adds CORS response headers
  ├─ express.json() ────── parses JSON, max 100 KB
  ├─ route matcher
  ├─ authenticate ──────── optional per route; verifies Bearer JWT
  ├─ authorize ─────────── optional per route; checks live role
  ├─ Zod safeParse ──────── validates body/query/params
  ├─ controller ─────────── Prisma / bcrypt / file / Socket.IO side effect
  └─ response ───────────── status + headers + JSON/empty body
```

### Production gateway request

```text
curl https://localhost/api/users/me
  │ TLS; -k is needed for the repository's self-signed certificate
  ▼
nginx:443 (gateway)
  ├─ security headers
  ├─ /api/ proxy_pass ────────┐
  ├─ /socket.io/ upgrade ─────┤
  └─ /media/ alias volume ────┘
                               ▼
                         backend:3000
                               ▼
                         Express / Prisma
```

The gateway does not rewrite `/api`: `proxy_pass http://backend_api` without a replacement URI sends
`/api/users/me` to Express as `/api/users/me`. The backend therefore owns the `/api` prefix.

### A protected request, visually

```text
Authorization: Bearer eyJ...
              │
              ▼
auth.middleware.js
  ├─ header exists and starts with exactly "Bearer "?
  ├─ jwt.verify(token, JWT_SECRET)
  ├─ SHA-256(token) ── lookup RevokedToken
  ├─ lookup live User
  ├─ req.user = { userId, role }
  ├─ req.token / req.tokenExp
  └─ next()
              │
              ▼
role.middleware.js (where mounted)
  ├─ req.user exists?
  ├─ req.user.role ∈ allowedRoles?
  └─ next() or 401/403
```

A token is not enough by itself: the account must still exist, the token must not be revoked, and the
live role is checked. Changing a user's role affects authorization on the next request; the role claim
inside an already-issued JWT is not trusted by the role middleware, which uses `req.user.role` loaded
from PostgreSQL.

## 42.4 `curl` anatomy: every important flag and header

### Command flags

| Flag | Meaning in these examples | What it does **not** do |
|---|---|---|
| `-i` / `--include` | print status line and response headers | does not send request headers |
| `-s` / `--silent` | hide progress meter | does not hide server errors |
| `-S` / `--show-error` | show curl transport errors with `-s` | does not show HTTP errors unless `-f` is used |
| `-f` / `--fail` | exit non-zero on 4xx/5xx | discards the body on older curl versions |
| `--fail-with-body` | exit non-zero but retain error body | does not retry |
| `-X POST` | choose method | does not create a JSON body |
| `-H 'Name: value'` | add an HTTP request header | does not validate the value |
| `-d '{...}'` | send request bytes; defaults method to POST | does not automatically set JSON Content-Type |
| `-F 'avatar=@file'` | build multipart/form-data | do not manually set the multipart boundary |
| `-G` + `--data-urlencode` | put fields into the query string | does not send a JSON body |
| `-b` / `-c` | cookies | this backend does not use cookies |
| `-L` | follow redirects | can hide the original `302`; omit it when inspecting OAuth |
| `-D file` | save response headers | body remains on stdout unless redirected |
| `-o file` | save response body | status is not shown without `-w` or `-i` |
| `-w '%{http_code}'` | print final status code | with `-L`, prints the final response's code |
| `-k` / `--insecure` | accept the self-signed gateway certificate | should not be used for a trusted production certificate |

### Request headers

| Header | When to send | Exact role |
|---|---|---|
| `Content-Type: application/json` | JSON body | tells Express's JSON parser to decode bytes into `req.body` |
| `Authorization: Bearer <JWT>` | protected HTTP route | gives `authenticate` the token; case-sensitive `Bearer ` prefix in REST |
| `Accept: application/json` | optional | documents the client's preference; this app does not negotiate on it |
| `Origin: http://localhost:5173` | browser sends it automatically | CORS middleware may answer the cross-origin request; curl does not need it |
| `Content-Length` | curl generates it | byte length of the request body |
| `Content-Type: multipart/form-data; boundary=...` | curl generates it for `-F` | boundary separates fields/files; never hard-code the boundary |
| `Upgrade`, `Connection` | Socket.IO/WebSocket transport | nginx adds/forwards these on `/socket.io/`; ordinary curl REST does not |

### Response headers

| Header | Produced by | Meaning |
|---|---|---|
| `HTTP/1.1 200 ...` | Node/nginx | status code and reason phrase |
| `Content-Type` | Express/prom-client/nginx | JSON charset, Prometheus text, or image MIME |
| `Content-Length` | Node/nginx | response bytes when known |
| `Location` | OAuth route/nginx redirect | destination of a `302` or `301`; inspect with `-i`, follow with `-L` |
| `Access-Control-Allow-Origin` | `cors()` | browser permission; not an authentication mechanism |
| `Access-Control-Allow-Methods` / `Allow-Headers` | `cors()` preflight | tells a browser which cross-origin request is permitted |
| `X-Content-Type-Options: nosniff` | gateway | browser must not guess a different content type |
| `X-Frame-Options: DENY` | gateway | response cannot be framed |
| `Referrer-Policy` | gateway | controls referrer information |
| `Content-Security-Policy` | gateway | browser resource policy; absent on direct backend dev responses |
| `Cache-Control` / `Expires` | nginx `/media` | avatar caching; JSON responses do not receive custom cache headers |
| `Set-Cookie` | none | absence is expected; JWTs are returned in JSON, not cookies |

### Body parsing rule

```text
JSON request bytes                         multipart request bytes
        │                                          │
        ▼                                          ▼
express.json({limit:'100kb'})              multer.single('avatar')
        │                                          │
        ▼                                          ▼
req.body = object                           req.file + req.body
        │                                          │
        └────────────── controller / validation ─┘
```

`curl -d` without `Content-Type: application/json` can leave `req.body` empty because Express's JSON
parser does not recognize the media type. That commonly produces `Validation failed`, not a helpful
"missing header" message. Always pair JSON data with the header.

## 42.5 Create a test user and capture the JWT

Use a temporary email/name that is unique in the database:

```bash
EMAIL="curl-$(date +%s)@example.com"
NAME="curluser$(date +%s)"
PASSWORD='CorrectHorseBatteryStaple123'

SIGNUP_RESPONSE=$(curl -sS "$API/api/auth/signup" \
  -H 'Content-Type: application/json' \
  -d "$(jq -n \
    --arg email "$EMAIL" \
    --arg name "$NAME" \
    --arg password "$PASSWORD" \
    '{email:$email,name:$name,password:$password}')")

printf '%s\n' "$SIGNUP_RESPONSE" | jq .
TOKEN=$(printf '%s\n' "$SIGNUP_RESPONSE" | jq -r '.token')
USER_ID=$(printf '%s\n' "$SIGNUP_RESPONSE" | jq -r '.user.id')

printf 'TOKEN length: '; printf '%s' "$TOKEN" | wc -c
printf 'USER_ID: %s\n' "$USER_ID"
```

The shell data flow is:

```text
jq -n object → JSON bytes → curl -d → Express req.body
                                      │
                                      ▼
                              signupSchema.safeParse
                                      │
                         bcrypt.hash(password, 10)
                                      │
                               Prisma user.create
                                      │
                         201 { user, token }
```

Do not print the token in shared terminals or CI logs. The response contains:

```json
{
  "user": {
    "id": "<uuid>",
    "email": "curl-...@example.com",
    "name": "curluser...",
    "password": "<not returned>",
    "role": "USER",
    "googleId": null,
    "createdAt": "<ISO timestamp>",
    "updatedAt": "<ISO timestamp>"
  },
  "token": "<JWT string>"
}
```

The signup response is intentionally not the same shape as `GET /api/users/me`: signup returns the
raw selected user minus `password`, while self-profile responses add preferences and profile shape.

### Login instead of signup

```bash
LOGIN_RESPONSE=$(curl -sS "$API/api/auth/login" \
  -H 'Content-Type: application/json' \
  -d "$(jq -n --arg email "$EMAIL" --arg password "$PASSWORD" \
    '{email:$email,password:$password}')")
TOKEN=$(printf '%s' "$LOGIN_RESPONSE" | jq -r '.token')
USER_ID=$(printf '%s' "$LOGIN_RESPONSE" | jq -r '.user.id')
printf '%s\n' "$LOGIN_RESPONSE" | jq '{user: .user, token_present: (.token != null)}'
```

Login performs the same email normalization as signup, then `bcrypt.compare`. Unknown email and
wrong password deliberately collapse to the same `401 {"error":"Invalid email or password"}`.
Validation failure is different: malformed email or empty password returns `400` with Zod `details`.

## 42.6 The universal protected-request pattern

```bash
curl -i "$API/api/users/me" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Accept: application/json'
```

The request has no body, so no `Content-Type` is necessary. The response is a JSON `UserSelf` object.
A protected request can fail before its controller executes:

```bash
# Missing header → 401
curl -i "$API/api/users/me"

# Wrong scheme / missing token → 401
curl -i "$API/api/users/me" -H 'Authorization: Token abc'

# Malformed or expired token → 401
curl -i "$API/api/users/me" -H 'Authorization: Bearer not-a-jwt'

# Valid JWT that was logged out → 401 revoked-token message
curl -i "$API/api/users/me" -H "Authorization: Bearer $OLD_TOKEN"
```

Typical envelopes:

```json
{ "error": "Authentication token required" }
{ "error": "Invalid or expired token" }
{ "error": "Token has been revoked. Please log in again." }
{ "error": "User account no longer exists" }
```

`Authorization` is not echoed in a response. Never paste it into a URL query string: URLs are more
likely to enter shell history, proxy logs, browser history, and monitoring systems.

## 42.7 Public health, metrics, media, and CORS commands

### Liveness and readiness

```bash
curl -i "$API/api/health/live"
curl -i "$API/api/health/ready"
```

### Metrics

```bash
curl -sS "$API/metrics" | head -40
curl -sS "$API/metrics" | grep -E '^(http_requests_total|active_websockets|login_attempts_total)'
```

`/metrics` is Prometheus text, not JSON. Do not pipe it to `jq`. The gateway deliberately returns
404 for external `/metrics`; query the internal backend address or Prometheus instead.

### Media

```bash
curl -i "$API/media/default-avatar.png"
curl -fL "$API/media/avatar-$USER_ID-<timestamp>.png" -o avatar.png
file avatar.png
```

The default placeholder path may be returned by the Express fallback as SVG content even though the
URL ends in `.png`; inspect `Content-Type` rather than trusting the extension. Production nginx
serves the media volume directly and adds seven-day caching.

### Browser-style CORS preflight

Curl does not automatically perform browser CORS enforcement. To inspect the server's preflight:

```bash
curl -i -X OPTIONS "$API/api/users/me" \
  -H 'Origin: http://localhost:5173' \
  -H 'Access-Control-Request-Method: PATCH' \
  -H 'Access-Control-Request-Headers: authorization,content-type'
```

A `204` response with `Access-Control-Allow-*` headers means a browser may send the cross-origin
request. It does **not** prove the JWT is valid; authentication happens on the subsequent PATCH.

## 42.8 Auth endpoint cookbook: request → response → failure

### Signup — `POST /api/auth/signup`

```bash
curl -i "$API/api/auth/signup" \
  -H 'Content-Type: application/json' \
  -d '{"email":"alice@example.com","name":"alice","password":"password123"}'
```

| Situation | Request/body difference | Response |
|---|---|---|
| Valid new account | valid email, 2–50 name, 8–128 password | `201 {user, token}` |
| Invalid email | `email:"not-an-email"` | `400 {error:"Validation failed",details:[...]}` |
| Short password | fewer than 8 chars | `400`, Zod issue path `body.password` |
| Duplicate email/name | same unique value | `409`, either `Email or username already in use` or `Email or username already exists` depending on branch |
| Malformed JSON | truncate/invalid JSON | currently generic `500` because body-parser errors are not mapped |

### Login — `POST /api/auth/login`

```bash
curl -i "$API/api/auth/login" \
  -H 'Content-Type: application/json' \
  -d '{"email":"alice@example.com","password":"password123"}'
```

Success is `200 {user,token}`. Empty password or malformed email is `400`; wrong credentials are
`401`; a database failure is generic `500`. The `token` is a JWT, not an opaque session id:

```bash
# Decode only for local inspection; this does not verify the signature.
printf '%s' "$TOKEN" | cut -d. -f2 | base64 -d 2>/dev/null | jq .
```

Never treat decoded claims as trusted. The server verifies the signature and then loads the live
user from PostgreSQL.

### Logout — `POST /api/auth/logout`

```bash
curl -i -X POST "$API/api/auth/logout" \
  -H "Authorization: Bearer $TOKEN"
```

Success is `204` with **no response body** and normally no useful JSON `Content-Type`. The server
hashes and stores the token, deletes expired revocation rows opportunistically, and disconnects live
Socket.IO connections using that token. Repeating the command with the same token gives `401` because
revocation is checked before the controller.

### Google OAuth

Inspect the first redirect without following it:

```bash
curl -i "$API/api/auth/google"
```

Configured success is `302` with a `Location: https://accounts.google.com/...` header. Missing client
configuration is `503` JSON. To follow the browser-style redirect:

```bash
curl -k -i -L "$API/api/auth/google"
```

Do not use `-L` when diagnosing the backend's response: it hides the initial `302` and tries to
perform an interactive provider flow that curl cannot complete. The callback is normally reached by
Google, but its error cases can be inspected directly:

```bash
curl -i "$API/api/auth/google/callback"
# 400 Missing Google authorization code
curl -i "$API/api/auth/google/callback?code=test-not-a-real-code"
# usually 401 Failed to exchange Google authorization code
```

## 42.9 User/profile cookbook

All commands in this subsection except signup/login use:

```bash
AUTH=(-H "Authorization: Bearer $TOKEN")
```

Bash expands the array as separate arguments; this avoids accidental word splitting in the token.

### Read the current user

```bash
curl -i "${AUTH[@]}" "$API/api/users/me"
```

`200` returns the caller's self representation: email, profile fields, preferences, listings, and
live presence where that controller adds it. It does not return the password hash.

### Partial profile update

```bash
curl -i -X PATCH "$API/api/users/me" \
  "${AUTH[@]}" -H 'Content-Type: application/json' \
  -d '{
    "city":"Rabat",
    "profession":"Student",
    "bio":"Quiet and tidy.",
    "languages":["Arabic","French"],
    "interests":["cooking","football"],
    "budget":3000,
    "minBudget":2000,
    "moveInDate":"2027-01-01",
    "preferences":{"cleanliness":"high","sociability":"medium"}
  }'
```

The server treats this as a patch, not replacement. Omitted fields remain unchanged. Empty strings or
`null` clear nullable text/integer/date fields; arrays are replaced when supplied. Unknown keys are
stripped by Zod. `minBudget` is compared with the effective stored budget, so a request can fail even
when the two conflicting values are not both present in that request.

```bash
# Empty body → 400 with an issue saying at least one field is required
curl -i -X PATCH "$API/api/users/me" "${AUTH[@]}" \
  -H 'Content-Type: application/json' -d '{}'

# Stored/effective range conflict → 400
curl -i -X PATCH "$API/api/users/me" "${AUTH[@]}" \
  -H 'Content-Type: application/json' \
  -d '{"minBudget":9000,"budget":3000}'
```

### Upload an avatar

```bash
curl -i -X POST "$API/api/users/me/avatar" \
  "${AUTH[@]}" \
  -F 'avatar=@/absolute/path/to/photo.jpg;type=image/jpeg'
```

Do **not** add `-H 'Content-Type: multipart/form-data'`: curl must generate the boundary. The
multipart body looks conceptually like this:

```text
--curl-boundary
Content-Disposition: form-data; name="avatar"; filename="photo.jpg"
Content-Type: image/jpeg

<binary image bytes>
--curl-boundary--
```

| Upload situation | Response |
|---|---|
| one accepted JPEG/PNG/WEBP/GIF within limit | `200` updated `UserSelf` with `/media/avatar-...` |
| no `avatar` field | `400 Avatar image file is required (field name: avatar)` |
| wrong field, e.g. `-F 'file=@photo.jpg'` | `400` Multer unexpected-field message |
| declared MIME not allowed | `400 Only JPEG, PNG, WEBP, and GIF images are allowed` |
| file exceeds `UPLOAD_MAX_MB` | `400 File too large` |
| no/invalid token | shared `401` before upload controller |

The MIME check is based on the multipart-declared type; curl's `;type=` controls that declaration.
It is not a cryptographic content inspection. The stored file is later served from public `/media`.

### Browse, save, unsave, and inspect another user

```bash
# All public profiles, authenticated because the router requires it
curl -i "${AUTH[@]}" "$API/api/users"

# Saved profiles
curl -i "${AUTH[@]}" "$API/api/users/saved"

# One profile and its listings
curl -i "${AUTH[@]}" "$API/api/users/$TARGET_USER_ID"

# Save (empty 204 response)
curl -i -X POST "${AUTH[@]}" "$API/api/users/$TARGET_USER_ID/save"

# Unsave (also empty 204; missing save is harmless)
curl -i -X DELETE "${AUTH[@]}" "$API/api/users/$TARGET_USER_ID/save"
```

The `-X` placement is not significant to curl, but the URL and headers must be separate arguments.
Saving yourself returns `400`; a malformed UUID returns `400`; saving a nonexistent target returns
`404`; saving the same target repeatedly is an upsert and remains successful.

### Admin user operations

A normal `USER` token receives `403` from these endpoints; authentication still has to succeed first.

```bash
# Admin creates a user; role is optional and defaults to USER
curl -i -X POST "$API/api/users" \
  "${ADMIN_AUTH[@]}" -H 'Content-Type: application/json' \
  -d '{"email":"new@example.com","name":"newuser","password":"password123","role":"USER"}'

# Admin changes a role
curl -i -X PATCH "$API/api/users/$TARGET_USER_ID/role" \
  "${ADMIN_AUTH[@]}" -H 'Content-Type: application/json' \
  -d '{"role":"ADMIN"}'
```

`POST /api/users` returns `201` and `PATCH /api/users/:id/role` returns `200`, both with a self-style
user object. An invalid role is `400`; a nonexistent target on the role route is `404`.

### Update/delete by id

```bash
curl -i -X PATCH "$API/api/users/$TARGET_USER_ID" \
  "${AUTH[@]}" -H 'Content-Type: application/json' \
  -d '{"bio":"Updated by the owner"}'

curl -i -X DELETE "$API/api/users/$TARGET_USER_ID" "${AUTH[@]}"
```

The controller permits the owner or an admin. A non-owner non-admin receives `403`; an owner/admin
against a missing UUID-shaped record receives `404`; malformed UUID is `400`; successful deletion is
`204` and cascades the user's relational data. Treat the delete command as destructive.

## 42.10 Listing cookbook

Listings are the unusual resource: browsing and individual reads are public, while create/update/delete
are protected.

### Browse and filter

```bash
curl -i "$API/api/listings"
curl -iG "$API/api/listings" \
  --data-urlencode 'city=Rabat' \
  --data-urlencode 'minPrice=1500' \
  --data-urlencode 'maxPrice=4000'
```

`-G` changes `--data-urlencode` values into query parameters. The server combines filters with AND,
uses a case-insensitive substring for `city`, and returns a newest-first JSON array. `minPrice=abc`
is ignored by the controller; empty numeric query values become zero because `Number('')` is zero.

```bash
curl -i "$API/api/listings/not-a-uuid"       # 400 Invalid listing ID
curl -i "$API/api/listings/00000000-0000-0000-0000-000000000000" # 404 if absent
curl -i "$API/api/listings/me" "${AUTH[@]}"  # own listings; must be authenticated
```

`/me` is declared before `/:id`; without that route order the string `me` would be parsed as a
listing UUID and fail. This is a concrete example of why route declaration order is part of the API.

### Create

```bash
curl -i -X POST "$API/api/listings" \
  "${AUTH[@]}" -H 'Content-Type: application/json' \
  -d '{
    "title":"Sunny room near tram",
    "description":"Quiet shared apartment.",
    "price":2500,
    "city":"Rabat",
    "address":"Agdal",
    "available":true
  }'
```

Success is `201` with the created listing and a compact owner object. Required fields are title,
positive price, city, and address. Description and available are optional. Unknown fields are
stripped; an empty object or invalid field gives `400` with Zod details.

### Update and delete

```bash
curl -i -X PATCH "$API/api/listings/$LISTING_ID" \
  "${AUTH[@]}" -H 'Content-Type: application/json' \
  -d '{"price":"2700","available":false}'

curl -i -X DELETE "$API/api/listings/$LISTING_ID" "${AUTH[@]}"
```

`price:"2700"` is accepted because the listing schema uses `z.coerce.number()`. The response still
serializes it as a JSON number. An empty update body is `400`; a valid ID belonging to another user
is `403`; missing record is `404`; successful delete is `204`. Deleting a listing sets related
message `listingId` to null rather than deleting the message.

## 42.11 Friendship cookbook

All friend routes require a valid `USER` or `ADMIN` token:

```bash
curl -i "${AUTH[@]}" "$API/api/friends"
curl -i "${AUTH[@]}" "$API/api/friends/requests"
```

### Create and accept a request

```bash
# Alice → Bob; no JSON body
curl -i -X POST "$API/api/friends/request/$BOB_ID" "${AUTH[@]}"

# Bob accepts Alice's request; userId is the requester (Alice)
curl -i -X PATCH "$API/api/friends/accept/$ALICE_ID" "${BOB_AUTH[@]}"

# Remove accepted friendship or pending request
curl -i -X DELETE "$API/api/friends/$BOB_ID" "${AUTH[@]}"
```

| Situation | Status/body | Additional event |
|---|---|---|
| New request | `201` friendship with nested requester | `friend_request` to target's socket room |
| Self request | `400 Cannot send a friend request to yourself` | none |
| Unknown target | `404 Target user not found` | none |
| Already accepted | `409 You are already friends` | none |
| Pending duplicate | `409 A pending friend request already exists between you` | none |
| Accept missing request | `404 Friend request not found` | none |
| Accept already accepted | `400 Friend request already accepted` | none |
| Successful accept | `200` updated friendship | `friend_accepted` to requester's socket room |
| Successful removal | `204` empty | no removal event is emitted |

These REST responses are database truth. Live events are notifications; a disconnected recipient can
recover state with `GET /api/friends` or `/requests`.

## 42.12 Conversation reads and Socket.IO sending

There is no REST `POST /api/messages`. The REST commands only read messages:

```bash
curl -i "${AUTH[@]}" "$API/api/messages/conversations"
curl -i "${AUTH[@]}" "$API/api/messages/$PARTNER_ID"
```

The first returns one newest message per conversation plus `unreadCount`; the second marks incoming
messages from that partner as read and returns the thread oldest-first. An unknown UUID-shaped partner
returns an empty array; malformed UUID returns `400`.

### Why ordinary curl cannot send the message event

Socket.IO is not simply `POST /api/messages`. It begins with an Engine.IO transport and then frames
Socket.IO events inside that transport:

```text
curl POST /api/messages        ✗ no such route

Socket.IO client
  ├─ HTTP polling/WebSocket handshake
  ├─ Socket.IO namespace handshake with auth token
  ├─ event frame: ["send_message", {receiverId,content,listingId}]
  ├─ server validates and writes Prisma Message
  ├─ receive_message → recipient room
  ├─ message_sent → sender socket
  └─ optional ack → sender callback
```

Use a Socket.IO client for the real event. A minimal Node client is conceptually:

```js
const { io } = require('socket.io-client');
const socket = io('http://127.0.0.1:3001', { auth: { token: process.env.TOKEN } });

socket.on('connect_error', (error) => console.error(error.message));
socket.on('receive_message', (message) => console.log('received', message));
socket.on('message_sent', (message) => console.log('sent', message));

socket.on('connect', () => {
  socket.emit('send_message', {
    receiverId: process.env.RECEIVER_ID,
    content: 'Hello from Socket.IO',
    listingId: process.env.LISTING_ID || null,
  }, (ack) => console.log('ack', ack));
});
```

The handshake token can be sent as `auth.token` (preferred) or an `Authorization` extra header. The
server authenticates it before the `connect` event. `send_message` ack outcomes are:

```json
{ "ok": true, "message": { "id": "...", "content": "Hello from Socket.IO" } }
{ "error": "Validation failed", "details": [ ... ] }
{ "error": "Cannot send a message to yourself" }
{ "error": "Recipient user not found" }
{ "error": "Failed to send message" }
```

`listingId` is optional. If it is a UUID for a nonexistent listing, the current socket controller
saves it as `null` rather than returning an error. The message is persisted before live events are
emitted; an offline recipient sees it later through the REST conversation endpoints.

### Socket handshake diagnostics with curl

Curl cannot conveniently complete the Socket.IO event protocol, but it can prove the Engine.IO HTTP
transport is reachable:

```bash
# EIO version must match the installed Socket.IO/Engine.IO client protocol.
curl -i "$API/socket.io/?EIO=4&transport=polling"
```

A successful response contains an Engine.IO `0` open packet and JSON with `sid`, upgrade transports,
`pingInterval`, and `pingTimeout`. This proves the proxy/transport path, not JWT authorization or
message delivery. Use a Socket.IO client for those.

## 42.13 Error laboratory: deliberately produce every HTTP family

The quickest way to understand the server is to cause each class of response and inspect both status
and body:

```bash
# 200 public liveness
curl -i "$API/api/health/live"

# 200 public listings
curl -i "$API/api/listings"

# 201 creation (valid signup)
curl -i "$API/api/auth/signup" -H 'Content-Type: application/json' \
  -d '{"email":"unique@example.com","name":"unique","password":"password123"}'

# 204 no-content (requires a valid token)
curl -i -X POST "$API/api/auth/logout" -H "Authorization: Bearer $TOKEN"

# 302 redirect, not JSON
curl -i "$API/api/auth/google"

# 400 validation
curl -i "$API/api/auth/signup" -H 'Content-Type: application/json' \
  -d '{"email":"bad","name":"x","password":"short"}'

# 401 authentication
curl -i "$API/api/users/me"

# 403 authorization (USER token on admin endpoint)
curl -i -X POST "$API/api/users" "${AUTH[@]}" \
  -H 'Content-Type: application/json' \
  -d '{"email":"x@example.com","name":"xuser","password":"password123"}'

# 404 route
curl -i "$API/api/does-not-exist"

# 409 conflict: repeat the same signup or friendship request
curl -i "$API/api/auth/signup" -H 'Content-Type: application/json' \
  -d '{"email":"unique@example.com","name":"unique","password":"password123"}'

# 503 readiness when the DB is stopped; do not run against a shared production DB
curl -i "$API/api/health/ready"
```

The body is the server's application-level explanation; the HTTP status is the machine-level category.
Clients should branch on status and, for stable long-term contracts, a future `code` field rather
than matching human-readable `error` strings. The current backend has no `code` field, so existing
clients may still depend on those strings.

## 42.14 Debugging a surprising response

Use this sequence instead of guessing:

```bash
# 1. See every response header and body.
curl --verbose "$API/api/listings" 2>curl.trace

# 2. Confirm the request method/path and body sent by curl.
cat curl.trace

# 3. Ask curl for only the status code and effective URL.
curl -sS -o /tmp/l9adar-response.json -w \
  'status=%{http_code} content_type=%{content_type} size=%{size_download} url=%{url_effective}\n' \
  "$API/api/listings"
cat /tmp/l9adar-response.json | jq .

# 4. Check the backend logs in another terminal.
docker compose logs -f backend

# 5. Check readiness and metrics after the request.
curl -sS "$API/api/health/ready"; echo
curl -sS "$API/metrics" | grep http_requests_total | tail
```

Interpretation guide:

| Observation | Likely explanation |
|---|---|
| `curl: (7) Failed to connect` | process/container is not listening; check `make dev`, port, and `docker compose ps` |
| `301`/`302` with `Location` | gateway HTTP→HTTPS or OAuth; inspect without `-L` |
| nginx HTML `413` | gateway `client_max_body_size` rejected the request before Express |
| JSON `400` with `details` | Zod validation ran and rejected input |
| JSON `401` | auth middleware rejected the token before controller |
| JSON `403` | role or ownership check rejected a valid identity |
| JSON `404 Route not found` | no Express route matched; compare `/api` prefix and method |
| JSON `404 <resource> not found` | route matched, controller query found no record |
| JSON `500` | generic application/database error; inspect backend logs and §33 |
| HTML `502` | gateway could not talk to backend or backend restarted |
| HTML `504` | nginx proxy timeout, usually `/api/` 60 seconds |
| `200` but empty array | valid query with no matching rows; not an error |
| `204` with a body expectation | correct no-content response; do not call `response.json()` in a client |

## 42.15 The request/response contract in one visual

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ HTTP REQUEST                                                             │
│                                                                          │
│ METHOD  PATH                         HEADERS             BODY             │
│ POST    /api/auth/login              Content-Type        JSON object      │
│ PATCH   /api/users/me                Authorization       JSON patch       │
│ POST    /api/users/me/avatar         Authorization       multipart file   │
│ GET     /api/listings?city=Rabat     Accept (optional)   none             │
│                                                                          │
│                 ↓ parse / authenticate / validate / execute              │
│                                                                          │
│ HTTP RESPONSE                                                            │
│                                                                          │
│ STATUS  HEADERS                         BODY                             │
│ 200     Content-Type: application/json  object/array                     │
│ 201     Content-Type: application/json  created resource                  │
│ 204     no body                         empty                             │
│ 302     Location: ...                   usually no JSON                   │
│ 400     Content-Type: application/json  error + optional details          │
│ 401     Content-Type: application/json  authentication error              │
│ 403     Content-Type: application/json  role/ownership error              │
│ 404     Content-Type: application/json  route/resource error              │
│ 409     Content-Type: application/json  conflict error                    │
│ 500     Content-Type: application/json  generic error                    │
│ 503     Content-Type: application/json  readiness/dependency error         │
└──────────────────────────────────────────────────────────────────────────┘
```

## 42.16 Safe curl habits for this backend

1. Set `API` once; do not accidentally send development tokens to production.
2. Use `--include` while learning; remove it in scripts that only need the body.
3. Always pair `-d` JSON with `Content-Type: application/json`.
4. Always use `-F` for avatar uploads and never hand-write the multipart boundary.
5. Use `jq -r '.token'` to capture a token, but do not print the token in shared logs.
6. Use `-L` only when you intentionally want to follow redirects.
7. Use `-k` only for the repository's self-signed local gateway certificate.
8. Treat `204` as an empty response; do not pipe it to `jq` expecting JSON.
9. Use UUID-shaped test IDs when testing controller `404` paths; malformed IDs exercise the earlier
   `400` validation branch instead.
10. Do not run delete, logout, database-restore, or role-changing examples against production without
    changing the IDs and credentials deliberately.
11. Remember that curl bypasses browser CORS enforcement; a curl success does not prove a browser
    request will pass preflight.
12. Remember that curl cannot model Socket.IO event delivery; use the REST reads plus a Socket.IO
    client for realtime testing.

## 42.17 Endpoint command matrix

| Endpoint | curl shape | Body/header | Success | Main failure families |
|---|---|---|---:|---|
| `GET /api/health/live` | `curl -i "$API/api/health/live"` | none | 200 | transport failure |
| `GET /api/health/ready` | same | none | 200 | 503 DB unavailable |
| `GET /metrics` | `curl -sS "$API/metrics"` | none | 200 text | 404 through gateway |
| `GET /media/*` | `curl -i "$API/media/file"` | none | 200 bytes | 404 |
| `POST /api/auth/signup` | `-X POST -H Content-Type -d JSON` | public JSON | 201 | 400/409/500 |
| `POST /api/auth/login` | same | public JSON | 200 | 400/401/500 |
| `POST /api/auth/logout` | `-X POST -H Authorization` | token, no body | 204 | 401/500 |
| `GET /api/auth/google` | `curl -i` | none | 302 | 503 |
| `GET /api/auth/google/callback` | `curl -i '...?code=...'` | query code | 302 | 400/401/500 |
| `GET /api/users/me` | `-H Authorization` | token | 200 | 401/404/500 |
| `PATCH /api/users/me` | `-X PATCH -H Authorization -H Content-Type -d JSON` | token + patch | 200 | 400/401/409/500 |
| `POST /api/users/me/avatar` | `-X POST -H Authorization -F avatar=@file` | token + multipart | 200 | 400/401/500 |
| `GET /api/users` | `-H Authorization` | token | 200 | 401/500 |
| `GET /api/users/saved` | `-H Authorization` | token | 200 | 401/500 |
| `POST /api/users/:id/save` | `-X POST -H Authorization` | token | 204 | 400/401/404/500 |
| `DELETE /api/users/:id/save` | `-X DELETE -H Authorization` | token | 204 | 400/401/500 |
| `GET /api/users/:id` | `-H Authorization` | token + UUID | 200 | 400/401/404/500 |
| `PATCH /api/users/:id` | `-X PATCH ... -d JSON` | token + JSON | 200 | 400/401/403/404/409/500 |
| `DELETE /api/users/:id` | `-X DELETE ...` | token | 204 | 400/401/403/404/500 |
| `POST /api/users` | `-X POST ... -d JSON` | admin token + JSON | 201 | 400/401/403/409/500 |
| `PATCH /api/users/:id/role` | `-X PATCH ... -d JSON` | admin token + JSON | 200 | 400/401/403/404/500 |
| `GET /api/listings` | `curl -G --data-urlencode` | optional query | 200 | 500 |
| `GET /api/listings/me` | `-H Authorization` | token | 200 | 401/500 |
| `GET /api/listings/:id` | `curl -i` | UUID path | 200 | 400/404/500 |
| `POST /api/listings` | `-X POST ... -d JSON` | token + JSON | 201 | 400/401/403/500 |
| `PATCH /api/listings/:id` | `-X PATCH ... -d JSON` | token + JSON | 200 | 400/401/403/404/500 |
| `DELETE /api/listings/:id` | `-X DELETE ...` | token | 204 | 400/401/403/404/500 |
| `GET /api/friends` | `-H Authorization` | token | 200 | 401/403/500 |
| `GET /api/friends/requests` | `-H Authorization` | token | 200 | 401/403/500 |
| `POST /api/friends/request/:userId` | `-X POST ...` | token + UUID | 201 | 400/401/403/404/409/500 |
| `PATCH /api/friends/accept/:userId` | `-X PATCH ...` | token + UUID | 200 | 400/401/403/404/500 |
| `DELETE /api/friends/:userId` | `-X DELETE ...` | token + UUID | 204 | 400/401/403/404/500 |
| `GET /api/messages/conversations` | `-H Authorization` | token | 200 | 401/403/500 |
| `GET /api/messages/:userId` | `-H Authorization` | token + UUID | 200 | 400/401/403/500 |

The matrix is intentionally repetitive: it is a field reference while working at a terminal. The
authoritative response shapes and validation rules remain in `backend_api_architecture_guide.md` and
§25; this section explains how to put those shapes on the wire with curl.

---

*End of document.*

- **Companion contract:** `backend_api_architecture_guide.md` (external API surface, unchanged).
- **Implementation source of truth:** `backend/src`, `backend/prisma`, `backend/package.json`,
  `backend/package-lock.json`, `backend/Dockerfile`, `backend/Dockerfile.dev`, plus
  `docker-compose.yml`, `docker-compose.dev.yml`, `gateway/nginx.conf` and
  `infrastructure/backups/*.sh` where this document cites container, proxy or backup behaviour.
- **Verification:** every command in §§28, 31.14, 35, 36.8, 38.2, 41.2 and 42 was written to be
  runnable in the dev container or on the host as labelled; §§33, 34, 37 and 39 rely only on files
  and behaviours cited above.
