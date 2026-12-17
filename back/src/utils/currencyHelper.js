import axios from "axios";

const RATES_CACHE_TTL = 6 * 60 * 60 * 1000; // 6 hours
let cachedUsdRates = null;
let cachedAt = 0;

/**
 * Fetches USD-based exchange rates (cached in memory for 6 hours).
 * Falls back gracefully to null if offline so 1:1 display still works without crashing.
 */
export const getUsdExchangeRates = async () => {
  if (cachedUsdRates && Date.now() - cachedAt < RATES_CACHE_TTL) {
    return cachedUsdRates;
  }

  try {
    const res = await axios.get("https://open.er-api.com/v6/latest/USD", { timeout: 5000 });
    if (res.data?.result === "success" && res.data?.rates) {
      cachedUsdRates = res.data.rates;
      cachedAt = Date.now();
      return cachedUsdRates;
    }
  } catch (_) {
    // Try secondary CDN fallback
  }

  try {
    const res = await axios.get(
      "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json",
      { timeout: 5000 }
    );
    const inner = res.data?.usd;
    if (inner) {
      cachedUsdRates = Object.fromEntries(
        Object.entries(inner).map(([k, v]) => [k.toUpperCase(), v])
      );
      cachedAt = Date.now();
      return cachedUsdRates;
    }
  } catch (_) {
    // Ignore network error; return stale cache if available
  }

  return cachedUsdRates;
};

/**
 * Converts an amount from `fromCurrency` to `toCurrency` using USD as pivot.
 */
export const convertCurrency = (amount, fromCurrency = "USD", toCurrency = "USD", rates = null) => {
  const num = Number(amount) || 0;
  const from = String(fromCurrency || "USD").toUpperCase();
  const to = String(toCurrency || "USD").toUpperCase();

  if (from === to || !rates) return num;

  const fromRate = from === "USD" ? 1 : rates[from];
  const toRate = to === "USD" ? 1 : rates[to];

  if (!fromRate || !toRate) return num;

  const inUsd = num / fromRate;
  return inUsd * toRate;
};
