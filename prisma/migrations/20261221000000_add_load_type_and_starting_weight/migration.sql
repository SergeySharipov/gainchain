-- CreateEnum
CREATE TYPE "LoadType" AS ENUM ('TOTAL', 'PER_DUMBBELL', 'ONE_SIDE', 'BODYWEIGHT');

-- AlterTable
ALTER TABLE "Exercise" ADD COLUMN     "loadType" "LoadType" NOT NULL DEFAULT 'TOTAL';

-- CreateTable
CREATE TABLE "UserExerciseSetting" (
    "userId" TEXT NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "startingWeight" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "UserExerciseSetting_pkey" PRIMARY KEY ("userId","exerciseId")
);

-- AddForeignKey
ALTER TABLE "UserExerciseSetting" ADD CONSTRAINT "UserExerciseSetting_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserExerciseSetting" ADD CONSTRAINT "UserExerciseSetting_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Backfill from the exercise names, as inferLoadType in src/lib/load-type.ts reads them.
UPDATE "Exercise" SET "loadType" = 'PER_DUMBBELL' WHERE "name" IN (
  'Dumbbell Bench Press',
  'Incline Dumbbell Bench Press',
  'Decline Dumbbell Bench Press',
  'Dumbbell Pullover',
  'Dumbbell Flyes',
  'Incline Dumbbell Flyes',
  'Incline Dumbbell Row',
  'Seated Incline Dumbbell Curl',
  'Standing Dumbbell Curl',
  'Supinating Dumbbell Biceps Curl',
  'Hammer Dumbbell Curl',
  'Incline Hammer Curl',
  'Cross-Body Hammer Curl',
  'Spider Curl',
  'Zottman Curl',
  'Stiff-Legged Dumbbell Deadlifts',
  'Dumbbell Squat',
  'Dumbbell Lunges',
  'Dumbbell Step Up',
  'Goblet Squat',
  'Walking Lunges',
  'Reverse Lunge',
  'Seated Dumbbell Shoulder Press',
  'Standing Dumbbell Overhead Press',
  'Arnold Dumbbell Press',
  'Dumbbell Lateral Raise',
  'Bent Over Dumbbell Reverse Fly',
  'Dumbbell Front Raise',
  'Seated Dumbbell Overhead Triceps Extension',
  'Lying Dumbbell Extension',
  'Triceps Dumbbell Kickback',
  'Dumbbell Calf Raise',
  'Dumbbell Wrist Curl',
  'Dumbbell Shrugs',
  'Prone Y Raise',
  'Farmer''s Walk'
);
UPDATE "Exercise" SET "loadType" = 'ONE_SIDE' WHERE "name" IN (
  'One Arm Dumbbell Row',
  'Dumbbell Concentration Curl',
  'Single Leg Deadlift',
  'Bulgarian Split Squat',
  'Glute Kickback',
  'Single-Leg Press',
  'Dumbbell Side Bends',
  'Dumbbell One-Arm Triceps Extension',
  'Single-Leg Calf Raise'
);
UPDATE "Exercise" SET "loadType" = 'BODYWEIGHT' WHERE "name" IN (
  'Parallel Bar Chest Dips',
  'Push Up',
  'Decline Push Up',
  'Incline Push Up',
  'Pull Up',
  'Chin Up',
  'Hyperextension',
  'Side-Lying Adductor',
  'Jump Squats',
  'Burpee',
  'Mountain Climber',
  'Glute Bridge',
  'Nordic Hamstring Curl',
  'Box Jump',
  'Wall Sit',
  'Crunch',
  'Reverse Crunch',
  'Lying Leg Raise',
  'Chair Leg Raise',
  'Plank',
  'Side Plank',
  'Hanging Leg Raise',
  'Hanging Knee Raise',
  'Ab Wheel Rollout',
  'Decline Sit-Up',
  'Dead Bug',
  'Hollow Hold',
  'Bird Dog',
  'Parallel Bar Triceps Dips',
  'Bench Dips',
  'Diamond Push Up',
  'Bicycle'
);
