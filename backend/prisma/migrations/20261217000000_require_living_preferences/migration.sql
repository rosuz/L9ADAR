-- Add the new required preference columns as nullable so existing rows can be backfilled.
ALTER TABLE "LivingPreferences"
ADD COLUMN "smoking" TEXT,
ADD COLUMN "guests" TEXT,
ADD COLUMN "pets" TEXT;

-- Existing profiles may not have a preference row or may have incomplete preferences.
-- Keep them valid while requiring every column going forward.
INSERT INTO "LivingPreferences" (
    "userId",
    "cleanliness",
    "sociability",
    "atmosphere",
    "smoking",
    "guests",
    "pets",
    "updatedAt"
)
SELECT
    u."id",
    COALESCE(lp."cleanliness", 'Very tidy'),
    COALESCE(lp."sociability", 'I mostly keep to myself'),
    COALESCE(lp."atmosphere", 'Quiet most of the time'),
    COALESCE(lp."smoking", 'Smoke-free home'),
    COALESCE(lp."guests", 'Rarely have guests'),
    COALESCE(lp."pets", 'No pets'),
    CURRENT_TIMESTAMP
FROM "User" u
LEFT JOIN "LivingPreferences" lp ON lp."userId" = u."id"
WHERE lp."userId" IS NULL;

UPDATE "LivingPreferences"
SET
    "cleanliness" = COALESCE("cleanliness", 'Very tidy'),
    "sociability" = COALESCE("sociability", 'I mostly keep to myself'),
    "atmosphere" = COALESCE("atmosphere", 'Quiet most of the time'),
    "smoking" = COALESCE("smoking", 'Smoke-free home'),
    "guests" = COALESCE("guests", 'Rarely have guests'),
    "pets" = COALESCE("pets", 'No pets');

ALTER TABLE "LivingPreferences"
ALTER COLUMN "cleanliness" SET NOT NULL,
ALTER COLUMN "sociability" SET NOT NULL,
ALTER COLUMN "atmosphere" SET NOT NULL,
ALTER COLUMN "smoking" SET NOT NULL,
ALTER COLUMN "guests" SET NOT NULL,
ALTER COLUMN "pets" SET NOT NULL;
