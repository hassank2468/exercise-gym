/*
 * exercise-demos.js — stable facade for the demo library.
 *
 * The visual engine lives in ./demo-rig.js (kinematic rig with IK-guaranteed
 * limb/handle alignment). This module keeps the historical import surface for
 * app.js and tests.
 */

export {
  renderCardioDemo,
  renderMobilityDemo,
  renderExerciseDemo,
  initDemoEngine,
  demoForTarget,
  poseAt,
  solveTwoBone,
  workProgress,
  dist
} from "./demo-rig.js";