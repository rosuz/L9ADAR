-- Remove the backend default-avatar sentinel and preserve real uploads.
UPDATE "User"
SET "avatar" = NULL
WHERE "avatar" = '/media/default-avatar.png';

ALTER TABLE "User"
ALTER COLUMN "avatar" DROP DEFAULT,
ALTER COLUMN "avatar" DROP NOT NULL;
