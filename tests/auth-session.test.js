import assert from "node:assert/strict";
import test from "node:test";
import { isAnonymousSession } from "../src/lib/auth-session.js";

test("recognizes guest status from the user or Supabase JWT claim", () => {
  const payload = btoa(JSON.stringify({ is_anonymous: true })).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
  assert.equal(isAnonymousSession({ is_anonymous: true }, null), true);
  assert.equal(isAnonymousSession({}, { access_token: `header.${payload}.signature` }), true);
  assert.equal(isAnonymousSession({}, { access_token: `header.${btoa(JSON.stringify({ is_anonymous: false }))}.signature` }), false);
});

test("treats missing or malformed sessions as non-guest presentation state", () => {
  assert.equal(isAnonymousSession(null, null), false);
  assert.equal(isAnonymousSession({}, { access_token: "not-a-token" }), false);
});
