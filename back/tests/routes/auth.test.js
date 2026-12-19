import request from "supertest";
import app from "../../src/app.js";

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
});
