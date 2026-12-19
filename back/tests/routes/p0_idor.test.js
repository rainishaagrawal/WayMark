import request from "supertest";
import app from "../../src/app.js";
import Trip from "../../src/models/Trip.js";
import Expense from "../../src/models/Expense.js";
import ExpenseSplit from "../../src/models/ExpenseSplit.js";
import PackingChecklist from "../../src/models/PackingChecklist.js";
import MemoryCollection from "../../src/models/MemoryCollection.js";

const registerAndGetToken = async (name, email) => {
  const res = await request(app).post("/api/v1/auth/register").send({
    name,
    email,
    password: "Password123!",
  });
  return { token: res.body.data.accessToken, user: res.body.data.user };
};

describe("P0-3: Two-User Isolation & IDOR Protection", () => {
  test("User B cannot read, mutate, or hijack User A's trip, expense, group, packing, journal, or memory data", async () => {
    const a = await registerAndGetToken("User A", "usera@example.com");
    const b = await registerAndGetToken("User B", "userb@example.com");

    // User A creates a manual trip
    const tripRes = await request(app)
      .post("/api/v1/ai/manual-trip")
      .set("Authorization", `Bearer ${a.token}`)
      .send({
        title: "User A Secret Trip",
        destinationName: "Udaipur",
        startDate: "2026-12-20",
        endDate: "2026-12-22",
      });
    expect(tripRes.status).toBe(201);
    const tripId = tripRes.body.data._id;

    // User A adds an expense & split
    const expRes = await request(app)
      .post("/api/v1/expenses")
      .set("Authorization", `Bearer ${a.token}`)
      .send({
        tripId,
        amount: 100,
        category: "food",
        description: "Lunch",
      });
    expect(expRes.status).toBe(201);
    const expenseId = expRes.body.data._id;

    const splitA = await ExpenseSplit.create({
      expense: expenseId,
      user: a.user._id,
      splitAmount: 100,
      isSettled: false,
    });

    // User A creates a group trip
    const grpRes = await request(app)
      .post("/api/v1/groups")
      .set("Authorization", `Bearer ${a.token}`)
      .send({ tripId, description: "Private Group" });
    expect(grpRes.status).toBe(201);
    const groupId = grpRes.body.data._id;

    // User A creates a packing checklist with one item
    const packRes = await request(app)
      .post("/api/v1/packing")
      .set("Authorization", `Bearer ${a.token}`)
      .send({ tripId, items: [{ item: "Passport", category: "Documents" }] });
    expect(packRes.status).toBe(201);
    const checklistId = packRes.body.data._id;
    const itemId = packRes.body.data.items[0]._id;

    // User A creates a memory collection
    const colRes = await request(app)
      .post("/api/v1/memory/collections")
      .set("Authorization", `Bearer ${a.token}`)
      .send({ title: "A Private Album" });
    expect(colRes.status).toBe(201);
    const colId = colRes.body.data._id;

    // 1. User B tries to read User A's trip expenses
    const getExpB = await request(app)
      .get(`/api/v1/expenses/trip/${tripId}`)
      .set("Authorization", `Bearer ${b.token}`);
    expect(getExpB.status).toBe(404);

    // 2. User B tries to split User A's expense
    const splitB = await request(app)
      .post("/api/v1/expenses/split")
      .set("Authorization", `Bearer ${b.token}`)
      .send({
        expenseId,
        splits: [{ user: a.user._id, splitAmount: 50 }],
      });
    expect(splitB.status).toBe(404);

    // 3. User B tries to settle User A's expense split
    const settleB = await request(app)
      .post("/api/v1/expenses/settle")
      .set("Authorization", `Bearer ${b.token}`)
      .send({ splitId: splitA._id });
    expect(settleB.status).toBe(404);
    const splitAfter = await ExpenseSplit.findById(splitA._id);
    expect(splitAfter.isSettled).toBe(false);

    // 4. User B tries to view User A's group trip
    const grpB = await request(app)
      .get(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${b.token}`);
    expect(grpB.status).toBe(404);

    // 5. User B tries to add item to User A's trip packing list
    const addPackB = await request(app)
      .post("/api/v1/packing/item")
      .set("Authorization", `Bearer ${b.token}`)
      .send({ tripId, item: "Injected Item", category: "Miscellaneous" });
    expect(addPackB.status).toBe(404);

    // 6. User B tries to toggle User A's packing item
    const toggleB = await request(app)
      .patch("/api/v1/packing/item")
      .set("Authorization", `Bearer ${b.token}`)
      .send({ checklistId, itemId });
    expect(toggleB.status).toBe(404);
    const checkAfterToggle = await PackingChecklist.findById(checklistId);
    expect(checkAfterToggle.items[0].isPacked).toBe(false);

    // 7. User B tries to delete User A's packing item
    const delItemB = await request(app)
      .delete("/api/v1/packing/item")
      .set("Authorization", `Bearer ${b.token}`)
      .send({ checklistId, itemId });
    expect(delItemB.status).toBe(404);
    const checkAfterDel = await PackingChecklist.findById(checklistId);
    expect(checkAfterDel.items).toHaveLength(1);

    // 8. User B tries to generate AI journal from User A's trip
    const jourB = await request(app)
      .post("/api/v1/ai/generate-journal")
      .set("Authorization", `Bearer ${b.token}`)
      .send({ tripId });
    expect(jourB.status).toBe(404);

    // 9. User B tries mass assignment on createMemoryCollection with user: a.user._id
    const massColB = await request(app)
      .post("/api/v1/memory/collections")
      .set("Authorization", `Bearer ${b.token}`)
      .send({ title: "Spoofed Collection", user: a.user._id });
    expect(massColB.status).toBe(201);
    expect(String(massColB.body.data.user)).toBe(String(b.user._id));

    // 10. User B tries attaching a memory into User A's collectionRef
    const memIntoAB = await request(app)
      .post("/api/v1/memory")
      .set("Authorization", `Bearer ${b.token}`)
      .send({
        type: "note",
        summary: "Hijacked note",
        collectionRef: colId,
      });
    expect(memIntoAB.status).toBe(404);
    const colAfter = await MemoryCollection.findById(colId);
    expect(colAfter.memories).toHaveLength(0);

    // 11. Positive check: once User B joins the group via inviteCode, B CAN view group & trip expenses
    const inviteCode = grpRes.body.data.inviteCode;
    const joinB = await request(app)
      .post("/api/v1/groups/invite")
      .set("Authorization", `Bearer ${b.token}`)
      .send({ inviteCode });
    expect(joinB.status).toBe(200);

    const grpBAfterJoin = await request(app)
      .get(`/api/v1/groups/${groupId}`)
      .set("Authorization", `Bearer ${b.token}`);
    expect(grpBAfterJoin.status).toBe(200);

    const expBAfterJoin = await request(app)
      .get(`/api/v1/expenses/trip/${tripId}`)
      .set("Authorization", `Bearer ${b.token}`);
    expect(expBAfterJoin.status).toBe(200);
  });
});
