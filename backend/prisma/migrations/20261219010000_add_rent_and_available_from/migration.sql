-- Add optional rental details to user profiles.
ALTER TABLE "User"
ADD COLUMN "rent" INTEGER,
ADD COLUMN "availableFrom" DATE;
