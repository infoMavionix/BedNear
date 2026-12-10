
import { v2 as cloudinary } from "cloudinary";
import { randomUUID } from "crypto";

// ======================================================
// CLOUDINARY CONFIGURATION
// ======================================================

function configureCloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      "Cloudinary environment variables are not configured."
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return cloudinary;
}

// ======================================================
// UPLOAD BUFFER TO CLOUDINARY
// Supports:
// 1. Public PG photos (image/upload)
// 2. Private verification documents (raw/authenticated)
// ======================================================

export function uploadBuffer(
  buffer: Buffer,
  options: {
    folder: string;
    resource_type: "image" | "raw";
    type?: "upload" | "private" | "authenticated";
    format?: string;
  }
): Promise<any> {
  const client = configureCloudinary();

  return new Promise((resolve, reject) => {
    const format = options.format?.replace(/^\./, "").toLowerCase();

    if (options.resource_type === "raw" && !format) {
      reject(
        new Error("A file extension is required for raw Cloudinary uploads.")
      );
      return;
    }

    if (
      options.resource_type === "raw" &&
      !["pdf", "jpg", "jpeg", "png", "webp"].includes(format!)
    ) {
      reject(new Error("Unsupported document file extension."));
      return;
    }

    // Cloudinary requires extensions in raw asset public IDs.
    const publicId =
      `${options.folder}/${randomUUID()}` +
      (options.resource_type === "raw" ? `.${format}` : "");

    const stream = client.uploader.upload_stream(
      {
        public_id: publicId,
        resource_type: options.resource_type,
        type: options.type ?? "upload",
        overwrite: false,
      },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error("Cloudinary upload failed."));
          return;
        }

        resolve(result);
      }
    );

    stream.end(buffer);
  });
}

// ======================================================
// DELETE CLOUDINARY ASSET
// ======================================================

export async function deleteCloudinaryAsset(
  publicId: string,
  resourceType: "image" | "raw" | "video"
) {
  const client = configureCloudinary();

  const deliveryType =
    resourceType === "raw" ? "authenticated" : "upload";

  return client.uploader.destroy(publicId, {
    resource_type: resourceType,
    type: deliveryType,
    invalidate: true,
  });
}

// ======================================================
// GENERATE TEMPORARY PRIVATE DOCUMENT URL
// URL expires after 2 minutes.
// ======================================================

export function getPrivateDocumentUrl(
  publicId: string,
  format: string
): string {
  const client = configureCloudinary();

  const normalizedFormat = format
    .replace(/^\./, "")
    .toLowerCase();

  if (!["pdf", "jpg", "jpeg", "png", "webp"].includes(normalizedFormat)) {
    throw new Error("Unsupported private document format.");
  }

  return client.utils.private_download_url(
    publicId,
    normalizedFormat,
    {
      resource_type: "raw",
      type: "authenticated",
      expires_at: Math.floor(Date.now() / 1000) + 120,
    }
  );
}
