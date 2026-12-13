-- AlterTable
ALTER TABLE "User" ADD COLUMN     "age" INTEGER,
ADD COLUMN     "bio" TEXT,
ADD COLUMN     "budget" INTEGER,
ADD COLUMN     "city" TEXT,
ADD COLUMN     "hasPlace" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "interests" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "minBudget" INTEGER,
ADD COLUMN     "moveInDate" DATE,
ADD COLUMN     "profession" TEXT,
ADD COLUMN     "university" TEXT;

-- CreateTable
CREATE TABLE "LivingPreferences" (
    "userId" TEXT NOT NULL,
    "cleanliness" TEXT,
    "sociability" TEXT,
    "atmosphere" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LivingPreferences_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "SavedRoommate" (
    "id" TEXT NOT NULL,
    "saverId" TEXT NOT NULL,
    "savedUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedRoommate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RevokedToken" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RevokedToken_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SavedRoommate_saverId_idx" ON "SavedRoommate"("saverId");

-- CreateIndex
CREATE UNIQUE INDEX "SavedRoommate_saverId_savedUserId_key" ON "SavedRoommate"("saverId", "savedUserId");

-- CreateIndex
CREATE UNIQUE INDEX "RevokedToken_tokenHash_key" ON "RevokedToken"("tokenHash");

-- CreateIndex
CREATE INDEX "RevokedToken_expiresAt_idx" ON "RevokedToken"("expiresAt");

-- AddForeignKey
ALTER TABLE "LivingPreferences" ADD CONSTRAINT "LivingPreferences_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedRoommate" ADD CONSTRAINT "SavedRoommate_saverId_fkey" FOREIGN KEY ("saverId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedRoommate" ADD CONSTRAINT "SavedRoommate_savedUserId_fkey" FOREIGN KEY ("savedUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RevokedToken" ADD CONSTRAINT "RevokedToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
