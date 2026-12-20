-- Remove listing references from messages while preserving the Listing model
-- for the excluded public API until its owner removes that dependency.
ALTER TABLE "Message"
DROP CONSTRAINT IF EXISTS "Message_listingId_fkey",
DROP COLUMN IF EXISTS "listingId";
