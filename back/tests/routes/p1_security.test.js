import { jest } from "@jest/globals";
import request from "supertest";

const mockExecuteAiPrompt = jest.fn(async () => ({
  reply: "Visit Jaipur palaces and try local cuisine.",
  suggestions: ["Hawa Mahal", "Amber Fort"],
}));

jest.unstable_mockModule("../../src/config/aiConfig.js", () => ({
  AI_MODELS: { groq: "mock-groq", gemini: "mock-gemini" },
  executeAiPrompt: mockExecuteAiPrompt,
  callGeminiAPI: jest.fn(),
  callGroqAPI: jest.fn(),
}));

const { default: app } = await import("../../src/app.js");
const { default: Trip } = await import("../../src/models/Trip.js");
const { default: GroupTrip } = await import("../../src/models/GroupTrip.js");
const { default: Expense } = await import("../../src/models/Expense.js");
const { default: User } = await import("../../src/models/User.js");

const registerUser = async (name, email, password = "Password123!") => {
  const res = await request(app).post("/api/v1/auth/register").send({
    name,
    email,
    password,
  });
  return {
    token: res.body.data.accessToken,
    refreshToken: res.body.data.refreshToken,
    user: res.body.data.user,
  };
};

describe("Phase 2 (P1-1..P1-9) Security & Hardening", () => {
  test("P1-1 & P1-9: sets trust proxy, CSP header, and auth/AI rate-limit headers", async () => {
    expect(app.get("trust proxy")).toBe(1);

    const loginRes = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "nobody@example.com", password: "Password123!" });
    expect(loginRes.headers["content-security-policy"]).toContain("default-src 'none'");
    expect(loginRes.headers["ratelimit-limit"]).toBeTruthy();

    const u = await registerUser("Rate User", "rate_p1@example.com");
    const aiRes = await request(app)
      .post("/api/v1/ai/chat")
      .set("Authorization", `Bearer ${u.token}`)
      .send({ message: "Best places in Udaipur?" });
    expect(aiRes.status).toBe(200);
    expect(aiRes.headers["ratelimit-limit"]).toBe("30");
  });

  test("P1-2: escapes ReDoS / regex metacharacters in destination search", async () => {
    const res = await request(app).get("/api/v1/destinations/search?q=(a%2B)%2B%5B.*");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test("P1-3: trip completion returns immediately without blocking on sticker generation", async () => {
    const u = await registerUser("Trip Finisher", "finish_p1@example.com");
    const tripRes = await request(app)
      .post("/api/v1/ai/manual-trip")
      .set("Authorization", `Bearer ${u.token}`)
      .send({
        title: "Quick Trip",
        destinationName: "Mumbai",
        startDate: "2026-12-01",
        endDate: "2026-12-03",
      });
    const tripId = tripRes.body.data._id;

    const completeRes = await request(app)
      .patch(`/api/v1/trips/${tripId}/complete`)
      .set("Authorization", `Bearer ${u.token}`);
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.trip.status).toBe("COMPLETED");
  });

  test("P1-5: validates payer membership, amount > 0, minor units, zero-sum splits, and isSettled", async () => {
    const a = await registerUser("Payer A", "payera_p1@example.com");
    const b = await registerUser("Member B", "memberb_p1@example.com");
    const outsider = await registerUser("Outsider C", "outsider_p1@example.com");

    const tripRes = await request(app)
      .post("/api/v1/ai/manual-trip")
      .set("Authorization", `Bearer ${a.token}`)
      .send({
        title: "Group Expense Trip",
        destinationName: "Jaipur",
        startDate: "2026-12-10",
        endDate: "2026-12-12",
      });
    const tripId = tripRes.body.data._id;

    const grpRes = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${a.token}`)
      .send({ tripId });
    await request(app)
      .post("/api/v1/groups/invite")
      .set("Authorization", `Bearer ${b.token}`)
      .send({ inviteCode: grpRes.body.data.inviteCode });

    // Reject negative amount
    const negRes = await request(app)
      .post("/api/v1/expenses")
      .set("Authorization", `Bearer ${a.token}`)
      .send({ tripId, amount: -50, category: "food" });
    expect(negRes.status).toBe(400);

    // Reject non-member paidBy
    const badPayerRes = await request(app)
      .post("/api/v1/expenses")
      .set("Authorization", `Bearer ${a.token}`)
      .send({ tripId, amount: 50, category: "food", paidBy: outsider.user._id });
    expect(badPayerRes.status).toBe(400);

    // Add valid odd-penny expense ($10.01) paid by A in trip currency USD
    const expRes = await request(app)
      .post("/api/v1/expenses")
      .set("Authorization", `Bearer ${a.token}`)
      .send({ tripId, amount: 10.01, category: "food", currency: "USD" });
    expect(expRes.status).toBe(201);
    const savedExp = await Expense.findById(expRes.body.data._id);
    expect(savedExp.amountMinor).toBe(1001);

    // Check balances sum to exact 0.00
    const summaryRes = await request(app)
      .get(`/api/v1/expenses/trip/${tripId}?currency=USD`)
      .set("Authorization", `Bearer ${a.token}`);
    expect(summaryRes.status).toBe(200);
    const totalNet = summaryRes.body.data.memberBalances.reduce((s, m) => s + Math.round(m.netBalance * 100), 0);
    expect(totalNet).toBe(0);

    // Custom split & settle updates balance cleanly to 0
    const splitRes = await request(app)
      .post("/api/v1/expenses/split")
      .set("Authorization", `Bearer ${a.token}`)
      .send({
        expenseId: savedExp._id,
        splits: [
          { user: a.user._id, splitAmount: 5.01 },
          { user: b.user._id, splitAmount: 5.0 },
        ],
      });
    expect(splitRes.status).toBe(200);
    const bSplit = splitRes.body.data.find((s) => String(s.user) === String(b.user._id));

    await request(app)
      .post("/api/v1/expenses/settle")
      .set("Authorization", `Bearer ${b.token}`)
      .send({ splitId: bSplit._id });

    const settledSummary = await request(app)
      .get(`/api/v1/expenses/trip/${tripId}?currency=USD`)
      .set("Authorization", `Bearer ${a.token}`);
    expect(settledSummary.body.data.settlements).toHaveLength(0);
  });

  test("P1-6: group invite uses long crypto codes, expires, and rejects duplicate joins cleanly", async () => {
    const owner = await registerUser("Grp Owner", "grpowner_p1@example.com");
    const friend = await registerUser("Grp Friend", "grpfriend_p1@example.com");

    const tripRes = await request(app)
      .post("/api/v1/ai/manual-trip")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({
        title: "Invite Test",
        destinationName: "Goa",
        startDate: "2026-12-10",
        endDate: "2026-12-12",
      });

    const grpRes = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ tripId: tripRes.body.data._id });
    expect(grpRes.status).toBe(201);
    const { _id: groupId, inviteCode, inviteExpiresAt } = grpRes.body.data;
    expect(inviteCode.length).toBeGreaterThanOrEqual(15); // "TRIP-" + 10 hex chars
    expect(new Date(inviteExpiresAt).getTime()).toBeGreaterThan(Date.now());

    // Duplicate join by owner returns 409
    const dupJoin = await request(app)
      .post("/api/v1/groups/invite")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ inviteCode });
    expect(dupJoin.status).toBe(409);

    // Expired code is rejected
    await GroupTrip.findByIdAndUpdate(groupId, { inviteExpiresAt: new Date(Date.now() - 1000) });
    const expiredJoin = await request(app)
      .post("/api/v1/groups/invite")
      .set("Authorization", `Bearer ${friend.token}`)
      .send({ inviteCode });
    expect(expiredJoin.status).toBe(400);
  });

  test("P1-7: delete-account requires password, revokes refreshToken, and anonymises account", async () => {
    const u = await registerUser("Delete Me", "deleteme_p1@example.com", "Secret123!");

    const noPass = await request(app)
      .delete("/api/v1/users/delete-account")
      .set("Authorization", `Bearer ${u.token}`)
      .send({});
    expect(noPass.status).toBe(400);

    const wrongPass = await request(app)
      .delete("/api/v1/users/delete-account")
      .set("Authorization", `Bearer ${u.token}`)
      .send({ password: "WrongPassword" });
    expect(wrongPass.status).toBe(401);

    const delOk = await request(app)
      .delete("/api/v1/users/delete-account")
      .set("Authorization", `Bearer ${u.token}`)
      .send({ password: "Secret123!" });
    expect(delOk.status).toBe(200);

    const refreshAfter = await request(app)
      .post("/api/v1/auth/refresh-token")
      .send({ refreshToken: u.refreshToken });
    expect(refreshAfter.status).toBe(401);

    const dbUser = await User.findById(u.user._id);
    expect(dbUser.isActive).toBe(false);
    expect(dbUser.email).toContain("@deleted.way");
  });

  test("P1-8: enforces 14-day max trip length and 500-char AI chat cap", async () => {
    const u = await registerUser("AI Bounds", "aibounds_p1@example.com");

    const tooLongTrip = await request(app)
      .post("/api/v1/ai/plan-trip")
      .set("Authorization", `Bearer ${u.token}`)
      .send({
        destinationName: "Tokyo",
        startDate: "2026-12-01",
        endDate: "2026-12-25",
      });
    expect(tooLongTrip.status).toBe(400);

    const tooLongChat = await request(app)
      .post("/api/v1/ai/chat")
      .set("Authorization", `Bearer ${u.token}`)
      .send({ message: "a".repeat(501) });
    expect(tooLongChat.status).toBe(400);
  });
});
