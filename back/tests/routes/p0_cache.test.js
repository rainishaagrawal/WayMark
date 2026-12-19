import { jest } from "@jest/globals";
import request from "supertest";

const mockExecuteAiPrompt = jest.fn(async () => ({
  tripTitle: "AI Mock Plan",
  summary: "AI generated summary",
  safetyTips: ["Stay safe"],
  packingItems: [{ item: "Shoes", category: "Clothing" }],
  estimatedTotalBudget: 1200,
  days: [
    {
      dayNumber: 1,
      title: "Day 1",
      morning: [{ title: "City Walk", description: "Explore", estimatedCost: 20 }],
      afternoon: [{ title: "Lunch", description: "Local food", estimatedCost: 30 }],
      evening: [{ title: "Sunset", description: "Viewpoint", estimatedCost: 15 }],
    },
    {
      dayNumber: 2,
      title: "Day 2",
      morning: [{ title: "Museum", description: "History", estimatedCost: 25 }],
      afternoon: [{ title: "Market", description: "Crafts", estimatedCost: 30 }],
      evening: [{ title: "Dinner", description: "Cafe", estimatedCost: 35 }],
    },
  ],
}));

jest.unstable_mockModule("../../src/config/aiConfig.js", () => ({
  AI_MODELS: { groq: "mock-groq", gemini: "mock-gemini" },
  executeAiPrompt: mockExecuteAiPrompt,
  callGeminiAPI: jest.fn(),
  callGroqAPI: jest.fn(),
}));

const { default: app } = await import("../../src/app.js");
const { default: Trip } = await import("../../src/models/Trip.js");
const { default: TripDay } = await import("../../src/models/TripDay.js");

const registerUser = async (name, email) => {
  const res = await request(app).post("/api/v1/auth/register").send({
    name,
    email,
    password: "Password123!",
  });
  return { token: res.body.data.accessToken, user: res.body.data.user };
};

describe("P0-5: AI Trip Cache Isolation", () => {
  beforeEach(() => {
    mockExecuteAiPrompt.mockClear();
  });

  test("never clones a manual trip or copies another user's private notes", async () => {
    const a = await registerUser("Alice", "alice_cache@example.com");
    const b = await registerUser("Bob", "bob_cache@example.com");

    // User A creates a manual trip with private notes & 2 TripDays
    const manualRes = await request(app)
      .post("/api/v1/ai/manual-trip")
      .set("Authorization", `Bearer ${a.token}`)
      .send({
        title: "Alice Private Anniversary",
        destinationName: "Udaipur",
        startDate: "2026-12-20",
        endDate: "2026-12-21",
        notes: "PRIVATE_SECRET_NOTES_DO_NOT_LEAK",
      });
    expect(manualRes.status).toBe(201);
    const manualTripId = manualRes.body.data._id;

    const d1 = await TripDay.create({ trip: manualTripId, dayNumber: 1, date: new Date("2026-12-20"), morning: [{ title: "Secret Spot" }] });
    const d2 = await TripDay.create({ trip: manualTripId, dayNumber: 2, date: new Date("2026-12-21"), morning: [{ title: "Secret Dinner" }] });
    await Trip.findByIdAndUpdate(manualTripId, { tripDays: [d1._id, d2._id] });

    // User B asks AI planner for Udaipur (2 days) -> must NOT clone Alice's manual trip
    const planB = await request(app)
      .post("/api/v1/ai/plan-trip")
      .set("Authorization", `Bearer ${b.token}`)
      .send({
        destinationName: "Udaipur",
        startDate: "2026-12-22",
        endDate: "2026-12-23",
        budget: "MODERATE",
        interests: ["Heritage"],
        travelStyle: "SOLO",
        foodPref: "ANYTHING",
      });

    expect(planB.status).toBe(201);
    expect(mockExecuteAiPrompt).toHaveBeenCalledTimes(1);
    expect(planB.body.data.trip.title).not.toBe("Alice Private Anniversary");
    expect(planB.body.data.trip.notes).not.toContain("PRIVATE_SECRET_NOTES_DO_NOT_LEAK");
  });

  test("misses cache when interests/style differ or owner edited the trip, and strips notes on valid hit", async () => {
    const a = await registerUser("Alice2", "alice2_cache@example.com");
    const b = await registerUser("Bob2", "bob2_cache@example.com");
    const c = await registerUser("Charlie2", "charlie2_cache@example.com");

    // 1. Alice generates an AI trip with Food + SOLO + VEGAN + BUDGET
    const planA = await request(app)
      .post("/api/v1/ai/plan-trip")
      .set("Authorization", `Bearer ${a.token}`)
      .send({
        destinationName: "Jaipur",
        startDate: "2026-12-20",
        endDate: "2026-12-21",
        budget: "BUDGET",
        interests: ["Food"],
        travelStyle: "SOLO",
        foodPref: "VEGAN",
      });
    expect(planA.status).toBe(201);
    expect(mockExecuteAiPrompt).toHaveBeenCalledTimes(1);
    const aliceTripId = planA.body.data.trip._id;

    // 2. Bob has DIFFERENT interests -> MUST miss cache (not inherit Alice's Food DNA)
    const planB = await request(app)
      .post("/api/v1/ai/plan-trip")
      .set("Authorization", `Bearer ${b.token}`)
      .send({
        destinationName: "Jaipur",
        startDate: "2026-12-20",
        endDate: "2026-12-21",
        budget: "BUDGET",
        interests: ["Adventure"],
        travelStyle: "SOLO",
        foodPref: "VEGAN",
      });
    expect(planB.status).toBe(201);
    expect(mockExecuteAiPrompt).toHaveBeenCalledTimes(2);
    expect(planB.body.data.trip.aiMeta.interests).toEqual(["Adventure"]);

    // 3. Charlie has IDENTICAL params to Alice -> cache HIT, but notes stripped & aiMeta from Charlie's request
    const planC = await request(app)
      .post("/api/v1/ai/plan-trip")
      .set("Authorization", `Bearer ${c.token}`)
      .send({
        destinationName: "Jaipur",
        startDate: "2026-12-24",
        endDate: "2026-12-25",
        budget: "BUDGET",
        interests: ["Food"],
        travelStyle: "SOLO",
        foodPref: "VEGAN",
      });
    expect(planC.status).toBe(201);
    expect(mockExecuteAiPrompt).toHaveBeenCalledTimes(2); // served from cache
    expect(planC.body.data.trip.notes).toBe("");

    // 4. Alice edits her trip notes -> her trip becomes cacheable: false; subsequent request misses cache
    await request(app)
      .patch(`/api/v1/trips/${aliceTripId}/notes`)
      .set("Authorization", `Bearer ${a.token}`)
      .send({ notes: "Alice edited secret diary" });

    const aliceUpdated = await Trip.findById(aliceTripId);
    expect(aliceUpdated.cacheable).toBe(false);

    const planD = await request(app)
      .post("/api/v1/ai/plan-trip")
      .set("Authorization", `Bearer ${b.token}`)
      .send({
        destinationName: "Jaipur",
        startDate: "2026-12-26",
        endDate: "2026-12-27",
        budget: "BUDGET",
        interests: ["Food"],
        travelStyle: "SOLO",
        foodPref: "VEGAN",
      });
    expect(planD.status).toBe(201);
    expect(mockExecuteAiPrompt).toHaveBeenCalledTimes(3);
  });
});
