import multer from "multer";
import { ApiError } from "../utils/ApiError.js";
import { HTTP_STATUS } from "../constants.js";

const storage = multer.memoryStorage();
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);

export const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(String(file.mimetype || "").toLowerCase())) {
      cb(null, true);
    } else {
      cb(new ApiError(HTTP_STATUS.BAD_REQUEST, "Only JPEG, PNG, and WebP images up to 5 MB are allowed."), false);
    }
  },
});

export default upload;
