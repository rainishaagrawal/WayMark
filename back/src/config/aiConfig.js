import "dotenv/config";
import axios from "axios";
import AiLog from "../models/AiLog.js";

export const AI_MODELS = Object.freeze({
  groq: "openai/gpt-oss-20b",
  gemini: "gemini-flash-lite-latest",
});

const recordAiLog = ({ provider, model, action = "AI Prompt", status, latencyMs, errorMessage = "" }) => {
  AiLog.create({
    provider,
    model,
    action,
    status,
    latencyMs,
    errorMessage: String(errorMessage || "").slice(0, 300),
  }).catch(() => {});
};

const getGeminiKey = () => process.env.GEMINI_API_KEY || "MOCK_GEMINI_KEY";
const getGroqKey = () => process.env.GROQ_API_KEY || "MOCK_GROQ_KEY";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

export const callGeminiAPI = async (prompt, systemInstruction = "", imageData = null) => {
  try {
    const parts = [];
    if (systemInstruction) parts.push({ text: systemInstruction });
    if (imageData) {
      parts.push({
        inlineData: {
          mimeType: imageData.mimeType,
          data: imageData.data
        }
      });
    }
    parts.push({ text: prompt });

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${AI_MODELS.gemini}:generateContent?key=${getGeminiKey()}`;
    const response = await axios.post(
      geminiUrl,
      {
        contents: [
          {
            parts: parts,
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.7,
        },
      },
      { headers: { "Content-Type": "application/json" } }
    );

    let text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("Empty response from Gemini API");
    
    // Attempt to extract JSON from markdown or raw text
    const jsonMatch = text.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (jsonMatch) {
      text = jsonMatch[0];
    } else {
      text = text.replace(/```json/gi, "").replace(/```/g, "").trim();
    }

    try {
      return JSON.parse(text);
    } catch (parseErr) {
      console.warn("JSON Parse Failed for Gemini text:", text);
      throw parseErr;
    }
  } catch (error) {
    if (error.response?.status === 429) {
      console.warn("⚠️ Gemini Quota Exceeded (429). Instantly falling back to Groq.");
    } else {
      console.warn("⚠️ Gemini API call failed, attempting Groq fallback:", error.message);
    }
    throw error;
  }
};

export const callGroqAPI = async (prompt, systemInstruction = "") => {
  try {
    const response = await axios.post(
      GROQ_URL,
      {
        model: AI_MODELS.groq,
        messages: [
          ...(systemInstruction ? [{ role: "system", content: systemInstruction }] : []),
          { role: "user", content: prompt },
        ],
        temperature: 0.5,
        max_tokens: 4096,
      },
      {
        headers: {
          Authorization: `Bearer ${getGroqKey()}`,
          "Content-Type": "application/json",
        },
        timeout: 25000,
      }
    );

    let text = response.data?.choices?.[0]?.message?.content;
    if (!text) throw new Error("Empty response from Groq API");
    
    // Attempt to extract JSON from markdown or raw text
    const jsonMatch = text.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (jsonMatch) {
      text = jsonMatch[0];
    } else {
      text = text.replace(/```json/gi, "").replace(/```/g, "").trim();
    }

    try {
      return JSON.parse(text);
    } catch (parseErr) {
      console.warn("JSON Parse Failed for Groq text:", text);
      throw parseErr;
    }
  } catch (error) {
    console.error("❌ Groq API call failed:", error.message);
    if (error.response && error.response.data) {
        console.error("Groq Error Data:", JSON.stringify(error.response.data, null, 2));
    }
    throw error;
  }
};

export const executeAiPrompt = async (prompt, systemInstruction = "", mockFallback = {}, imageData = null) => {
  // If an image is provided (e.g. Landmark Scanner), route directly to Gemini Vision
  if (imageData) {
    const start = Date.now();
    try {
      const res = await callGeminiAPI(prompt, systemInstruction, imageData);
      recordAiLog({ provider: "GEMINI", model: AI_MODELS.gemini, action: "Landmark / Vision", status: "SUCCESS", latencyMs: Date.now() - start });
      return res;
    } catch (geminiError) {
      recordAiLog({ provider: "GEMINI", model: AI_MODELS.gemini, action: "Landmark / Vision", status: "FAILED", latencyMs: Date.now() - start, errorMessage: geminiError.message });
      console.error("Gemini Vision failed:", geminiError.message);
      return mockFallback;
    }
  }

  // For text prompts (Trip Generation, Chat, Journal, etc.), prioritize Groq for ultra-fast (2-3s) generation
  console.log("   ⚡ Sending prompt to Groq API (Primary LLM)...");
  const groqStart = Date.now();
  try {
    const groqRes = await callGroqAPI(prompt, systemInstruction);
    console.log("   ⚡ Groq returned successfully!");
    recordAiLog({ provider: "GROQ", model: AI_MODELS.groq, action: "Text / Itinerary AI", status: "SUCCESS", latencyMs: Date.now() - groqStart });
    return groqRes;
  } catch (groqError) {
    recordAiLog({ provider: "GROQ", model: AI_MODELS.groq, action: "Text / Itinerary AI", status: "FAILED", latencyMs: Date.now() - groqStart, errorMessage: groqError.message });
    console.warn("   ⚠️ Groq API failed (" + groqError.message + "). Switching to Gemini (Backup LLM)...");
    const geminiStart = Date.now();
    try {
      const geminiRes = await callGeminiAPI(prompt, systemInstruction, null);
      console.log("   ✨ Gemini returned successfully!");
      recordAiLog({ provider: "GEMINI", model: AI_MODELS.gemini, action: "Backup LLM", status: "SUCCESS", latencyMs: Date.now() - geminiStart });
      return geminiRes;
    } catch (geminiError) {
      recordAiLog({ provider: "GEMINI", model: AI_MODELS.gemini, action: "Backup LLM", status: "FAILED", latencyMs: Date.now() - geminiStart, errorMessage: geminiError.message });
      console.error("   💥 Both Groq and Gemini failed (" + geminiError.message + ").");
      return mockFallback;
    }
  }
};
