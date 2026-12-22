-- Remove unused profile fields.
ALTER TABLE "User" DROP COLUMN IF EXISTS "interests";
ALTER TABLE "User" DROP COLUMN IF EXISTS "university";
