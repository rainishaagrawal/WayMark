export const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

const memoryCache = new Map();

/**
 * Read a complete cached list for the current browser window session if it is
 * newer than maxAgeMs (defaults to 6 hours). Independent of auth login/logout.
 */
export const getSessionCache = (key, maxAgeMs = SIX_HOURS_MS) => {
  const now = Date.now();
  const mem = memoryCache.get(key);
  if (mem && mem.complete && Array.isArray(mem.items) && mem.items.length > 0) {
    if (now - mem.cachedAt < maxAgeMs) {
      return mem.items;
    }
    memoryCache.delete(key);
  }

  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed?.complete &&
      Array.isArray(parsed.items) &&
      parsed.items.length > 0 &&
      typeof parsed.cachedAt === 'number' &&
      now - parsed.cachedAt < maxAgeMs
    ) {
      memoryCache.set(key, parsed);
      return parsed.items;
    }
    sessionStorage.removeItem(key);
  } catch {
    // Ignore storage read/parse errors (e.g. restricted browser contexts)
  }
  return null;
};

/**
 * Persist a complete list in memory + sessionStorage so it lasts for 6 hours
 * or until the browser window/system closes.
 */
export const setSessionCache = (key, items) => {
  if (!Array.isArray(items) || items.length === 0) return;
  const payload = { complete: true, cachedAt: Date.now(), items };
  memoryCache.set(key, payload);
  try {
    sessionStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore quota exceeded; in-memory cache still serves the active SPA session
  }
};
