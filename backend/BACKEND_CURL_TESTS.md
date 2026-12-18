# L9aDar Backend `curl` Test Guide

This guide tests the backend HTTP API described by:

- `src/app.js`
- `src/routes/`
- `src/controllers/`
- `src/middlewares/`
- `src/validations/`
- `prisma/schema.prisma`

It does not cover realtime Socket.IO events because `curl` is an HTTP client. Socket.IO
tests require a Socket.IO client.

All commands assume the backend is available at:

```bash
export BASE_URL="http://localhost:3000"
```

For the development port, use:

```bash
export BASE_URL="http://localhost:3001"
```

---

## 1. Before testing

The database migration must be applied before testing the new housing fields:

```bash
cd backend
npx prisma migrate status
npx prisma migrate deploy
```

The commands below are read-only or create test data. Use a development database, not a
production database.

Create reusable shell variables after signup/login:

```bash
export TOKEN="<jwt>"
export USER_ID="<user-uuid>"
export OTHER_USER_ID="<another-user-uuid>"
export LISTING_ID="<listing-uuid>"
```

Use the authorization header for protected requests:

```bash
export AUTH_HEADER="Authorization: Bearer $TOKEN"
```

---

## 2. Health and media

### Process health

Expected: `200`

```bash
curl -i "$BASE_URL/api/health/live"
```

Expected response:

```json
{"status":"ok"}
```

### Database readiness

Expected: `200` when PostgreSQL is reachable, otherwise `503`.

```bash
curl -i "$BASE_URL/api/health/ready"
```

Expected ready response:

```json
{"status":"ready"}
```

### Default avatar

Expected: image bytes or the generated fallback SVG.

```bash
curl -i "$BASE_URL/media/default-avatar.png"
```

### Missing media file

Expected: `404`.

```bash
curl -i "$BASE_URL/media/does-not-exist.png"
```

---

## 3. Authentication

### Signup

Expected: `201`.

```bash
curl -i \
  -X POST "$BASE_URL/api/auth/signup" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice@example.com",
    "name": "alice",
    "password": "password123"
  }'
```

The response contains a JWT. Store it:

```bash
export TOKEN="<token-from-response>"
export AUTH_HEADER="Authorization: Bearer $TOKEN"
```

### Invalid signup

Expected: `400`.

```bash
curl -i \
  -X POST "$BASE_URL/api/auth/signup" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "not-an-email",
    "name": "a",
    "password": "short"
  }'
```

### Duplicate signup

Expected: `409`.

```bash
curl -i \
  -X POST "$BASE_URL/api/auth/signup" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice@example.com",
    "name": "alice",
    "password": "password123"
  }'
```

### Login

Expected: `200`.

```bash
curl -i \
  -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice@example.com",
    "password": "password123"
  }'
```

### Invalid login

Expected: `401`.

```bash
curl -i \
  -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "alice@example.com",
    "password": "wrong-password"
  }'
```

### Missing authentication

Expected: `401`.

```bash
curl -i "$BASE_URL/api/users/me"
```

### Invalid authentication

Expected: `401`.

```bash
curl -i \
  -H "Authorization: Bearer invalid-token" \
  "$BASE_URL/api/users/me"
```

### Start Google OAuth

Expected: `302` when configured, or `503` when Google OAuth is not configured.

```bash
curl -i "$BASE_URL/api/auth/google"
```

### Google callback without a code

Expected: `400`.

```bash
curl -i "$BASE_URL/api/auth/google/callback"
```

### Logout

Expected: `204`.

```bash
curl -i \
  -X POST "$BASE_URL/api/auth/logout" \
  -H "$AUTH_HEADER"
```

After logout, the same token should return `401`:

```bash
curl -i \
  -H "$AUTH_HEADER" \
  "$BASE_URL/api/users/me"
```

Use a newly issued token for the remaining tests.

---

## 4. User profiles

### Get current profile

Expected: `200`.

```bash
curl -i \
  -H "$AUTH_HEADER" \
  "$BASE_URL/api/users/me"
```

The response includes:

- profile fields;
- `hasPlace`;
- `neighborhood`;
- `currentResidents`;
- `availableSpots`;
- `preferences`;
- own listings;
- online state.

### List public users

Expected: `200`.

```bash
curl -i \
  -H "$AUTH_HEADER" \
  "$BASE_URL/api/users"
```

### Get one public profile

Expected: `200` for an existing UUID.

```bash
curl -i \
  -H "$AUTH_HEADER" \
  "$BASE_URL/api/users/$OTHER_USER_ID"
```

Invalid UUID test, expected `400`:

```bash
curl -i \
  -H "$AUTH_HEADER" \
  "$BASE_URL/api/users/not-a-uuid"
```

### Update profile while looking for a place

Expected: `200`.

```bash
curl -i \
  -X PATCH "$BASE_URL/api/users/me" \
  -H "$AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{
    "city": "Rabat",
    "profession": "Student",
    "hasPlace": false,
    "budget": 3000,
    "minBudget": 2000,
    "moveInDate": "2027-01-01"
  }'
```

### Update profile with a place to offer

Expected: `200`.

```bash
curl -i \
  -X PATCH "$BASE_URL/api/users/me" \
  -H "$AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{
    "city": "Rabat",
    "profession": "Student",
    "hasPlace": true,
    "neighborhood": "Agdal",
    "currentResidents": 2,
    "availableSpots": 1
  }'
```

### Update all living preferences

Expected: `200`.

```bash
curl -i \
  -X PATCH "$BASE_URL/api/users/me" \
  -H "$AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{
    "preferences": {
      "cleanliness": "Very tidy",
      "sociability": "I enjoy a mix of both",
      "atmosphere": "Quiet during the week",
      "smoking": "Smoke-free home",
      "guests": "Rarely have guests",
      "pets": "Open to pets"
    }
  }'
```

### Invalid city

Expected: `400`.

```bash
curl -i \
  -X PATCH "$BASE_URL/api/users/me" \
  -H "$AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{"city":"Unknown City"}'
```

### Invalid occupation

Expected: `400`.

```bash
curl -i \
  -X PATCH "$BASE_URL/api/users/me" \
  -H "$AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{"profession":"Unknown Occupation"}'
```

### Invalid housing counts

Expected: `400`.

```bash
curl -i \
  -X PATCH "$BASE_URL/api/users/me" \
  -H "$AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{
    "currentResidents": 0,
    "availableSpots": 0
  }'
```

### Invalid preference label

Expected: `400`.

```bash
curl -i \
  -X PATCH "$BASE_URL/api/users/me" \
  -H "$AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{
    "preferences": {
      "cleanliness": "YES",
      "sociability": "I enjoy a mix of both",
      "atmosphere": "Quiet during the week",
      "smoking": "Smoke-free home",
      "guests": "Rarely have guests",
      "pets": "Open to pets"
    }
  }'
```

### Invalid budget relationship

Expected: `400`.

```bash
curl -i \
  -X PATCH "$BASE_URL/api/users/me" \
  -H "$AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{
    "budget": 1000,
    "minBudget": 2000
  }'
```

### Empty profile update

Expected: `400`.

```bash
curl -i \
  -X PATCH "$BASE_URL/api/users/me" \
  -H "$AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{}'
```

### Upload avatar

Expected: `200`.

```bash
curl -i \
  -X POST "$BASE_URL/api/users/me/avatar" \
  -H "$AUTH_HEADER" \
  -F "avatar=@./avatar.png"
```

### Upload with the wrong field name

Expected: `400`.

```bash
curl -i \
  -X POST "$BASE_URL/api/users/me/avatar" \
  -H "$AUTH_HEADER" \
  -F "photo=@./avatar.png"
```

---

## 5. Saved roommate profiles

### Save another profile

Expected: `204`.

```bash
curl -i \
  -X POST "$BASE_URL/api/users/$OTHER_USER_ID/save" \
  -H "$AUTH_HEADER"
```

Saving the same profile again should remain safe and return `204`.

### List saved profiles

Expected: `200`.

```bash
curl -i \
  -H "$AUTH_HEADER" \
  "$BASE_URL/api/users/saved"
```

### Unsave a profile

Expected: `204`.

```bash
curl -i \
  -X DELETE "$BASE_URL/api/users/$OTHER_USER_ID/save" \
  -H "$AUTH_HEADER"
```

### Try to save yourself

Expected: `400`.

```bash
curl -i \
  -X POST "$BASE_URL/api/users/$USER_ID/save" \
  -H "$AUTH_HEADER"
```

---

## 6. Listings

Listings are separate database records. They can be attached to user profiles and messages.

### Browse listings

Expected: `200`.

```bash
curl -i "$BASE_URL/api/listings"
```

### Browse listings by city

Expected: `200`.

```bash
curl -i \
  "$BASE_URL/api/listings?city=Rabat"
```

### Browse listings by price

Expected: `200`.

```bash
curl -i \
  "$BASE_URL/api/listings?minPrice=1000&maxPrice=4000"
```

### Get your listings

Expected: `200`.

```bash
curl -i \
  -H "$AUTH_HEADER" \
  "$BASE_URL/api/listings/me"
```

### Create a listing

Expected: `201`.

```bash
curl -i \
  -X POST "$BASE_URL/api/listings" \
  -H "$AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Room in Agdal",
    "description": "Sunny room near transport.",
    "price": 2500,
    "city": "Rabat",
    "address": "Agdal",
    "available": true
  }'
```

Store the returned listing ID:

```bash
export LISTING_ID="<listing-uuid>"
```

### Get one listing

Expected: `200`.

```bash
curl -i "$BASE_URL/api/listings/$LISTING_ID"
```

### Update your listing

Expected: `200`.

```bash
curl -i \
  -X PATCH "$BASE_URL/api/listings/$LISTING_ID" \
  -H "$AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{
    "price": 2600,
    "available": true
  }'
```

### Delete your listing

Expected: `204`.

```bash
curl -i \
  -X DELETE "$BASE_URL/api/listings/$LISTING_ID" \
  -H "$AUTH_HEADER"
```

---

## 7. Friends

### Send a friend request

Expected: `201`.

```bash
curl -i \
  -X POST "$BASE_URL/api/friends/request/$OTHER_USER_ID" \
  -H "$AUTH_HEADER"
```

### List friends

Expected: `200`.

```bash
curl -i \
  -H "$AUTH_HEADER" \
  "$BASE_URL/api/friends"
```

### List pending incoming requests

Expected: `200`.

```bash
curl -i \
  -H "$AUTH_HEADER" \
  "$BASE_URL/api/friends/requests"
```

### Accept a request

Run this as the receiving user. Expected: `200`.

```bash
curl -i \
  -X PATCH "$BASE_URL/api/friends/accept/$OTHER_USER_ID" \
  -H "$AUTH_HEADER"
```

### Remove a friendship

Expected: `204`.

```bash
curl -i \
  -X DELETE "$BASE_URL/api/friends/$OTHER_USER_ID" \
  -H "$AUTH_HEADER"
```

### Try to friend yourself

Expected: `400`.

```bash
curl -i \
  -X POST "$BASE_URL/api/friends/request/$USER_ID" \
  -H "$AUTH_HEADER"
```

---

## 8. Messages over HTTP

Message creation is a Socket.IO operation, but history is available over HTTP.

### List conversations

Expected: `200`.

```bash
curl -i \
  -H "$AUTH_HEADER" \
  "$BASE_URL/api/messages/conversations"
```

### Get messages with another user

Expected: `200`.

```bash
curl -i \
  -H "$AUTH_HEADER" \
  "$BASE_URL/api/messages/$OTHER_USER_ID"
```

### Invalid message user ID

Expected: `400`.

```bash
curl -i \
  -H "$AUTH_HEADER" \
  "$BASE_URL/api/messages/not-a-uuid"
```

---

## 9. Admin and ownership tests

These commands require an admin token:

```bash
export ADMIN_TOKEN="<admin-jwt>"
export ADMIN_AUTH_HEADER="Authorization: Bearer $ADMIN_TOKEN"
```

### Admin list users

```bash
curl -i \
  -H "$ADMIN_AUTH_HEADER" \
  "$BASE_URL/api/users"
```

### Admin create user

Expected: `201`.

```bash
curl -i \
  -X POST "$BASE_URL/api/users" \
  -H "$ADMIN_AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin-created@example.com",
    "name": "admin-created",
    "password": "password123",
    "role": "USER"
  }'
```

### Admin update another user

Expected: `200`.

```bash
curl -i \
  -X PATCH "$BASE_URL/api/users/$OTHER_USER_ID" \
  -H "$ADMIN_AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{"bio":"Updated by an administrator"}'
```

### Admin change a role

Expected: `200`.

```bash
curl -i \
  -X PATCH "$BASE_URL/api/users/$OTHER_USER_ID/role" \
  -H "$ADMIN_AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{"role":"USER"}'
```

### Non-admin role change

Expected: `403`.

```bash
curl -i \
  -X PATCH "$BASE_URL/api/users/$OTHER_USER_ID/role" \
  -H "$AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{"role":"ADMIN"}'
```

### Owner or admin delete user

Expected: `204`.

```bash
curl -i \
  -X DELETE "$BASE_URL/api/users/$OTHER_USER_ID" \
  -H "$ADMIN_AUTH_HEADER"
```

---

## 10. Route and error checks

### Unknown route

Expected: `404`.

```bash
curl -i "$BASE_URL/api/does-not-exist"
```

### Invalid JSON

The application should reject malformed JSON. Check the returned status and error body:

```bash
curl -i \
  -X PATCH "$BASE_URL/api/users/me" \
  -H "$AUTH_HEADER" \
  -H "Content-Type: application/json" \
  -d '{"city":'
```

### Unsupported HTTP method

Expected: `404` or the route's normal Express fallback.

```bash
curl -i \
  -X PUT \
  -H "$AUTH_HEADER" \
  "$BASE_URL/api/users/me"
```

---

## 11. What `curl` cannot test

`curl` cannot properly test these Socket.IO operations:

- authenticated socket handshake;
- `send_message`;
- `typing`;
- `stop_typing`;
- `receive_message`;
- `message_sent`;
- online presence;
- friend realtime events.

Use a Socket.IO client for those events. The HTTP commands in this guide can still verify
the database-backed conversation and message-history endpoints.

