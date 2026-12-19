import { Router } from "express";
import { verifyJWT, authorizeRoles } from "../middlewares/authMiddleware.js";
import { validate } from "../middlewares/validationMiddleware.js";
import { adminUpdateStatusSchema, adminUpdateRoleSchema } from "../utils/validators.js";
import { USER_ROLES } from "../constants.js";
import {
  getDashboardStatsController,
  getAllUsersAdminController,
  toggleUserStatusAdminController,
  updateUserRoleAdminController,
  getAllTripsAdminController,
  deleteTripAdminController,
  getStickersAdminController,
  regenerateStickerAdminController,
  getAiLogsAdminController,
  getAuditLogsAdminController,
} from "../controllers/adminController.js";

const router = Router();
router.use(verifyJWT, authorizeRoles(USER_ROLES.ADMIN));

router.get("/dashboard", getDashboardStatsController);
router.get("/users", getAllUsersAdminController);
router.patch("/users/:id/status", validate(adminUpdateStatusSchema), toggleUserStatusAdminController);
router.patch("/users/:id/role", validate(adminUpdateRoleSchema), updateUserRoleAdminController);
router.get("/trips", getAllTripsAdminController);
router.delete("/trips/:id", deleteTripAdminController);
router.get("/stickers", getStickersAdminController);
router.post("/stickers/:id/regenerate", regenerateStickerAdminController);
router.get("/ai-logs", getAiLogsAdminController);
router.get("/audit-logs", getAuditLogsAdminController);

export default router;
