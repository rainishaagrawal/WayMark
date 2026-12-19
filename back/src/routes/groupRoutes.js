import { Router } from "express";
import rateLimit from "express-rate-limit";
import { verifyJWT } from "../middlewares/authMiddleware.js";
import { HTTP_STATUS } from "../constants.js";
import {
  createGroupTripController,
  joinGroupTripController,
  getGroupTripByIdController,
  listMyGroupTripsController,
  regenerateInviteCodeController,
  deleteGroupTripController,
} from "../controllers/groupTripController.js";

const router = Router();
router.use(verifyJWT);

const joinGroupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyGenerator: (req) => req.user._id.toString(),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    statusCode: HTTP_STATUS.TOO_MANY_REQUESTS,
    message: "Too many group invite attempts. Please try again later.",
    errors: [],
  },
});

router.get("/mine", listMyGroupTripsController);
router.post("/", createGroupTripController);
router.post("/invite", joinGroupLimiter, joinGroupTripController);
router.get("/:id", getGroupTripByIdController);
router.patch("/:id/regenerate-code", regenerateInviteCodeController);
router.delete("/:id", deleteGroupTripController);

export default router;
