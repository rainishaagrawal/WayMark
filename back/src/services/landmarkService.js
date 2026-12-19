import Joi from "joi";
import { executeAiPrompt } from "../config/aiConfig.js";
import { getCoordinates, getNearbyPois } from "./mapService.js";
import { ApiError } from "../utils/ApiError.js";
import { HTTP_STATUS } from "../constants.js";

const landmarkOutputSchema = Joi.object({
  landmarkName: Joi.string().min(1).max(200).required(),
  city: Joi.string().max(150).allow("").default(""),
  country: Joi.string().max(150).allow("").default(""),
  historicalFacts: Joi.array().items(Joi.string().max(500)).default([]),
  architecturalStyle: Joi.string().max(200).allow("").default(""),
}).unknown(true);

export const detectLandmarkFromImage = async (fileBuffer, mimeType = "image/jpeg") => {
  const prompt = `Analyze this uploaded landmark image. Identify the landmark name, city, country, historical significance, architectural style, and interesting facts. Respond strictly in JSON: {"landmarkName": "String", "city": "String", "country": "String", "historicalFacts": ["String"], "architecturalStyle": "String"}`;

  const mockFallback = {
    landmarkName: "Eiffel Tower",
    city: "Paris",
    country: "France",
    historicalFacts: [
      "Constructed from 1887 to 1889 as the entrance to the 1889 World's Fair.",
      "Named after the engineer Gustave Eiffel.",
    ],
    architecturalStyle: "Wrought-iron lattice tower",
  };

  const imageData = {
    mimeType,
    data: fileBuffer.toString("base64"),
  };

  const detectionResult = await executeAiPrompt(prompt, "You are a Vision AI for Landmark Detection.", mockFallback, imageData);

  if (detectionResult === mockFallback) {
    throw new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      "Landmark Vision service is currently unavailable. Please try again later."
    );
  }

  const { error, value: validatedResult } = landmarkOutputSchema.validate(detectionResult);
  if (error) {
    throw new ApiError(HTTP_STATUS.BAD_GATEWAY, "Vision AI returned an invalid landmark format. Please try again.");
  }

  let nearbyPois = null;
  try {
    const coords = await getCoordinates(`${validatedResult.landmarkName}, ${validatedResult.city}`);
    if (coords?.length > 0) {
      nearbyPois = await getNearbyPois({ lat: coords[0].lat, lon: coords[0].lon });
    }
  } catch (err) {
    console.warn("Nearby POI lookup skipped:", err.message);
  }

  return { landmark: validatedResult, nearbyPois };
};
