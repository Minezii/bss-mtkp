ALTER TABLE "Review" ADD COLUMN "hiddenAt" TIMESTAMP(3);
CREATE INDEX "Review_teacherId_hiddenAt_idx" ON "Review"("teacherId", "hiddenAt");
