import { Router } from "express";
import rateLimit from "express-rate-limit";
import { validate } from "../middlewares/validationMiddleware.js";
import { verifyJWT } from "../middlewares/authMiddleware.js";
import { HTTP_STATUS } from "../constants.js";
import { registerSchema, loginSchema, forgotPasswordSchema, resetPasswordSchema } from "../utils/validators.js";
import {
  registerController,
  loginController,
  logoutController,
  refreshTokenController,
  verifyEmailController,
  forgotPasswordController,
  resetPasswordController,
} from "../controllers/authController.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === "OPTIONS",
  message: {
    success: false,
    statusCode: HTTP_STATUS.TOO_MANY_REQUESTS,
    message: "Too many authentication attempts. Please try again later.",
    errors: [],
  },
});

router.post("/register", authLimiter, validate(registerSchema), registerController);
router.post("/login", authLimiter, validate(loginSchema), loginController);
router.post("/refresh-token", authLimiter, refreshTokenController);
router.post("/forgot-password", authLimiter, validate(forgotPasswordSchema), forgotPasswordController);
router.post("/reset-password", authLimiter, validate(resetPasswordSchema), resetPasswordController);
router.get("/verify-email", verifyEmailController);
router.post("/logout", verifyJWT, logoutController);

export default router;
