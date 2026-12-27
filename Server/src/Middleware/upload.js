import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import multer from "multer";
import { config } from "../config.js";
import { ApiError } from "../utils/apiError.js";

fs.mkdirSync(config.uploadDir, { recursive: true });

const ALLOWED_TYPES = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["application/pdf", ".pdf"],
]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, config.uploadDir),
  filename: (req, file, cb) => {
    const ext = ALLOWED_TYPES.get(file.mimetype) || path.extname(file.originalname || "").toLowerCase().slice(0, 10);
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 3 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_TYPES.has(file.mimetype)) {
      return cb(new ApiError(400, "Only JPG, PNG, WEBP or PDF files are allowed."));
    }
    return cb(null, true);
  },
});

export const organizerUpload = upload.fields([
  { name: "personalId", maxCount: 1 },
  { name: "orgRegistrationDoc", maxCount: 1 },
  { name: "experienceProof", maxCount: 1 },
]);

export function removeUploadedFiles(files) {
  if (!files || typeof files !== "object") return;
  for (const list of Object.values(files)) {
    for (const file of list || []) {
      if (file?.path) {
        fs.promises.unlink(file.path).catch(() => {});
      }
    }
  }
}
