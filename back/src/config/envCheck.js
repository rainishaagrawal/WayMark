const REQUIRED_ENV_KEYS = [
  "MONGODB_URI",
  "JWT_SECRET",
  "REFRESH_TOKEN_SECRET",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];

/**
 * Validates critical runtime environment variables at server boot so
 * misconfigured deployments fail fast instead of serving silent fake answers.
 */
export const validateRequiredEnv = (env = process.env) => {
  if (env.NODE_ENV === "test") return;

  const missing = REQUIRED_ENV_KEYS.filter((key) => {
    const val = String(env[key] || "").trim();
    return !val || val.includes("your_") || val.includes("***");
  });

  const hasAiKey = Boolean(String(env.GROQ_API_KEY || "").trim() || String(env.GEMINI_API_KEY || "").trim());
  if (!hasAiKey) {
    missing.push("GROQ_API_KEY or GEMINI_API_KEY");
  }

  if (missing.length > 0) {
    throw new Error(`Missing required environment configuration: ${missing.join(", ")}`);
  }
};
