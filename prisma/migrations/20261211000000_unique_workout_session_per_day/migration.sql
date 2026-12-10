-- One workout session per user and day. Two requests could both find no
-- session for a day and both create one; the app then showed only one of them.
-- Merge any duplicates into one session per day before adding the constraint.

-- Keep the session with the most exercises (ties: lowest id); fold the rest into it.
CREATE TEMP TABLE "_DuplicateSession" AS
SELECT "id", "keeperId"
FROM (
  SELECT
    ws."id",
    FIRST_VALUE(ws."id") OVER (
      PARTITION BY ws."userId", ws."date"
      ORDER BY (SELECT COUNT(*) FROM "ExerciseLog" el WHERE el."sessionId" = ws."id") DESC, ws."id"
    ) AS "keeperId"
  FROM "WorkoutSession" ws
) ranked
WHERE "id" <> "keeperId";

-- Move their exercises to the end of the kept session, keeping their order.
WITH moved AS (
  SELECT
    el."id",
    d."keeperId",
    (SELECT COALESCE(MAX(k."order"), -1) FROM "ExerciseLog" k WHERE k."sessionId" = d."keeperId")
      + ROW_NUMBER() OVER (PARTITION BY d."keeperId" ORDER BY el."sessionId", el."order") AS "newOrder"
  FROM "ExerciseLog" el
  JOIN "_DuplicateSession" d ON d."id" = el."sessionId"
)
UPDATE "ExerciseLog" el
SET "sessionId" = moved."keeperId", "order" = moved."newOrder"
FROM moved
WHERE el."id" = moved."id";

-- Keep the attended flag, duration and completion time if any duplicate had them.
UPDATE "WorkoutSession" ws
SET
  "attended" = ws."attended" OR merged."attended",
  "duration" = COALESCE(ws."duration", merged."duration"),
  "completedAt" = COALESCE(ws."completedAt", merged."completedAt")
FROM (
  SELECT d."keeperId", BOOL_OR(dup."attended") AS "attended", MAX(dup."duration") AS "duration", MAX(dup."completedAt") AS "completedAt"
  FROM "_DuplicateSession" d
  JOIN "WorkoutSession" dup ON dup."id" = d."id"
  GROUP BY d."keeperId"
) merged
WHERE ws."id" = merged."keeperId";

DELETE FROM "WorkoutSession" WHERE "id" IN (SELECT "id" FROM "_DuplicateSession");

DROP TABLE "_DuplicateSession";

-- The unique index also serves the lookups the old one did.
DROP INDEX "WorkoutSession_userId_date_idx";
CREATE UNIQUE INDEX "WorkoutSession_userId_date_key" ON "WorkoutSession"("userId", "date");
