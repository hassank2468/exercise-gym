import assert from "node:assert/strict";
import test from "node:test";
import { APP_VERSION, RELEASE_HISTORY } from "../src/data/release-history.js";
import {
  LIBRARY_CATALOG,
  exerciseWeightKg,
  exerciseMetrics,
  MUSCLE_GROUPS,
  MAIN_MUSCLE_GROUPS,
  MUSCLE_GROUP_LABELS,
  muscleGroupBelongsTo,
  EXERCISES
} from "../src/data/app-data.js";

// QA — functional: grip/technique variations describe alternative muscle targets safely
test("every grip/technique variation carries valid option text and known muscle targets", () => {
  const htmlChars = /[<>"]/;
  const allExercises = [...EXERCISES, ...LIBRARY_CATALOG];
  for (const exercise of allExercises) {
    for (const variation of exercise.variations || []) {
      const label = `${exercise.name} · ${variation.option}`;
      assert.ok(variation.option && variation.option.trim(), `${label} needs option text`);
      assert.ok(Array.isArray(variation.targets) && variation.targets.length > 0, `${label} needs at least one muscle target`);
      for (const target of variation.targets) {
        assert.ok(MUSCLE_GROUP_LABELS[target], `${label} targets unknown muscle "${target}"`);
      }
      if (variation.note) {
        assert.ok(!htmlChars.test(variation.note), `${label} note contains raw HTML character`);
      }
    }
  }
});

test("keeps the app version derived from the newest valid UTC release", () => {
  assert.equal(APP_VERSION, RELEASE_HISTORY[0].version);
  assert.match(APP_VERSION, /^\d+\.\d+$/);
  for (const release of RELEASE_HISTORY) {
    assert.ok(Number.isFinite(Date.parse(release.recordedAt)));
    assert.ok(release.recordedAt.endsWith("Z"));
  }
});

test("keeps release dates in the past and versions newest-first", () => {
  const now = Date.now();
  let previous = Infinity;
  for (const release of RELEASE_HISTORY) {
    const recorded = Date.parse(release.recordedAt);
    assert.ok(Number.isFinite(recorded), `${release.version} has a parseable recordedAt`);
    assert.ok(recorded <= now, `${release.version} recordedAt ${release.recordedAt} is in the future`);
    const [major, minor] = String(release.version).split(".").map(Number);
    const current = major * 1000 + minor;
    assert.ok(current < previous, `${release.version} should come before the previous version`);
    previous = current;
  }
});

test("keeps the exercise library catalog non-empty and card-renderable", () => {
  assert.ok(LIBRARY_CATALOG.length > 0, "library catalog must contain exercises");
  for (const exercise of LIBRARY_CATALOG) {
    assert.ok(exercise.id && typeof exercise.id === "string", "every library entry needs a stable id");
    assert.ok(exercise.name, "every library entry needs a name");
    assert.ok(exercise.category, "every library entry needs a category");
    assert.ok(exercise.machine, "every library entry needs a machine or equipment label");
    assert.ok(exercise.load, "every library entry needs a documented load");
    assert.ok(Array.isArray(exercise.cues) && exercise.cues.length, "every library entry needs form cues");
    assert.ok(exercise.breath, "every library entry needs breathing guidance");
  }
});

test("keeps catalog IDs unique and content immutable at runtime", () => {
  const ids = LIBRARY_CATALOG.map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(Object.isFrozen(LIBRARY_CATALOG));
  assert.ok(Object.isFrozen(LIBRARY_CATALOG[0].cues));
});

test("extracts exercise weight only from documented loads and stays null otherwise", () => {
  assert.equal(exerciseWeightKg({ weightKg: 11 }), 11);
  assert.equal(exerciseWeightKg({ load: "9 kg + half-step add-on" }), 9);
  assert.equal(exerciseWeightKg({ load: "3rd weight down (confirm with instructor)" }), null);
  assert.equal(exerciseWeightKg({}), null);
  assert.equal(exerciseWeightKg(null), null);
});

test("falls back to documented defaults for sets and reps metrics", () => {
  assert.deepEqual(exerciseMetrics({ setCount: 3, repLabel: "10 reps", weightKg: 9 }), { sets: 3, reps: 10, weightKg: 9 });
  assert.deepEqual(exerciseMetrics({}), { sets: 3, reps: 10, weightKg: null });
  assert.equal(exerciseMetrics(null), null);
});

// QA — technical: every exercise carries a muscleGroup that resolves within the MUSCLE_GROUPS hierarchy
test("every exercise muscleGroup resolves within the MUSCLE_GROUPS hierarchy", () => {
  const allExercises = [...EXERCISES, ...LIBRARY_CATALOG];
  for (const exercise of allExercises) {
    assert.ok(exercise.muscleGroup, `Exercise "${exercise.name}" is missing a muscleGroup`);
    let found = false;
    for (const [mainGroup, subgroups] of Object.entries(MUSCLE_GROUPS)) {
      if (subgroups.includes(exercise.muscleGroup)) {
        found = true;
        break;
      }
    }
    assert.ok(found, `Exercise "${exercise.name}" has unknown muscleGroup "${exercise.muscleGroup}"`);
  }
});

// QA — functional: muscleGroupBelongsTo maps each subgroup to its correct main group
test("muscleGroupBelongsTo maps subgroups to main groups", () => {
  for (const [mainGroup, subgroups] of Object.entries(MUSCLE_GROUPS)) {
    for (const subgroup of subgroups) {
      assert.ok(muscleGroupBelongsTo(subgroup, mainGroup), `${subgroup} should belong to ${mainGroup}`);
    }
  }
  // cross-group should be false
  assert.ok(!muscleGroupBelongsTo("biceps", "Chest"), "biceps should not belong to Chest");
  assert.ok(!muscleGroupBelongsTo("abs", "Back"), "abs should not belong to Back");
});

// QA — functional: subset-tier filtering matches the exact subset, and "all" matches everything
test("muscleGroupBelongsTo supports subset-tier filters and the all filter", () => {
  assert.ok(muscleGroupBelongsTo("biceps", "biceps"), "subset filter should match its own subset");
  assert.ok(!muscleGroupBelongsTo("triceps", "biceps"), "subset filter should not match a sibling subset");
  assert.ok(muscleGroupBelongsTo("lats", "all"), "all filter should match any group");
  assert.ok(muscleGroupBelongsTo("lats", undefined), "missing filter should match any group");
  assert.ok(!muscleGroupBelongsTo("", "Chest"), "exercises without a muscle group stay hidden under a part filter");
});

// QA — technical: every subset id has a display label so filter chips render cleanly
test("MUSCLE_GROUP_LABELS covers every subset id exactly once", () => {
  const subsets = Object.values(MUSCLE_GROUPS).flat();
  assert.equal(new Set(subsets).size, subsets.length, "subset ids must be unique across body parts");
  for (const subset of subsets) {
    assert.ok(MUSCLE_GROUP_LABELS[subset], `subset "${subset}" is missing a label`);
  }
  assert.equal(Object.keys(MUSCLE_GROUP_LABELS).length, subsets.length, "labels should not contain unused entries");
});

// QA — security: exercise names and cues contain no unescaped HTML-significant characters
test("exercise names and cues are free of raw HTML-significant characters", () => {
  const htmlChars = /[<>"]/;
  const allExercises = [...EXERCISES, ...LIBRARY_CATALOG];
  for (const exercise of allExercises) {
    assert.ok(!htmlChars.test(exercise.name), `Exercise name "${exercise.name}" contains raw HTML character`);
    for (const cue of exercise.cues || []) {
      assert.ok(!htmlChars.test(cue), `Cue "${cue}" in "${exercise.name}" contains raw HTML character`);
    }
  }
});

// QA — UX: every core exercise has machine, load, cues, breath and repLabel metadata
test("every core exercise has complete UX metadata", () => {
  const coreExercises = LIBRARY_CATALOG.filter((e) => e.isCore);
  assert.ok(coreExercises.length >= 1, "at least one core exercise exists");
  for (const exercise of coreExercises) {
    assert.ok(exercise.machine && exercise.machine.trim(), `${exercise.name} missing machine`);
    assert.ok(exercise.load && exercise.load.trim(), `${exercise.name} missing load`);
    assert.ok(Array.isArray(exercise.cues) && exercise.cues.length > 0, `${exercise.name} missing cues`);
    assert.ok(exercise.breath && exercise.breath.trim(), `${exercise.name} missing breath`);
    assert.ok(exercise.repLabel && exercise.repLabel.trim(), `${exercise.name} missing repLabel`);
  }
});

test("keeps the app version derived from the newest valid UTC release", () => {
  assert.equal(APP_VERSION, RELEASE_HISTORY[0].version);
  assert.match(APP_VERSION, /^\d+\.\d+$/);
  for (const release of RELEASE_HISTORY) {
    assert.ok(Number.isFinite(Date.parse(release.recordedAt)));
    assert.ok(release.recordedAt.endsWith("Z"));
  }
});

test("keeps catalog IDs unique and content immutable at runtime", () => {
  const ids = LIBRARY_CATALOG.map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(Object.isFrozen(LIBRARY_CATALOG));
  assert.ok(Object.isFrozen(LIBRARY_CATALOG[0].cues));
});

test("extracts exercise weight only from documented loads and stays null otherwise", () => {
  assert.equal(exerciseWeightKg({ weightKg: 11 }), 11);
  assert.equal(exerciseWeightKg({ load: "9 kg + half-step add-on" }), 9);
  assert.equal(exerciseWeightKg({ load: "3rd weight down (confirm with instructor)" }), null);
  assert.equal(exerciseWeightKg({}), null);
  assert.equal(exerciseWeightKg(null), null);
});

test("falls back to documented defaults for sets and reps metrics", () => {
  assert.deepEqual(exerciseMetrics({ setCount: 3, repLabel: "10 reps", weightKg: 9 }), { sets: 3, reps: 10, weightKg: 9 });
  assert.deepEqual(exerciseMetrics({}), { sets: 3, reps: 10, weightKg: null });
  assert.equal(exerciseMetrics(null), null);
});
