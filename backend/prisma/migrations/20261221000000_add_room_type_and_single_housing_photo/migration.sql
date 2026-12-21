-- Add the room type field and keep only one housing photo per profile.
ALTER TABLE "User"
ADD COLUMN "roomType" TEXT;

ALTER TABLE "User"
ALTER COLUMN "housingPhoto" DROP DEFAULT;

ALTER TABLE "User"
ALTER COLUMN "housingPhoto" DROP NOT NULL;

ALTER TABLE "User"
ALTER COLUMN "housingPhoto" TYPE TEXT
USING CASE
  WHEN "housingPhoto" IS NULL OR cardinality("housingPhoto") = 0 THEN NULL
  ELSE "housingPhoto"[1]
END;
