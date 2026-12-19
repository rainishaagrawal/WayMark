import axios from "axios";
import { ApiError } from "../utils/ApiError.js";
import { HTTP_STATUS } from "../constants.js";

const OPEN_METEO_GEOCODE_URL = "https://geocoding-api.open-meteo.com/v1/search";
const OSRM_URL = "https://router.project-osrm.org/route/v1";

const axiosConfig = { headers: { "User-Agent": "WayMark-Backend/1.0 (contact@WayMark.com)" } };

const mapCache = new Map();
const MAP_CACHE_TTL = 7 * 24 * 60 * 60 * 1000; // 7 days (Map data rarely changes)
const MAX_MAP_CACHE = 500;

const setMapCache = (key, value) => {
  if (mapCache.size >= MAX_MAP_CACHE && !mapCache.has(key)) {
    const oldestKey = mapCache.keys().next().value;
    if (oldestKey !== undefined) mapCache.delete(oldestKey);
  }
  mapCache.set(key, value);
};

const COUNTRY_ALIASES = {
  usa: ["united states", "us"],
  uk: ["united kingdom", "gb"],
  uae: ["united arab emirates", "ae"],
};

export const getCoordinates = async (query) => {
  if (!query || !String(query).trim()) throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Search query is required");

  const trimmedQuery = String(query).trim();
  const cacheKey = `coord_${trimmedQuery.toLowerCase()}`;
  const cached = mapCache.get(cacheKey);
  if (cached && (Date.now() - cached.timestamp < MAP_CACHE_TTL)) return cached.data;

  try {
    const parts = trimmedQuery.split(",").map((p) => p.trim()).filter(Boolean);
    const cityPart = parts[0];
    const regionHint = parts.slice(1).join(" ").toLowerCase();

    let response = await axios.get(OPEN_METEO_GEOCODE_URL, {
      params: { name: trimmedQuery, count: 10, language: "en", format: "json" },
      timeout: 8000,
    });
    let places = response.data?.results || [];

    if (places.length === 0 && parts.length > 1) {
      response = await axios.get(OPEN_METEO_GEOCODE_URL, {
        params: { name: cityPart, count: 10, language: "en", format: "json" },
        timeout: 8000,
      });
      places = response.data?.results || [];
    }

    if (regionHint && places.length > 1) {
      const hintTargets = [regionHint, ...(COUNTRY_ALIASES[regionHint] || [])];
      const matched = places.filter((p) => {
        const hay = `${p.country || ""} ${p.country_code || ""} ${p.admin1 || ""}`.toLowerCase();
        return hintTargets.some((h) => hay.includes(h));
      });
      if (matched.length > 0) places = matched;
    }

    const cityLower = cityPart.toLowerCase();
    places.sort((a, b) => {
      const aExact = (a.name || "").toLowerCase() === cityLower ? 1 : 0;
      const bExact = (b.name || "").toLowerCase() === cityLower ? 1 : 0;
      return bExact - aExact;
    });

    const result = places.slice(0, 5).map((place) => ({
      placeId: place.id,
      displayName: [place.name, place.admin1, place.country].filter(Boolean).join(", "),
      lat: place.latitude,
      lon: place.longitude,
      type: place.feature_code || "city",
      category: "place",
      country: place.country || "",
      countryCode: place.country_code || "",
    }));

    setMapCache(cacheKey, { data: result, timestamp: Date.now() });
    return result;
  } catch (error) {
    console.error("❌ Geocoding API Error:", error.message);
    throw new ApiError(HTTP_STATUS.SERVICE_UNAVAILABLE, "Failed to geocode address");
  }
};

export const getNearbyPois = async ({ lat, lon, radius = 5000, category = "tourism" }) => {
  if (!lat || !lon) throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Latitude and Longitude are required");
  
  const cacheKey = `pois_${lat}_${lon}_${radius}_${category}`;
  const cached = mapCache.get(cacheKey);
  if (cached && (Date.now() - cached.timestamp < MAP_CACHE_TTL)) return cached.data;

  try {
    const response = await axios.get("https://nominatim.openstreetmap.org/reverse", {
      ...axiosConfig,
      params: { lat, lon, format: "json", addressdetails: 1 },
      timeout: 8000,
    });
    const result = {
      center: { lat: parseFloat(lat), lon: parseFloat(lon) },
      address: response.data.address || {},
      displayName: response.data.display_name,
      radius,
      category,
    };
    setMapCache(cacheKey, { data: result, timestamp: Date.now() });
    return result;
  } catch (error) {
    console.error("❌ Nearby POI API Error:", error.message);
    throw new ApiError(HTTP_STATUS.SERVICE_UNAVAILABLE, "Failed to fetch nearby POIs");
  }
};

export const getRoute = async ({ startLat, startLon, endLat, endLon, mode = "driving" }) => {
  if (!startLat || !startLon || !endLat || !endLon) throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Start and End coordinates are required");
  
  const cacheKey = `route_${startLat}_${startLon}_${endLat}_${endLon}_${mode}`;
  const cached = mapCache.get(cacheKey);
  if (cached && (Date.now() - cached.timestamp < MAP_CACHE_TTL)) return cached.data;

  try {
    const osrmMode = mode === "walking" ? "foot" : mode === "cycling" ? "bike" : "driving";
    const url = `${OSRM_URL}/${osrmMode}/${startLon},${startLat};${endLon},${endLat}`;
    const response = await axios.get(url, { params: { overview: "full", geometries: "geojson" }, timeout: 8000 });
    const route = response.data?.routes?.[0] || {};
    const result = { distanceMeters: route.distance, durationSeconds: route.duration, geometry: route.geometry };
    setMapCache(cacheKey, { data: result, timestamp: Date.now() });
    return result;
  } catch (error) {
    console.error("❌ OSRM Routing Error:", error.message);
    throw new ApiError(HTTP_STATUS.SERVICE_UNAVAILABLE, "Failed to calculate route");
  }
};
