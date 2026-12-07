
import { Request } from "express";
import { z } from "zod";
import { randomUUID } from "crypto";
import { Prisma } from "@prisma/client";
import { v2 as cloudinary } from "cloudinary";

import { prisma } from "../config/prisma";
import { asyncHandler } from "../utils/async-handler";

type AuthenticatedRequest = Request & {
  userId?: string;
};

function getOwnerId(req: Request): string | undefined {
  return (req as AuthenticatedRequest).userId;
}

function getCloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary configuration is missing.");
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return { cloudName, apiKey, apiSecret };
}

const videoMetadataSchema = z.object({
  publicId: z.string().trim().min(1).max(500),
  title: z.string().trim().max(100).nullable().optional(),
  description: z.string().trim().max(500).nullable().optional(),
});

// POST /api/v1/listings/:id/videos/sign
// Generate a signed Cloudinary upload request.
export const signListingVideoUpload = asyncHandler(
  async (req, res) => {
    const ownerId = getOwnerId(req);

    if (!ownerId) {
      return res.status(401).json({
        message: "Please log in again.",
      });
    }

    const listingId = z.string().min(1).parse(req.params.id);

    const listing = await prisma.listing.findFirst({
      where: {
        id: listingId,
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

    if (!["DRAFT", "PUBLISHED"].includes(listing.status)) {
      return res.status(400).json({
        message:
          "Videos cannot be uploaded while this PG is pending admin review.",
      });
    }

    const existingCount = await prisma.listingVideo.count({
      where: {
        listingId,
        isActive: true,
      },
    });

    if (existingCount >= 3) {
      return res.status(400).json({
        message: "A PG can have a maximum of 3 videos.",
      });
    }

    const { cloudName, apiKey, apiSecret } =
      getCloudinaryConfig();

    const timestamp = Math.floor(Date.now() / 1000);

    // Keep every listing's videos in its own Cloudinary namespace.
    const publicId =
      `bednear/listings/${listingId}/videos/${randomUUID()}`;

    const signature = cloudinary.utils.api_sign_request(
      {
        timestamp,
        public_id: publicId,
        overwrite: false,
      },
      apiSecret
    );

    return res.json({
      message: "Video upload signature generated.",
      cloudName,
      apiKey,
      timestamp,
      publicId,
      signature,
      resourceType: "video",
      uploadUrl:
        `https://api.cloudinary.com/v1_1/${cloudName}/video/upload`,
    });
  }
);

// POST /api/v1/listings/:id/videos/complete
// Verify the Cloudinary asset and save its metadata.
export const completeListingVideoUpload = asyncHandler(
  async (req, res) => {
    const ownerId = getOwnerId(req);

    if (!ownerId) {
      return res.status(401).json({
        message: "Please log in again.",
      });
    }

    const listingId = z.string().min(1).parse(req.params.id);
    const input = videoMetadataSchema.parse(req.body);

    const listing = await prisma.listing.findFirst({
      where: {
        id: listingId,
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

    if (!["DRAFT", "PUBLISHED"].includes(listing.status)) {
      return res.status(400).json({
        message:
          "Videos cannot be uploaded while this PG is pending admin review.",
      });
    }

    const expectedPrefix =
      `bednear/listings/${listingId}/videos/`;

    if (!input.publicId.startsWith(expectedPrefix)) {
      return res.status(403).json({
        message: "Invalid video asset for this PG.",
      });
    }

    const { apiSecret } = getCloudinaryConfig();

    // Verify the asset directly with Cloudinary.
    const asset = await cloudinary.api.resource(
      input.publicId,
      {
        resource_type: "video",
      }
    );

    if (
      asset.resource_type !== "video" ||
      asset.public_id !== input.publicId ||
      typeof asset.secure_url !== "string" ||
      !asset.secure_url.startsWith("https://")
    ) {
      return res.status(400).json({
        message: "The uploaded video could not be verified.",
      });
    }

    if (await prisma.listingVideo.findUnique({
      where: {
        publicId: input.publicId,
      },
    })) {
      return res.status(409).json({
        message: "This video has already been registered.",
      });
    }

    const thumbnailUrl = cloudinary.url(input.publicId, {
      resource_type: "video",
      secure: true,
      format: "jpg",
    });

    let video;

    try {
      video = await prisma.$transaction(
        async (tx) => {
          const existingCount = await tx.listingVideo.count({
            where: {
              listingId,
              isActive: true,
            },
          });

          if (existingCount >= 3) {
            throw new Error("VIDEO_LIMIT_REACHED");
          }

          return tx.listingVideo.create({
            data: {
              listingId,
              publicId: input.publicId,
              videoUrl: asset.secure_url,
              thumbnailUrl,
              title: input.title ?? null,
              description: input.description ?? null,
              format: asset.format ?? null,
              fileSize: Number.isInteger(asset.bytes)
                ? asset.bytes
                : null,
              duration:
                typeof asset.duration === "number"
                  ? asset.duration
                  : null,
              sortOrder: existingCount,
              isActive: true,
            },
            select: {
              id: true,
              title: true,
              description: true,
              videoUrl: true,
              thumbnailUrl: true,
              duration: true,
              sortOrder: true,
              createdAt: true,
            },
          });
        },
        {
          isolationLevel:
            Prisma.TransactionIsolationLevel.Serializable,
        }
      );
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === "VIDEO_LIMIT_REACHED"
      ) {
        // Remove the uploaded asset if the PG already has 3 videos.
        await cloudinary.uploader.destroy(input.publicId, {
          resource_type: "video",
          invalidate: true,
        });

        return res.status(400).json({
          message: "A PG can have a maximum of 3 videos.",
        });
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034"
      ) {
        await cloudinary.uploader.destroy(input.publicId, {
          resource_type: "video",
          invalidate: true,
        });

        return res.status(409).json({
          message:
            "Another upload was completed simultaneously. Please try again.",
        });
      }

      throw error;
    }

    return res.status(201).json({
      message: "PG video uploaded successfully.",
      video,
    });
  }
);

// GET /api/v1/listings/:id/videos
// Retrieve videos belonging to the authenticated owner.
export const getOwnerListingVideos = asyncHandler(
  async (req, res) => {
    const ownerId = getOwnerId(req);

    if (!ownerId) {
      return res.status(401).json({
        message: "Please log in again.",
      });
    }

    const listingId = z.string().min(1).parse(req.params.id);

    const listing = await prisma.listing.findFirst({
      where: {
        id: listingId,
        ownerId,
      },
      select: {
        id: true,
      },
    });

    if (!listing) {
      return res.status(404).json({
        message: "PG listing not found.",
      });
    }

    const videos = await prisma.listingVideo.findMany({
      where: {
        listingId,
        isActive: true,
      },
      orderBy: {
        sortOrder: "asc",
      },
      select: {
        id: true,
        title: true,
        description: true,
        videoUrl: true,
        thumbnailUrl: true,
        duration: true,
        sortOrder: true,
        createdAt: true,
      },
    });

    return res.json({
      videos,
      count: videos.length,
      maximumAllowed: 3,
    });
  }
);

// DELETE /api/v1/listings/:id/videos/:videoId
export const deleteListingVideo = asyncHandler(
  async (req, res) => {
    const ownerId = getOwnerId(req);

    if (!ownerId) {
      return res.status(401).json({
        message: "Please log in again.",
      });
    }

    const listingId = z.string().min(1).parse(req.params.id);
    const videoId = z.string().min(1).parse(req.params.videoId);

    const video = await prisma.listingVideo.findFirst({
      where: {
        id: videoId,
        listingId,
        listing: {
          ownerId,
        },
      },
    });

    if (!video) {
      return res.status(404).json({
        message: "PG video not found.",
      });
    }

    getCloudinaryConfig();

    const result = await cloudinary.uploader.destroy(
      video.publicId,
      {
        resource_type: "video",
        invalidate: true,
      }
    );

    if (!["ok", "not found"].includes(result.result)) {
      return res.status(502).json({
        message: "Unable to delete the video from Cloudinary.",
      });
    }

    await prisma.listingVideo.delete({
      where: {
        id: video.id,
      },
    });

    return res.json({
      message: "PG video deleted successfully.",
      id: video.id,
    });
  }
);
