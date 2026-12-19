import { Router } from "express";
import rateLimit from "express-rate-limit";
import { verifyJWT } from "../middlewares/authMiddleware.js";
import { HTTP_STATUS } from "../constants.js";
import { getCoordinatesController, getNearbyPoisController, getRouteController } from "../controllers/mapController.js";

const router = Router();
router.use(verifyJWT);

const mapLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  keyGenerator: (req) => req.user._id.toString(),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    statusCode: HTTP_STATUS.TOO_MANY_REQUESTS,
    message: "Too many map requests. Please try again shortly.",
    errors: [],
  },
});

router.use(mapLimiter);
router.get("/coordinates", getCoordinatesController);
router.get("/nearby", getNearbyPoisController);
router.get("/route", getRouteController);

export default router;
