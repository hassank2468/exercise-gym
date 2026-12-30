import assert from "node:assert/strict";
import test from "node:test";
import { LIBRARY_CATALOG } from "../src/data/app-data.js";
import { renderCardioDemo, renderExerciseDemo, renderMobilityDemo } from "../src/ui/exercise-demos.js";

test("renders accessible SVG demonstrations for every catalog entry", () => {
  for (const exercise of LIBRARY_CATALOG) {
    const markup = renderExerciseDemo(exercise.demo);
    assert.match(markup, /<svg/);
    assert.match(markup, /role="img"/);
    assert.match(markup, /<\/svg>$/);
  }
});

test("renders warm-up and mobility illustrations", () => {
  assert.match(renderCardioDemo("A", "gym"), /elliptical trainer/);
  assert.match(renderMobilityDemo(), /warm-up/);
});

test("machine demos show connected weight stacks, cables and phase cues", () => {
  const cableKinds = ["pulldown", "chest", "row", "curl"];
  for (const kind of cableKinds) {
    const markup = renderExerciseDemo(kind);
    assert.match(markup, /demo-cable/, `${kind} should draw a cable`);
    assert.match(markup, /demo-stack-plate/, `${kind} should draw a weight stack`);
    assert.match(markup, /demo-machine-move/, `${kind} should animate the stack`);
  }
  const legMarkup = renderExerciseDemo("leg");
  assert.match(legMarkup, /demo-rail/, "leg press should draw guide rails");
  assert.match(legMarkup, /demo-stack-plate/, "leg press should show loaded plates");
  for (const kind of [...cableKinds, "leg"]) {
    assert.match(renderExerciseDemo(kind), /demo-phase-effort/, `${kind} should flash the effort phase`);
    assert.match(renderExerciseDemo(kind), /demo-phase-return/, `${kind} should flash the return phase`);
  }
});

test("exercise demos include a keyboard-accessible slow-motion toggle", () => {
  for (const exercise of LIBRARY_CATALOG) {
    const markup = renderExerciseDemo(exercise.demo);
    assert.match(markup, /class="demo-slow-toggle" role="button" tabindex="0" aria-pressed="false"/);
    assert.match(markup, /demo-slow-label/);
  }
});

test("cardio demos animate the belt and pedals", () => {
  assert.match(renderCardioDemo("B", "gym"), /demo-belt/);
  assert.match(renderCardioDemo("A", "gym"), /demo-pedal/);
});
