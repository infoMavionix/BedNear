-- CreateTable
CREATE TABLE "ListingVideo" (
    "id" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "publicId" TEXT NOT NULL,
    "videoUrl" TEXT NOT NULL,
    "thumbnailUrl" TEXT,
    "format" TEXT,
    "fileSize" INTEGER,
    "duration" DOUBLE PRECISION,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "listingId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ListingVideo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ListingVideo_publicId_key" ON "ListingVideo"("publicId");

-- CreateIndex
CREATE INDEX "ListingVideo_listingId_isActive_sortOrder_idx" ON "ListingVideo"("listingId", "isActive", "sortOrder");

-- AddForeignKey
ALTER TABLE "ListingVideo" ADD CONSTRAINT "ListingVideo_listingId_fkey" FOREIGN KEY ("listingId") REFERENCES "Listing"("id") ON DELETE CASCADE ON UPDATE CASCADE;