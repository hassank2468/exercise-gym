import assert from "node:assert/strict";
import test from "node:test";
import { createQuickWorkoutLog } from "../src/lib/workout-log.js";

test("quick workout logs completion with only the details the user remembers", () => {
  const exercises = [{ name: "Squat" }, { name: "Row" }, { name: "Press" }];
  const result = createQuickWorkoutLog(exercises, [
    { completed: true, sets: "", reps: "", weight: "" },
    { completed: true, sets: "3", reps: "", weight: "25" },
    { completed: false, sets: "2", reps: "8", weight: "12" }
  ]);
  assert.deepEqual(result, [
    { name: "Squat", completed: true, weight: null, duration: null, distance: null, speed: null, rest: null, controlled: false, sets: [] },
    { name: "Row", completed: true, weight: 25, duration: null, distance: null, speed: null, rest: null, controlled: false, sets: [
      { reps: 0, rir: 0, done: true },
      { reps: 0, rir: 0, done: true },
      { reps: 0, rir: 0, done: true }
    ] },
    { name: "Press", completed: false, weight: null, duration: null, distance: null, speed: null, rest: null, controlled: false, sets: [] }
  ]);
});

test("quick workout log uses one set when reps are supplied without a set count", () => {
  const [result] = createQuickWorkoutLog([{ name: "Squat" }], [
    { completed: true, sets: "", reps: "8", weight: "" }
  ]);
  assert.deepEqual(result.sets, [{ reps: 8, rir: 0, done: true }]);
  const [withMetrics] = createQuickWorkoutLog([{ name: "Walk" }], [
    { completed: true, sets: "", reps: "", weight: "", duration: "12", distance: "1.5", speed: "4.5", rest: "60" }
  ]);
  assert.equal(withMetrics.duration, 12);
  assert.equal(withMetrics.distance, 1.5);
  assert.equal(withMetrics.speed, 4.5);
  assert.equal(withMetrics.rest, 60);
});
