-- Remove the unused minimum-budget field.
ALTER TABLE "User" DROP COLUMN IF EXISTS "minBudget";
