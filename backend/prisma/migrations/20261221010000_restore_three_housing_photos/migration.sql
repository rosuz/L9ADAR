-- Restore the housing photo array contract used by the frontend.
ALTER TABLE "User"
ALTER COLUMN "housingPhoto" DROP DEFAULT;

ALTER TABLE "User"
ALTER COLUMN "housingPhoto" TYPE TEXT[]
USING CASE
  WHEN "housingPhoto" IS NULL OR BTRIM("housingPhoto") = '' THEN ARRAY[]::TEXT[]
  ELSE ARRAY["housingPhoto"]::TEXT[]
END;

ALTER TABLE "User"
ALTER COLUMN "housingPhoto" SET DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "housingPhoto" SET NOT NULL;
