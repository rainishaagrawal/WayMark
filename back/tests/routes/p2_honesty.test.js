import { jest } from "@jest/globals";
import request from "supertest";

const mockExecuteAiPrompt = jest.fn(async (_prompt, _sys, mockFallback) => mockFallback);

jest.unstable_mockModule("../../src/config/aiConfig.js", () => ({
  AI_MODELS: { groq: "mock-groq", gemini: "mock-gemini" },
  executeAiPrompt: mockExecuteAiPrompt,
  callGeminiAPI: jest.fn(),
  callGroqAPI: jest.fn(),
}));

const { default: app } = await import("../../src/app.js");
const { validateRequiredEnv } = await import("../../src/config/envCheck.js");
const { default: Expense } = await import("../../src/models/Expense.js");
const { default: ExpenseSplit } = await import("../../src/models/ExpenseSplit.js");
const { default: TravelMemory } = await import("../../src/models/TravelMemory.js");

const registerUser = async (name, email) => {
  const res = await request(app).post("/api/v1/auth/register").send({
    name,
    email,
    password: "Password123!",
  });
  return { token: res.body.data.accessToken, user: res.body.data.user };
};

describe("Phase 3 (P2-3, P2-4, P2-8, P2-10): Honest Features & Cleanup", () => {
  test("P2-3: validateRequiredEnv fails fast when required keys are missing in production", () => {
    expect(() => validateRequiredEnv({ NODE_ENV: "production" })).toThrow(/Missing required environment/);
    expect(() =>
      validateRequiredEnv({
        NODE_ENV: "production",
        MONGODB_URI: "mongodb://localhost/test",
        JWT_SECRET: "secret",
        REFRESH_TOKEN_SECRET: "refresh",
        CLOUDINARY_CLOUD_NAME: "cloud",
        CLOUDINARY_API_KEY: "key",
        CLOUDINARY_API_SECRET: "sec",
        GROQ_API_KEY: "groq",
      })
    ).not.toThrow();
  });

  test("P2-3: AI chat returns 503 when both AI providers fail instead of silent canned reply", async () => {
    const u = await registerUser("Chat Fail", "chatfail_p2@example.com");
    const res = await request(app)
      .post("/api/v1/ai/chat")
      .set("Authorization", `Bearer ${u.token}`)
      .send({ message: "Where should I eat in Jaipur?" });

    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
  });

  test("F7/F9 upload guard: rejects .svg image uploads and accepts valid PNG through Multer 2.x", async () => {
    const u = await registerUser("SVG Blocker", "svg_p2@example.com");
    const res = await request(app)
      .post("/api/v1/memory/upload")
      .set("Authorization", `Bearer ${u.token}`)
      .attach("image", Buffer.from("<svg><script>alert(1)</script></svg>"), {
        filename: "evil.svg",
        contentType: "image/svg+xml",
      });

    expect(res.status).toBe(400);

    // Valid PNG passes Multer 2.x filter & hits Cloudinary guard (503 when unconfigured in test env)
    const pngRes = await request(app)
      .post("/api/v1/memory/upload")
      .set("Authorization", `Bearer ${u.token}`)
      .attach("image", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), {
        filename: "photo.png",
        contentType: "image/png",
      });
    expect(pngRes.status).toBe(503);
  });

  test("P2-4: personalized recommendations are deterministic with no trip history", async () => {
    const u = await registerUser("Cold Start", "coldstart_p2@example.com");
    const r1 = await request(app)
      .get("/api/v1/recommendations/personalized")
      .set("Authorization", `Bearer ${u.token}`);
    const r2 = await request(app)
      .get("/api/v1/recommendations/personalized")
      .set("Authorization", `Bearer ${u.token}`);

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r1.body.data.recommendedDestinations).toEqual(r2.body.data.recommendedDestinations);
  });

  test("P2-8: deleting a trip removes all member expenses, splits, and unlinks memories", async () => {
    const owner = await registerUser("Owner Del", "ownerdel_p2@example.com");
    const friend = await registerUser("Friend Del", "frienddel_p2@example.com");

    const tripRes = await request(app)
      .post("/api/v1/ai/manual-trip")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({
        title: "Cascade Delete Trip",
        destinationName: "Jodhpur",
        startDate: "2026-12-10",
        endDate: "2026-12-12",
      });
    const tripId = tripRes.body.data._id;

    const grpRes = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ tripId });
    await request(app)
      .post("/api/v1/groups/invite")
      .set("Authorization", `Bearer ${friend.token}`)
      .send({ inviteCode: grpRes.body.data.inviteCode });

    // Friend adds an expense on Owner's trip
    const friendExp = await request(app)
      .post("/api/v1/expenses")
      .set("Authorization", `Bearer ${friend.token}`)
      .send({ tripId, amount: 45, category: "food" });
    expect(friendExp.status).toBe(201);

    await ExpenseSplit.create({
      expense: friendExp.body.data._id,
      user: owner.user._id,
      splitAmount: 22.5,
    });

    const mem = await request(app)
      .post("/api/v1/memory")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ type: "note", summary: "Fort view", tripRef: tripId });
    expect(mem.status).toBe(201);

    const delRes = await request(app)
      .delete(`/api/v1/trips/${tripId}`)
      .set("Authorization", `Bearer ${owner.token}`);
    expect(delRes.status).toBe(200);

    expect(await Expense.countDocuments({ trip: tripId })).toBe(0);
    expect(await ExpenseSplit.countDocuments({ expense: friendExp.body.data._id })).toBe(0);
    const updatedMem = await TravelMemory.findById(mem.body.data._id);
    expect(updatedMem.tripRef).toBeUndefined();
  });

  test("P2-10: caps destination listing limit at 50", async () => {
    const res = await request(app).get("/api/v1/destinations?limit=1000000");
    expect(res.status).toBe(200);
    expect(res.body.data.pagination.limit).toBe(50);
  });
});
