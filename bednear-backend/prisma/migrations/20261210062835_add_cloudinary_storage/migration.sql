/*
  Warnings:

  - A unique constraint covering the columns `[publicId]` on the table `ListingImage` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[cloudinaryPublicId]` on the table `VerificationDocument` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "ListingImage" ADD COLUMN     "publicId" TEXT,
ADD COLUMN     "storageType" TEXT NOT NULL DEFAULT 'LOCAL';

-- AlterTable
ALTER TABLE "VerificationDocument" ADD COLUMN     "cloudinaryPublicId" TEXT,
ADD COLUMN     "storageType" TEXT NOT NULL DEFAULT 'LOCAL';

-- CreateIndex
CREATE UNIQUE INDEX "ListingImage_publicId_key" ON "ListingImage"("publicId");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationDocument_cloudinaryPublicId_key" ON "VerificationDocument"("cloudinaryPublicId");
