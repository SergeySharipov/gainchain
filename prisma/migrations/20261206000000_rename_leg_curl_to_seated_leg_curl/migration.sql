-- "Leg Curl" (LEGS) becomes "Seated Leg Curl". Workout logs and goals reference
-- exercises by id, so history follows as long as we keep one row per exercise.

-- If a "Seated Leg Curl" row already exists (e.g. created by an import),
-- move the old row's logs and goals onto it and drop the old row.
UPDATE "ExerciseLog" SET "exerciseId" = new_ex."id"
FROM "Exercise" old_ex, "Exercise" new_ex
WHERE "ExerciseLog"."exerciseId" = old_ex."id"
  AND old_ex."name" = 'Leg Curl' AND old_ex."muscleGroup" = 'LEGS'
  AND new_ex."name" = 'Seated Leg Curl' AND new_ex."muscleGroup" = 'LEGS';

UPDATE "Goal" SET "exerciseId" = new_ex."id"
FROM "Exercise" old_ex, "Exercise" new_ex
WHERE "Goal"."exerciseId" = old_ex."id"
  AND old_ex."name" = 'Leg Curl' AND old_ex."muscleGroup" = 'LEGS'
  AND new_ex."name" = 'Seated Leg Curl' AND new_ex."muscleGroup" = 'LEGS';

DELETE FROM "Exercise"
WHERE "name" = 'Leg Curl' AND "muscleGroup" = 'LEGS'
  AND EXISTS (
    SELECT 1 FROM "Exercise"
    WHERE "name" = 'Seated Leg Curl' AND "muscleGroup" = 'LEGS'
  );

-- Otherwise rename in place.
UPDATE "Exercise" SET "name" = 'Seated Leg Curl'
WHERE "name" = 'Leg Curl' AND "muscleGroup" = 'LEGS';
