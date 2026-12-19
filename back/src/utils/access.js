import mongoose from "mongoose";
import Trip from "../models/Trip.js";
import GroupTrip from "../models/GroupTrip.js";
import GroupMember from "../models/GroupMember.js";
import { ApiError } from "./ApiError.js";
import { HTTP_STATUS } from "../constants.js";

/**
 * Verifies the caller owns the trip or is an ACCEPTED member of its GroupTrip.
 * Always throws 404 on unauthorized access so trip IDs cannot be enumerated.
 */
export async function assertTripAccess(tripId, userId) {
  if (!tripId || !mongoose.isValidObjectId(tripId)) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Trip not found");
  }

  const trip = await Trip.findById(tripId);
  if (!trip) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Trip not found");
  }

  if (trip.user.equals(userId)) {
    return trip;
  }

  const group = await GroupTrip.findOne({ trip: tripId }).select("_id");
  const isMember =
    group &&
    (await GroupMember.exists({
      groupTrip: group._id,
      user: userId,
      status: "ACCEPTED",
    }));

  if (!isMember) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, "Trip not found");
  }

  return trip;
}
