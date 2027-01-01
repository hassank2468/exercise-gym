import assert from "node:assert/strict";
import test from "node:test";
import { EXERCISES, LIBRARY_CATALOG } from "../src/data/app-data.js";
import {
  demoForTarget,
  dist,
  poseAt,
  renderCardioDemo,
  renderExerciseDemo,
  renderMobilityDemo,
  solveTwoBone,
  workProgress
} from "../src/ui/exercise-demos.js";

test("renders accessible SVG demonstrations for every catalog entry", () => {
  for (const exercise of LIBRARY_CATALOG) {
    const markup = renderExerciseDemo(exercise.demo);
    assert.notEqual(markup, "", `${exercise.demo} should have a scene`);
    assert.match(markup, /<svg/);
    assert.match(markup, /role="img"/);
    assert.match(markup, /<\/svg>$/);
    assert.match(markup, /class="rig-person"/, `${exercise.demo} should draw the rig person`);
  }
});

test("renders warm-up and cardio illustrations", () => {
  assert.match(renderCardioDemo("A", "gym"), /elliptical trainer/);
  assert.match(renderCardioDemo("B", "gym"), /treadmill/);
  assert.match(renderMobilityDemo(), /gentle warm-up/);
});

test("cardio and mobility demos render cleanly", () => {
  assert.match(renderCardioDemo("B", "gym"), /class="rig-person"/);
  assert.match(renderCardioDemo("A", "gym"), /class="rig-person"/);
  assert.match(renderMobilityDemo(), /class="rig-person"/);
});

test("exercise demos include a keyboard-accessible slow-motion toggle and phase chips", () => {
  for (const exercise of LIBRARY_CATALOG) {
    const markup = renderExerciseDemo(exercise.demo);
    assert.match(markup, /class="demo-slow-toggle" role="button" tabindex="0" aria-pressed="false"/);
    assert.match(markup, /demo-slow-label/);
    assert.match(markup, /demo-phase-effort/, `${exercise.demo} should cue the effort phase`);
    assert.match(markup, /demo-phase-return/, `${exercise.demo} should cue the return phase`);
  }
});

test("demo visibility lookup works against the engine's Set-backed demo registry", () => {
  // Regression: the IntersectionObserver callback used to call .find() on a Set,
  // which threw and silently froze every animation.
  const demos = new Set([{ svg: "a" }, { svg: "b" }]);
  assert.equal(demoForTarget(demos, "b").svg, "b");
  assert.equal(demoForTarget(demos, "missing"), null);
  assert.equal(demoForTarget(new Set(), "a"), null);
});

test("every demo renders finite in-bounds SVG coordinates with no NaN or stray lines across the cycle", () => {
  const sampleTimes = [0, 0.25, 0.44, 0.6, 0.9];
  for (const exercise of LIBRARY_CATALOG) {
    const markup = renderExerciseDemo(exercise.demo);
    assert.doesNotMatch(markup, /\b(?:NaN|undefined|null)\b/, `${exercise.demo} markup contains invalid coordinates`);
    assert.doesNotMatch(markup, /rig-cable/, `${exercise.demo} must not render human-machine cables`);
    assert.doesNotMatch(markup, /opacity\(/, `${exercise.demo} must not put opacity() inside transform`);
    for (const t of sampleTimes) {
      const { person } = poseAt(exercise.demo, t, 0);
      for (const [part, coords] of Object.entries(person)) {
        for (const val of coords) {
          assert.ok(Number.isFinite(val), `${exercise.demo}.${part} at t=${t} has non-finite value ${val}`);
        }
        if (coords.length === 4) {
          assert.ok(
            !(coords[0] === 0 && coords[1] === 0) && !(coords[2] === 0 && coords[3] === 0),
            `${exercise.demo}.${part} at t=${t} points to (0,0): ${JSON.stringify(coords)}`
          );
          assert.ok(
            coords.every((v, idx) => idx % 2 === 0 ? v > 10 && v < 310 : v > 10 && v < 185),
            `${exercise.demo}.${part} at t=${t} out of bounds: ${JSON.stringify(coords)}`
          );
        }
      }
    }
  }
  for (const [name, markup] of [
    ["cardio-A", renderCardioDemo("A", "gym")],
    ["cardio-B", renderCardioDemo("B", "gym")],
    ["cardio-home", renderCardioDemo("A", "home")],
    ["mobility", renderMobilityDemo()]
  ]) {
    assert.doesNotMatch(markup, /\b(?:NaN|undefined|null)\b/, `${name} markup contains invalid coordinates`);
    assert.doesNotMatch(markup, /opacity\(/, `${name} must not put opacity() inside transform`);
  }
});

test("foot-machine scenes (leg curl, leg extension, hip abductor) ride the solved foot contact", () => {
  const cases = [
    { demo: "leg-curl", kind: "arc" },
    { demo: "leg-extension", kind: "arc" },
    { demo: "hip-abductor", kind: "footpad" }
  ];
  for (const { demo, kind } of cases) {
    const markup = renderExerciseDemo(demo);
    assert.ok(markup, `${demo} should render`);
    if (kind === "arc") {
      assert.match(markup, /data-rig="arc-pad"/, `${demo} should render the arc pad`);
      assert.match(markup, /class="rig-arc-track"/, `${demo} should render the arc track`);
    } else {
      assert.match(markup, /data-rig="footpad"/, `${demo} should render the foot pad`);
    }
    for (const t of [0, 0.25, 0.44, 0.6, 0.9]) {
      const { machine } = poseAt(demo, t, 0);
      if (kind === "arc") {
        assert.ok(Array.isArray(machine.arcFoot), `${demo} at t=${t} should report the arc foot`);
        assert.ok(Number.isFinite(machine.arcFoot[0]) && Number.isFinite(machine.arcFoot[1]));
      } else {
        assert.ok(Array.isArray(machine.footpad), `${demo} at t=${t} should report the foot pad`);
        assert.ok(Number.isFinite(machine.footpad[0]) && Number.isFinite(machine.footpad[1]));
      }
    }
  }
});

test("muscle-target demos highlight the working muscles and label the target", () => {
  for (const exercise of [...EXERCISES, ...LIBRARY_CATALOG]) {
    const markup = renderExerciseDemo(exercise.demo, exercise.muscleGroup);
    assert.match(markup, /demo-svg-targeted/, `${exercise.name} demo should be targeted`);
    assert.match(markup, /rig-muscle-target/, `${exercise.name} demo should highlight ${exercise.muscleGroup}`);
    assert.match(markup, /class="demo-muscle-chip"/, `${exercise.name} demo should show the WORKING chip`);
    assert.match(markup, /working muscle/i, `${exercise.name} aria-label should explain the highlight`);
    assert.doesNotMatch(markup, /\b(?:NaN|undefined|null)\b/, `${exercise.name} targeted demo has invalid values`);
  }
});

test("unknown or missing muscle groups render the classic untargeted demo", () => {
  const plain = renderExerciseDemo("curl");
  const unknown = renderExerciseDemo("curl", "not-a-muscle");
  for (const markup of [plain, unknown]) {
    assert.doesNotMatch(markup, /demo-svg-targeted/);
    assert.doesNotMatch(markup, /rig-muscle-target/);
    assert.doesNotMatch(markup, /demo-muscle-chip/);
    assert.match(markup, /class="rig-person"/);
  }
});

test("movement math is bounded and reachable", () => {
  assert.equal(workProgress(0), 0);
  assert.equal(workProgress(1), 0);
  assert.equal(workProgress(0.44), 1);
  for (let i = 0; i <= 100; i++) {
    const p = workProgress(i / 100);
    assert.ok(p >= 0 && p <= 1, "progress should stay within 0..1");
  }

  // Reachable target: solved end lands exactly on target, bones keep their lengths.
  const l1 = 20, l2 = 19;
  const r = solveTwoBone(100, 100, 120, 130, l1, l2, 1);
  assert.ok(Math.abs(r.tx - 120) < 1e-6 && Math.abs(r.ty - 130) < 1e-6);
  assert.ok(Math.abs(dist(100, 100, r.jx, r.jy) - l1) < 1e-6);
  assert.ok(Math.abs(dist(r.jx, r.jy, r.tx, r.ty) - l2) < 1e-6);

  // Overextended target: end point clamps inside reach instead of snapping joints apart.
  const far = solveTwoBone(0, 0, 300, 0, l1, l2, 1);
  assert.ok(dist(0, 0, far.tx, far.ty) <= l1 + l2);
});