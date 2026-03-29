-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "MuscleGroup" ADD VALUE 'TRICEPS';
ALTER TYPE "MuscleGroup" ADD VALUE 'CALVES';
ALTER TYPE "MuscleGroup" ADD VALUE 'FOREARMS';
ALTER TYPE "MuscleGroup" ADD VALUE 'TRAPS';
ALTER TYPE "MuscleGroup" ADD VALUE 'CARDIO';
