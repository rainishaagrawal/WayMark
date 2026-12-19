import User from "../models/User.js";
import Trip from "../models/Trip.js";
import TripDay from "../models/TripDay.js";
import Destination from "../models/Destination.js";
import DestinationSticker from "../models/DestinationSticker.js";
import Expense from "../models/Expense.js";
import ExpenseSplit from "../models/ExpenseSplit.js";
import PackingChecklist from "../models/PackingChecklist.js";
import TravelJournal from "../models/TravelJournal.js";
import TravelMemory from "../models/TravelMemory.js";
import GroupTrip from "../models/GroupTrip.js";
import GroupMember from "../models/GroupMember.js";
import AiLog from "../models/AiLog.js";
import AdminAuditLog from "../models/AdminAuditLog.js";
import { AI_MODELS } from "../config/aiConfig.js";
import { ApiError } from "../utils/ApiError.js";
import { HTTP_STATUS } from "../constants.js";
import { generateDestinationSticker } from "./stickerService.js";

const escapeRegex = (str) =>
  String(str || "")
    .slice(0, 50)
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const clampPagination = (pageRaw, limitRaw) => {
  const page = Math.max(1, parseInt(pageRaw, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(limitRaw, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
};

const writeAuditLog = async (adminId, action, targetType, targetId, details = "") => {
  try {
    await AdminAuditLog.create({
      admin: adminId,
      action,
      targetType,
      targetId: String(targetId || ""),
      details,
    });
  } catch (err) {
    console.warn("Admin audit log error:", err.message);
  }
};

export const getAdminDashboardStats = async () => {
  const [
    totalUsers,
    activeUsers,
    totalAdmins,
    totalTrips,
    completedTrips,
    totalDestinations,
    totalStickers,
    totalExpensesCount,
    recentAuditLogs,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ isActive: true }),
    User.countDocuments({ role: "ADMIN" }),
    Trip.countDocuments(),
    Trip.countDocuments({ status: "COMPLETED" }),
    Destination.countDocuments(),
    DestinationSticker.countDocuments(),
    Expense.countDocuments(),
    AdminAuditLog.find()
      .populate("admin", "name email")
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
  ]);

  return {
    totalUsers,
    activeUsers,
    totalAdmins,
    totalTrips,
    completedTrips,
    totalDestinations,
    totalStickers,
    totalExpensesCount,
    systemStatus: "HEALTHY",
    recentAuditLogs,
  };
};

export const getAllUsers = async (queryParams = {}) => {
  const { page, limit, skip } = clampPagination(queryParams.page, queryParams.limit);
  const filter = {};

  if (queryParams.search) {
    const regex = new RegExp(escapeRegex(queryParams.search.trim()), "i");
    filter.$or = [{ name: regex }, { email: regex }];
  }
  if (queryParams.role && ["USER", "ADMIN"].includes(queryParams.role)) {
    filter.role = queryParams.role;
  }
  if (queryParams.status === "ACTIVE") filter.isActive = true;
  if (queryParams.status === "SUSPENDED") filter.isActive = false;

  const [users, total] = await Promise.all([
    User.find(filter)
      .select("-password -refreshToken")
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 })
      .lean(),
    User.countDocuments(filter),
  ]);

  return { users, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 } };
};

export const toggleUserStatus = async (targetUserId, isActive, adminId) => {
  if (String(targetUserId) === String(adminId) && !isActive) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, "You cannot suspend your own admin account");
  }

  const updateOp = isActive
    ? { $set: { isActive: true } }
    : { $set: { isActive: false }, $unset: { refreshToken: 1 } };

  const user = await User.findByIdAndUpdate(targetUserId, updateOp, { new: true }).select("-password -refreshToken");
  if (!user) throw new ApiError(HTTP_STATUS.NOT_FOUND, "User not found");

  await writeAuditLog(
    adminId,
    isActive ? "USER_ACTIVATED" : "USER_SUSPENDED",
    "User",
    user._id,
    `${user.email} set to ${isActive ? "ACTIVE" : "SUSPENDED"}`
  );

  return user;
};

export const updateUserRole = async (targetUserId, role, adminId) => {
  if (String(targetUserId) === String(adminId) && role !== "ADMIN") {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, "You cannot remove your own admin role");
  }

  const user = await User.findByIdAndUpdate(
    targetUserId,
    { $set: { role } },
    { new: true }
  ).select("-password -refreshToken");

  if (!user) throw new ApiError(HTTP_STATUS.NOT_FOUND, "User not found");

  await writeAuditLog(
    adminId,
    "USER_ROLE_UPDATED",
    "User",
    user._id,
    `${user.email} role updated to ${role}`
  );

  return user;
};

export const getAllTrips = async (queryParams = {}) => {
  const { page, limit, skip } = clampPagination(queryParams.page, queryParams.limit);
  const filter = {};

  if (queryParams.search) {
    const regex = new RegExp(escapeRegex(queryParams.search.trim()), "i");
    filter.$or = [{ title: regex }, { destinationName: regex }];
  }
  if (queryParams.status && ["PLANNED", "ONGOING", "COMPLETED", "CANCELLED"].includes(queryParams.status)) {
    filter.status = queryParams.status;
  }

  const [trips, total] = await Promise.all([
    Trip.find(filter)
      .populate("user", "name email")
      .populate("destination", "name city country")
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 })
      .lean(),
    Trip.countDocuments(filter),
  ]);

  return { trips, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 } };
};

export const deleteTripByAdmin = async (tripId, adminId) => {
  const trip = await Trip.findById(tripId);
  if (!trip) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Trip not found");

  const expenses = await Expense.find({ trip: tripId }).select("_id").lean();
  const expenseIds = expenses.map((e) => e._id);

  const groupTrips = await GroupTrip.find({ trip: tripId }).select("_id").lean();
  const groupIds = groupTrips.map((g) => g._id);

  await Promise.all([
    TripDay.deleteMany({ trip: tripId }),
    ExpenseSplit.deleteMany({ expense: { $in: expenseIds } }),
    Expense.deleteMany({ trip: tripId }),
    PackingChecklist.deleteMany({ trip: tripId }),
    TravelJournal.deleteMany({ trip: tripId }),
    TravelMemory.updateMany({ tripRef: tripId }, { $unset: { tripRef: 1 } }),
    GroupMember.deleteMany({ groupTrip: { $in: groupIds } }),
    GroupTrip.deleteMany({ trip: tripId }),
  ]);

  await trip.deleteOne();

  await writeAuditLog(
    adminId,
    "TRIP_DELETED",
    "Trip",
    tripId,
    `Deleted trip "${trip.destinationName || trip.title}"`
  );

  return { deletedTripId: tripId };
};

export const getAllStickers = async () => {
  return await DestinationSticker.find().sort({ updatedAt: -1 }).lean();
};

export const regenerateStickerByAdmin = async (stickerId, adminId) => {
  const existing = await DestinationSticker.findById(stickerId);
  if (!existing) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Sticker record not found");

  const updated = await generateDestinationSticker(existing.destination, { forceRegenerate: true });
  await Trip.updateMany(
    { destinationName: existing.destination, status: "COMPLETED" },
    { $set: { stickerUrl: updated.stickerUrl, landmark: updated.landmark } }
  );

  await writeAuditLog(
    adminId,
    "STICKER_REGENERATED",
    "DestinationSticker",
    stickerId,
    `Regenerated sticker for "${existing.destination}"`
  );

  return updated;
};

export const getAiLogs = async () => {
  const [totalAiPromptsProcessed, successCount, latencyAgg, recentLogs] = await Promise.all([
    AiLog.countDocuments(),
    AiLog.countDocuments({ status: "SUCCESS" }),
    AiLog.aggregate([{ $group: { _id: null, avgLatency: { $avg: "$latencyMs" } } }]),
    AiLog.find().sort({ createdAt: -1 }).limit(20).lean(),
  ]);

  const averageLatencyMs = Math.round(latencyAgg[0]?.avgLatency || 0);
  const successRate =
    totalAiPromptsProcessed > 0
      ? Math.round((successCount / totalAiPromptsProcessed) * 100)
      : 100;

  return {
    totalAiPromptsProcessed,
    averageLatencyMs,
    successRate,
    activeModels: [AI_MODELS.groq, AI_MODELS.gemini],
    recentLogs: recentLogs.map((log) => ({
      _id: log._id,
      timestamp: log.createdAt,
      provider: log.provider,
      model: log.model,
      action: log.action,
      status: log.status,
      latencyMs: log.latencyMs,
      errorMessage: log.errorMessage || "",
    })),
  };
};

export const getAuditLogs = async (queryParams = {}) => {
  const { page, limit, skip } = clampPagination(queryParams.page, queryParams.limit);
  const [logs, total] = await Promise.all([
    AdminAuditLog.find()
      .populate("admin", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AdminAuditLog.countDocuments(),
  ]);

  return { logs, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 } };
};
