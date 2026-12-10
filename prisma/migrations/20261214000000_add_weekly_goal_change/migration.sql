-- Weekly goal history: each change applies from a Sunday on, so past weeks
-- keep the goal they had. Weeks before the first change use the earliest goal.

-- CreateTable
CREATE TABLE "WeeklyGoalChange" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "effectiveWeek" DATE NOT NULL,
    "target" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WeeklyGoalChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WeeklyGoalChange_userId_idx" ON "WeeklyGoalChange"("userId");

-- AddForeignKey
ALTER TABLE "WeeklyGoalChange" ADD CONSTRAINT "WeeklyGoalChange_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
