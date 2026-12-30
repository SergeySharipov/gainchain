-- Exercise notes now belong to the exercise and show every day, not only on the day they were written.
ALTER TABLE "UserExerciseSetting" ADD COLUMN "note" TEXT;

-- Keep each user's latest note per exercise. Older ones stay on ExerciseLog.
INSERT INTO "UserExerciseSetting" ("userId", "exerciseId", "note")
SELECT DISTINCT ON (s."userId", l."exerciseId") s."userId", l."exerciseId", l."notes"
FROM "ExerciseLog" l
JOIN "WorkoutSession" s ON s."id" = l."sessionId"
WHERE l."notes" IS NOT NULL AND TRIM(l."notes") <> ''
ORDER BY s."userId", l."exerciseId", s."date" DESC, l."order" DESC
ON CONFLICT ("userId", "exerciseId") DO UPDATE SET "note" = EXCLUDED."note";
