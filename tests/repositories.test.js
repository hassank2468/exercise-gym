import assert from "node:assert/strict";
import test from "node:test";
import { createFeedbackRepository } from "../src/services/feedback-repository.js";
import { createProgressRepository } from "../src/services/progress-repository.js";
import { createAdminRepository } from "../src/services/admin-repository.js";
import { ANY_AREA_ID, FEEDBACK_SECTIONS, GENERAL_ELEMENT_LABEL, findFeedbackSection, findFeedbackSubsection, formatFeedbackLocation } from "../src/data/feedback-sections.js";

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

test("feedback submission includes a bounded location label when provided", async () => {
  const client = createFakeClient();
  const repository = createFeedbackRepository(client);
  await repository.submit({
    userId: "user-1",
    title: "Bigger fonts",
    category: "improvement",
    body: "Safety text is hard to read on mobile.",
    location: "  Home & dashboard › Safety banner  "
  });
  const insert = client.calls.find(([name]) => name === "insert")[1];
  assert.equal(insert.location, "Home & dashboard › Safety banner");
  assert.throws(() => repository.submit({
    userId: "user-1",
    title: "Bigger fonts",
    category: "improvement",
    body: "Safety text is hard to read on mobile.",
    location: "x".repeat(161)
  }), RangeError);
});

test("feedback sections cascade section to subsection to element", () => {
  assert.ok(FEEDBACK_SECTIONS.length >= 5);
  for (const section of FEEDBACK_SECTIONS) {
    assert.ok(section.subsections.length, `${section.id} has subsections`);
    for (const subsection of section.subsections) {
      assert.ok(subsection.elements.length, `${subsection.id} has elements`);
    }
  }
  assert.equal(findFeedbackSubsection("home", "nope"), null);
  assert.equal(findFeedbackSubsection("nope", "next-session"), null);
  assert.equal(formatFeedbackLocation("nope", "next-session"), "");
  assert.equal(formatFeedbackLocation("home", "safety-banner", "Text & font size"), "Home & dashboard › Safety banner › Text & font size");
  assert.equal(formatFeedbackLocation("home", "safety-banner"), "Home & dashboard › Safety banner");
});

test("general and any-area options keep feedback location broad", () => {
  const general = findFeedbackSection("general");
  assert.ok(general, "a whole-app section exists");
  assert.ok(general.subsections.some((entry) => entry.id === "multiple-areas"));
  assert.equal(formatFeedbackLocation("home", ANY_AREA_ID), "Home & dashboard");
  assert.equal(formatFeedbackLocation("general", "design", GENERAL_ELEMENT_LABEL), "General (whole app) › Look & feel");
  assert.equal(formatFeedbackLocation("workout", "exercise-view", "General"), "Workout session › Exercise walkthrough");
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

test("admin repository writes bounded feature flag rows and keeps descriptions when omitted", async () => {
  const client = createFakeClient();
  const repository = createAdminRepository(client);
  await repository.saveFeatureFlag({ key: " exercise-library ", enabled: false });
  const upsert = client.calls.find(([name]) => name === "upsert");
  assert.equal(upsert[1].feature_key, "exercise-library");
  assert.equal(upsert[1].enabled, false);
  assert.equal("description" in upsert[1], false, "omitted descriptions must not overwrite stored text");
  assert.equal(upsert[2].onConflict, "feature_key");
  assert.throws(() => repository.saveFeatureFlag({ key: "Bad Key!", enabled: true }), RangeError);
  assert.throws(() => repository.saveFeatureFlag({ key: "feedback-board", enabled: "yes" }), RangeError);
  assert.throws(() => repository.saveFeatureFlag({ key: "youtube-demos", enabled: true, description: "x".repeat(301) }), RangeError);
});

test("admin repository pilot overrides require a UUID member id", () => {
  const repository = createAdminRepository(createFakeClient());
  assert.throws(() => repository.saveFeatureOverride({ key: "youtube-demos", userId: "not-a-uuid", enabled: true }), RangeError);
  assert.throws(() => repository.deleteFeatureOverride({ key: "youtube-demos", userId: "12345" }), RangeError);
  assert.throws(() => repository.deleteCuratedLink({ id: "nope" }), RangeError);
});

test("admin repository only accepts YouTube links and bounded sort orders", async () => {
  const client = createFakeClient();
  const repository = createAdminRepository(client);
  await repository.saveCuratedLink({ section: " exercise:lat-pulldown ", url: " https://youtu.be/abc123 ", label: "Instructor demo", sortOrder: 3 });
  const insert = client.calls.find(([name]) => name === "insert")[1];
  assert.equal(insert.section, "exercise:lat-pulldown");
  assert.equal(insert.url, "https://youtu.be/abc123");
  assert.equal(insert.sort_order, 3);
  assert.throws(() => repository.saveCuratedLink({ section: "demo", url: "https://example.com/video", label: "", sortOrder: 0 }), RangeError);
  assert.throws(() => repository.saveCuratedLink({ section: "", url: "https://www.youtube.com/watch?v=abc", label: "", sortOrder: 0 }), RangeError);
  assert.throws(() => repository.saveCuratedLink({ section: "demo", url: "https://www.youtube.com/watch?v=abc", label: "", sortOrder: 1000 }), RangeError);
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
