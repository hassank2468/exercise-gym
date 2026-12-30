import assert from "node:assert/strict";
import test from "node:test";
import { LIBRARY_CATALOG } from "../src/data/app-data.js";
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

test("machines match movement type: cable, lever, sled, carriage", () => {
  assert.match(renderExerciseDemo("pulldown"), /data-rig="cable"/);
  assert.match(renderExerciseDemo("row"), /data-rig="cable"/);
  assert.match(renderExerciseDemo("curl"), /data-rig="cable"/);
  assert.match(renderExerciseDemo("chest"), /data-rig="lever"/);
  assert.match(renderExerciseDemo("leg"), /data-rig="sled"/);
  for (const markup of ["pulldown", "row", "curl", "pressdown"].map(renderExerciseDemo)) {
    assert.match(markup, /rig-stack-move/, "cable machines should show a weight stack");
  }
});

test("cable scenes keep hands connected to the cable across the cycle", () => {
  for (const kind of ["pulldown", "row", "curl"]) {
    for (const t of [0, 0.2, 0.25, 0.38, 0.5, 0.62, 0.75, 0.9]) {
      const { person, machine } = poseAt(kind, t);
      const m = /^M([\d.-]+) ([\d.-]+)L/.exec(machine.cable);
      assert.ok(m, `${kind} should draw a cable path`);
      const an2 = person.an2;
      const gap = dist(Number(m[1]), Number(m[2]), an2[2], an2[3]);
      assert.ok(gap <= 0.5, `${kind} at t=${t}: hands should stay on the cable (gap ${gap})`);
    }
  }
});

test("cardio and mobility demos animate machine parts", () => {
  assert.match(renderCardioDemo("B", "gym"), /data-rig="belt"/);
  assert.match(renderCardioDemo("A", "gym"), /data-rig="pedalN"/);
  assert.match(renderCardioDemo("A", "gym"), /data-rig="crank"/);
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