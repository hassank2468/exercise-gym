import assert from "node:assert/strict";
import test from "node:test";
import { createFeedbackRepository } from "../src/services/feedback-repository.js";
import { createProgressRepository } from "../src/services/progress-repository.js";

function createFakeClient(result = { data: [], error: null }) {
  const calls = [];
  const query = {
    select(...args) { calls.push(["select", ...args]); return this; },
    order(...args) { calls.push(["order", ...args]); return this; },
    eq(...args) { calls.push(["eq", ...args]); return this; },
    range(...args) { calls.push(["range", ...args]); return this; },
    insert(...args) { calls.push(["insert", ...args]); return this; },
    update(...args) { calls.push(["update", ...args]); return this; },
    upsert(...args) { calls.push(["upsert", ...args]); return this; },
    delete(...args) { calls.push(["delete", ...args]); return this; },
    maybeSingle(...args) { calls.push(["maybeSingle", ...args]); return this; },
    then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); }
  };
  return {
    calls,
    from(table) { calls.push(["from", table]); return query; }
  };
}

test("feedback repository bounds pagination and accepts only known filters", async () => {
  const client = createFakeClient();
  const repository = createFeedbackRepository(client);
  await repository.list({ offset: 20, pageSize: 20, status: "open", category: "idea" });
  assert.ok(client.calls.some(([name, , options]) => name === "select" && options.count === "exact"));
  assert.ok(client.calls.some(([name, column, status]) => name === "eq" && column === "status" && status === "open"));
  assert.ok(client.calls.some(([name, column, category]) => name === "eq" && column === "category" && category === "idea"));
  assert.ok(client.calls.some(([name, start, end]) => name === "range" && start === 20 && end === 39));
  assert.throws(() => repository.list({ offset: -1, pageSize: 20 }), RangeError);
  assert.throws(() => repository.list({ offset: 0, pageSize: 101 }), RangeError);
  assert.throws(() => repository.list({ offset: 0, pageSize: 20, status: "unknown" }), RangeError);
  assert.throws(() => repository.list({ offset: 0, pageSize: 20, category: "unknown" }), RangeError);
});

test("feedback submission allowlists fields and trims bounded text", async () => {
  const client = createFakeClient();
  const repository = createFeedbackRepository(client);
  await repository.submit({
    userId: "user-1",
    title: "  Better warm-up  ",
    category: "idea",
    body: "  Please add a simple warm-up guide.  ",
    status: "deployed",
    owner_response: "forged"
  });
  const insert = client.calls.find(([name]) => name === "insert")[1];
  assert.deepEqual(insert, {
    user_id: "user-1",
    title: "Better warm-up",
    category: "idea",
    body: "Please add a simple warm-up guide."
  });
  assert.throws(() => repository.submit({ userId: "user-1", title: "No", category: "idea", body: "Valid enough body" }), RangeError);
});

test("feedback review updates accept only recognized statuses", () => {
  const repository = createFeedbackRepository(createFakeClient());
  assert.throws(() => repository.updateReview({
    feedbackId: "feedback-1",
    status: "arbitrary",
    ownerResponse: "",
    reviewedAt: new Date().toISOString()
  }), RangeError);
});

test("progress repository rejects non-object data and scopes writes to a user row", async () => {
  const client = createFakeClient();
  const repository = createProgressRepository(client);
  const timestamp = "2026-12-26T21:00:00.000Z";
  await repository.save("user-1", { workouts: [] }, timestamp);
  assert.throws(() => repository.save("user-1", [], timestamp), TypeError);
  const upsert = client.calls.find(([name]) => name === "upsert");
  assert.equal(upsert[1].user_id, "user-1");
  assert.equal(upsert[2].onConflict, "user_id");
});
