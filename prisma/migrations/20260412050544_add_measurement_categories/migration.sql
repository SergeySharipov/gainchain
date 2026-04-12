-- CreateTable
CREATE TABLE "MeasurementCategory" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'cm',
    "color" TEXT NOT NULL DEFAULT '#00e5ff',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "MeasurementCategory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MeasurementCategory_userId_idx" ON "MeasurementCategory"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "MeasurementCategory_userId_key_key" ON "MeasurementCategory"("userId", "key");

-- AddForeignKey
ALTER TABLE "MeasurementCategory" ADD CONSTRAINT "MeasurementCategory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
