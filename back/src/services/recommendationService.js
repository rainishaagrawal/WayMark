import User from "../models/User.js";
import TravelDNA from "../models/TravelDNA.js";
import Wishlist from "../models/Wishlist.js";
import Trip from "../models/Trip.js";
import Destination from "../models/Destination.js";
import { destinationsDB } from "../data/staticRecommendations.js";
import { getDestinationImage } from "../utils/destinationImageHelper.js";

const recommendationCache = new Map();
const CACHE_TTL = 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;

const setBoundedCache = (key, value) => {
  if (recommendationCache.size >= MAX_CACHE_ENTRIES && !recommendationCache.has(key)) {
    const oldestKey = recommendationCache.keys().next().value;
    if (oldestKey !== undefined) recommendationCache.delete(oldestKey);
  }
  recommendationCache.set(key, value);
};

export const getPersonalizedRecommendations = async (userId) => {
  const userIdStr = userId.toString();
  const cached = recommendationCache.get(userIdStr);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }

  const [user, travelDna, wishlist, history] = await Promise.all([
    User.findById(userId).select("-password -refreshToken"),
    TravelDNA.findOne({ user: userId }),
    Wishlist.find({ user: userId }).populate("destination"),
    Trip.find({ user: userId }).limit(10).populate("destination", "name"),
  ]);

  const hasSignal =
    (user?.travelInterests?.length || 0) > 0 ||
    history.length > 0 ||
    wishlist.length > 0 ||
    !!travelDna;

  let userTags = [];
  if (user?.travelInterests) userTags.push(...user.travelInterests);
  if (travelDna?.topStyles) userTags.push(...travelDna.topStyles);
  if (travelDna?.foodPreference) userTags.push(travelDna.foodPreference);
  userTags = userTags.map((t) => String(t).toLowerCase());

  // Aggregate destination popularity counts only (never expose other users' trip details)
  let candidateDestinations = [];
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const popularCounts = await Trip.aggregate([
      {
        $match: {
          status: "PLANNED",
          isAiGenerated: true,
          destination: { $ne: null },
          createdAt: { $gte: thirtyDaysAgo },
        },
      },
      { $group: { _id: "$destination", tripCount: { $sum: 1 } } },
      { $sort: { tripCount: -1 } },
      { $limit: 12 },
    ]);

    if (popularCounts.length >= 3) {
      const destIds = popularCounts.map((p) => p._id);
      const destDocs = await Destination.find({ _id: { $in: destIds } })
        .select("name category")
        .lean();
      const destMap = new Map(destDocs.map((d) => [d._id.toString(), d]));

      candidateDestinations = popularCounts
        .map((p) => {
          const dest = destMap.get(p._id.toString());
          if (!dest) return null;
          return {
            name: dest.name,
            tags: (dest.category || []).map((c) => String(c).toLowerCase()),
            popularityCount: p.tripCount,
            reason: `Trending with ${p.tripCount} traveler${p.tripCount === 1 ? "" : "s"} on WayMark`,
            hotels: [{ name: "Recommended Stay", priceLevel: "MODERATE" }],
            restaurants: [{ name: "Local Favorites", cuisine: "Regional" }],
          };
        })
        .filter(Boolean);
    }
  } catch (err) {
    console.warn("Failed to aggregate destination counts, falling back to curated list:", err.message);
  }

  if (candidateDestinations.length < 3) {
    candidateDestinations = destinationsDB;
  }

  const scoredDestinations = candidateDestinations
    .filter((dest) => {
      const destBase = dest.name.split(",")[0].toLowerCase();
      const hasVisited = history.some(
        (trip) =>
          trip.title?.toLowerCase().includes(destBase) ||
          trip.destination?.name?.toLowerCase().includes(destBase)
      );
      return !hasVisited;
    })
    .map((dest, index) => {
      let score = 0;

      // Deterministic trending score when user has no history/tags
      if (!hasSignal) {
        score = typeof dest.popularityCount === "number"
          ? Math.min(25, dest.popularityCount * 5)
          : Math.max(5, 25 - index * 3);
      }

      (dest.tags || []).forEach((tag) => {
        if (userTags.some((uTag) => uTag.includes(tag) || tag.includes(uTag))) {
          score += 20;
        }
      });

      return { ...dest, score, orderIndex: index };
    });

  scoredDestinations.sort((a, b) => b.score - a.score || a.orderIndex - b.orderIndex);
  const top3 = scoredDestinations.slice(0, 3);

  const recommendations = {
    recommendedDestinations: top3.map((d) => ({
      name: d.name,
      reason: d.reason,
      matchingScore: Math.min(Math.round(70 + d.score), 99),
      image: getDestinationImage(d.name),
    })),
    recommendedHotels: top3.map((d) => d.hotels?.[0] || { name: "Recommended Stay", priceLevel: "MODERATE" }),
    recommendedRestaurants: top3.map((d) => d.restaurants?.[0] || { name: "Local Favorites", cuisine: "Regional" }),
  };

  setBoundedCache(userIdStr, { data: recommendations, timestamp: Date.now() });
  return recommendations;
};

export const getDestinationRecommendations = async (userId, searchParams) => {
  return await getPersonalizedRecommendations(userId);
};
