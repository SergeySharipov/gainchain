-- When the password was last reset. Sessions signed in before it are refused,
-- so a reset signs out every existing login.
ALTER TABLE "User" ADD COLUMN "passwordChangedAt" TIMESTAMP(3);
