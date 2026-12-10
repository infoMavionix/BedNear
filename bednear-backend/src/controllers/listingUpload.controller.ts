
import { Request } from "express";
import { z } from "zod";
import path from "path";

import { prisma } from "../config/prisma";
import { asyncHandler } from "../utils/async-handler";

import {
  uploadBuffer,
  deleteCloudinaryAsset,
  getPrivateDocumentUrl,
} from "../config/cloudinary";

// ======================================================
// TYPES AND VALIDATION
// ======================================================

type AuthenticatedRequest = Request & {
  userId?: string;
};

function getOwnerId(req: Request): string | undefined {
  return (req as AuthenticatedRequest).userId;
}

const documentTypeSchema = z.enum([
  "OWNER_IDENTITY",
  "PROPERTY_OWNERSHIP",
  "AUTHORIZATION_LETTER",
]);

const allowedPhotoTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const allowedDocumentTypes = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
];

const allowedDocumentExtensions = [
  "pdf",
  "jpg",
  "jpeg",
  "png",
  "webp",
];

// ======================================================
// UPLOAD LISTING PHOTOS
// POST /api/v1/listings/:id/photos
// Cloudinary: image / upload
// ======================================================

export const uploadListingPhotos = asyncHandler(async (req, res) => {
  const ownerId = getOwnerId(req);

  if (!ownerId) {
    return res.status(401).json({
      message: "Please log in again.",
    });
  }

  const id = z.string().min(1).parse(req.params.id);

  const files =
    (req.files as Express.Multer.File[] | undefined) ?? [];

  if (files.length === 0) {
    return res.status(400).json({
      message: "Select at least one photo.",
    });
  }

  // Validate photo MIME types
  const invalidPhoto = files.find(
    (file) => !allowedPhotoTypes.includes(file.mimetype)
  );

  if (invalidPhoto) {
    return res.status(415).json({
      message: "Only JPG, PNG and WebP photos are allowed.",
    });
  }

  // Verify listing ownership
  const listing = await prisma.listing.findFirst({
    where: {
      id,
      ownerId,
    },
    select: {
      id: true,
      status: true,
    },
  });

  if (!listing) {
    return res.status(404).json({
      message: "PG listing not found.",
    });
  }

  // Allow uploads only for draft and published listings
  if (!["DRAFT", "PUBLISHED"].includes(listing.status)) {
    return res.status(400).json({
      message:
        "Photos cannot be uploaded while this PG is pending admin review.",
    });
  }

  // Maximum 10 photos per PG
  const existingCount = await prisma.listingImage.count({
    where: {
      listingId: id,
    },
  });

  if (existingCount + files.length > 10) {
    return res.status(400).json({
      message: "A PG can have a maximum of 10 photos.",
    });
  }

  const uploadedAssets: Array<{
    publicId: string;
    secureUrl: string;
    file: Express.Multer.File;
  }> = [];

  try {
    // Upload photos to Cloudinary
    for (const file of files) {
      if (!file.buffer || file.buffer.length === 0) {
        throw new Error("Uploaded photo is empty.");
      }

      const result = await uploadBuffer(file.buffer, {
        folder: `bednear/listings/${id}/photos`,
        resource_type: "image",
        type: "upload",
      });

      if (!result.public_id || !result.secure_url) {
        throw new Error("Cloudinary did not return a valid image URL.");
      }

      uploadedAssets.push({
        publicId: result.public_id,
        secureUrl: result.secure_url,
        file,
      });
    }

    // Save Cloudinary metadata in PostgreSQL
    const images = await prisma.$transaction(async (tx) => {
      const createdImages = [];

      for (
        let index = 0;
        index < uploadedAssets.length;
        index++
      ) {
        const asset = uploadedAssets[index];

        const image = await tx.listingImage.create({
          data: {
            listingId: id,

            // Keep the existing storageKey field
            storageKey: asset.publicId,

            // Cloudinary metadata
            publicId: asset.publicId,
            storageType: "CLOUDINARY",

            // HTTPS Cloudinary image URL
            url: asset.secureUrl,

            originalName: path.basename(asset.file.originalname),
            mimeType: asset.file.mimetype,
            fileSize: asset.file.size,

            altText: `PG property photo ${existingCount + index + 1}`,

            sortOrder: existingCount + index,

            isCover: existingCount === 0 && index === 0,
          },
        });

        createdImages.push(image);
      }

      return createdImages;
    });

    return res.status(201).json({
      message: "Property photos uploaded successfully.",
      images,
    });
  } catch (error) {
    // Remove Cloudinary assets if database operation fails
    await Promise.allSettled(
      uploadedAssets.map((asset) =>
        deleteCloudinaryAsset(asset.publicId, "image")
      )
    );

    throw error;
  }
});

// ======================================================
// UPLOAD LISTING VERIFICATION DOCUMENT
// POST /api/v1/listings/:id/documents
//
// Multipart fields:
// type
// file
//
// Cloudinary: raw / authenticated
// ======================================================

export const uploadListingDocument = asyncHandler(async (req, res) => {
  const ownerId = getOwnerId(req);

  if (!ownerId) {
    return res.status(401).json({
      message: "Please log in again.",
    });
  }

  const id = z.string().min(1).parse(req.params.id);

  const file = req.file;

  if (!file) {
    return res.status(400).json({
      message: "Please select a document.",
    });
  }

  if (!allowedDocumentTypes.includes(file.mimetype)) {
    return res.status(415).json({
      message: "Only PDF, JPG, PNG and WebP documents are allowed.",
    });
  }

  if (!file.buffer || file.buffer.length === 0) {
    return res.status(400).json({
      message: "Uploaded document is empty.",
    });
  }

  // Validate document type
  const parsedType = documentTypeSchema.safeParse(req.body.type);

  if (!parsedType.success) {
    return res.status(400).json({
      message:
        "Document type must be OWNER_IDENTITY, PROPERTY_OWNERSHIP or AUTHORIZATION_LETTER.",
    });
  }

  // Validate extension
  const extension = path
    .extname(file.originalname)
    .replace(".", "")
    .toLowerCase();

  if (!allowedDocumentExtensions.includes(extension)) {
    return res.status(415).json({
      message: "Unsupported document file extension.",
    });
  }

  // Verify listing ownership
  const listing = await prisma.listing.findFirst({
    where: {
      id,
      ownerId,
    },
    select: {
      id: true,
      status: true,
    },
  });

  if (!listing) {
    return res.status(404).json({
      message: "PG listing not found.",
    });
  }

  // Documents can only be uploaded for draft listings
  if (listing.status !== "DRAFT") {
    return res.status(400).json({
      message: "Documents can only be uploaded while the PG is in Draft.",
    });
  }

  let uploadedAsset: any;

  try {
    // Upload private document to Cloudinary
    uploadedAsset = await uploadBuffer(file.buffer, {
      folder: `bednear/listings/${id}/documents`,
      resource_type: "raw",
      type: "authenticated",
      format: extension,
    });

    if (!uploadedAsset?.public_id) {
      throw new Error("Cloudinary did not return a document public ID.");
    }

    // Save private document metadata
    const document = await prisma.verificationDocument.create({
      data: {
        type: parsedType.data,

        originalName: path.basename(file.originalname),

        // Cloudinary public ID, including raw extension
        storageKey: uploadedAsset.public_id,
        cloudinaryPublicId: uploadedAsset.public_id,

        storageType: "CLOUDINARY",

        mimeType: file.mimetype,
        fileSize: file.size,

        ownerId,
        listingId: id,

        status: "PENDING",
      },
      select: {
        id: true,
        type: true,
        status: true,
        originalName: true,
        reviewNote: true,
        createdAt: true,
      },
    });

    return res.status(201).json({
      message: "Verification document uploaded successfully.",
      document,
    });
  } catch (error) {
    // Delete Cloudinary document if database operation fails
    if (uploadedAsset?.public_id) {
      await deleteCloudinaryAsset(
        uploadedAsset.public_id,
        "raw"
      );
    }

    throw error;
  }
});

// ======================================================
// GET OWNER LISTING IMAGE
// GET /api/v1/listings/:id/images/:storageKey/file
// Owner-only image retrieval
// ======================================================

export const getOwnerListingImage = asyncHandler(async (req, res) => {
  const ownerId = getOwnerId(req);

  if (!ownerId) {
    return res.status(401).json({
      message: "Please log in again.",
    });
  }

  const id = z.string().min(1).parse(req.params.id);

  const storageKey = z
    .string()
    .min(1)
    .parse(req.params.storageKey);

  const image = await prisma.listingImage.findFirst({
    where: {
      storageKey,
      listingId: id,
      listing: {
        ownerId,
      },
    },
  });

  if (!image) {
    return res.status(404).json({
      message: "Property image not found.",
    });
  }

  if (
    image.storageType === "CLOUDINARY" &&
    image.publicId &&
    image.url.startsWith("https://")
  ) {
    res.setHeader("Cache-Control", "private, no-store");

    return res.redirect(302, image.url);
  }

  return res.status(404).json({
    message: "Legacy local image is unavailable.",
  });
});

// ======================================================
// GET OWNER LISTING DOCUMENT
// GET /api/v1/listings/:id/documents/:documentId/file
//
// Owner-only private document retrieval
// Generates temporary authenticated Cloudinary URL
// ======================================================

export const getOwnerListingDocument = asyncHandler(async (req, res) => {
  const ownerId = getOwnerId(req);

  if (!ownerId) {
    return res.status(401).json({
      message: "Please log in again.",
    });
  }

  const id = z.string().min(1).parse(req.params.id);

  const documentId = z
    .string()
    .min(1)
    .parse(req.params.documentId);

  // Verify document belongs to this owner and listing
  const document = await prisma.verificationDocument.findFirst({
    where: {
      id: documentId,
      listingId: id,
      ownerId,
    },
  });

  if (!document) {
    return res.status(404).json({
      message: "Document not found.",
    });
  }

  if (
    document.storageType !== "CLOUDINARY" ||
    !document.cloudinaryPublicId
  ) {
    return res.status(404).json({
      message: "Document is not available in cloud storage.",
    });
  }

  const extension = path
    .extname(document.originalName)
    .replace(".", "")
    .toLowerCase();

  if (!allowedDocumentExtensions.includes(extension)) {
    return res.status(415).json({
      message: "Unsupported document format.",
    });
  }

  // Generate temporary URL valid for 2 minutes
  const signedUrl = getPrivateDocumentUrl(
    document.cloudinaryPublicId,
    extension
  );

  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");

  return res.redirect(302, signedUrl);
});
