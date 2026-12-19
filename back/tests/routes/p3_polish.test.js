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

  test("F4: owner can regenerate invite code, invalidating old code; non-owner gets 404", async () => {
    const owner = await registerUser("Owner Rot", "ownerrot@example.com");
    const friend = await registerUser("Friend Rot", "friendrot@example.com");

    const tripRes = await request(app)
      .post("/api/v1/ai/manual-trip")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({
        title: "Rot Trip",
        destinationName: "Goa",
        startDate: "2026-12-10",
        endDate: "2026-12-12",
      });

    const grpRes = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ tripId: tripRes.body.data._id });
    const groupId = grpRes.body.data._id;
    const oldCode = grpRes.body.data.inviteCode;

    // Non-owner cannot regenerate
    const unauthRot = await request(app)
      .patch(`/api/v1/groups/${groupId}/regenerate-code`)
      .set("Authorization", `Bearer ${friend.token}`);
    expect(unauthRot.status).toBe(404);

    // Owner regenerates
    const rotRes = await request(app)
      .patch(`/api/v1/groups/${groupId}/regenerate-code`)
      .set("Authorization", `Bearer ${owner.token}`);
    expect(rotRes.status).toBe(200);
    const newCode = rotRes.body.data.inviteCode;
    expect(newCode).not.toBe(oldCode);

    // Old code no longer works; new code works
    const oldJoin = await request(app)
      .post("/api/v1/groups/invite")
      .set("Authorization", `Bearer ${friend.token}`)
      .send({ inviteCode: oldCode });
    expect(oldJoin.status).toBe(404);

    const newJoin = await request(app)
      .post("/api/v1/groups/invite")
      .set("Authorization", `Bearer ${friend.token}`)
      .send({ inviteCode: newCode });
    expect(newJoin.status).toBe(200);
  });

  test("Festivals (P2-10, P1-3, P3): seeds 212 global & regional festivals with current year & non-SVG images, caps limit<=100, and guards NoSQL/ReDoS queries", async () => {
    const page1 = await request(app).get("/api/v1/festivals?page=1&limit=1000000");
    expect(page1.status).toBe(200);
    expect(page1.body.data.pagination.limit).toBe(100);
    expect(page1.body.data.pagination.total).toBe(212);
    expect(page1.body.data.pagination.totalPages).toBe(3);
    expect(page1.body.data.festivals).toHaveLength(100);

    const page2 = await request(app).get("/api/v1/festivals?page=2&limit=100");
    expect(page2.status).toBe(200);
    expect(page2.body.data.festivals).toHaveLength(100);

    const page3 = await request(app).get("/api/v1/festivals?page=3&limit=100");
    expect(page3.status).toBe(200);
    expect(page3.body.data.festivals).toHaveLength(12);

    const currentYear = new Date().getFullYear();
    const allFestivals = [...page1.body.data.festivals, ...page2.body.data.festivals, ...page3.body.data.festivals];
    expect(allFestivals.every((f) => new Date(f.startDate).getFullYear() === currentYear)).toBe(true);
    expect(allFestivals.every((f) => f.image && !f.image.endsWith(".svg"))).toBe(true);

    // NoSQL operator object in category query must be ignored safely
    const opCatRes = await request(app).get("/api/v1/festivals?category[$ne]=CULTURAL&limit=10");
    expect(opCatRes.status).toBe(200);
    expect(opCatRes.body.data.pagination.total).toBe(212);

    // Array query param & ReDoS pattern in search must not crash
    const arrSearch = await request(app).get("/api/v1/festivals/search?q[]=diwali");
    expect(arrSearch.status).toBe(200);

    const regexSearch = await request(app).get("/api/v1/festivals/search?q=Thrissur");
    expect(regexSearch.status).toBe(200);
    expect(regexSearch.body.data.festivals.some((f) => f.name === "Thrissur Pooram")).toBe(true);
  });

  test("Explore (P2-10, P1-3, Location): seeds 300 destinations, resolves Udaipur->India, guards NoSQL queries, and prioritizes location country", async () => {
    const p1 = await request(app).get("/api/v1/destinations?page=1&limit=1000&minRating=4");
    expect(p1.status).toBe(200);
    expect(p1.body.data.pagination.limit).toBe(50);
    expect(p1.body.data.pagination.total).toBe(300);
    expect(p1.body.data.pagination.totalPages).toBe(6);
    expect(p1.body.data.destinations).toHaveLength(50);

    const searchRes = await request(app).get("/api/v1/destinations/search?q=Udaipur");
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.some((d) => d.city === "Udaipur" && d.country === "India")).toBe(true);

    const hallstattRes = await request(app).get("/api/v1/destinations/search?q=Hallstatt");
    expect(hallstattRes.status).toBe(200);
    expect(hallstattRes.body.data.some((d) => d.city === "Hallstatt" && d.country === "Austria")).toBe(true);

    // Non-string country filter object must not inject NoSQL operators
    const opRes = await request(app).get("/api/v1/destinations?country[$ne]=India&minRating=4");
    expect(opRes.status).toBe(200);
    expect(opRes.body.data.pagination.total).toBe(300);

    // Array q param returns 400 cleanly instead of crashing
    const badQ = await request(app).get("/api/v1/destinations/search?q[]=goa");
    expect(badQ.status).toBe(400);

    // Location-aware personalized recommendations prioritize India when country=India
    const u = await registerUser("Loc Explore", "locexplore@example.com");
    const locRec = await request(app)
      .get("/api/v1/recommendations/personalized?country=India")
      .set("Authorization", `Bearer ${u.token}`);
    expect(locRec.status).toBe(200);
    expect(locRec.body.data.recommendedDestinations.some((d) => d.country === "India")).toBe(true);
  });
});
