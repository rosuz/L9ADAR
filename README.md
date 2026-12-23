*This project has been created as part of the 42 curriculum by \<user-1>, \<user-2>, \<user-3>, \<user-4>, \<user-5>.*

# L9aDar

## Description

**L9aDar** ("I found a home" in Moroccan Darija) is a web application that helps students
and young workers in Morocco find compatible roommates. A member either **has a place**
and is looking for someone to share it, or **is looking** for a place and a roommate.
L9aDar matches people from the same city by their living habits, budget and housing
details. They can then become friends and chat in real time before deciding to live
together.

The goal of the project is to build a complete, secure, containerized web platform
(frontend, backend, database, AI service and observability stack) that runs with a
single command, as required by the ft_transcendence subject.

### Key features

- Sign up and log in with email and password. Passwords are hashed with bcrypt and
  sessions use JWT. Logging out revokes the token, and failed logins are rate limited.
- Guided profile setup:
  - personal information;
  - housing details (room type, rent, residents, available spots, up to 3 photos) or a
    budget and move-in date;
  - six living preferences.
- Roommate discovery: AI-ranked recommendations with a **match percentage**, city and
  budget filters, and **Discover / Friends / Saved** tabs.
- Public roommate profile pages with a housing photo gallery.
- Friends system: send, accept and remove friend requests. Pending requests stay visible.
- **Real-time chat** between friends (Socket.IO), with online status, unread counters and
  in-app notifications.
- An **administration workspace** with roles: admins view, edit and delete users and
  promote or demote them between `USER` and `ADMIN`. The first admin is created from
  `.env`.
- Privacy Policy and Terms of Service pages, linked from every footer.
- HTTPS everywhere through a Caddy gateway.
- Observability: Prometheus, Grafana, Alertmanager to Discord, a Gatus status page,
  automated database and media backups, and a one-command restore.

## Instructions

### Prerequisites

| Tool | Version | Notes |
| --- | --- | --- |
| Docker Engine | 24 or newer | Docker Desktop works on macOS and Windows |
| Docker Compose | v2.20 or newer | needed for the `include:` key in `docker-compose.yml` |
| GNU Make | any recent | every command goes through the `Makefile` |
| OpenSSL | any | only to generate secrets |
| Free ports | 80 and 443 | used by the gateway (also 3003, bound to `127.0.0.1`, for the status page) |

A browser: the latest stable **Google Chrome**.

### 1. Configure the environment

Fill in the empty values in `.env`. The file is ignored by Git and must never be committed.

| Variable | What to put |
| --- | --- |
| `POSTGRES_PASSWORD` | letters and digits only (it is placed inside a connection URL) |
| `POSTGRES_MONITOR_PASSWORD` | letters and digits only, used by the Postgres exporter |
| `JWT_SECRET` | `openssl rand -hex 32` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | the administrator account created at startup |
| `GRAFANA_ADMIN_PASSWORD` | the Grafana administrator password |
| `DISCORD_WEBHOOK_URL` | optional: a Discord webhook that receives alerts |

The other variables (`PUBLIC_ORIGIN`, `POSTGRES_DB`, `POSTGRES_USER`, `JWT_EXPIRES_IN`,
`UPLOAD_MAX_MB`, `ADMIN_NAME`, `GRAFANA_ADMIN_USER`) already have working defaults.

### 2. Build and run (single command)

```bash
make up
```

This builds every image, starts the whole stack in the background, applies the database
migrations, creates the admin account and installs the daily backup cron job. Check the
state of every container with `make ps`.

| Service | URL | Access |
| --- | --- | --- |
| Application | <https://localhost> (also <https://127.0.0.1>) | the certificate comes from Caddy's local CA: accept the browser warning once |
| Admin workspace | <https://localhost/admin> | log in with `ADMIN_EMAIL` and `ADMIN_PASSWORD` |
| Grafana | <https://localhost/grafana/> | `GRAFANA_ADMIN_USER` and `GRAFANA_ADMIN_PASSWORD` (sign-up and anonymous access are disabled) |
| Prometheus | <https://localhost/prometheus/> | read-only web UI, opened by the links in alerts; it has no login of its own |
| Status page | <http://127.0.0.1:3003> | local machine only |

HTTP requests on port 80 are redirected to HTTPS. Only the gateway publishes ports to
the network. The database, backend, AI service and monitoring services have no published
port: the browser reaches them only through the routes above.

### 3. Other commands

| Command | Purpose |
| --- | --- |
| `make down` | stop the stack and keep all data |
| `make logs` | follow the logs of every service |
| `make backup` | run a backup now (PostgreSQL dump and media archive in `backups/`) |
| `make backup-list` | list the existing backups |
| `make backup-cron` | install or refresh the daily backup job (03:00) |
| `./restor.sh <media.tar.gz> <dump>` | restore the database and photos from a backup (see *Backups and disaster recovery*) |
| `make clean` | **remove** all containers, images and volumes, including the data |

### Development mode

```bash
make dev            # hot reload, http://localhost:5173
```

| Service | Address |
| --- | --- |
| Frontend (Vite) | <http://localhost:5173> |
| Backend | `127.0.0.1:3001` |
| AI service | `127.0.0.1:8000` |
| Grafana | <http://localhost:3002> |
| PostgreSQL | `127.0.0.1:5432` |

Useful targets:
- `make dev-install pkg=<name> svc=backend|frontend` adds a package.
- `make migration name=<name>` creates a Prisma migration.
- `make dev-rebuild` refreshes `node_modules` after pulling dependency changes.

### Backups and disaster recovery

#### Backups

`infrastructure/backups/backup.sh` (run by `make backup`) writes two files with the same
UTC timestamp:

| File | Content |
| --- | --- |
| `backups/postgres/l9adar-<timestamp>.dump` | the database (`pg_dump` custom format) |
| `backups/media/media-<timestamp>.tar.gz` | the uploaded photos |

- Backups older than 7 days are deleted.
- `make up` installs a cron job that runs the backup every day at 03:00.

#### Restore

The restore is manual and uses `restor.sh`. Run it from the repository root while the
stack started by `make up` is running.

> **Use valid, non-empty backup files.** Old zero-byte files may exist in
> `backups/postgres/`; `restor.sh` does not validate them before stopping the backend.

1. List the backups and choose a timestamp:

   ```bash
   make backup-list
   ```

2. Run the restore. Give the **media archive first**, then the **database dump**. A bare
   file name is looked up in `backups/media/` and `backups/postgres/`. A full path also
   works.

   ```bash
   ./restor.sh media-20261223T030000Z.tar.gz l9adar-20261223T030000Z.dump
   ```

3. Wait until `make ps` shows `backend` as healthy, then open <https://localhost>,
   log in and check the data.

The script:

1. stops the backend, so that no request writes during the restore;
2. restores the database with `pg_restore --clean --if-exists --no-owner`;
3. replaces the photos in the media volume with the content of the archive;
4. starts the backend again and prints `Restore completed.`

> **Warning:** a restore replaces the current database and photos. Everything created
> after the backup is lost. Run `make backup` first if you may need the current state.

If the script fails after stopping the backend, the backend stays stopped. Fix the
cause and run the script again. If the failure happened before the database restore
step, `docker compose start backend` brings the application back with its current
data.

#### Cron on macOS

On macOS, `crontab` needs the terminal to have **Full Disk Access**. Without it, `make up`
stops at its last step with `crontab: ... Operation not permitted`. The containers are
already running at that point. Allow the terminal in *System Settings > Privacy &
Security > Full Disk Access*, restart it, then run `make backup-cron`. Until then, run
`make backup` manually.

## Team Information

| Member | 42 login | GitHub | Role(s) | Responsibilities |
| --- | --- | --- | --- | --- |
| \<user-1> | \<user-1> | nemoNephew | TODO: PO / PM / Tech Lead?, Developer (backend) | Express API, Prisma schema and migrations, authentication, admin and role rules, friends, messages, Socket.IO server, uploads, backend documentation |
| \<user-2> | \<user-2> | REGRAGUI-Achraf | TODO: PO / PM / Tech Lead?, Developer (frontend) | Frontend foundation and design, landing page, sign-up and sign-in, profile setup, My Profile, session handling, Privacy and Terms pages |
| \<user-3> | \<user-3> | abdel4756 | TODO: PO / PM / Tech Lead?, Developer (frontend integration) | Roommates discovery, roommate profiles, friend requests UI, messages page and socket client, notifications, admin dashboard and role management UI |
| \<user-4> | \<user-4> | — | TODO: PO / PM / Tech Lead?, Developer (AI) | AI recommendation service: dataset, model training and evaluation, hybrid ranking, personalization, FastAPI endpoint and its routing |
| \<user-5> | \<user-5> | rosuz | TODO: PO / PM / Tech Lead?, Developer (DevOps) | Docker Compose, Makefile, Caddy gateway, monitoring, alerting, status page, backups, admin seeding, repository and pull request management |

## Project Management

- **Work distribution:** the work was split by area: backend, frontend foundation,
  frontend integration, AI service, and DevOps/infrastructure. Each member owned one
  area (see the table above) and coordinated with the others on API contracts.
- **Meetings:** the team held weekly meetings on Discord to review progress, discuss
  blockers, assign upcoming tasks, and plan the next features. Short ad-hoc calls and
  follow-up discussions happened on Discord between those meetings.
- **Task tracking:** work was organized in Discord and tracked through GitHub branches
  and pull requests. Each feature or fix was developed on a dedicated branch and
  integrated through a pull request.
- **Branch and PR workflow:** the repository is hosted on GitHub (`rosuz/L9ADAR`).
  Features were developed on their own branches — for example `backend`, `roommates`,
  `ai_services`, `devops/monitoring`, `feat/caddy` — reviewed and discussed in pull
  requests, and merged into `dev`. `main` holds the stable version.
- **API contracts:** the backend contract is documented in `backend/ARCHITECTURE.md`
  and `backend/BACKEND_CURL_TESTS.md`, so frontend and backend could work in parallel.
- **Communication:** Discord was the main communication channel for daily coordination,
  questions, and quick decisions between meetings.

## Technical Stack

### Overview

```mermaid
flowchart LR
  Browser -->|HTTPS 443| Gateway[Caddy gateway]
  Gateway -->|/| Frontend[Frontend<br/>React build on nginx]
  Gateway -->|/api/*, /socket.io/*| Backend[Backend<br/>Express + Socket.IO]
  Gateway -->|/api/users/recommendations| AI[AI service<br/>FastAPI + scikit-learn]
  Gateway -->|/media/*| Media[(Uploaded photos)]
  Gateway -->|/grafana/*| Grafana
  AI -->|GET /api/users/me<br/>token check| Backend
  Backend --> DB[(PostgreSQL 16)]
  AI -->|read-only queries| DB
  Prometheus --> Backend
  Prometheus --> Exporter[postgres-exporter] --> DB
  Prometheus --> Alertmanager --> Discord
  Grafana --> Prometheus
  Status[Gatus status page] --> Backend & Frontend & AI
```

Docker networks isolate the services:
- `edge` holds only the gateway.
- `app` holds the gateway and the application services.
- `data` is an **internal** network with no internet access, for PostgreSQL and the
  services that query it.

| Layer | Technologies |
| --- | --- |
| Frontend | React 18.3, React Router 6.30, Vite 5.4, Tailwind CSS 4, socket.io-client 4.8, lucide-react |
| Backend | Node.js 24, Express 5.1, Socket.IO 4.8, Prisma 6.19, Zod 4 (validation), jsonwebtoken, bcryptjs, multer 2 (uploads), express-rate-limit, Prometheus client |
| AI service | Python 3.12, FastAPI 0.115, Pydantic 2, scikit-learn 1.6, NumPy, pandas, joblib, psycopg 3, httpx |
| Database | PostgreSQL 16 |
| Gateway | Caddy 2.10 (automatic HTTPS, reverse proxy, static media) |
| Monitoring | Prometheus 3.16, Grafana 13.3, Alertmanager 0.35, postgres-exporter 0.21, Gatus 5.38 |
| Deployment | Docker, Docker Compose, Make |

### Justification of the main choices

- **React and Express.** Both are mature, well-documented frameworks that the whole team
  could learn quickly. Using JavaScript on both sides let frontend and backend members
  review each other's code.
- **PostgreSQL.** The data is strongly relational (users, friendships, messages, saved
  profiles), so a relational database with foreign keys, unique constraints and cascading
  deletes fits naturally. It also supports native arrays (languages, housing photos).
- **Prisma.** A typed schema, versioned migrations applied automatically at backend
  startup, and safe parameterized queries.
- **Socket.IO.** WebSockets with automatic reconnection and per-user rooms, which makes
  private messages and presence simple and reliable.
- **FastAPI and scikit-learn.** Python is the standard ecosystem for machine learning.
  FastAPI gives a small, typed, fast service next to the Node backend. Authentication is
  not duplicated: FastAPI asks Express (`GET /api/users/me`) whether the token is valid.
- **Caddy.** A short configuration with automatic HTTPS, HTTP-to-HTTPS redirects and path
  routing to each service.
- **Prometheus and Grafana.** The standard open-source monitoring pair, with exporters,
  alert rules and provisioned dashboards stored as code.

## Database Schema

```mermaid
erDiagram
  User ||--o| LivingPreferences : "has"
  User ||--o{ Friendship : "requests (requester)"
  User ||--o{ Friendship : "receives (addressee)"
  User ||--o{ Message : "sends"
  User ||--o{ Message : "receives"
  User ||--o{ SavedRoommate : "saves (saver)"
  User ||--o{ SavedRoommate : "is saved (savedUser)"
  User ||--o{ RevokedToken : "logs out"

  User {
    uuid id PK
    string email UK
    string name UK
    string password "bcrypt hash"
    enum role "USER or ADMIN"
    string avatar
    string gender
    int age
    string city
    string neighborhood
    string profession
    string bio
    string_array languages
    boolean hasPlace
    string roomType
    int rent
    int currentResidents
    int availableSpots
    string housingDescription
    string_array housingPhoto "max 3"
    date availableFrom
    int budget
    date moveInDate
    datetime createdAt
    datetime updatedAt
  }
  LivingPreferences {
    uuid userId PK, FK
    string cleanliness
    string sociability
    string atmosphere
    string smoking
    string guests
    string pets
  }
  Friendship {
    uuid id PK
    uuid requesterId FK
    uuid addresseeId FK
    enum status "PENDING or ACCEPTED"
    datetime createdAt
  }
  Message {
    uuid id PK
    uuid senderId FK
    uuid receiverId FK
    string content
    boolean read
    datetime createdAt
  }
  SavedRoommate {
    uuid id PK
    uuid saverId FK
    uuid savedUserId FK
    datetime createdAt
  }
  RevokedToken {
    uuid id PK
    string tokenHash UK
    uuid userId FK
    datetime expiresAt
  }
```

| Table | Purpose | Key constraints |
| --- | --- | --- |
| `User` | account, profile and housing details | unique `email` and `name`; `role` enum `USER` / `ADMIN` |
| `LivingPreferences` | the six living-habit answers (one row per user) | primary key is `userId` (one-to-one) |
| `Friendship` | friend requests and friendships | unique `(requesterId, addresseeId)`; `status` enum `PENDING` / `ACCEPTED` |
| `Message` | private chat messages | `read` flag for unread counters |
| `SavedRoommate` | profiles a user bookmarked | unique `(saverId, savedUserId)` |
| `RevokedToken` | SHA-256 hashes of logged-out JWTs | unique `tokenHash`, index on `expiresAt` |

Every relation to `User` uses `ON DELETE CASCADE`: deleting an account removes its
preferences, friendships, messages, saved profiles and revoked tokens. The backend also
deletes the user's uploaded photos. Migrations live in `backend/prisma/migrations` and
are applied automatically when the backend starts.

## Features List

| Feature | Description | Team member(s) |
| --- | --- | --- |
| Sign up, log in, log out | Email and password with Zod validation, bcrypt hashing, JWT sessions. Logout revokes the token for the API and for sockets. Login is limited to 10 failed attempts per 15 minutes per IP. | \<user-1> (backend), \<user-2> (frontend) |
| Profile setup (onboarding) | Step-by-step form: personal information, housing (or budget and move-in date), six living preferences. Validated in the browser and on the server. | \<user-2> (frontend), \<user-1> (backend) |
| My Profile | Edit every field, upload an avatar (an icon is shown when there is none), manage up to 3 housing photos, see roommate requests. | \<user-2>, \<user-1> |
| Roommate discovery | Discover / Friends / Saved tabs, AI-ranked cards with a match percentage, city and budget filters, save profiles. | \<user-3> (frontend), \<user-4> (AI), \<user-1> (saved API) |
| Roommate profile page | Full public profile with housing gallery, friend actions and a direct "message" button. | \<user-3> |
| Friends | Send, accept and remove requests. Pending requests stay visible as "Pending". Friends list. | \<user-1> (API), \<user-3> (UI) |
| Real-time chat and presence | Socket.IO private messages between accepted friends only, read status and unread counters, online/offline status. | \<user-1> (server), \<user-3> (client) |
| In-app notifications | New messages and accepted friend requests appear in the header. | \<user-3> |
| AI recommendations | Hybrid ML ranking personalized from each user's actions (see Modules). | \<user-4> |
| Administration and roles | The first admin is seeded from `.env`. Admins get a separate workspace: list users (with emails and sign-up dates), view and edit any profile, delete accounts, and change a user's role between `USER` and `ADMIN`. The backend enforces every rule, including safeguards: an admin cannot delete or demote themself, and the last admin cannot be removed. | \<user-3>, \<user-2> (frontend), \<user-1> (backend rules), \<user-5> (seeding) |
| Privacy Policy and Terms of Service | Project-specific pages at `/privacy` and `/terms`, linked in every footer. | \<user-2> |
| Landing page and responsive design | Public landing page. Layout adapts from phones to desktops (Tailwind). | \<user-2>, \<user-3> |
| HTTPS gateway | Caddy routes every request over HTTPS and serves uploaded photos read-only. | \<user-5>, \<user-4> (recommendations route) |
| Monitoring and alerting | Metrics, dashboards, alert rules and Discord notifications. | \<user-5> |
| Status page, backups and restore | Health checks, Gatus status page, daily backups with retention, one-command restore (`restor.sh`). | \<user-5> |

## Modules

| # | Module | Type | Points | Member(s) |
| --- | --- | --- | ---: | --- |
| 1 | Use a framework for both the frontend and backend | Major | 2 | \<user-1>, \<user-2>, \<user-3> |
| 2 | Implement real-time features using WebSockets | Major | 2 | \<user-1>, \<user-3> |
| 3 | Allow users to interact with other users | Major | 2 | \<user-1>, \<user-2>, \<user-3> |
| 4 | Standard user management and authentication | Major | 2 | \<user-1>, \<user-2> |
| 5 | Recommendation system using machine learning | Major | 2 | \<user-4> |
| 6 | Monitoring system with Prometheus and Grafana | Major | 2 | \<user-5> |
| 7 | Advanced permissions system | Major | 2 | \<user-1>, \<user-2>, \<user-3>, \<user-5> |
| 8 | Use an ORM for the database | Minor | 1 | \<user-1>, \<user-5> |
| 9 | Health check and status page system with automated backups and disaster recovery | Minor | 1 | \<user-5> |
| | **Total** | 7 Major + 2 Minor | **16** | |

The subject requires 14 points: the two extra points are a margin, within the 5-point
bonus limit.

### 1. Frameworks for frontend and backend (Major, 2 pts)

- **Why:** a structured architecture on both sides instead of hand-written routing and
  rendering.
- **How:** the frontend is a **React 18** application built with Vite, with React Router
  for pages and protected routes (separate admin and member route trees). The backend is
  an **Express 5** application with routers, middlewares (authentication, uploads, error
  handling, rate limiting) and controllers.

### 2. Real-time features with WebSockets (Major, 2 pts)

- **Why:** chat and presence must update instantly for every connected user.
- **How:** Socket.IO runs on the backend behind the gateway (`/socket.io/*`).
  - The handshake requires a valid, non-revoked JWT, and logging out disconnects that
    session's sockets.
  - Each user joins a private room, so messages go only to their recipient, with a
    `message_sent` acknowledgement for the sender.
  - `online_users` and `user_status` events broadcast presence. Disconnections are
    tracked per socket, so a user with several tabs stays online until the last one
    closes.
  - On the client, a single shared connection is created in `App.jsx`.

### 3. User interaction (Major, 2 pts)

- **Why:** the purpose of L9aDar is for future roommates to get to know each other.
- **How:**
  - **Chat:** send and receive private messages, conversation list, history, unread
    counts. Only accepted friends can message each other, both in the REST API and on
    the socket.
  - **Profile system:** a public page for every member.
  - **Friends system:** send, accept and remove requests, and a friends list.

### 4. Standard user management and authentication (Major, 2 pts)

- **Why:** members must control their profile and see who is available.
- **How:**
  - Users update their profile (Zod-validated on the server, validated in forms on the
    client).
  - Users upload an avatar. The backend accepts JPEG, PNG, WebP or GIF up to 5 MB and
    picks the file extension from the MIME type. A default icon is shown when there is
    no avatar.
  - Users add friends and see their online status.
  - Every user has a profile page.

### 5. Recommendation system using machine learning (Major, 2 pts)

- **Why:** compatibility between roommates depends on many habits at once. A learned model
  ranks candidates better than a single filter.
- **How:** the FastAPI service `ai-service/` serves `GET /api/users/recommendations`.
  1. **Candidates:** members of the same city (or the `?city=` filter) who completed
     their preferences. The user themself and accepted friends are excluded. Pending
     requests stay visible.
  2. **Features:** seven pairwise differences: cleanliness, sociability, atmosphere,
     smoking, guests, pets (with an incompatibility matrix) and budget/rent.
  3. **Content-based score:** a weighted Manhattan distance turned into a compatibility
     score.
  4. **ML score:** a **logistic regression** (scikit-learn), trained on a synthetic
     dataset with probabilistic labels, a group-based train/validation split and
     ranking metrics (precision@k, recall@k, NDCG). The trained model is stored with
     joblib in `ai-service/models/`.
  5. **Hybrid ranking:** `score = (1 − β) · compatibility + β · ML`, where `β = 0.5` was
     selected on the validation set.
  6. **Personalization and cold start:** saves (weight 3) and friend requests or accepts
     (weight 5) build a behavior vector. It is blended with the declared preferences with
     `α = n / (n + 5) × 0.7`, so new users rely on what they declared and active users on
     what they actually do.
  7. **Security:** the endpoint never trusts a user id from the client. It forwards the
     `Authorization` header to Express `GET /api/users/me` and uses the returned id. The
     AI service is not exposed directly. Only this route is published through the gateway.

### 6. Monitoring system with Prometheus and Grafana (Major, 2 pts)

- **Why:** to see the health and load of the platform and be warned before users notice
  problems.
- **How:** see `infrastructure/monitoring/`.
  - **Metrics:** the backend exposes `http_requests_total`,
    `http_request_duration_seconds`, `active_websockets` and `login_attempts_total`.
    `postgres-exporter` adds database metrics.
  - **Alert rules:** `ServiceDown`, `HighErrorRate`, `HighLatencyP95` and
    `PostgresConnectionsHigh`. Alertmanager sends them to Discord.
  - **Dashboards:** three provisioned Grafana dashboards, *L9aDar Node.js API*,
    *L9aDar Database* and *L9aDar Business*.
  - **Secure access:** Grafana is served only through the HTTPS gateway under
    `/grafana/`, with an admin password, secure cookies, and sign-up and anonymous access
    disabled. Prometheus has no published port. The gateway serves its read-only web UI
    under `/prometheus/` so that the source links in alerts open in the browser. Its
    admin and lifecycle APIs stay disabled. Alertmanager and the exporter are reachable
    only inside Docker networks.

### 7. Advanced permissions system (Major, 2 pts)

- **Why:** the platform needs people who can moderate accounts without giving every
  member that power.
- **How:**
  - **CRUD on users:** admins list users (with emails and sign-up dates that members
    do not see), view and edit any profile, and delete accounts. Accounts are created by
    sign-up, or by an admin through `POST /api/users`.
  - **Roles management:** two roles, `USER` and `ADMIN`, stored in the database. The first
    admin is created from `.env` at startup. Admins promote or demote users from a select
    on the admin page (`PATCH /api/users/:id/role`). A visitor without an account acts as
    a guest who can only see the public pages.
  - **Different views and actions:** admins get their own route tree and workspace.
    Members who open `/admin` are sent back to the app. On the server, the role is read
    from the database on every request, so a role change applies at once. Admin-only
    routes use an `authorize('ADMIN')` middleware. Edits and deletes are allowed only to
    the owner or an admin.
  - **Safeguards:** an admin cannot delete their own account or change their own role,
    and the last admin can be neither deleted nor demoted.

### 8. ORM (Minor, 1 pt)

- **Why:** safe queries and a versioned schema.
- **How:** **Prisma 6**. `backend/prisma/schema.prisma` defines the models, relations and
  constraints. Migrations are versioned in Git and applied at startup with
  `prisma migrate deploy`.

### 9. Health check, status page, automated backups and disaster recovery (Minor, 1 pt)

- **Why:** the team must know when a service is down and be able to recover data.
- **How:**
  - **Health checks:** Docker health checks on PostgreSQL, backend (`/api/health/ready`
    checks the database), AI service (`/health`, which also reports whether the model is
    loaded), frontend and gateway. Services start only when their dependencies are healthy.
  - **Status page:** Gatus at `http://127.0.0.1:3003` checks every service every 30
    seconds and keeps the history.
  - **Backups:** automated daily backups (cron, 03:00) of the database and the uploaded
    photos, with 7-day retention.
  - **Recovery:** `restor.sh` restores a chosen backup in one command. It stops the
    backend, restores the database with `pg_restore`, replaces the uploaded photos and
    starts the backend again. The steps are in *Backups and disaster recovery* above. A
    restore drill into a scratch database is described in `backend/ARCHITECTURE.md`
    §38.2.


## Individual Contributions

### \<user-1> — Backend

- Designed the Prisma schema and migrations: users, housing fields, preferences,
  friendships, messages, saved profiles, revoked tokens.
- Built the Express API:
  - authentication (JWT, bcrypt, token revocation, login throttling);
  - users and profiles, housing details and up to three housing photos;
  - friends (including outgoing pending requests);
  - saved profiles;
  - messages.
- Implemented the Socket.IO server: authenticated handshake, private rooms, presence,
  messaging limited to accepted friends.
- Hardened uploads (MIME-based file extensions) and removed users' photos when an account
  is deleted.
- Built the admin rules: role changes and account creation for admins only, and
  safeguards so an admin cannot delete or demote themself and the last admin stays.
- Wrote the backend documentation (`backend/ARCHITECTURE.md`, API contract, curl test
  guide).
- **Challenges:**
  - Keeping the API contract in step with the frontend while both evolved in parallel.
    This was solved by documenting every response shape before the frontend used it.

### \<user-2> — Frontend foundation

- Set up the React/Vite/Tailwind application and its design (`frontend/DESIGN.md`) and
  built the shared components.
- Built:
  - the landing page;
  - sign-up and sign-in connected to the backend;
  - session handling (`useAuth`);
  - housing onboarding and profile setup;
  - My Profile (housing fields, up to three photos, roommate requests).
- Built the admin workspace layout and the Privacy Policy and Terms of Service pages.
- **Challenges:**
  - Making browser validation match the backend rules, so users see errors before
    submitting.
  - Managing several housing photos (preview, limit of three, replacement).

### \<user-3> — Frontend integration

- Built the roommates page: tabs, dynamic counters, filters, cards with match percentage,
  saved profiles.
- Connected the city filter to the AI recommendations API.
- Built the roommate profile page and its housing gallery.
- Built friend requests with dynamic buttons and pending state.
- Built the messages page and the in-app notifications.
- Built the admin dashboard: user list, view, edit, delete and role changes.
- Reorganized the frontend folders.
- **Challenges:**
  - Avoiding duplicate socket connections and missed events. This was solved by creating
    a single shared Socket.IO connection in `App.jsx`.

### \<user-4> — AI service

- Built the recommendation service end to end:
  - synthetic dataset generator with probabilistic labels;
  - preprocessing and the seven pair features;
  - logistic regression training and joblib model storage;
  - evaluation (precision, recall, NDCG, Manhattan vs. logistic regression);
  - hybrid scoring with a tuned β;
  - behavior-based personalization and cold-start handling.
- Exposed the recommendations through FastAPI, with authentication delegated to the
  backend. Routed them through the Caddy gateway and the Vite development proxy, then
  removed the old Express proxy.
- **Challenges:**
  - **No real interaction data at the start:** solved with a synthetic dataset and a
    group-based split that keeps each user's pairs in a single split, to avoid leakage.
  - **New users without history:** solved by letting α grow with the number of
    positive interactions (cold start).
  - **Authenticating without duplicating the JWT logic:** FastAPI calls the backend's
    `/api/users/me`.
  - **FastAPI redirect on a trailing slash:** the gateway now normalizes
    `/api/users/recommendations/`.

### \<user-5> — DevOps and infrastructure

- Wrote the production and development Docker Compose stacks (hot reload in development)
  with isolated `edge`, `app` and internal `data` networks, and the `Makefile`.
- Built the HTTPS gateway, first with nginx, then simplified to Caddy with automatic
  HTTPS.
- Added Prometheus metrics to the backend, `postgres-exporter`, alert rules, Alertmanager
  to Discord and the provisioned Grafana dashboards. Served the Prometheus UI under
  `/prometheus/` so that alert links open from the browser.
- Added the Gatus status page, the backup script with retention and cron installation,
  the restore script (`restor.sh`) and admin account seeding.
- Cleaned dependencies (removed pgvector and unused packages), managed the repository and
  merged the pull requests.
- **Challenges:**
  - Making the monitoring stack work on both Linux and macOS.
  - Keeping the database on a network with no internet access while the services that
    need it can still reach it.

## API Overview

All routes are under `https://localhost`. Every route except signup, login and health
needs an `Authorization: Bearer <token>` header.

| Method | Route | Description |
| --- | --- | --- |
| POST | `/api/auth/signup` | create an account |
| POST | `/api/auth/login` | log in (rate limited) |
| POST | `/api/auth/logout` | revoke the current token |
| GET / PATCH | `/api/users/me` | read or update my profile |
| POST | `/api/users/me/avatar` | upload my avatar |
| POST | `/api/users/me/housing-photo` | upload up to 3 housing photos |
| GET | `/api/users` | list users (admins also get emails and sign-up dates) |
| POST | `/api/users` | create a user with a role (admin only) |
| GET / PATCH / DELETE | `/api/users/:id` | read a user; update or delete (owner or admin only) |
| PATCH | `/api/users/:id/role` | change a user's role (admin only, not their own) |
| GET | `/api/users/saved` | my saved profiles |
| POST / DELETE | `/api/users/:id/save` | save or unsave a profile |
| GET | `/api/users/recommendations?city=` | AI-ranked roommates (FastAPI) |
| GET | `/api/friends` | my friends |
| GET | `/api/friends/requests`, `/api/friends/requests/sent` | received and sent pending requests |
| POST | `/api/friends/request/:userId` | send a friend request |
| PATCH | `/api/friends/accept/:userId` | accept a request |
| DELETE | `/api/friends/:userId` | remove a friend or a request |
| GET | `/api/messages/conversations` | my conversations with unread counts |
| GET | `/api/messages/:userId` | history with a friend (marks it read) |
| GET | `/api/health/live`, `/api/health/ready` | backend health |

Socket.IO events: `send_message`, `receive_message`, `message_sent`, `online_users`,
`user_status`.

## Security

- HTTPS for every browser connection, with HTTP redirected to HTTPS.
- Secrets live only in `.env`, which Git ignores. `.env.example` documents them.
- Passwords are hashed with bcrypt and never returned by the API.
- Logged-out JWTs are stored as hashes and refused everywhere (API, sockets, AI service).
- Login is rate limited per client IP.
- All inputs are validated on the server with Zod (FastAPI/Pydantic in the AI service)
  and in the frontend forms.
- Uploads are checked by MIME type and size, stored under generated names, and served
  read-only by the gateway.
- Only ports 80 and 443 are published. The database sits on an internal network.

## Known Limitations

- The HTTPS certificate is issued by Caddy's local authority, so browsers show a warning
  the first time.
- There are two roles, `USER` and `ADMIN`. The admin page has no form to create accounts:
  admins create them through `POST /api/users`, and members sign up themselves.
- On macOS, scheduling the daily backup needs Full Disk Access for the terminal (see
  *Backups and disaster recovery*).
- Restoring is manual (`restor.sh`) and replaces all current data with the chosen backup.
- The Prometheus UI under `/prometheus/` has no login of its own. Anyone who can reach the
  gateway can read the metrics, but cannot change anything.
- The recommendation model is trained on synthetic data. It becomes personal through
  each user's saves and friend requests.

## Resources

### Documentation

- React: <https://react.dev> — React Router: <https://reactrouter.com> — Vite: <https://vite.dev>
- Tailwind CSS: <https://tailwindcss.com/docs>
- Express: <https://expressjs.com> — Socket.IO: <https://socket.io/docs/v4/>
- Prisma: <https://www.prisma.io/docs> — PostgreSQL: <https://www.postgresql.org/docs/16/>
- Zod: <https://zod.dev> — JSON Web Tokens: <https://datatracker.ietf.org/doc/html/rfc7519>
- FastAPI: <https://fastapi.tiangolo.com> — scikit-learn: <https://scikit-learn.org/stable/>
- *Evaluating recommender systems*, NDCG: <https://en.wikipedia.org/wiki/Discounted_cumulative_gain>
- Caddy: <https://caddyserver.com/docs/> — Docker Compose: <https://docs.docker.com/compose/>
- Prometheus: <https://prometheus.io/docs/> — Grafana: <https://grafana.com/docs/grafana/latest/>
- Gatus: <https://github.com/TwiN/gatus>
- OWASP Cheat Sheet Series (authentication, file upload): <https://cheatsheetseries.owasp.org>
- CNDP, Moroccan data protection authority: <https://www.cndp.ma>

### Use of AI

The team used AI assistants (including Claude) for two kinds of tasks:

- **Writing documentation:** drafting and structuring documents such as infrastructure layouts
  to fully understand the in and out of the project and the technical notes.
- **Finding bugs:** reviewing code, explaining errors.
