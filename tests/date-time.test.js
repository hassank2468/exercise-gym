import assert from "node:assert/strict";
import test from "node:test";
import { formatDate, formatDateTime, formatTimestamp, getUserTimeZone, toDateKey } from "../src/lib/date-time.js";

test("formats dates and timestamps in the requested IANA timezone", () => {
  const instant = "2026-01-01T01:30:00Z";
  assert.equal(formatDate(instant, { month: "short", day: "numeric", year: "numeric" }, "America/Los_Angeles", "en-US"), "Dec 31, 2025");
  assert.match(formatDateTime(instant, undefined, "America/Los_Angeles", "en-US"), /Dec 31, 2025.*5:30 PM PST/);
  assert.match(formatTimestamp(instant, "America/Los_Angeles", "en-US"), /December 31, 2025.*5:30:00 PM PST/);
});

test("uses a stable browser timezone fallback and creates timezone-local date keys", () => {
  assert.equal(typeof getUserTimeZone(), "string");
  assert.ok(getUserTimeZone().length > 0);
  assert.equal(toDateKey("2026-01-01T01:30:00Z", "America/Los_Angeles"), "2025-12-31");
});
