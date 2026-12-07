
import { Router } from "express";

import authMiddleware, {
  requireApprovedOwner,
} from "../middleware/auth.middleware";

import {
  uploadPropertyPhotos,
  uploadSingleFile,
} from "../middleware/upload.middleware";

import {
  createListing,
  getListings,
  getListingById,
  updateListing,
  deleteListing,
  submitListingForReview,
} from "../controllers/listing.controller";

import {
  uploadListingPhotos,
  uploadListingDocument,
  getOwnerListingImage,
  getOwnerListingDocument,
} from "../controllers/listingUpload.controller";

import {
  signListingVideoUpload,
  completeListingVideoUpload,
  getOwnerListingVideos,
  deleteListingVideo,
} from "../controllers/listingVideo.controller";

const router = Router();

// All listing operations require an authenticated,
// active and admin-approved owner.
router.use(authMiddleware, requireApprovedOwner);

// Listing CRUD
router.get("/", getListings);
router.post("/", createListing);

// Upload PG photos
router.post(
  "/:id/photos",
  uploadPropertyPhotos,
  uploadListingPhotos
);

// Upload listing documents
router.post(
  "/:id/documents",
  uploadSingleFile,
  uploadListingDocument
);

// Owner-only photo and document retrieval
router.get(
  "/:id/images/:storageKey/file",
  getOwnerListingImage
);

router.get(
  "/:id/documents/:documentId/file",
  getOwnerListingDocument
);

// Submit PG for admin review
router.patch("/:id/submit", submitListingForReview);

// Update and delete
router.patch("/:id", updateListing);
router.delete("/:id", deleteListing);

// Get individual listing
router.get("/:id", getListingById);

// PG tour video management
router.post("/:id/videos/sign", signListingVideoUpload);
router.post("/:id/videos/complete", completeListingVideoUpload);
router.get("/:id/videos", getOwnerListingVideos);
router.delete("/:id/videos/:videoId", deleteListingVideo);

export default router;
