-- Allow each housing offer to store up to three photo URLs.
ALTER TABLE "User"
ALTER COLUMN "housingPhoto" TYPE TEXT[]
USING CASE
  WHEN "housingPhoto" IS NULL THEN ARRAY[]::TEXT[]
  ELSE ARRAY["housingPhoto"]::TEXT[]
END,
ALTER COLUMN "housingPhoto" SET DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "housingPhoto" SET NOT NULL;
