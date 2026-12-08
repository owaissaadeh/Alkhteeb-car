-- AlterTable
ALTER TABLE "WorkOrder" ADD COLUMN     "inspectedAt" TIMESTAMP(3),
ADD COLUMN     "inspection" JSONB,
ADD COLUMN     "ratedAt" TIMESTAMP(3),
ADD COLUMN     "rating" INTEGER,
ADD COLUMN     "ratingComment" TEXT,
ADD COLUMN     "trackToken" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "WorkOrder_trackToken_key" ON "WorkOrder"("trackToken");


ALTER TABLE "WorkOrder" ADD CONSTRAINT "WorkOrder_rating_range" CHECK ("rating" IS NULL OR ("rating" BETWEEN 1 AND 5));
