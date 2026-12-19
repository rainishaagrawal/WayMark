import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);
import axios from "axios";
import { Jimp } from "jimp";
import { v2 as cloudinary } from "cloudinary";
import { executeAiPrompt } from "../config/aiConfig.js";
import DestinationSticker from "../models/DestinationSticker.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONT_PUBLIC_DIR = path.resolve(__dirname, "..", "..", "..", "front", "public");
const FRONT_STICKERS_DIR = path.join(FRONT_PUBLIC_DIR, "stickers");

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const hasCloudinary = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_CLOUD_NAME !== "your_cloudinary_cloud_name" &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET &&
      !process.env.CLOUDINARY_API_SECRET.includes("***")
  );

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const CURATED_STICKERS = {
  jaipur: { country: "India", landmark: "Hawa Mahal", stickerUrl: "/stickers/jaipur.png" },
  udaipur: { country: "India", landmark: "City Palace & Lake Pichola", stickerUrl: "/stickers/udaipur.png" },
  jaisalmer: { country: "India", landmark: "Jaisalmer Fort", stickerUrl: "/stickers/jaisalmer.png" },
  jodhpur: { country: "India", landmark: "Mehrangarh Fort", stickerUrl: "/stickers/jodhpur.png" },
  indore: { country: "India", landmark: "Poha Jalebi", stickerUrl: "/poha.png?v=2" },
};

const getCuratedSticker = (destinationName) => {
  const citySlug = String(destinationName || "")
    .split(",")[0]
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  if (CURATED_STICKERS[citySlug]) {
    return CURATED_STICKERS[citySlug];
  }

  const localPng = path.join(FRONT_STICKERS_DIR, `${citySlug}.png`);
  if (citySlug && fs.existsSync(localPng)) {
    return { country: "", landmark: destinationName, stickerUrl: `/stickers/${citySlug}.png` };
  }

  return null;
};

/**
 * Pure Node.js edge-flood-fill background remover using Jimp.
 * Samples border/corner colors and smoothly feathers out connected background pixels.
 */
const removeBackgroundWithJimp = async (inputBuffer) => {
  const image = await Jimp.fromBuffer(inputBuffer);
  const { width, height, data } = image.bitmap;

  const samplePoints = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
    [Math.floor(width / 2), 0],
    [Math.floor(width / 2), height - 1],
    [0, Math.floor(height / 2)],
    [width - 1, Math.floor(height / 2)],
  ];

  let sumR = 0, sumG = 0, sumB = 0;
  for (const [sx, sy] of samplePoints) {
    const idx = (sy * width + sx) * 4;
    sumR += data[idx];
    sumG += data[idx + 1];
    sumB += data[idx + 2];
  }
  const bgR = sumR / samplePoints.length;
  const bgG = sumG / samplePoints.length;
  const bgB = sumB / samplePoints.length;

  const colorDist = (idx) => {
    const dr = data[idx] - bgR;
    const dg = data[idx + 1] - bgG;
    const db = data[idx + 2] - bgB;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  const HARD_THRESHOLD = 42;
  const SOFT_THRESHOLD = 72;
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const pos = y * width + x;
    if (visited[pos]) return;
    const idx = pos * 4;
    if (colorDist(idx) <= SOFT_THRESHOLD) {
      visited[pos] = 1;
      queue[tail++] = pos;
    }
  };

  for (let x = 0; x < width; x++) {
    tryEnqueue(x, 0);
    tryEnqueue(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    tryEnqueue(0, y);
    tryEnqueue(width - 1, y);
  }

  while (head < tail) {
    const pos = queue[head++];
    const idx = pos * 4;
    const dist = colorDist(idx);

    if (dist <= HARD_THRESHOLD) {
      data[idx + 3] = 0;
    } else {
      const alphaFactor = (dist - HARD_THRESHOLD) / (SOFT_THRESHOLD - HARD_THRESHOLD);
      data[idx + 3] = Math.round(data[idx + 3] * Math.max(0, Math.min(1, alphaFactor)));
    }

    const x = pos % width;
    const y = Math.floor(pos / width);
    tryEnqueue(x + 1, y);
    tryEnqueue(x - 1, y);
    tryEnqueue(x, y + 1);
    tryEnqueue(x, y - 1);
  }

  return await image.getBuffer("image/png");
};

const removeBackgroundBuffer = async (imageBuffer, destinationName) => {
  // 1. External bg-remove-api if configured (e.g., Hugging Face Space / Docker)
  const bgApiBase = process.env.BG_REMOVE_API_URL?.replace(/\/$/, "");
  if (bgApiBase) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const formData = new FormData();
        formData.append("image", new Blob([imageBuffer], { type: "image/png" }), "sticker.png");
        const res = await fetch(`${bgApiBase}/remove-background`, {
          method: "POST",
          body: formData,
          signal: AbortSignal.timeout(75000),
        });
        if (res.ok) {
          return Buffer.from(await res.arrayBuffer());
        }
        console.warn(`BG_REMOVE_API_URL returned ${res.status} for ${destinationName} (attempt ${attempt})`);
        if (attempt === 1 && (res.status === 502 || res.status === 503 || res.status === 504)) {
          await new Promise((r) => setTimeout(r, 5000));
          continue;
        }
        break;
      } catch (err) {
        console.warn(`BG_REMOVE_API_URL attempt ${attempt} failed:`, err.message);
        if (attempt === 1) {
          await new Promise((r) => setTimeout(r, 5000));
        }
      }
    }
  }

  // 2. Local Python rembg script if available (async, non-blocking)
  const tempIn = path.join(FRONT_STICKERS_DIR, `temp_in_${Date.now()}_${Math.floor(Math.random() * 1000)}.png`);
  const tempOut = path.join(FRONT_STICKERS_DIR, `temp_out_${Date.now()}_${Math.floor(Math.random() * 1000)}.png`);
  try {
    await fs.promises.mkdir(FRONT_STICKERS_DIR, { recursive: true });
    await fs.promises.writeFile(tempIn, imageBuffer);
    const pythonScript = path.join(__dirname, "bg_remover.py");
    const pythonCmd = process.env.PYTHON_PATH || (process.platform === "win32" ? "python" : "python3");
    await execFileAsync(pythonCmd, [pythonScript, tempIn, tempOut], { timeout: 45000 });
    if (fs.existsSync(tempOut)) {
      return await fs.promises.readFile(tempOut);
    }
  } catch (_) {
    // Python rembg unavailable on host; fall through to pure-JS Jimp remover
  } finally {
    await fs.promises.unlink(tempIn).catch(() => {});
    await fs.promises.unlink(tempOut).catch(() => {});
  }

  // 3. Pure Node.js Jimp border-color flood-fill removal (always works locally & on Render)
  return await removeBackgroundWithJimp(imageBuffer);
};

const saveTransparentSticker = async (pngBuffer, destinationName) => {
  const safeSlug = String(destinationName || "sticker")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 32);

  if (hasCloudinary()) {
    return await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: "WayMark/stickers",
          public_id: `sticker_${safeSlug}_${Date.now()}`,
          format: "png",
          resource_type: "image",
        },
        (error, result) => {
          if (error) return reject(error);
          resolve(result.secure_url);
        }
      );
      uploadStream.end(pngBuffer);
    });
  }

  fs.mkdirSync(FRONT_STICKERS_DIR, { recursive: true });
  const filename = `sticker_${Date.now()}_${Math.floor(Math.random() * 1000)}.png`;
  const filepath = path.join(FRONT_STICKERS_DIR, filename);
  fs.writeFileSync(filepath, pngBuffer);
  return `/stickers/${filename}`;
};

const isStaleOrBrokenSticker = (stickerDoc) => {
  if (!stickerDoc) return true;
  if (!stickerDoc.stickerUrl) return true;
  if (stickerDoc.country === "Unknown") return true;
  if (stickerDoc.stickerUrl.includes("image.pollinations.ai")) return true;
  return false;
};

const fetchImageWithRetry = async (url, { maxAttempts = 3, maxRetryWaitMs = 50000 } = {}) => {
  const headers = {
    Accept: "image/*",
    "User-Agent": "Mozilla/5.0 (compatible; WayMarkBot/1.0)",
  };
  if (process.env.POLLINATIONS_API_KEY) {
    headers.Authorization = `Bearer ${process.env.POLLINATIONS_API_KEY}`;
  }

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: 45000,
        headers,
      });
      const contentType = String(res.headers?.["content-type"] || "");
      if (!contentType.startsWith("image/")) {
        throw new Error(`Expected image response, got ${contentType || "unknown"}`);
      }
      return Buffer.from(res.data);
    } catch (err) {
      const status = err.response?.status;
      let retryWaitMs = attempt * 4000;
      if (err.response?.data) {
        const text = Buffer.from(err.response.data).toString("utf8");
        const match = text.match(/Retry after (\d+)s/i);
        if (match) {
          retryWaitMs = (Number(match[1]) + 2) * 1000;
        }
      }
      const canRetry = attempt < maxAttempts && (status === 402 || status === 429 || status === 503 || !status) && retryWaitMs <= maxRetryWaitMs;
      if (!canRetry) {
        throw err;
      }
      console.log(`   ⏳ Pollinations rate-limited (${status}), retrying in ${Math.round(retryWaitMs / 1000)}s...`);
      await new Promise((r) => setTimeout(r, retryWaitMs));
    }
  }
  throw new Error("Failed to download generated sticker image");
};

export const generateDestinationSticker = async (destinationName, { forceRegenerate = false, maxRetryWaitMs = 15000 } = {}) => {
  const cleanName = String(destinationName || "").trim();
  if (!cleanName) throw new Error("Destination name is required for sticker generation");

  const curated = getCuratedSticker(cleanName);
  const existingSticker = await DestinationSticker.findOne({
    destination: { $regex: new RegExp(`^${escapeRegex(cleanName)}$`, "i") },
  });

  if (curated) {
    if (existingSticker) {
      if (
        forceRegenerate ||
        existingSticker.stickerUrl !== curated.stickerUrl ||
        existingSticker.country === "Unknown"
      ) {
        existingSticker.country = curated.country || existingSticker.country;
        existingSticker.landmark = curated.landmark || existingSticker.landmark;
        existingSticker.stickerUrl = curated.stickerUrl;
        await existingSticker.save();
      }
      return existingSticker;
    }

    return await DestinationSticker.create({
      destination: cleanName,
      country: curated.country,
      landmark: curated.landmark,
      stickerUrl: curated.stickerUrl,
    });
  }

  if (existingSticker && !forceRegenerate && !isStaleOrBrokenSticker(existingSticker)) {
    return existingSticker;
  }

  const aiPrompt = `Identify the country, the single most iconic landmark or cultural symbol, and a concise 1-sentence specific visual description for a travel sticker of "${cleanName}".
Rules:
- Be 100% specific to "${cleanName}" (e.g., Udaipur -> City Palace & Lake Pichola; Santorini -> white cliffside houses & blue-domed churches of Oia; Mumbai -> Gateway of India arch overlooking the sea).
- Never return "Unknown" for a real destination.
Return strictly valid JSON: {"country": "...", "landmark": "...", "visualDescription": "..."}`;

  const fallbackMeta = {
    country: cleanName.includes(",") ? cleanName.split(",").slice(1).join(",").trim() : "",
    landmark: cleanName.split(",")[0].trim(),
    visualDescription: `Iconic landmark and scenic skyline of ${cleanName}`,
  };

  let country = fallbackMeta.country;
  let landmark = fallbackMeta.landmark;
  let visualDescription = fallbackMeta.visualDescription;

  try {
    const aiData = await executeAiPrompt(
      aiPrompt,
      "You are a geography and cultural icon expert. Always reply with strict JSON only.",
      fallbackMeta
    );
    if (aiData && !aiData.error) {
      country = aiData.country || country;
      landmark = aiData.landmark || landmark;
      visualDescription = aiData.visualDescription || visualDescription;
    }
  } catch (err) {
    console.warn("AI landmark metadata fallback used for", cleanName, err.message);
  }

  const locationContext = country ? `${landmark} in ${country}` : landmark;
  const imagePrompt = `Cute hand-drawn watercolor travel die-cut sticker of ${locationContext}. ${visualDescription}. Thick white die-cut border, vibrant colorful illustration, centered, isolated on a pure solid flat white #FFFFFF background. No shadows, no text, no watermark.`;
  const seed = Math.floor(Math.random() * 1000000);
  const pollinationsUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(imagePrompt)}?width=512&height=512&model=flux&nologo=true&seed=${seed}`;

  let finalStickerUrl = pollinationsUrl;
  try {
    const rawBuffer = await fetchImageWithRetry(pollinationsUrl, { maxAttempts: 3, maxRetryWaitMs });
    const pngBuffer = await removeBackgroundBuffer(rawBuffer, cleanName);
    finalStickerUrl = await saveTransparentSticker(pngBuffer, cleanName);
  } catch (err) {
    console.error("Sticker processing error for", cleanName, ":", err.message);
  }

  if (existingSticker) {
    existingSticker.country = country || existingSticker.country;
    existingSticker.landmark = landmark || existingSticker.landmark;
    existingSticker.stickerUrl = finalStickerUrl;
    await existingSticker.save();
    return existingSticker;
  }

  return await DestinationSticker.create({
    destination: cleanName,
    country,
    landmark,
    stickerUrl: finalStickerUrl,
  });
};
