-- AlterTable
ALTER TABLE "Vehicle" ADD COLUMN     "nextServiceDate" TIMESTAMP(3),
ADD COLUMN     "nextServiceKm" INTEGER,
ADD COLUMN     "nextServiceNote" TEXT;
