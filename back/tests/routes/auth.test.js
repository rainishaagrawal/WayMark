import request from "supertest";
import app from "../../src/app.js";
import User from "../../src/models/User.js";
import { getLastTestEmail } from "../../src/utils/emailHelper.js";

describe("Auth & P0-1 Role Hardening", () => {
  test("registers a normal user and ignores self-assigned ADMIN role (P0-1)", async () => {
    const res = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Alice Traveler",
        email: "alice@example.com",
        password: "Password123!",
        role: "ADMIN",
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe("alice@example.com");
    expect(res.body.data.user.role).toBe("USER");
    expect(res.body.data.accessToken).toBeTruthy();
  });

  test("logs in an existing registered user and returns tokens", async () => {
    await request(app).post("/api/v1/auth/register").send({
      name: "Bob Traveler",
      email: "bob@example.com",
      password: "Password123!",
    });

    const loginRes = await request(app).post("/api/v1/auth/login").send({
      email: "bob@example.com",
      password: "Password123!",
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.data.user.email).toBe("bob@example.com");
    expect(loginRes.body.data.user.role).toBe("USER");
    expect(loginRes.body.data.accessToken).toBeTruthy();
    expect(loginRes.body.data.refreshToken).toBeTruthy();
  });

  test("blocks a normal USER from accessing /api/v1/admin/dashboard", async () => {
    const regRes = await request(app).post("/api/v1/auth/register").send({
      name: "Charlie Traveler",
      email: "charlie@example.com",
      password: "Password123!",
      role: "ADMIN",
    });

    const token = regRes.body.data.accessToken;
    const adminRes = await request(app)
      .get("/api/v1/admin/dashboard")
      .set("Authorization", `Bearer ${token}`);

    expect(adminRes.status).toBe(403);
  });

  test("rejects registration passwords shorter than 8 characters (F1)", async () => {
    const res = await request(app).post("/api/v1/auth/register").send({
      name: "Short Pass",
      email: "shortpass@example.com",
      password: "short12",
    });
    expect(res.status).toBe(400);
  });

  test("rejects unverified POST /api/v1/auth/google placeholder login (P0-2)", async () => {
    await request(app).post("/api/v1/auth/register").send({
      name: "Alice Victim",
      email: "victim@example.com",
      password: "Password123!",
    });

    const res = await request(app)
      .post("/api/v1/auth/google")
      .send({ email: "victim@example.com", name: "Attacker" });

    expect(res.status).toBe(404);
    expect(res.body?.data?.accessToken).toBeUndefined();
  });

  test("uses single-use hashed reset tokens with identical reply and rejects JWTs (P0-4)", async () => {
    const reg = await request(app).post("/api/v1/auth/register").send({
      name: "Reset User",
      email: "reset@example.com",
      password: "OldPassword123!",
    });
    const accessToken = reg.body.data.accessToken;
    const refreshToken = reg.body.data.refreshToken;

    // 1. Unknown email & known email return identical 200 status and message
    const unknownRes = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: "nonexistent@example.com" });
    const knownRes = await request(app)
      .post("/api/v1/auth/forgot-password")
      .send({ email: "reset@example.com" });

    expect(unknownRes.status).toBe(200);
    expect(knownRes.status).toBe(200);
    expect(unknownRes.body.message).toBe(knownRes.body.message);

    // 2. Normal JWT accessToken must be rejected by reset-password
    const jwtResetRes = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({ token: accessToken, newPassword: "NewPassword123!" });
    expect(jwtResetRes.status).toBe(400);

    // 3. Extract raw token sent to email and verify DB stores only hash (not raw token)
    const lastMail = getLastTestEmail();
    const match = lastMail?.html?.match(/token=([a-f0-9]+)/i);
    expect(match).toBeTruthy();
    const rawToken = match[1];

    const dbUser = await User.findById(reg.body.data.user._id).select("+passwordReset.hash +passwordReset.expiresAt");
    expect(dbUser.passwordReset?.hash).toBeTruthy();
    expect(dbUser.passwordReset?.hash).not.toBe(rawToken);

    // 4. First reset succeeds and clears refreshToken
    const resetOk = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({ token: rawToken, newPassword: "NewPassword123!" });
    expect(resetOk.status).toBe(200);

    const refreshRes = await request(app)
      .post("/api/v1/auth/refresh-token")
      .send({ refreshToken });
    expect(refreshRes.status).toBe(401);

    // 5. Reusing the same reset token fails
    const reuseRes = await request(app)
      .post("/api/v1/auth/reset-password")
      .send({ token: rawToken, newPassword: "AnotherPassword123!" });
    expect(reuseRes.status).toBe(400);
  });
});
