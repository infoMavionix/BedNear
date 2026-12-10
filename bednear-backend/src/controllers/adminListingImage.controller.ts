
import { Request, Response } from "express";
import { prisma } from "../config/prisma";

export const getAdminListingImage = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const listingId = Array.isArray(req.params.listingId)
      ? req.params.listingId[0]
      : req.params.listingId;

    const storageKey = Array.isArray(req.params.storageKey)
      ? req.params.storageKey[0]
      : req.params.storageKey;

    if (!listingId || !storageKey) {
      res.status(400).json({
        message: "Invalid listing image parameters.",
      });
      return;
    }

    const image = await prisma.listingImage.findFirst({
      where: {
        listingId,
        storageKey,
        listing: {
          status: "PENDING",
        },
      },
      select: {
        storageKey: true,
        publicId: true,
        storageType: true,
        url: true,
        mimeType: true,
      },
    });

    if (!image) {
      res.status(404).json({
        message: "Pending listing image not found.",
      });
      return;
    }

    const allowedMimeTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!image.mimeType || !allowedMimeTypes.includes(image.mimeType)) {
      res.status(415).json({
        message: "Unsupported image format.",
      });
      return;
    }

    if (
      image.storageType !== "CLOUDINARY" ||
      !image.url.startsWith("https://") ||
      !image.publicId
    ) {
      res.status(404).json({
        message: "Image is not available in Cloudinary storage.",
      });
      return;
    }

    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");

    res.redirect(302, image.url);
  } catch (error) {
    console.error("Admin listing image error:", error);

    res.status(500).json({
      message: "Unable to load listing image.",
    });
  }
};
