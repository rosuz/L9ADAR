# Listing Removal — Backend Handoff

## Completed in the user's backend scope

The user's listing implementation has been removed from the normal backend
flow:

- Removed `/api/listings` route registration.
- Removed the listing controller, routes, and validation files.
- Removed listing data from user profile responses.
- Removed listing data from message queries.
- Removed `listingId` from message validation and Socket.IO message creation.
- Added a migration that removes `Message.listingId`.

Deleted files:

```text
backend/src/controllers/listing.controller.js
backend/src/routes/listing.routes.js
backend/src/validations/listing.validation.js
```

## Remaining public API dependency

The public API is outside this task and still references Prisma's `Listing`
model:

```text
backend/src/controllers/public.controller.js
backend/src/routes/public.routes.js
backend/src/validations/public.validation.js
```

For that reason, these Prisma items remain temporarily:

```prisma
User.listings
model Listing
```

Do not remove them until the public API owner removes all `prisma.listing`
references.

Find the remaining dependency with:

```bash
rg "listing|Listing" \
  backend/src/controllers/public.controller.js \
  backend/src/routes/public.routes.js \
  backend/src/validations/public.validation.js \
  backend/prisma/schema.prisma
```

After the public API is updated, create a new migration that:

1. Drops the `Listing.ownerId` foreign key.
2. Drops the `Listing` table.
3. Removes `User.listings` from the Prisma schema.

Do not delete old migrations that may already be applied to a database.

## Verification

```bash
for file in $(find backend/src -type f -name '*.js'); do
  node --check "$file" || exit 1
done

cd backend
npx prisma validate
npm test
```

