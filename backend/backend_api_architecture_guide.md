# L9aDar Backend — API Integration & Architecture Guide

## Part 1: Frontend API Integration Guide

### Base Configuration & Authentication
* **REST Base URL:** `/api` (via your reverse proxy, e.g., `http://localhost:8080/api`)
* **Media / Avatars:** Served directly from `/media/<filename>` (default fallback: `/media/default-avatar.png`).
* **Authenticated Header:** For every protected route, attach:
  ```http
  Authorization: Bearer <token>
  Content-Type: application/json
  ```
* **Error Format:** Errors return JSON `{ "error": "Message", "details"?: [...] }` with standard HTTP status codes (`400` validation, `401` unauthenticated, `403` forbidden/role blocked, `404` not found, `409` duplicate conflict).

---

### 1. Auth & Google OAuth (`/api/auth`)

| Method | Endpoint | Auth | Request Body / Query | Response |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/signup` | Public | `{ "email": "...", "name": "...", "password": "..." }` *(min 8 chars, defaults to `USER` role)* | `201` `{ "user": {...}, "token": "<jwt>" }` |
| `POST` | `/api/auth/login` | Public | `{ "email": "...", "password": "..." }` | `200` `{ "user": {...}, "token": "<jwt>" }` |
| `GET` | `/api/auth/google` | Public | Browser redirect (`window.location.href = '/api/auth/google'`) | Redirects to Google consent screen, then returns to frontend `/auth/callback?token=<jwt>` |

---

### 2. Users, Profiles, Avatars & Roles (`/api/users`)

| Method | Endpoint | Auth / Role | Request Body / Format | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/users/me` | `USER`, `ADMIN` | — | `200` Current user object + `listings[]` + `online: boolean` |
| `PATCH` | `/api/users/me` | `USER`, `ADMIN` | `{ "name"?: "...", "email"?: "...", "password"?: "..." }` | `200` Updated user object |
| `POST` | `/api/users/me/avatar` | `USER`, `ADMIN` | `multipart/form-data` with field name **`avatar`** (`jpeg`, `png`, `webp`, `gif`, max 5 MB) | `200` Updated user object with new `avatar` URL |
| `GET` | `/api/users` | `USER`, `ADMIN` | — | `200` Array of users, each with `online: boolean` |
| `GET` | `/api/users/:id` | `USER`, `ADMIN` | `:id` = User UUID | `200` User profile + `listings[]` + `online: boolean` |
| `PATCH` | `/api/users/:id` | Owner or `ADMIN` | `{ "name"?: "...", "email"?: "...", "password"?: "..." }` | `200` Updated user object |
| `DELETE` | `/api/users/:id` | Owner or `ADMIN` | `:id` = User UUID | `204` Empty body |
| `POST` | `/api/users` | `ADMIN` only | `{ "email", "name", "password", "role"?: "USER" \| "ADMIN" }` | `201` Created user object |
| `PATCH` | `/api/users/:id/role` | `ADMIN` only | `{ "role": "USER" \| "ADMIN" }` | `200` Updated user object |

---

### 3. Housing Listings (`/api/listings`)

| Method | Endpoint | Auth / Role | Request Body / Query | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/listings` | Public | Optional query: `?city=Rabat&minPrice=1000&maxPrice=4000` | `200` Array of listings with nested `owner: { id, name, avatar }` |
| `GET` | `/api/listings/me` | `USER`, `ADMIN` | — | `200` Array of the logged-in user's own listings |
| `GET` | `/api/listings/:id` | Public | `:id` = Listing UUID | `200` Single listing with `owner` |
| `POST` | `/api/listings` | `USER`, `ADMIN` | `{ "title", "description"?, "price": 2500, "city", "address", "available"?: true }` | `201` Created listing |
| `PATCH` | `/api/listings/:id` | Owner or `ADMIN` | Any subset of `{ "title", "description", "price", "city", "address", "available" }` | `200` Updated listing |
| `DELETE` | `/api/listings/:id` | Owner or `ADMIN` | `:id` = Listing UUID | `204` Empty body |

---

### 4. Friends System (`/api/friends`)
*(All routes require an authenticated `USER` or `ADMIN`.)*

| Method | Endpoint | Action | Response |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/friends` | List all accepted friends | `200` Array of `{ friendshipId, id, name, avatar, role, online }` |
| `GET` | `/api/friends/requests` | List incoming `PENDING` friend requests | `200` Array of request objects with nested `requester` |
| `POST` | `/api/friends/request/:userId` | Send a friend request to `:userId` | `201` Created `PENDING` friendship |
| `PATCH` | `/api/friends/accept/:userId` | Accept a pending request sent by `:userId` | `200` Updated `ACCEPTED` friendship |
| `DELETE` | `/api/friends/:userId` | Remove an existing friend or cancel/decline a request | `204` Empty body |

---

### 5. Chat History & Conversations (`/api/messages`)
*(All routes require an authenticated `USER` or `ADMIN`.)*

| Method | Endpoint | Action | Response |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/messages/conversations` | Fetch inbox threads (one entry per chat partner) | `200` Array of `{ user: { id, name, avatar, online }, lastMessage, unreadCount }` |
| `GET` | `/api/messages/:userId` | Load full chat history with `:userId` and mark their messages as `read: true` | `200` Chronological array of message objects (including `sender` and optional `listing`) |

---

### 6. Real-Time WebSockets (`Socket.io`)

**Connecting from the Frontend:**
```javascript
import { io } from 'socket.io-client';

const socket = io('/', {
  auth: { token: localStorage.getItem('token') },
});
```

| Direction | Event Name | Payload Shape | Purpose |
| :--- | :--- | :--- | :--- |
| **Client $\rightarrow$ Server** | `send_message` | `{ receiverId: string, content: string, listingId?: string }` *(optional ack callback)* | Saves message in PostgreSQL and delivers it live to `receiverId` |
| **Client $\rightarrow$ Server** | `typing` | `{ receiverId: string }` | Notifies the recipient that you are typing |
| **Client $\rightarrow$ Server** | `stop_typing` | `{ receiverId: string }` | Clears the typing indicator for the recipient |
| **Server $\rightarrow$ Client** | `online_users` | `string[]` *(array of online user UUIDs)* | Sent once right after connection to hydrate online dots |
| **Server $\rightarrow$ Client** | `user_status` | `{ userId: string, online: boolean }` | Broadcast whenever any user comes online or closes their last tab |
| **Server $\rightarrow$ Client** | `receive_message` | `Message` object (`id`, `content`, `senderId`, `receiverId`, `listingId`, `sender`, `listing`, `createdAt`) | Real-time incoming chat message |
| **Server $\rightarrow$ Client** | `message_sent` | `Message` object | Confirms your outgoing message was saved |
| **Server $\rightarrow$ Client** | `typing` / `stop_typing` | `{ senderId: string }` | Updates live typing UI in the active chat window |
| **Server $\rightarrow$ Client** | `friend_request` | `Friendship` object with `requester` | Live alert when someone sends you a friend request |
| **Server $\rightarrow$ Client** | `friend_accepted` | `Friendship` object | Live alert when your friend request is accepted |

---

## Part 2: Flow of Your Backend Till Now

Your backend runs as a single Node.js process hosting both **Express 5** (REST HTTP) and **Socket.io** (WebSockets) on port `3000`, backed by **Prisma ORM** and **PostgreSQL**:

```text
                        ┌───────────────────────────────────────┐
                        │           Client / Frontend           │
                        └───────────┬───────────────┬───────────┘
                                    │ HTTP REST     │ WebSocket
                                    ▼               ▼
┌───────────────────────────────────────────────────────────────────────────────┐
│  src/server.js (Node http.Server on 0.0.0.0:3000 + SIGTERM/SIGINT shutdown)   │
│  ┌──────────────────────────────────┐   ┌──────────────────────────────────┐  │
│  │ src/app.js (Express 5)           │   │ src/sockets/index.js (Socket.io) │  │
│  │ 1. cors() + express.json(100kb)  │   │ 1. io.use() verifies JWT token   │  │
│  │ 2. /media static + SVG fallback  │   │ 2. Joins personal room(userId)   │  │
│  │ 3. /api/auth, /users, /listings, │   │ 3. onlineUsers Map<id, Set<sid>> │  │
│  │    /friends, /messages routers   │   │ 4. send_message / typing events  │  │
│  │ 4. 404 & Multer/Global Errors    │   │                                  │  │
│  └────────────────┬─────────────────┘   └────────────────┬─────────────────┘  │
└───────────────────┼──────────────────────────────────────┼────────────────────┘
                    │                                      │
                    ▼                                      ▼
        ┌───────────────────────────────────────────────────────┐
        │   Middlewares & Zod Validations                       │
        │   • authenticate: verifies JWT + fetches live role    │
        │   • authorize('USER', 'ADMIN'): enforces 2-role RBAC  │
        │   • Zod .safeParse(): validates body/params/query     │
        └───────────────────────────┬───────────────────────────┘
                                    │
                                    ▼
        ┌───────────────────────────────────────────────────────┐
        │   src/prisma.js (Singleton PrismaClient Pool)         │
        │   Models: User ──┬── Listing                          │
        │                  ├── Friendship (Requester/Addressee) │
        │                  └── Message (Sender/Receiver/Listing)│
        └───────────────────────────┬───────────────────────────┘
                                    │
                                    ▼
                        ┌───────────────────────┐
                        │   PostgreSQL Database │
                        └───────────────────────┘
```

### Step-by-Step Runtime Walkthrough
1. **Container & Database Boot:** When `docker compose up` starts the backend, `npx prisma migrate deploy` executes your SQL files in `prisma/migrations/` against PostgreSQL, and `src/server.js` creates one HTTP server shared by Express (`createApp()`) and Socket.io (`initSocket(server)`).
2. **Authentication & Live Role Lookup:**
   * Users register or log in via `/api/auth/signup`, `/api/auth/login`, or `/api/auth/google` and receive a 7-day JWT signed with `JWT_SECRET`.
   * On protected HTTP requests, `authenticate` verifies the JWT and queries `prisma.user` for the user's current `role` so promotions or demotions take effect immediately without waiting for token expiry.
3. **Simplified 2-Role Access Control (`USER` & `ADMIN`):**
   * `USER` *(default on signup)*: Can manage their own profile and avatar, create/edit/delete their own listings, manage friends, and chat in real time.
   * `ADMIN`: Has all `USER` permissions plus full platform administration—creating users (`POST /api/users`), editing or deleting any user or listing, and promoting/demoting user roles (`PATCH /api/users/:id/role`).
4. **Shared Presence & Cross-Channel Notifications:**
   * `src/sockets/index.js` tracks active browser tabs in `onlineUsers` (`Map<userId, Set<socketId>>`) and exports `isUserOnline()` and `getIO()`.
   * HTTP controllers import those two helpers so `GET /api/users` and `GET /api/friends` include live `online: true/false` flags, and `friend.controller.js` pushes instant `friend_request` and `friend_accepted` events over Socket.io when REST friend endpoints are called.

---

## Part 3: Points You Have Worked On

Counting **only** the modules implemented in your current codebase (Major = **2 pts**, Minor = **1 pt**):

| Rubric Module | Type | Points |
| :--- | :--- | :---: |
| **IV.1 Web** — Real-time features using WebSockets (`Socket.io` live chat & presence) | Major | **2** |
| **IV.1 Web** — User interaction (chat, profile system, friends system) | Major | **2** |
| **IV.3 User Management** — Standard user management & auth (profile update, avatar + default fallback, friends + online status) | Major | **2** |
| **IV.3 User Management** — Advanced permissions system (User CRUD + `ADMIN` and `USER` roles) *(requires matching role-gated views on frontend)* | Major | **2** |
| **IV.1 Web** — Use an ORM for the database (`Prisma`) | Minor | **1** |
| **IV.3 User Management** — Remote authentication with OAuth 2.0 (`Google`) | Minor | **1** |
| **IV.1 Web** — Backend framework (`Express`) *(1 pt Minor on its own, or 2 pts Major once paired with your frontend framework)* | Minor / Major | **1 – 2** |

* **Total currently in this push:** **11 points** (or **12 points** when counted with your frontend framework).
* *(Adding back the **Public API** Major module you already built earlier brings your share to **13–14 points**, plus your teammate's **2 points** for notifications and favorite-list.)*