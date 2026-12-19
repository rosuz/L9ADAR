-- Add gender and housing details to user profiles.
ALTER TABLE "User"
ADD COLUMN "gender" TEXT,
ADD COLUMN "housingDescription" TEXT,
ADD COLUMN "housingPhoto" TEXT;
