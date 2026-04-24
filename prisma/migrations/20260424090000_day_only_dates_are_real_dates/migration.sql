-- Convert day-only fields from timestamp semantics to real DATE columns.
ALTER TABLE "WorkoutSession"
  ALTER COLUMN "date" DROP DEFAULT,
  ALTER COLUMN "date" TYPE DATE USING ("date"::date),
  ALTER COLUMN "date" SET DEFAULT CURRENT_DATE;

ALTER TABLE "Goal"
  ALTER COLUMN "startDate" DROP DEFAULT,
  ALTER COLUMN "startDate" TYPE DATE USING ("startDate"::date),
  ALTER COLUMN "startDate" SET DEFAULT CURRENT_DATE,
  ALTER COLUMN "deadline" TYPE DATE USING ("deadline"::date);
