-- Store the available housing details directly on the user profile.
ALTER TABLE "User"
ADD COLUMN "neighborhood" TEXT,
ADD COLUMN "currentResidents" INTEGER,
ADD COLUMN "availableSpots" INTEGER;
