/*
  Warnings:

  - A unique constraint covering the columns `[fcmToken]` on the table `PushDevice` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "PushDevice" ADD COLUMN     "fcmToken" TEXT,
ALTER COLUMN "expoPushToken" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "PushDevice_fcmToken_key" ON "PushDevice"("fcmToken");
