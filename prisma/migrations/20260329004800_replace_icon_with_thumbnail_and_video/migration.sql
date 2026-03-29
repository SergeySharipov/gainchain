-- AlterTable
ALTER TABLE "Exercise" DROP COLUMN "icon",
ADD COLUMN "thumbnailUrl" TEXT,
ADD COLUMN "videoUrl" TEXT;
