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
