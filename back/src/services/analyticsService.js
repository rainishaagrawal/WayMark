import Trip from "../models/Trip.js";
import Expense from "../models/Expense.js";
import Analytics from "../models/Analytics.js";
import User from "../models/User.js";
import { getUsdExchangeRates, convertCurrency } from "../utils/currencyHelper.js";

const analyticsCache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes cache to avoid DB spam on every dashboard reload

/**
 * Analytics Service for user travel stats.
 * Recomputed on-demand (GET /analytics/user) and also triggered internally
 * whenever a trip is completed, so the dashboard graphs start empty for a
 * new user and fill in automatically as trips happen.
 */
export const getUserAnalytics = async (userId, targetCurrency = null) => {
  const userIdStr = userId.toString();
  let displayCurrency = targetCurrency ? String(targetCurrency).toUpperCase() : null;
  if (!displayCurrency) {
    const userDoc = await User.findById(userId).select("preferredCurrency");
    displayCurrency = (userDoc?.preferredCurrency || "USD").toUpperCase();
  }

  const cacheKey = `${userIdStr}_${displayCurrency}`;
  const cached = analyticsCache.get(cacheKey);
  if (cached && (Date.now() - cached.timestamp < CACHE_TTL)) {
    return cached.data;
  }

  const [trips, expenses] = await Promise.all([
    Trip.find({ user: userId }).populate("destination"),
    Expense.find({ paidBy: userId }),
  ]);

  const needsConversion = expenses.some((e) => (e.currency || "USD").toUpperCase() !== displayCurrency);
  const rates = needsConversion ? await getUsdExchangeRates() : null;
  const round2 = (n) => Math.round(n * 100) / 100;

  const totalTripsCount = trips.length;
  const completedTripsCount = trips.filter((t) => t.status === "COMPLETED").length;
  const convertedAmounts = expenses.map((item) => ({
    item,
    amount: round2(convertCurrency(item.amount, item.currency || "USD", displayCurrency, rates)),
  }));
  const totalExpensesAmount = round2(convertedAmounts.reduce((sum, entry) => sum + entry.amount, 0));

  const countriesSet = new Set();
  const travelTimeline = [];
  const topDestinationsMap = new Map();

  trips.forEach((t) => {
    if (t.destination?.country) {
      countriesSet.add(t.destination.country);
      const current = topDestinationsMap.get(t.destination.country) || 0;
      topDestinationsMap.set(t.destination.country, current + 1);
    }
    travelTimeline.push({ tripId: t._id, year: new Date(t.startDate).getFullYear(), destinationName: t.title });
  });

  const topDestinations = Array.from(topDestinationsMap.entries()).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 4);

  const currentYear = new Date().getFullYear();
  const monthlySpending = Array(12).fill(0);

  const categoryBreakdown = convertedAmounts.reduce(
    (acc, { item, amount }) => {
      acc[item.category] = round2((acc[item.category] || 0) + amount);
      
      const expDate = new Date(item.date);
      if (expDate.getFullYear() === currentYear) {
        monthlySpending[expDate.getMonth()] = round2(monthlySpending[expDate.getMonth()] + amount);
      }
      
      return acc;
    },
    { flights: 0, hotels: 0, food: 0, shopping: 0, transport: 0, activities: 0, miscellaneous: 0 }
  );

  const analytics = await Analytics.findOneAndUpdate(
    { user: userId },
    {
      $set: {
        user: userId,
        countriesVisited: Array.from(countriesSet),
        totalTripsCount,
        completedTripsCount,
        totalExpensesAmount,
        categoryBreakdown,
        travelTimeline,
      },
    },
    { upsert: true, new: true }
  );

  const result = { ...analytics.toObject(), currency: displayCurrency, monthlySpending, topDestinations };
  if (analyticsCache.size >= 500 && !analyticsCache.has(cacheKey)) {
    const oldestKey = analyticsCache.keys().next().value;
    if (oldestKey !== undefined) analyticsCache.delete(oldestKey);
  }
  analyticsCache.set(cacheKey, { data: result, timestamp: Date.now() });

  // Return extra dynamic fields not stored in the schema
  return result;
};

// Also export a helper to clear cache when trips or expenses change
export const clearUserAnalyticsCache = (userId) => {
  const prefix = `${userId.toString()}_`;
  for (const key of analyticsCache.keys()) {
    if (key === userId.toString() || key.startsWith(prefix)) {
      analyticsCache.delete(key);
    }
  }
};
