import crypto from "crypto";
import User from "../models/User.js";
import { ApiError } from "../utils/ApiError.js";
import { HTTP_STATUS, USER_ROLES } from "../constants.js";
import { verifyRefreshToken } from "../utils/jwtHelper.js";
import { sendVerificationEmail, sendPasswordResetEmail } from "../utils/emailHelper.js";
import { createNotification } from "./notificationService.js";

export const registerUser = async (userData) => {
  const { email, password, name } = userData;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new ApiError(HTTP_STATUS.CONFLICT, "User with this email already exists");
  }

  const user = await User.create({
    ...userData,
    role: USER_ROLES.USER,
  });

  const accessToken = user.generateAccessToken();
  const refreshToken = user.generateRefreshToken();

  const rawVerifyToken = crypto.randomBytes(32).toString("hex");
  const verifyHash = crypto.createHash("sha256").update(rawVerifyToken).digest("hex");

  user.refreshToken = refreshToken;
  user.emailVerification = {
    hash: verifyHash,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  };
  await user.save({ validateBeforeSave: false });

  sendVerificationEmail(user.email, rawVerifyToken).catch((err) => console.error("Email send error:", err));

  // Explicit welcome notification on account creation (point 22) - real event,
  // not a lazy-seeded fake one.
  createNotification({
    user: user._id,
    type: "SYSTEM",
    title: "Welcome to WayMark! 🚀",
    message: `Hi ${user.name}, your AI travel engine is ready. Let's plan your first trip!`,
  }).catch((e) => console.error("Welcome notification error:", e));

  const createdUser = await User.findById(user._id).select("-password -refreshToken");

  return { user: createdUser, accessToken, refreshToken };
};

export const loginUser = async ({ email, password }) => {
  const user = await User.findOne({ email }).select("+password +refreshToken");
  if (!user) throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Invalid email or password");

  const isPasswordValid = await user.isPasswordCorrect(password);
  if (!isPasswordValid) throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Invalid email or password");

  if (!user.isActive) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, "Account has been deactivated or suspended");
  }

  const accessToken = user.generateAccessToken();
  const refreshToken = user.generateRefreshToken();

  user.refreshToken = refreshToken;
  await user.save({ validateBeforeSave: false });

  const loggedInUser = await User.findById(user._id).select("-password -refreshToken");

  return { user: loggedInUser, accessToken, refreshToken };
};

export const logoutUser = async (userId) => {
  await User.findByIdAndUpdate(userId, { $unset: { refreshToken: 1 } }, { new: true });
  return true;
};

export const refreshAccessToken = async (incomingRefreshToken) => {
  if (!incomingRefreshToken) throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Refresh token is required");

  const decoded = verifyRefreshToken(incomingRefreshToken);
  const user = await User.findById(decoded?._id).select("+refreshToken");

  if (!user || user.refreshToken !== incomingRefreshToken) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, "Invalid or expired refresh token");
  }

  const accessToken = user.generateAccessToken();
  const newRefreshToken = user.generateRefreshToken();

  user.refreshToken = newRefreshToken;
  await user.save({ validateBeforeSave: false });

  return { accessToken, refreshToken: newRefreshToken };
};

export const verifyEmail = async (token) => {
  const rawToken = String(token || "").trim();
  if (!rawToken) throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Verification token is required");

  const hash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const user = await User.findOne({
    "emailVerification.hash": hash,
    "emailVerification.expiresAt": { $gt: new Date() },
  }).select("+emailVerification.hash +emailVerification.expiresAt");

  if (!user) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Invalid or expired verification token");
  }

  user.isEmailVerified = true;
  user.emailVerification = undefined;
  await user.save({ validateBeforeSave: false });

  return { message: "Email verified successfully" };
};

export const forgotPassword = async (email) => {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });

  if (user && user.isActive) {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const hash = crypto.createHash("sha256").update(rawToken).digest("hex");
    user.passwordReset = {
      hash,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    };
    await user.save({ validateBeforeSave: false });
    sendPasswordResetEmail(user.email, rawToken).catch((err) =>
      console.error("Password reset email error:", err.message)
    );
  }

  return { message: "If that email exists, we sent a password reset link." };
};

export const resetPassword = async (token, newPassword) => {
  const rawToken = String(token || "").trim();
  if (!rawToken) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Reset token is required");
  }

  const hash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const user = await User.findOne({
    "passwordReset.hash": hash,
    "passwordReset.expiresAt": { $gt: new Date() },
  }).select("+passwordReset.hash +passwordReset.expiresAt +refreshToken");

  if (!user) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Invalid or expired reset token");
  }

  user.password = newPassword;
  user.passwordReset = undefined;
  user.refreshToken = undefined;
  await user.save();

  return { message: "Password reset successful. You can now login with your new password." };
};
