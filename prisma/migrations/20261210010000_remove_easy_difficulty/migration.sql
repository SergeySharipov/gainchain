-- EASY did nothing NORMAL doesn't: only WARMUP changes behaviour (the AI coach
-- skips it when picking a top set). Existing EASY sets become NORMAL, keeping
-- them completed, since a set with no difficulty counts as planned.
UPDATE "ExerciseSet"
SET "difficulty" = 'NORMAL'
WHERE "difficulty" = 'EASY';

-- Postgres can't drop a value from an enum, so the type is rebuilt without it.
ALTER TYPE "Difficulty" RENAME TO "Difficulty_old";
CREATE TYPE "Difficulty" AS ENUM ('WARMUP', 'NORMAL', 'HARD');
ALTER TABLE "ExerciseSet"
  ALTER COLUMN "difficulty" TYPE "Difficulty"
  USING ("difficulty"::text::"Difficulty");
DROP TYPE "Difficulty_old";
