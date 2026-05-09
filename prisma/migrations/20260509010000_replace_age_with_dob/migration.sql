-- AlterTable: replace age with dateOfBirth
ALTER TABLE "User" DROP COLUMN "age";
ALTER TABLE "User" ADD COLUMN "dateOfBirth" DATE;
