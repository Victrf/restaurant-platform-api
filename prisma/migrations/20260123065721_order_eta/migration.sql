-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "estimatedReadyAt" TIMESTAMP(3),
ADD COLUMN     "preparationStartedAt" TIMESTAMP(3);
