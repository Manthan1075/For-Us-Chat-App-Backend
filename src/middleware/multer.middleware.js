import multer from "multer";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const storage = multer.memoryStorage();

export const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!allowedTypes.has(file.mimetype)) return callback(new Error("Upload a JPEG, PNG, WebP, or GIF image."));
    return callback(null, true);
  },
});
