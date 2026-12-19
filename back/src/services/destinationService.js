import axios from "axios";
import Destination from "../models/Destination.js";
import CURATED_DESTINATIONS from "../data/curatedDestinations.js";
import { ApiError } from "../utils/ApiError.js";
import { HTTP_STATUS } from "../constants.js";
import { getDestinationImage } from "../utils/destinationImageHelper.js";
import { escapeRegex } from "../utils/regexHelper.js";
import { getCoordinates } from "./mapService.js";

const CURATED_BY_NAME = new Map(
  CURATED_DESTINATIONS.map((d) => [d.name.toLowerCase(), d])
);
const CURATED_BY_CITY = new Map(
  CURATED_DESTINATIONS.map((d) => [d.city.toLowerCase(), d])
);

let catalogSyncPromise = null;
let catalogSynced = false;

const destListCache = new Map();
const DEST_CACHE_TTL = 5 * 60 * 1000;
const MAX_DEST_CACHE = 50;

const setDestListCache = (key, value) => {
  if (destListCache.size >= MAX_DEST_CACHE && !destListCache.has(key)) {
    const oldest = destListCache.keys().next().value;
    if (oldest !== undefined) destListCache.delete(oldest);
  }
  destListCache.set(key, value);
};

/**
 * Ensures all curated destinations exist in MongoDB and upgrades any
 * placeholder/stale records matching curated cities without breaking
 * existing Destination ObjectId references.
 */
export const seedCuratedDestinations = async () => {
  if (catalogSynced && process.env.NODE_ENV !== "test") return;

  const count = await Destination.countDocuments();
  if (count >= CURATED_DESTINATIONS.length && catalogSynced) return;

  if (catalogSyncPromise) {
    return catalogSyncPromise;
  }

  catalogSyncPromise = (async () => {
    try {
      const existingDocs = await Destination.find({})
        .select("name city country description region highlights localFood images")
        .lean();

      const existingByName = new Map(
        existingDocs.map((d) => [String(d.name || "").trim().toLowerCase(), d])
      );
      const existingByCity = new Map(
        existingDocs.map((d) => [String(d.city || "").trim().toLowerCase(), d])
      );

      const inserts = [];
      const updates = [];

      for (const item of CURATED_DESTINATIONS) {
        const match =
          existingByName.get(item.name.toLowerCase()) ||
          existingByCity.get(item.city.toLowerCase());

        if (match) {
          const isPlaceholder =
            !match.country ||
            match.country === "International" ||
            !match.region ||
            !match.highlights?.length ||
            !match.localFood?.length ||
            String(match.description || "").includes("curated by WayMark");

          if (isPlaceholder) {
            updates.push({
              updateOne: {
                filter: { _id: match._id },
                update: {
                  $set: {
                    name: item.name,
                    city: item.city,
                    country: item.country,
                    region: item.region,
                    location: { type: "Point", coordinates: item.coordinates },
                    description: item.description,
                    bestTimeToVisit: item.bestTimeToVisit,
                    highlights: item.highlights,
                    localFood: item.localFood,
                    budgetInfo: item.budgetInfo,
                    images: item.images,
                    averageRating: item.averageRating,
                    category: item.category,
                  },
                },
              },
            });
          }
          continue;
        }

        inserts.push({
          name: item.name,
          city: item.city,
          country: item.country,
          region: item.region,
          location: { type: "Point", coordinates: item.coordinates },
          description: item.description,
          bestTimeToVisit: item.bestTimeToVisit,
          highlights: item.highlights,
          localFood: item.localFood,
          budgetInfo: item.budgetInfo,
          images: item.images,
          averageRating: item.averageRating,
          category: item.category,
        });
      }

      if (updates.length > 0) {
        await Destination.bulkWrite(updates);
        destListCache.clear();
      }
      if (inserts.length > 0) {
        await Destination.insertMany(inserts, { ordered: false });
        destListCache.clear();
      }
      catalogSynced = true;
    } finally {
      catalogSyncPromise = null;
    }
  })();

  return catalogSyncPromise;
};

const enrichDestinationDoc = (doc) => {
  const plain = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
  const curated =
    CURATED_BY_NAME.get(String(plain.name || "").toLowerCase()) ||
    CURATED_BY_CITY.get(String(plain.city || "").toLowerCase());

  const daily = plain.budgetInfo?.averageDailyBudget || curated?.budgetInfo?.averageDailyBudget || 100;
  const minTotal = Math.round((daily * 4) / 50) * 50;
  const maxTotal = Math.round((daily * 7) / 50) * 50;

  return {
    ...plain,
    region: plain.region || curated?.region || "",
    tag: curated?.tag || undefined,
    tagIcon: curated?.tagIcon || undefined,
    duration: curated?.duration || (daily >= 200 ? "6 Days" : "5 Days"),
    bestSeason: plain.bestTimeToVisit?.[0] || curated?.bestSeason || undefined,
    budget: `$${minTotal.toLocaleString("en-US")} – $${maxTotal.toLocaleString("en-US")}`,
    highlights: plain.highlights?.length ? plain.highlights : curated?.highlights || [],
    food: plain.localFood?.length ? plain.localFood : curated?.localFood || [],
  };
};

export const getAllDestinations = async (queryParams = {}) => {
  await seedCuratedDestinations();

  const { category, country, region, minRating } = queryParams;
  const page = Math.max(1, parseInt(queryParams.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(queryParams.limit, 10) || 10));

  const query = {};
  if (typeof category === "string" && category.trim()) {
    const safeCat = escapeRegex(category.trim().slice(0, 40));
    if (safeCat) query.category = { $in: [new RegExp(`^${safeCat}$`, "i")] };
  }
  if (typeof country === "string" && country.trim()) {
    const safeCountry = escapeRegex(country.trim().slice(0, 50));
    if (safeCountry) query.country = new RegExp(`^${safeCountry}$`, "i");
  }
  if (typeof region === "string" && region.trim() && region.trim().toLowerCase() !== "all") {
    const safeRegion = escapeRegex(region.trim().slice(0, 40));
    if (safeRegion) query.region = new RegExp(`^${safeRegion}$`, "i");
  }
  if (minRating !== undefined) {
    const parsedRating = parseFloat(minRating);
    if (!Number.isNaN(parsedRating) && parsedRating >= 0 && parsedRating <= 5) {
      query.averageRating = { $gte: parsedRating };
    }
  }

  const cacheKey = JSON.stringify({
    category: query.category ? query.category.$in[0].source : "",
    country: query.country ? query.country.source : "",
    region: query.region ? query.region.source : "",
    minRating: query.averageRating ? query.averageRating.$gte : "",
    page,
    limit,
  });
  if (process.env.NODE_ENV !== "test") {
    const cached = destListCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < DEST_CACHE_TTL) {
      return cached.data;
    }
  }

  const skip = (page - 1) * limit;

  const [destinations, count] = await Promise.all([
    Destination.find(query).skip(skip).limit(limit).sort({ averageRating: -1, _id: 1 }).lean(),
    Destination.countDocuments(query),
  ]);

  const result = {
    destinations: destinations.map(enrichDestinationDoc),
    pagination: { total: count, page, limit, totalPages: Math.ceil(count / limit) || 1 },
  };

  if (process.env.NODE_ENV !== "test") {
    setDestListCache(cacheKey, { data: result, timestamp: Date.now() });
  }
  return result;
};

export const getDestinationById = async (id) => {
  const destination = await Destination.findById(id);
  if (!destination) throw new ApiError(HTTP_STATUS.NOT_FOUND, "Destination not found");
  return enrichDestinationDoc(destination);
};

const dynamicSearchCache = new Map();

export const searchDestinations = async (keyword) => {
  await seedCuratedDestinations();

  const raw = typeof keyword === "string" ? keyword.trim().slice(0, 80) : "";
  if (!raw) throw new ApiError(HTTP_STATUS.BAD_REQUEST, "Search keyword is required");

  const safeKeyword = escapeRegex(raw);
  if (!safeKeyword) return [];

  const regex = new RegExp(safeKeyword, "i");
  const destinations = await Destination.find({
    $or: [
      { name: regex },
      { city: regex },
      { country: regex },
      { region: regex },
      { description: regex },
      { category: { $in: [regex] } },
    ],
  })
    .sort({ averageRating: -1 })
    .limit(50)
    .lean();

  if (destinations.length > 0) {
    return destinations.map(enrichDestinationDoc);
  }

  // Skip outbound lookup for regex/symbolic probes or automated test environments
  const looksLikePlaceName = /^[a-zA-Z0-9\s,.'-]+$/.test(raw);
  if (!looksLikePlaceName || process.env.NODE_ENV === "test") {
    return [];
  }

  const cacheKey = raw.toLowerCase();
  if (dynamicSearchCache.has(cacheKey)) {
    return dynamicSearchCache.get(cacheKey);
  }

  // Dynamic geocoding lookup for any worldwide place outside the 160 curated list
  let resolvedResults = [];
  try {
    const geoPlaces = await getCoordinates(raw);
    if (Array.isArray(geoPlaces) && geoPlaces.length > 0) {
      const top = geoPlaces[0];
      const cityName = (top.displayName || raw).split(",")[0].trim();
      const countryName = top.country || "";
      const fullName = countryName ? `${cityName}, ${countryName}` : cityName;

      // Optional fast Wikipedia summary photo (non-blocking 2.5s timeout)
      let wikiImage = "";
      try {
        const wikiRes = await axios.get(
          `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cityName.replace(/\s+/g, "_"))}`,
          { headers: { "User-Agent": "WayMarkTravelApp/1.0" }, timeout: 2500 }
        );
        const candidate = wikiRes.data?.thumbnail?.source || "";
        if (candidate && !candidate.includes(".svg")) {
          wikiImage = candidate;
        }
      } catch (_) {
        // Non-blocking fallback to getDestinationImage
      }

      resolvedResults = [
        enrichDestinationDoc({
          _id: `geo-${top.placeId || cacheKey}`,
          name: fullName,
          city: cityName,
          country: countryName,
          region: countryName === "India" ? "India" : "",
          location: { type: "Point", coordinates: [top.lon || 0, top.lat || 0] },
          description: `Explore ${fullName} — discover local culture, landmarks, cuisine, and tailored itineraries.`,
          images: [wikiImage || getDestinationImage(fullName)],
          averageRating: 4.5,
          category: ["explore"],
        }),
      ];
    }
  } catch (_) {
    resolvedResults = [];
  }

  if (dynamicSearchCache.size >= 200) {
    const oldest = dynamicSearchCache.keys().next().value;
    if (oldest !== undefined) dynamicSearchCache.delete(oldest);
  }
  dynamicSearchCache.set(cacheKey, resolvedResults);
  return resolvedResults;
};

/**
 * Finds an existing Destination document by fuzzy name match, or creates a new
 * lightweight one on the fly. Checks CURATED_DESTINATIONS first so known cities
 * resolve to their real country, photo, and details instead of "International".
 */
export const findOrCreateDestinationByName = async (destinationName, { lat, lon, category = [], image } = {}) => {
  if (!destinationName) return null;

  const trimmedName = String(destinationName).trim();
  const cityName = trimmedName.split(",")[0].trim();
  const safeCity = escapeRegex(cityName);

  const existing = await Destination.findOne({
    $or: [{ name: new RegExp(`^${safeCity}$`, "i") }, { city: new RegExp(`^${safeCity}$`, "i") }],
  });

  const curated =
    CURATED_BY_NAME.get(trimmedName.toLowerCase()) ||
    CURATED_BY_CITY.get(cityName.toLowerCase());

  if (existing) return existing;

  if (curated) {
    return Destination.create({
      name: curated.name,
      city: curated.city,
      country: curated.country,
      region: curated.region,
      location: { type: "Point", coordinates: curated.coordinates },
      description: curated.description,
      bestTimeToVisit: curated.bestTimeToVisit,
      highlights: curated.highlights,
      localFood: curated.localFood,
      budgetInfo: curated.budgetInfo,
      images: image ? [image] : curated.images,
      averageRating: curated.averageRating,
      category: curated.category,
    });
  }

  const explicitCountry = trimmedName.split(",")[1]?.trim() || "";
  const resolvedImage = image || getDestinationImage(trimmedName);

  return Destination.create({
    name: trimmedName,
    city: cityName,
    country: explicitCountry || "Global",
    location: { type: "Point", coordinates: [lon || 0, lat || 0] },
    description: `Explore ${trimmedName}, curated by WayMark.`,
    category: Array.isArray(category) ? category : [category].filter(Boolean),
    images: [resolvedImage],
  });
};
