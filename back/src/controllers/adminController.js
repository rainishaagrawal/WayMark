import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { HTTP_STATUS } from "../constants.js";
import * as adminService from "../services/adminService.js";

export const getDashboardStatsController = asyncHandler(async (req, res) => {
  const stats = await adminService.getAdminDashboardStats();
  return res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, stats, "Admin dashboard statistics retrieved"));
});

export const getAllUsersAdminController = asyncHandler(async (req, res) => {
  const users = await adminService.getAllUsers(req.query);
  return res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, users, "All registered users retrieved"));
});

export const toggleUserStatusAdminController = asyncHandler(async (req, res) => {
  const updated = await adminService.toggleUserStatus(req.params.id, req.body.isActive, req.user._id);
  return res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, updated, "User account status updated"));
});

export const updateUserRoleAdminController = asyncHandler(async (req, res) => {
  const updated = await adminService.updateUserRole(req.params.id, req.body.role, req.user._id);
  return res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, updated, "User role updated"));
});

export const getAllTripsAdminController = asyncHandler(async (req, res) => {
  const trips = await adminService.getAllTrips(req.query);
  return res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, trips, "All platform trips retrieved"));
});

export const deleteTripAdminController = asyncHandler(async (req, res) => {
  const result = await adminService.deleteTripByAdmin(req.params.id, req.user._id);
  return res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, result, "Trip removed by admin"));
});

export const getStickersAdminController = asyncHandler(async (req, res) => {
  const stickers = await adminService.getAllStickers();
  return res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, stickers, "Destination stickers retrieved"));
});

export const regenerateStickerAdminController = asyncHandler(async (req, res) => {
  const sticker = await adminService.regenerateStickerByAdmin(req.params.id, req.user._id);
  return res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, sticker, "Sticker regenerated successfully"));
});

export const getAiLogsAdminController = asyncHandler(async (req, res) => {
  const logs = await adminService.getAiLogs();
  return res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, logs, "AI system usage logs retrieved"));
});

export const getAuditLogsAdminController = asyncHandler(async (req, res) => {
  const logs = await adminService.getAuditLogs(req.query);
  return res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, logs, "Admin audit logs retrieved"));
});
