import { Router } from "express";
import rateLimit from "express-rate-limit";
import { verifyJWT } from "../middlewares/authMiddleware.js";
import { validate } from "../middlewares/validationMiddleware.js";
import { HTTP_STATUS } from "../constants.js";
import {
  planTripSchema,
  createTripSchema,
  generateJournalSchema,
  aiChatSchema,
} from "../utils/validators.js";
import {
  planTripController,
  generateJournalController,
  aiChatController,
  createManualTripController,
} from "../controllers/aiController.js";

const router = Router();
router.use(verifyJWT);

const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  keyGenerator: (req) => req.user._id.toString(),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    statusCode: HTTP_STATUS.TOO_MANY_REQUESTS,
    message: "Hourly AI request limit reached. Please try again shortly.",
    errors: [],
  },
});

router.post("/plan-trip", aiLimiter, validate(planTripSchema), planTripController);
router.post("/manual-trip", validate(createTripSchema), createManualTripController);
router.post("/generate-journal", aiLimiter, validate(generateJournalSchema), generateJournalController);
router.post("/chat", aiLimiter, validate(aiChatSchema), aiChatController);

export default router;
