-- A set is completed only if it has a difficulty (the sets API and set sheet
-- both rely on this). Imported history was stored as completed with no
-- difficulty, so editing such a set turned it back into a planned one.
UPDATE "ExerciseSet"
SET "difficulty" = 'NORMAL'
WHERE "completed" = true AND "difficulty" IS NULL;
