-- The unique index on (saverId, savedUserId) already covers saverId lookups.
DROP INDEX IF EXISTS "SavedRoommate_saverId_idx";
