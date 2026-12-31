import assert from "node:assert/strict";
import test from "node:test";
import { sanitizeExerciseMetrics, sanitizeRoutineTemplate } from "../src/lib/routine-templates.js";

test("routine templates keep allowed exercises and bounded editable settings", () => {
  const result = sanitizeRoutineTemplate({
    id: "routine-one",
    name: "  Home plan  ",
    target: 4,
    location: "home",
    trainingStyle: "bodyweight",
    sessionMinutes: 45,
    weightUnit: "lb",
    exerciseIds: ["chair-squat", "not-an-exercise", "chair-squat"],
    exerciseMetrics: {
      "chair-squat": { sets: 2, reps: 8, weight: -10, duration: 12, distance: 1.5, speed: 4, rest: 30 },
      "not-an-exercise": { sets: 20 }
    }
  }, ["chair-squat"]);
  assert.deepEqual(result, {
    id: "routine-one",
    name: "Home plan",
    target: 4,
    location: "home",
    trainingStyle: "bodyweight",
    sessionMinutes: 45,
    weightUnit: "lb",
    exerciseIds: ["chair-squat"],
    exerciseMetrics: {
      "chair-squat": { sets: 2, reps: 8, weight: 0, duration: 12, distance: 1.5, speed: 4, rest: 30 }
    }
  });
});

test("routine metrics ignore invalid values and templates require a name", () => {
  assert.deepEqual(sanitizeExerciseMetrics({
    "known-exercise": { sets: 0, reps: 130, weight: 2000, duration: "nope" },
    "unknown-exercise": { sets: 3 }
  }, ["known-exercise"]), {
    "known-exercise": { sets: 1, reps: 99, weight: 1500, duration: null, distance: null, speed: null, rest: null }
  });
  assert.equal(sanitizeRoutineTemplate({ id: "empty", name: "  " }, []), null);
  assert.equal(sanitizeRoutineTemplate({ id: "no-exercises", name: "Routine", exerciseIds: ["unknown"] }, ["known"]), null);
});
