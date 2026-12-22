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

## Verification

```bash
for file in $(find backend/src -type f -name '*.js'); do
  node --check "$file" || exit 1
done

cd backend
npx prisma validate
npm test
```
