-- The "Seated Leg Curl" row can exist without media (created by an import
-- rather than the seed). Fill it in only where missing.
UPDATE "Exercise"
SET "videoUrl" = 'https://www.youtube.com/watch?v=se2txMEXqNM',
    "thumbnailUrl" = 'https://img.youtube.com/vi/se2txMEXqNM/hqdefault.jpg'
WHERE "name" = 'Seated Leg Curl' AND "muscleGroup" = 'LEGS'
  AND "videoUrl" IS NULL AND "thumbnailUrl" IS NULL;
