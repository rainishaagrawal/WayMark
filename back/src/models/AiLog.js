import mongoose from "mongoose";

const aiLogSchema = new mongoose.Schema(
  {
    provider: { type: String, enum: ["GROQ", "GEMINI"], required: true, index: true },
    model: { type: String, required: true },
    action: { type: String, default: "AI Prompt" },
    status: { type: String, enum: ["SUCCESS", "FAILED"], required: true, index: true },
    latencyMs: { type: Number, default: 0 },
    errorMessage: { type: String, default: "" },
  },
  { timestamps: true }
);

// Auto-expire logs after 30 days to keep collection lightweight
aiLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

export const AiLog = mongoose.model("AiLog", aiLogSchema);
export default AiLog;
