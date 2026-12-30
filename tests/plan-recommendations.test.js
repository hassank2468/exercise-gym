import assert from "node:assert/strict";
import test from "node:test";
import {
  EXPERIENCE_LEVELS,
  TRAINING_LOCATIONS,
  sanitizeExperienceLevel,
  sanitizeTrainingLocation,
  getDefaultTrainingStyle,
  getPlanRecommendation
} from "../src/lib/plan-recommendations.js";

const GYM_STRENGTH_CORE = [
  "lat-pulldown",
  "chest-press",
  "leg-press",
  "seated-row",
  "bicep-curl"
];

const HOME_STRENGTH_CORE = [
  "goblet-squat",
  "dumbbell-floor-press",
  "supported-dumbbell-row",
  "dumbbell-romanian-deadlift",
  "dumbbell-lateral-raise"
];

const BODYWEIGHT_CORE = [
  "dead-bug",
  "wall-hinge",
  "glute-bridge",
  "bird-dog",
  "side-plank"
];

const BOXERCISE_CORE = [
  "boxer-stance",
  "jab-cross",
  "slip-step",
  "bodyweight-squat",
  "plank-shoulder-tap"
];

const GYM_STRENGTH_OPTIONAL = [
  "seated-leg-curl",
  "shoulder-press",
  "cable-pressdown",
  "leg-extension",
  "pec-deck",
  "hip-abductor",
  "dumbbell-curl",
  "goblet-squat",
  "dumbbell-floor-press",
  "dumbbell-lateral-raise",
  "supported-dumbbell-row",
  "dumbbell-romanian-deadlift",
  "dumbbell-bench-press",
  "kettlebell-deadlift"
];

const HOME_STRENGTH_OPTIONAL = [
  "goblet-squat",
  "supported-dumbbell-row",
  "dumbbell-floor-press",
  "dumbbell-lateral-raise",
  "dumbbell-romanian-deadlift",
  "dumbbell-curl",
  "kettlebell-deadlift",
  "dumbbell-bench-press",
  "dead-bug",
  "wall-hinge"
];

const BODYWEIGHT_OPTIONAL = ["dead-bug", "wall-hinge"];
const BOXERCISE_OPTIONAL = ["boxer-step-reset"];

function checkCoreRoutine(level, location, style, expectedCore, expectedOptional) {
  const rec = getPlanRecommendation(level, location, style);
  for (const id of rec.coreRoutine) {
    assert.ok(expectedCore.includes(id), `Core exercise ${id} not in expected core for ${level} ${location} ${style}`);
  }
  for (const id of rec.optionalAddOns) {
    assert.ok(expectedOptional.includes(id), `Optional exercise ${id} not in available optional for ${level} ${location} ${style}`);
  }
}

test("EXPERIENCE_LEVELS and TRAINING_LOCATIONS are frozen arrays", () => {
  assert.ok(Object.isFrozen(EXPERIENCE_LEVELS));
  assert.ok(Object.isFrozen(TRAINING_LOCATIONS));
  assert.deepEqual(EXPERIENCE_LEVELS, ["beginner", "intermediate", "experienced"]);
  assert.deepEqual(TRAINING_LOCATIONS, ["gym", "home"]);
});

test("sanitizeExperienceLevel defaults to beginner for invalid input", () => {
  assert.equal(sanitizeExperienceLevel(null), "beginner");
  assert.equal(sanitizeExperienceLevel(123), "beginner");
  assert.equal(sanitizeExperienceLevel("advanced"), "beginner");
  assert.equal(sanitizeExperienceLevel(""), "beginner");
});

test("sanitizeExperienceLevel accepts valid levels", () => {
  assert.equal(sanitizeExperienceLevel("beginner"), "beginner");
  assert.equal(sanitizeExperienceLevel("intermediate"), "intermediate");
  assert.equal(sanitizeExperienceLevel("experienced"), "experienced");
});

test("sanitizeTrainingLocation defaults to gym for invalid input", () => {
  assert.equal(sanitizeTrainingLocation(null), "gym");
  assert.equal(sanitizeTrainingLocation(123), "gym");
  assert.equal(sanitizeTrainingLocation("studio"), "gym");
  assert.equal(sanitizeTrainingLocation(""), "gym");
});

test("sanitizeTrainingLocation accepts valid locations", () => {
  assert.equal(sanitizeTrainingLocation("gym"), "gym");
  assert.equal(sanitizeTrainingLocation("home"), "home");
});

test("getDefaultTrainingStyle returns strength for gym, bodyweight for home", () => {
  assert.equal(getDefaultTrainingStyle("gym"), "strength");
  assert.equal(getDefaultTrainingStyle("home"), "bodyweight");
});

test("Beginner gym strength: 3 days, core routine + seated-leg-curl optional", () => {
  const rec = getPlanRecommendation("beginner", "gym", "strength");
  assert.equal(rec.suggestedTarget, 3);
  assert.equal(rec.defaultStyle, "strength");
  assert.deepEqual(rec.coreRoutine, GYM_STRENGTH_CORE);
  assert.deepEqual(rec.optionalAddOns, ["seated-leg-curl"]);
  assert.ok(rec.notes.length >= 3);
});

test("Beginner home strength: 3 days, core routine + wall-hinge optional", () => {
  const rec = getPlanRecommendation("beginner", "home", "strength");
  assert.equal(rec.suggestedTarget, 3);
  assert.equal(rec.defaultStyle, "strength");
  assert.deepEqual(rec.coreRoutine, HOME_STRENGTH_CORE);
  assert.deepEqual(rec.optionalAddOns, ["wall-hinge"]);
});

test("Beginner bodyweight: 3 days, core routine + wall-hinge optional", () => {
  const rec = getPlanRecommendation("beginner", "home", "bodyweight");
  assert.equal(rec.suggestedTarget, 3);
  assert.equal(rec.defaultStyle, "bodyweight");
  assert.deepEqual(rec.coreRoutine, BODYWEIGHT_CORE);
  assert.deepEqual(rec.optionalAddOns, ["wall-hinge"]);
});

test("Beginner boxercise: 3 days, core routine + boxer-step-reset optional", () => {
  const rec = getPlanRecommendation("beginner", "gym", "boxercise");
  assert.equal(rec.suggestedTarget, 3);
  assert.equal(rec.defaultStyle, "boxercise");
  assert.deepEqual(rec.coreRoutine, BOXERCISE_CORE);
  assert.deepEqual(rec.optionalAddOns, ["boxer-step-reset"]);
});

test("Intermediate gym strength: 3 days, core routine + seated-leg-curl + goblet-squat optional", () => {
  const rec = getPlanRecommendation("intermediate", "gym", "strength");
  assert.equal(rec.suggestedTarget, 3);
  assert.equal(rec.defaultStyle, "strength");
  assert.deepEqual(rec.coreRoutine, GYM_STRENGTH_CORE);
  assert.deepEqual(rec.optionalAddOns.sort(), ["goblet-squat", "seated-leg-curl"].sort());
});

test("Intermediate home strength: 3 days, core routine + goblet-squat + supported-dumbbell-row optional", () => {
  const rec = getPlanRecommendation("intermediate", "home", "strength");
  assert.equal(rec.suggestedTarget, 3);
  assert.equal(rec.defaultStyle, "strength");
  assert.deepEqual(rec.coreRoutine, HOME_STRENGTH_CORE);
  assert.deepEqual(rec.optionalAddOns.sort(), ["goblet-squat", "supported-dumbbell-row"].sort());
});

test("Intermediate bodyweight: 3 days, core routine + dead-bug + wall-hinge optional", () => {
  const rec = getPlanRecommendation("intermediate", "home", "bodyweight");
  assert.equal(rec.suggestedTarget, 3);
  assert.equal(rec.defaultStyle, "bodyweight");
  assert.deepEqual(rec.coreRoutine, BODYWEIGHT_CORE);
  assert.deepEqual(rec.optionalAddOns.sort(), ["dead-bug", "wall-hinge"].sort());
});

test("Intermediate boxercise: 3 days, core routine + boxer-step-reset optional", () => {
  const rec = getPlanRecommendation("intermediate", "gym", "boxercise");
  assert.equal(rec.suggestedTarget, 3);
  assert.equal(rec.defaultStyle, "boxercise");
  assert.deepEqual(rec.coreRoutine, BOXERCISE_CORE);
  assert.deepEqual(rec.optionalAddOns, ["boxer-step-reset"]);
});

test("Experienced gym strength: 4 days, core routine + 3 optional add-ons", () => {
  const rec = getPlanRecommendation("experienced", "gym", "strength");
  assert.equal(rec.suggestedTarget, 4);
  assert.equal(rec.defaultStyle, "strength");
  assert.deepEqual(rec.coreRoutine, GYM_STRENGTH_CORE);
  assert.deepEqual(rec.optionalAddOns.sort(), ["dumbbell-romanian-deadlift", "goblet-squat", "shoulder-press"].sort());
});

test("Experienced home strength: 4 days, core routine + 3 optional add-ons", () => {
  const rec = getPlanRecommendation("experienced", "home", "strength");
  assert.equal(rec.suggestedTarget, 4);
  assert.equal(rec.defaultStyle, "strength");
  assert.deepEqual(rec.coreRoutine, HOME_STRENGTH_CORE);
  assert.deepEqual(rec.optionalAddOns.sort(), ["dumbbell-floor-press", "goblet-squat", "supported-dumbbell-row"].sort());
});

test("Experienced bodyweight: 4 days, core routine + dead-bug + wall-hinge optional", () => {
  const rec = getPlanRecommendation("experienced", "home", "bodyweight");
  assert.equal(rec.suggestedTarget, 4);
  assert.equal(rec.defaultStyle, "bodyweight");
  assert.deepEqual(rec.coreRoutine, BODYWEIGHT_CORE);
  assert.deepEqual(rec.optionalAddOns.sort(), ["dead-bug", "wall-hinge"].sort());
});

test("Experienced boxercise: 4 days, core routine + boxer-step-reset optional", () => {
  const rec = getPlanRecommendation("experienced", "gym", "boxercise");
  assert.equal(rec.suggestedTarget, 4);
  assert.equal(rec.defaultStyle, "boxercise");
  assert.deepEqual(rec.coreRoutine, BOXERCISE_CORE);
  assert.deepEqual(rec.optionalAddOns, ["boxer-step-reset"]);
});

test("All core routine IDs exist in expected catalogs", () => {
  for (const level of EXPERIENCE_LEVELS) {
    checkCoreRoutine(level, "gym", "strength", GYM_STRENGTH_CORE, GYM_STRENGTH_OPTIONAL);
    checkCoreRoutine(level, "home", "strength", HOME_STRENGTH_CORE, HOME_STRENGTH_OPTIONAL);
    checkCoreRoutine(level, "home", "bodyweight", BODYWEIGHT_CORE, BODYWEIGHT_OPTIONAL);
    checkCoreRoutine(level, "gym", "boxercise", BOXERCISE_CORE, BOXERCISE_OPTIONAL);
  }
});

test("All optional add-on IDs exist in available optional lists", () => {
  for (const level of EXPERIENCE_LEVELS) {
    const recGym = getPlanRecommendation(level, "gym", "strength");
    for (const id of recGym.optionalAddOns) {
      assert.ok(GYM_STRENGTH_OPTIONAL.includes(id), `Gym optional ${id} not in available list for ${level}`);
    }
    const recHome = getPlanRecommendation(level, "home", "strength");
    for (const id of recHome.optionalAddOns) {
      assert.ok(HOME_STRENGTH_OPTIONAL.includes(id), `Home optional ${id} not in available list for ${level}`);
    }
    const recBw = getPlanRecommendation(level, "home", "bodyweight");
    for (const id of recBw.optionalAddOns) {
      assert.ok(BODYWEIGHT_OPTIONAL.includes(id), `Bodyweight optional ${id} not in available list for ${level}`);
    }
    const recBox = getPlanRecommendation(level, "gym", "boxercise");
    for (const id of recBox.optionalAddOns) {
      assert.ok(BOXERCISE_OPTIONAL.includes(id), `Boxercise optional ${id} not in available list for ${level}`);
    }
    // Also check bodyweight optionals include dead-bug/wall-hinge for home strength beginner
    const recHomeBeginner = getPlanRecommendation("beginner", "home", "strength");
    for (const id of recHomeBeginner.optionalAddOns) {
      assert.ok(HOME_STRENGTH_OPTIONAL.includes(id), `Home beginner optional ${id} not in available list`);
    }
  }
});