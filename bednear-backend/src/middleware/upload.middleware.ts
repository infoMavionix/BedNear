import multer from "multer";

const allowedMimeTypes: Record<string, boolean> = {
  "image/jpeg": true,
  "image/png": true,
  "image/webp": true,
  "application/pdf": true,
};

const fileFilter: multer.Options["fileFilter"] = (
  _req,
  file,
  callback
) => {
  if (!allowedMimeTypes[file.mimetype]) {
    callback(
      new Error(
        "Only JPG, PNG, WebP images and PDF documents are allowed."
      )
    );
    return;
  }

  callback(null, true);
};

export const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 10,
  },
});

// Multipart field name: file
export const uploadSingleFile = upload.single("file");

// Multipart field name: photos
export const uploadPropertyPhotos = upload.array("photos", 10);