import { Router } from "express";
import rateLimit from "express-rate-limit";
import { verifyJWT } from "../middlewares/authMiddleware.js";
import { HTTP_STATUS } from "../constants.js";
import { getCurrentWeatherController, getWeatherForecastController } from "../controllers/weatherController.js";

const router = Router();
router.use(verifyJWT);

const weatherLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  keyGenerator: (req) => req.user._id.toString(),
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    statusCode: HTTP_STATUS.TOO_MANY_REQUESTS,
    message: "Too many weather requests. Please try again shortly.",
    errors: [],
  },
});

router.use(weatherLimiter);
router.get("/current", getCurrentWeatherController);
router.get("/forecast", getWeatherForecastController);

export default router;
