import request from "supertest";
import app from "../../src/app.js";
import User from "../../src/models/User.js";
import { getLastTestEmail } from "../../src/utils/emailHelper.js";

const registerUser = async (name, email) => {
  const res = await request(app).post("/api/v1/auth/register").send({
    name,
    email,
    password: "Password123!",
  });
  return { token: res.body.data.accessToken, user: res.body.data.user };
};

describe("Phase 4 (P3-1, F3, F6, F7, F9): Polish & Defense-in-Depth", () => {
  test("P3-1: verify-email rejects arbitrary tokens and verifies valid hashed token once", async () => {
    const u = await registerUser("Verify User", "verify_p3@example.com");

    const badRes = await request(app).get("/api/v1/auth/verify-email?token=arbitrary-fake-token");
    expect(badRes.status).toBe(400);

    const mail = getLastTestEmail();
    const match = mail?.html?.match(/verify-email\?token=([a-f0-9]+)/i);
    expect(match).toBeTruthy();

    const okRes = await request(app).get(`/api/v1/auth/verify-email?token=${match[1]}`);
    expect(okRes.status).toBe(200);

    const dbUser = await User.findById(u.user._id);
    expect(dbUser.isEmailVerified).toBe(true);

    // Reusing token fails
    const reuseRes = await request(app).get(`/api/v1/auth/verify-email?token=${match[1]}`);
    expect(reuseRes.status).toBe(400);
  });

  test("F3: rejects http:// and javascript: trip banners, accepts https://, and updates tripDays atomically", async () => {
    const u = await registerUser("Banner User", "banner_p3@example.com");
    const tripRes = await request(app)
      .post("/api/v1/ai/manual-trip")
      .set("Authorization", `Bearer ${u.token}`)
      .send({
        title: "F3 Trip",
        destinationName: "Udaipur",
        startDate: "2026-12-01",
        endDate: "2026-12-03",
      });
    const tripId = tripRes.body.data._id;

    const jsBanner = await request(app)
      .patch(`/api/v1/trips/${tripId}/banner`)
      .set("Authorization", `Bearer ${u.token}`)
      .send({ bannerImage: "javascript:alert(1)" });
    expect(jsBanner.status).toBe(400);

    const httpBanner = await request(app)
      .patch(`/api/v1/trips/${tripId}/banner`)
      .set("Authorization", `Bearer ${u.token}`)
      .send({ bannerImage: "http://example.com/pic.jpg" });
    expect(httpBanner.status).toBe(400);

    const httpsBanner = await request(app)
      .patch(`/api/v1/trips/${tripId}/banner`)
      .set("Authorization", `Bearer ${u.token}`)
      .send({ bannerImage: "https://images.unsplash.com/photo-123" });
    expect(httpsBanner.status).toBe(200);

    const daysUpdate = await request(app)
      .patch(`/api/v1/trips/${tripId}/days`)
      .set("Authorization", `Bearer ${u.token}`)
      .send({
        tripDays: [{ morning: [{ title: "City Palace" }], afternoon: [], evening: [] }],
      });
    expect(daysUpdate.status).toBe(200);
    expect(daysUpdate.body.data.tripDays).toHaveLength(1);
  });

  test("F6: packing enforces 100-char limit and concurrent positional $ toggles on different items both stick", async () => {
    const u = await registerUser("Pack User", "pack_p3@example.com");
    const tripRes = await request(app)
      .post("/api/v1/ai/manual-trip")
      .set("Authorization", `Bearer ${u.token}`)
      .send({
        title: "Pack Trip",
        destinationName: "Jaipur",
        startDate: "2026-12-01",
        endDate: "2026-12-02",
      });
    const tripId = tripRes.body.data._id;

    const tooLong = await request(app)
      .post("/api/v1/packing/item")
      .set("Authorization", `Bearer ${u.token}`)
      .send({ tripId, item: "x".repeat(101) });
    expect(tooLong.status).toBe(400);

    const packRes = await request(app)
      .post("/api/v1/packing")
      .set("Authorization", `Bearer ${u.token}`)
      .send({
        tripId,
        items: [
          { item: "Passport", category: "Documents" },
          { item: "Charger", category: "Electronics" },
        ],
      });
    const checklistId = packRes.body.data._id;
    const [item1, item2] = packRes.body.data.items;

    const [t1, t2] = await Promise.all([
      request(app)
        .patch("/api/v1/packing/item")
        .set("Authorization", `Bearer ${u.token}`)
        .send({ checklistId, itemId: item1._id }),
      request(app)
        .patch("/api/v1/packing/item")
        .set("Authorization", `Bearer ${u.token}`)
        .send({ checklistId, itemId: item2._id }),
    ]);

    expect(t1.status).toBe(200);
    expect(t2.status).toBe(200);

    const finalRes = await request(app)
      .get(`/api/v1/packing/${tripId}`)
      .set("Authorization", `Bearer ${u.token}`);
    expect(finalRes.body.data.items[0].isPacked).toBe(true);
    expect(finalRes.body.data.items[1].isPacked).toBe(true);
  });

  test("F7 & F9: rejects non-https/localhost memory links and requires auth on weather & maps routes", async () => {
    const weatherNoAuth = await request(app).get("/api/v1/weather/current?lat=26.9&lon=75.8");
    expect(weatherNoAuth.status).toBe(401);

    const mapNoAuth = await request(app).get("/api/v1/maps/route?startLat=26&startLon=75&endLat=27&endLon=76");
    expect(mapNoAuth.status).toBe(401);

    const u = await registerUser("SSRF User", "ssrf_p3@example.com");
    const ssrfRes = await request(app)
      .post("/api/v1/memory")
      .set("Authorization", `Bearer ${u.token}`)
      .send({
        type: "blog",
        url: "http://127.0.0.1:8000/secret",
      });
    expect(ssrfRes.status).toBe(400);
  });
});
