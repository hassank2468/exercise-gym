/*
 * demo-rig.js — kinematic demonstration engine.
 *
 * Every demo is described by one pure function, poseAt(kind, t, cycle):
 * it returns the full joint layout of the person AND the machine contact
 * points for a moment in the movement cycle. Because limbs are solved with
 * two-bone IK from the shoulder/hip to the exact handle or pedal position,
 * hands and feet can never drift off the machine — alignment is guaranteed
 * by the math, not by hand-tuned keyframes.
 *
 * The module is DOM-free at import time: render* functions return SVG
 * strings (testable in Node), and initDemoEngine() attaches the animation
 * loop only when a document exists.
 */

import { escapeHtml as esc } from "../lib/html.js";

/* ============================ pure math ============================ */

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, u) => a + (b - a) * u;
export const smooth = (u) => u * u * (3 - 2 * u);
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

/* Movement cycle: setup, 2s effort, brief hold, 2-3s eased return, rest. */
export function workProgress(t) {
  if (t < 0.12) return 0;
  if (t < 0.38) return smooth((t - 0.12) / 0.26);
  if (t < 0.5) return 1;
  if (t < 0.75) return 1 - smooth((t - 0.5) / 0.25);
  return 0;
}

/* Two-bone IK: joint position between root and target given bone lengths.
 * bend = +1 puts the joint on the (-dy, dx) side, bend = -1 the other. */
export function solveTwoBone(rx, ry, tx, ty, l1, l2, bend) {
  const dx = tx - rx;
  const dy = ty - ry;
  const d = Math.hypot(dx, dy) || 0.0001;
  const maxD = (l1 + l2) * 0.999;
  const minD = Math.abs(l1 - l2) + 0.001;
  const dd = clamp(d, minD, maxD);
  const ux = dx / d;
  const uy = dy / d;
  const ex = rx + ux * dd;
  const ey = ry + uy * dd;
  const a = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  return {
    jx: rx + ux * a - uy * h * bend,
    jy: ry + uy * a + ux * h * bend,
    tx: ex,
    ty: ey
  };
}

const UPPER_ARM = 20;
const FOREARM = 19;
const THIGH = 29;
const SHIN = 27;

/* ============================ scene helpers ============================ */

function pt(pelvis, neck, footN, footF, wristN, wristF) {
  return { pelvis, neck, footN, footF, wristN, wristF };
}

function lerpPoint(a, b, u) {
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
}

function lerpPose(start, end, u) {
  return pt(
    lerpPoint(start.pelvis, end.pelvis, u),
    lerpPoint(start.neck, end.neck, u),
    lerpPoint(start.footN, end.footN, u),
    lerpPoint(start.footF, end.footF, u),
    lerpPoint(start.wristN, end.wristN, u),
    lerpPoint(start.wristF, end.wristF, u)
  );
}

/* Person faces right by default. "N" limbs are near the viewer, "F" far. */
function armPoints(pose, bend) {
  const shoulder = [
    pose.neck[0] + (pose.pelvis[0] - pose.neck[0]) * 0.08,
    pose.neck[1] + (pose.pelvis[1] - pose.neck[1]) * 0.08
  ];
  const elbow = solveTwoBone(shoulder[0], shoulder[1], pose.wristN[0], pose.wristN[1], UPPER_ARM, FOREARM, bend);
  return { shoulder, elbow: [elbow.jx, elbow.jy], wrist: [elbow.tx, elbow.ty] };
}

function legPoints(pose, bend) {
  const hip = [pose.pelvis[0], pose.pelvis[1] + 2];
  const knee = solveTwoBone(hip[0], hip[1], pose.footN[0], pose.footN[1], THIGH, SHIN, bend);
  return { hip, knee: [knee.jx, knee.jy], foot: [knee.tx, knee.ty] };
}

/* Shared furniture pieces. */
const FLOOR = `<path class="rig-floor" d="M30 164h262"/>`;

function stackMarkup() {
  let plates = "";
  for (let i = 0; i < 5; i += 1) {
    plates += `<rect class="rig-plate" x="259" y="${100 + i * 8.5}" width="30" height="6.5" rx="1.6"/>`;
  }
  return `<g class="rig-stack-move" data-rig="stack">
    <line class="rig-rod" x1="274" y1="95" x2="274" y2="36"/>
    <g class="rig-stack-plates" data-rig="stack-plates">${plates}
      <rect class="rig-stack-cap" x="257" y="95" width="34" height="4" rx="1.5"/>
    </g></g>`;
}

const TOWER = `<path class="rig-machine" d="M250 164V28h48v136"/>
  <path class="rig-machine-light" d="M262 32v128M286 32v128"/>
  <circle class="rig-pulley" cx="274" cy="36" r="5"/>
  ${stackMarkup()}`;

const LOW_TOWER = `<path class="rig-machine" d="M250 164V28h48v136"/>
  <path class="rig-machine-light" d="M262 32v128M286 32v128"/>
  <circle class="rig-pulley" cx="274" cy="148" r="5"/>
  ${stackMarkup()}`;

const BENCH = `<path class="rig-machine" d="M116 147h66"/>
  <path class="rig-machine-light" d="M122 147v16M176 147v16"/>`;

const BENCH_BACK = `<path class="rig-machine" d="M112 150v-42"/>
  <rect class="rig-pad" x="106" y="98" width="12" height="30" rx="4"/>
  ${BENCH}`;

const SEAT_LOW = `<path class="rig-machine" d="M128 148h56"/>
  <path class="rig-machine-light" d="M134 148v15M178 148v15"/>`;

const dbGlyph = `<g class="rig-db" data-rig="DB">
  <line class="rig-db-bar" x1="-6" y1="0" x2="6" y2="0"/>
  <circle class="rig-db-end" cx="-8" cy="0" r="3.6"/>
  <circle class="rig-db-end" cx="8" cy="0" r="3.6"/></g>`;

const kbGlyph = `<g class="rig-db" data-rig="DB">
  <circle class="rig-db-end" cx="0" cy="3" r="6"/>
  <path class="rig-db-bar" d="M-4 -1a4.6 4.6 0 0 1 8 0"/></g>`;


/* ============================ scene table ============================ */
/* Each scene: furniture, start/end pose, IK bend signs, and a machine spec
 * whose contact point is read back from the solved skeleton. */

const SCENES = {
  pulldown: {
    furniture: `${BENCH}
      <path class="rig-machine-light" d="M196 147v16M188 128l16-6"/>
      ${TOWER}`,
    start: pt([150, 126], [152, 84], [188, 150], [182, 152], [166, 62], [152, 62]),
    end: pt([150, 126], [152, 86], [188, 150], [182, 152], [164, 106], [150, 106]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    props: { bar: true },
    machine: { kind: "cable", pulley: [274, 36], anchors: ["wristN", "wristF"] }
  },
  chest: {
    furniture: `${BENCH_BACK}
      <path class="rig-machine" d="M232 164v-58h20v58"/>
      <path class="rig-machine-light" d="M252 110h34v54h-34"/>`,
    start: pt([140, 126], [136, 84], [176, 152], [170, 153], [168, 96], [158, 98]),
    end: pt([140, 126], [136, 86], [176, 152], [170, 153], [204, 100], [194, 102]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    props: { bar: true }
  },
  leg: {
    furniture: `<path class="rig-machine-light" d="M116 142h52"/>
      <rect class="rig-pad" x="104" y="102" width="13" height="42" rx="5"/>
      <path class="rig-machine" d="M172 112 L208 142"/>
      <path class="rig-machine-light" d="M174 118 L208 146"/>`,
    start: pt([150, 134], [112, 124], [188, 122], [184, 126], [150, 118], [146, 122]),
    end: pt([150, 134], [112, 124], [202, 130], [198, 134], [150, 118], [146, 122]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    machine: {
      kind: "sled",
      railA: [180, 120],
      railB: [194, 128],
      footN: "sled",
      rise: 0
    }
  },
  row: {
    furniture: `${SEAT_LOW}
      <path class="rig-machine-light" d="M204 148v16"/>
      ${LOW_TOWER}`,
    start: pt([150, 134], [148, 92], [196, 146], [190, 148], [176, 118], [168, 120]),
    end: pt([150, 134], [150, 92], [196, 146], [190, 148], [158, 114], [152, 116]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    props: { bar: true }
  },
  curl: {
    furniture: `${LOW_TOWER}`,
    start: pt([168, 112], [166, 70], [180, 162], [160, 162], [172, 110], [168, 112]),
    end: pt([168, 112], [166, 70], [180, 162], [160, 162], [166, 94], [162, 96]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    props: { bar: true }
  },
  "leg-curl": {
    furniture: `<path class="rig-machine" d="M132 150h50"/>
      <rect class="rig-pad" x="126" y="106" width="12" height="34" rx="4"/>
      <path class="rig-machine-light" d="M138 150v14M176 150v14"/>
      <path class="rig-machine" d="M230 164v-16"/>`,
    start: pt([146, 130], [140, 90], [168, 148], [164, 152], [158, 118], [154, 122]),
    end: pt([146, 130], [140, 90], [178, 156], [174, 160], [158, 118], [154, 122]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    machine: {
      kind: "arc",
      center: [172, 128],
      radius: 26,
      from: 8,
      to: 62,
      footN: "arc"
    }
  },
  shoulder: {
    furniture: `<path class="rig-machine-light" d="M124 148h58"/>
      <path class="rig-machine-light" d="M130 148v15M176 148v15"/>`,
    start: pt([152, 122], [150, 80], [168, 162], [150, 162], [170, 84], [164, 86]),
    end: pt([152, 122], [150, 80], [168, 162], [150, 162], [162, 48], [156, 50]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    props: { bar: true }
  },
  pressdown: {
    furniture: `${TOWER}`,
    start: pt([176, 112], [174, 70], [188, 162], [168, 162], [188, 100], [182, 102]),
    end: pt([176, 112], [174, 70], [188, 162], [168, 162], [176, 112], [172, 110]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    machine: { kind: "cable", pulley: [274, 36], anchors: ["wristN"] },
    props: { bar: true }
  },
  "dumbbell-curl": {
    furniture: "",
    start: pt([158, 112], [156, 70], [170, 162], [150, 162], [162, 106], [156, 108]),
    end: pt([158, 112], [156, 70], [170, 162], [150, 162], [150, 66], [148, 68]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    props: { db: true }
  },
  "goblet-squat": {
    furniture: `<path class="rig-machine-light" d="M96 148h40M102 148v15M130 148v15"/>`,
    start: pt([152, 112], [158, 72], [162, 162], [148, 162], [172, 84], [166, 86]),
    end: pt([146, 136], [160, 100], [162, 162], [148, 162], [176, 112], [170, 114]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    props: { db: true }
  },
  "floor-press": {
    furniture: `<path class="rig-machine" d="M104 140h104"/>
      <path class="rig-machine-light" d="M112 140v22M196 140v22"/>`,
    start: pt([168, 132], [124, 130], [226, 148], [220, 152], [152, 112], [146, 116]),
    end: pt([168, 132], [124, 130], [226, 148], [220, 152], [150, 88], [144, 92]),
    bend: { armN: 1, armF: -1, legN: -1, legF: -1 },
    props: { db: true }
  },
  "leg-extension": {
    furniture: `<path class="rig-machine" d="M136 152h44"/>
      <rect class="rig-pad" x="130" y="108" width="12" height="34" rx="4"/>
      <path class="rig-machine-light" d="M142 152v12M174 152v12"/>
      <path class="rig-machine" d="M216 164V120"/>`,
    start: pt([148, 130], [142, 90], [168, 148], [164, 152], [160, 116], [156, 120]),
    end: pt([148, 130], [142, 90], [176, 156], [172, 160], [160, 116], [156, 120]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    machine: {
      kind: "arc",
      center: [172, 126],
      radius: 26,
      from: 74,
      to: -6,
      footN: "arc"
    }
  },
  "pec-deck": {
    furniture: `${BENCH_BACK}
      <path class="rig-machine" d="M244 164v-84"/>`,
    start: pt([142, 126], [138, 84], [178, 152], [172, 153], [170, 94], [160, 92]),
    end: pt([142, 126], [138, 84], [178, 152], [172, 153], [158, 100], [150, 98]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    props: { bar: true }
  },
  "hip-abductor": {
    furniture: `${SEAT_LOW}
      <path class="rig-machine-light" d="M232 164v-16"/>`,
    start: pt([150, 132], [148, 90], [202, 130], [198, 134], [168, 112], [162, 114]),
    end: pt([150, 132], [148, 90], [204, 126], [202, 130], [168, 112], [162, 114]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    machine: { kind: "footpad", anchor: "footN" }
  },
  "lateral-raise": {
    furniture: "",
    start: pt([158, 112], [156, 70], [170, 162], [150, 162], [164, 106], [158, 108]),
    end: pt([158, 112], [156, 70], [170, 162], [150, 162], [198, 84], [192, 86]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    props: { db: true }
  },
  "supported-row": {
    furniture: `<path class="rig-machine" d="M96 152 176 116"/>
      <path class="rig-machine-light" d="M100 152v12M172 119v45"/>`,
    start: pt([112, 138], [168, 116], [92, 154], [88, 158], [160, 142], [154, 146]),
    end: pt([112, 138], [168, 116], [92, 154], [88, 158], [146, 128], [140, 132]),
    bend: { armN: -1, armF: -1, legN: -1, legF: -1 },
    props: { db: true }
  },
  "romanian-deadlift": {
    furniture: "",
    start: pt([152, 112], [150, 70], [162, 162], [148, 162], [152, 108], [148, 110]),
    end: pt([150, 124], [188, 108], [162, 162], [148, 162], [190, 146], [186, 148]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    props: { bar: true }
  },
  "kettlebell-deadlift": {
    furniture: "",
    start: pt([152, 112], [150, 70], [162, 162], [148, 162], [152, 108], [148, 110]),
    end: pt([150, 124], [188, 108], [162, 162], [148, 162], [190, 146], [186, 148]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    props: { kb: true }
  },
  "assisted-pullup": {
    furniture: `${LOW_TOWER}
      <path class="rig-machine" d="M250 28V44"/>`,
    start: pt([148, 126], [150, 84], [188, 150], [182, 152], [166, 52], [152, 52]),
    end: pt([148, 126], [150, 82], [188, 150], [182, 152], [150, 70], [148, 72]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    props: { bar: true }
  },
  "triceps-extension": {
    furniture: `${SEAT_LOW}
      <path class="rig-machine" d="M220 148v-40h-20v40"/>`,
    start: pt([150, 134], [148, 90], [196, 146], [190, 148], [184, 100], [176, 102]),
    end: pt([150, 134], [148, 90], [196, 146], [190, 148], [162, 100], [154, 102]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    props: { bar: true }
  },
  "ab-crunch": {
    furniture: `${SEAT_LOW}
      <path class="rig-machine-light" d="M228 148v16"/>
      <path class="rig-machine" d="M248 110h-20v50"/>`,
    start: pt([150, 132], [148, 90], [196, 146], [190, 148], [180, 90], [170, 88]),
    end: pt([150, 132], [146, 98], [196, 146], [190, 148], [172, 100], [162, 98]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    props: { bar: true }
  },
  "hip-thrust": {
    furniture: `${SEAT_LOW}
      <path class="rig-machine" d="M220 148v-24"/>`,
    start: pt([150, 130], [148, 90], [196, 148], [190, 152], [168, 112], [160, 114]),
    end: pt([150, 116], [148, 92], [196, 148], [190, 152], [168, 112], [160, 114]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    props: { bar: true }
  },
  "dumbbell-shoulder-press": {
    furniture: `${BENCH_BACK}`,
    start: pt([142, 134], [140, 94], [176, 152], [170, 153], [168, 90], [158, 92]),
    end: pt([142, 134], [140, 94], [176, 152], [170, 153], [156, 62], [146, 64]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    props: { db: true }
  },
  "dumbbell-hammer-curl": {
    furniture: "",
    start: pt([158, 112], [156, 70], [170, 162], [150, 162], [172, 106], [166, 108]),
    end: pt([158, 112], [156, 70], [170, 162], [150, 162], [172, 80], [166, 82]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    props: { db: true }
  },
  "dumbbell-triceps-extension": {
    furniture: `${BENCH_BACK}`,
    start: pt([142, 122], [140, 82], [176, 152], [170, 153], [174, 70], [164, 72]),
    end: pt([142, 122], [140, 82], [176, 152], [170, 153], [174, 98], [164, 100]),
    bend: { armN: 1, armF: -1, legN: -1, legF: -1 },
    props: { db: true }
  },
  "dumbbell-lunge": {
    furniture: "",
    start: pt([158, 112], [156, 72], [170, 162], [150, 162], [162, 108], [156, 110]),
    end: pt([174, 136], [164, 96], [190, 156], [170, 162], [162, 120], [156, 122]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 }
  },
  "dumbbell-upright-row": {
    furniture: "",
    start: pt([158, 112], [156, 70], [170, 162], [150, 162], [162, 108], [156, 110]),
    end: pt([158, 112], [156, 70], [170, 162], [150, 162], [158, 76], [152, 78]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    props: { db: true }
  },
  "plank": {
    furniture: "",
    start: pt([168, 130], [124, 130], [226, 148], [220, 152], [152, 112], [146, 116]),
    end: pt([168, 128], [122, 128], [226, 148], [220, 152], [150, 110], [144, 114]),
    bend: { armN: -1, armF: -1, legN: -1, legF: -1 }
  },
  "chair-squat": {
    furniture: `<path class="rig-machine" d="M112 142h34"/>
      <path class="rig-machine-light" d="M116 142v21M142 142v21M112 142v-30"/>`,
    start: pt([138, 134], [146, 97], [164, 162], [152, 162], [172, 110], [166, 112]),
    end: pt([150, 110], [154, 74], [164, 162], [152, 162], [172, 92], [166, 94]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 }
  },
  "wall-pushup": {
    furniture: `<path class="rig-machine" d="M258 40v124"/>
      <path class="rig-machine-light" d="M258 56l10 8M258 84l10 8M258 112l10 8M258 140l10 8"/>`,
    start: pt([188, 122], [228, 110], [150, 160], [144, 162], [242, 120], [242, 126]),
    end: pt([172, 118], [208, 108], [150, 160], [144, 162], [242, 120], [242, 126]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 }
  },
  "glute-bridge": {
    furniture: "",
    start: pt([142, 150], [104, 150], [170, 128], [164, 132], [120, 148], [114, 150]),
    end: pt([142, 120], [104, 148], [170, 126], [164, 130], [120, 146], [114, 148]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 }
  },
  "bench-press": {
    furniture: `<path class="rig-machine" d="M108 138h110"/>
      <path class="rig-machine-light" d="M116 138v24M204 138v24"/>`,
    start: pt([172, 130], [126, 128], [236, 148], [230, 152], [156, 108], [150, 112]),
    end: pt([172, 130], [126, 128], [236, 148], [230, 152], [154, 84], [148, 88]),
    bend: { armN: 1, armF: -1, legN: -1, legF: -1 },
    props: { db: true }
  },
  "bird-dog": {
    furniture: "",
    start: pt([146, 122], [196, 120], [146, 160], [140, 162], [198, 160], [198, 162]),
    end: pt([146, 122], [196, 120], [104, 126], [140, 162], [234, 122], [198, 162]),
    bend: { armN: 1, armF: -1, legN: 1, legF: -1 }
  },
  "calf-raise": {
    furniture: `<path class="rig-machine" d="M198 62v102"/>
      <path class="rig-machine-light" d="M150 158h34"/>`,
    start: pt([158, 110], [156, 68], [160, 156], [150, 158], [190, 96], [184, 98]),
    end: pt([158, 104], [156, 62], [164, 148], [152, 152], [190, 96], [184, 98]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 }
  },
  "dead-bug": {
    furniture: "",
    start: pt([168, 148], [126, 148], [186, 122], [180, 126], [136, 142], [130, 144]),
    end: pt([168, 148], [126, 148], [216, 140], [180, 126], [136, 142], [130, 144]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    alternate: true
  },
  "wall-hinge": {
    furniture: `<path class="rig-machine" d="M52 40v124"/>
      <path class="rig-machine-light" d="M52 60l-10 8M52 92l-10 8M52 124l-10 8"/>`,
    start: pt([84, 110], [84, 72], [92, 162], [80, 162], [94, 104], [98, 106]),
    end: pt([58, 122], [100, 102], [92, 162], [80, 162], [76, 136], [80, 138]),
    bend: { armN: 1, armF: 1, legN: 1, legF: 1 }
  },
  "boxer-step": {
    furniture: "",
    start: pt([156, 112], [162, 72], [172, 162], [142, 162], [172, 84], [158, 80]),
    end: pt([158, 112], [166, 72], [184, 154], [142, 162], [174, 84], [160, 80]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    bounce: true
  },
  "boxer-jab": {
    furniture: "",
    start: pt([156, 112], [164, 72], [172, 162], [142, 162], [172, 84], [166, 80]),
    end: pt([158, 112], [172, 74], [176, 162], [142, 162], [172, 84], [214, 80]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    bounce: true
  },
  "boxer-combo": {
    furniture: "",
    start: pt([156, 112], [164, 72], [172, 162], [142, 162], [172, 84], [166, 80]),
    end: pt([158, 112], [174, 74], [176, 162], [142, 162], [210, 88], [166, 80]),
    bend: { armN: 1, armF: 1, legN: -1, legF: -1 },
    bounce: true,
    alternate: true
  }
};

/* ============================ labels & guides ============================ */

const LABELS = {
  pulldown: ["Pull bar|to chest|SHOULDERS DOWN", "Lat pulldown: sit tall, pull the bar toward the upper chest, then return it slowly.", "down"],
  chest: ["Press|forward|ELBOWS SOFT", "Chest press: keep the back supported and press the handles forward without locking the elbows.", "right"],
  leg: ["Press|platform away|KNEES TRACK TOES", "Leg press: keep the back supported, knees tracking with toes, and press the platform away without locking knees.", "right"],
  row: ["Pull|to ribs|SHOULDERS EASY", "Seated row: sit tall, pull the handles toward the torso, then extend the arms slowly.", "left"],
  curl: ["Curl|up gently|ELBOWS BY SIDES", "Bicep curl: keep upper arms steady, curl the handles toward the shoulders, then lower slowly.", "up"],
  "leg-curl": ["Curl heels|back gently|HIPS STAY DOWN", "Seated leg curl: keep your back supported, curl your heels down and back, then return slowly.", "left"],
  shoulder: ["Press|up gently|NO SHOULDER SHRUG", "Seated shoulder press: press upward in a comfortable range, then lower the handles slowly.", "up"],
  pressdown: ["Press|down gently|ELBOWS BY SIDES", "Cable triceps pressdown: keep elbows comfortably near your sides, press down, then return slowly.", "down"],
  "dumbbell-curl": ["Curl weights|toward shoulders|ELBOWS STILL", "Standing dumbbell curl: keep elbows near your sides, curl without swinging, then lower slowly.", "up"],
  "goblet-squat": ["Sit hips|back & down|KNEES FOLLOW TOES", "Goblet squat to a bench: sit your hips back toward the bench, then stand smoothly with feet planted.", "down"],
  "floor-press": ["Press weights|up gently|SHOULDERS COMFORTABLE", "Dumbbell floor press: press up without locking elbows, then lower until upper arms lightly touch the floor.", "up"],
  "leg-extension": ["Straighten leg|then lower|NO KNEE SNAP", "Leg extension: straighten your knee in a comfortable range without snapping it, then lower the pad slowly.", "right"],
  "pec-deck": ["Bring handles|together gently|ELBOWS SOFT", "Pec deck chest fly: bring the handles together with soft elbows, then return slowly without stretching into discomfort.", "left"],
  "hip-abductor": ["Move knees|out gently|HIPS COMFORTABLE", "Hip abductor machine: move your knees outward a small amount, then return slowly without rocking.", "right"],
  "lateral-raise": ["Raise arms|out to sides|ELBOWS SOFT", "Dumbbell lateral raise: lift very light weights out to the sides below shoulder height, then lower slowly.", "up"],
  "supported-row": ["Pull weight|toward your hip|HIPS STAY LEVEL", "Bench-supported dumbbell row: keep your back long, row the weight toward your hip without twisting, then lower slowly.", "left"],
  "romanian-deadlift": ["Hips back|then stand tall|HIPS MOVE BACK", "Dumbbell Romanian deadlift: hinge at the hips with a long back, weights close to the legs, then stand smoothly.", "down"],
  "kettlebell-deadlift": ["Hips back|then stand tall|BACK STAYS LONG", "Kettlebell deadlift: hinge at the hips with a long back, hold the kettlebell close, then stand smoothly.", "down"],
  "assisted-pullup": ["Pull|toward the bar|SHOULDERS DOWN", "Assisted pull-up: pull your chin toward the bar with shoulders down, then lower yourself slowly.", "up"],
  "triceps-extension": ["Press|handles down|ELBOWS SUPPORTED", "Triceps extension machine: press the handles down smoothly without locking your elbows, then return slowly.", "down"],
  "ab-crunch": ["Curl|upper body forward|HIPS STILL", "Ab crunch machine: curl your upper body forward in a small, comfortable range, then return slowly without pulling on your neck.", "down"],
  "hip-thrust": ["Push hips|up gently|NO BACK ARCH", "Hip thrust machine: push your hips upward in a comfortable line, then lower slowly without overarching your back.", "up"],
  "dumbbell-shoulder-press": ["Press|up gently|ELBOWS SOFT", "Dumbbell shoulder press: press upward without shrugging or locking elbows, then lower slowly.", "up"],
  "dumbbell-hammer-curl": ["Curl|toward shoulders|ELBOWS BY SIDES", "Dumbbell hammer curl: curl the weights toward your shoulders without swinging, then lower slowly.", "up"],
  "dumbbell-triceps-extension": ["Lower behind|head gently|ELBOWS STILL", "Overhead triceps extension: lower the weight behind your head in a comfortable range, then press back up.", "down"],
  "dumbbell-lunge": ["Step|forward gently|KNEE TRACKS TOES", "Dumbbell lunge: step forward so both knees bend comfortably, then push back to standing.", "right"],
  "dumbbell-upright-row": ["Lift|toward chest|ELBOWS HIGHER", "Dumbbell upright row: lift toward chest leading with elbows, only to chest height, then lower slowly.", "up"],
  "plank": ["Hold|steady line|HIPS LEVEL", "Plank: hold a straight line from head to heels, keep hips level, and breathe steadily.", "hold"],
  "chair-squat": ["Stand up|then sit slowly|FEET STAY PLANTED", "Sit-to-stand: stand smoothly from a stable chair, then sit back down with control.", "up"],
  "wall-pushup": ["Press away|from the wall|BODY STAYS LONG", "Wall push-up: bend your elbows to move toward the wall, then push away smoothly.", "left"],
  "glute-bridge": ["Lift hips|then lower slowly|NO BACK ARCH", "Glute bridge: gently lift your hips without arching your lower back, then lower slowly.", "up"],
  "bench-press": ["Press weights|up gently|SHOULDERS EASY", "Dumbbell bench press: press light weights smoothly without locking elbows, then lower only as far as comfortable.", "up"],
  "bird-dog": ["Reach opposite|arm & leg|HIPS STAY LEVEL", "Bird dog: reach one arm and the opposite leg while keeping your back comfortable and hips steady.", "right"],
  "calf-raise": ["Rise gently|then lower|HOLD SUPPORT", "Supported calf raise: hold a stable support, rise onto your toes comfortably, then lower slowly.", "up"],
  "dead-bug": ["Move one heel|then return|BACK COMFORTABLE", "Dead bug: move one heel away at a time while keeping your trunk steady and range comfortable.", "right"],
  "wall-hinge": ["Hips back|touch the wall|BACK STAYS LONG", "Wall-supported hip hinge: push your hips back to gently touch the wall, then stand tall.", "left"],
  "boxer-step": ["Small steps|then reset|STAY BALANCED", "Boxer step: take small, low-impact steps and return to a comfortable stance without jumping.", "right"],
  "boxer-jab": ["Reach gently|then return|ELBOWS SOFT", "Alternating straight punches: reach into open air, stop before locking the elbow, and return gently.", "right"],
  "boxer-combo": ["Jab, cross|then reset|NO CONTACT", "Jab–cross: reach each hand gently in turn, then reset your stance without striking anything.", "right"]
};

const EFFORT_VERBS = {
  pulldown: "PULL", chest: "PRESS", leg: "PRESS", row: "PULL", curl: "CURL",
  "leg-curl": "CURL", shoulder: "PRESS", pressdown: "PRESS", "dumbbell-curl": "CURL",
  "goblet-squat": "LOWER", "floor-press": "PRESS", "leg-extension": "EXTEND",
  "pec-deck": "SQUEEZE", "hip-abductor": "OPEN", "lateral-raise": "LIFT",
  "supported-row": "PULL", "romanian-deadlift": "HINGE", "kettlebell-deadlift": "HINGE",
  "chair-squat": "STAND", "wall-pushup": "PRESS", "glute-bridge": "LIFT",
  "bench-press": "PRESS", "bird-dog": "REACH", "calf-raise": "RISE",
  "dead-bug": "REACH", "wall-hinge": "HINGE", "boxer-step": "STEP",
  "boxer-jab": "JAB", "boxer-combo": "JAB & CROSS",
  "assisted-pullup": "PULL", "triceps-extension": "PRESS", "ab-crunch": "CURL",
  "hip-thrust": "LIFT", "dumbbell-shoulder-press": "PRESS", "dumbbell-hammer-curl": "CURL",
  "dumbbell-triceps-extension": "PRESS", "dumbbell-lunge": "LOWER",
  "dumbbell-upright-row": "LIFT", "plank": "HOLD"
};

/* ============================ pose solver ============================ */

const FAR_OFFSET = [-3.5, 2.5];

function round2(v) {
  return Math.round(v * 100) / 100;
}

function line(a, b) {
  return [round2(a[0]), round2(a[1]), round2(b[0]), round2(b[1])];
}

/* Solves the whole scene at cycle position t. Returns plain data so the
 * renderer can emit initial attributes and the engine can update them. */
export function poseAt(kind, t, cycle = 0) {
  const scene = SCENES[kind];
  if (!scene) return null;

  let u = workProgress(t);
  if (scene.alternate) {
    // Alternate limbs by cycle parity; each limb still runs the full cycle.
    const odd = Math.floor(cycle) % 2 === 1;
    u = workProgress(odd ? (t + 0.5) % 1 : t);
    if (!scene.props) {
      // dead-bug: leg F mirrors leg N with a half-cycle offset
    }
  }
  if (scene.bounce) {
    u = u; // pose lerp stays; bounce applied below via pelvis offset
  }

  let pose = lerpPose(scene.start, scene.end, u);

  if (scene.bounce) {
    const lift = 1.6 * Math.abs(Math.sin(Math.PI * t * 2));
    pose.pelvis = [pose.pelvis[0], pose.pelvis[1] + lift];
    pose.neck = [pose.neck[0], pose.neck[1] + lift];
  }

  const machine = {};
  const spec = scene.machine;

  if (spec && spec.kind === "sled") {
    const c = lerpPoint(spec.railA, spec.railB, u);
    machine.sled = [round2(c[0]), round2(c[1])];
    pose.footN = [c[0] + 8, c[1] + 2];
    pose.footF = [c[0] + 4, c[1] + 8];
  }

  if (spec && spec.kind === "arc") {
    const ang = lerp((spec.from * Math.PI) / 180, (spec.to * Math.PI) / 180, u);
    const foot = [
      spec.center[0] + spec.radius * Math.cos(ang),
      spec.center[1] + spec.radius * Math.sin(ang)
    ];
    pose.footN = [round2(foot[0]), round2(foot[1])];
  }

  const armN = armPoints(pose, scene.bend.armN);
  const armF = armPoints(
    { ...pose, wristN: pose.wristF },
    scene.bend.armF
  );
  const legN = legPoints(pose, scene.bend.legN);
  const legF = legPoints(
    { ...pose, footN: pose.footF },
    scene.bend.legF
  );

  // Machine contact points must follow the SOLVED joint positions, not the raw
  // targets: when a target sits beyond arm/leg reach the IK clamps the hand,
  // and cables/levers anchored to the raw target would detach from the person.
  const contactOf = (name) => {
    if (name === "wristN") return armN.wrist;
    if (name === "wristF") return armF.wrist;
    if (name === "footN") return legN.foot;
    if (name === "footF") return legF.foot;
    return pose[name];
  };

  const person = {
    torso: line(pose.pelvis, pose.neck),
    head: [
      round2(pose.neck[0] + ((pose.neck[0] - pose.pelvis[0]) / Math.max(1, dist(pose.pelvis[0], pose.pelvis[1], pose.neck[0], pose.neck[1]))) * 11.5),
      round2(pose.neck[1] + ((pose.neck[1] - pose.pelvis[1]) / Math.max(1, dist(pose.pelvis[0], pose.pelvis[1], pose.neck[0], pose.neck[1]))) * 11.5)
    ],
    an1: line(armN.shoulder, armN.elbow),
    an2: line(armN.elbow, armN.wrist),
    af1: line([armF.shoulder[0] + FAR_OFFSET[0], armF.shoulder[1] + FAR_OFFSET[1]], [armF.elbow[0] + FAR_OFFSET[0], armF.elbow[1] + FAR_OFFSET[1]]),
    af2: line([armF.elbow[0] + FAR_OFFSET[0], armF.elbow[1] + FAR_OFFSET[1]], [armF.wrist[0] + FAR_OFFSET[0], armF.wrist[1] + FAR_OFFSET[1]]),
    ln1: line(legN.hip, legN.knee),
    ln2: line(legN.knee, legN.foot),
    lf1: line([legF.hip[0] + FAR_OFFSET[0], legF.hip[1] + FAR_OFFSET[1]], [legF.knee[0] + FAR_OFFSET[0], legF.knee[1] + FAR_OFFSET[1]]),
    lf2: line([legF.knee[0] + FAR_OFFSET[0], legF.knee[1] + FAR_OFFSET[1]], [legF.foot[0] + FAR_OFFSET[0], legF.foot[1] + FAR_OFFSET[1]])
  };

  if (spec && (spec.kind === "arc" || spec.kind === "footpad")) {
    // Align the machine contact with the SOLVED foot, not the raw target.
    if (spec.kind === "arc") machine.arcFoot = [round2(legN.foot[0]), round2(legN.foot[1])];
    else machine.footpad = [round2(legN.foot[0]), round2(legN.foot[1])];
  }

  if (scene.props && scene.props.bar) {
    // Bar follows the SOLVED wrists so it never detaches from the hands.
    const a = armN.wrist;
    const b = [armF.wrist[0] + FAR_OFFSET[0], armF.wrist[1] + FAR_OFFSET[1]];
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    person.bar = [round2(mx - 16), round2(my), round2(mx + 16), round2(my)];
    machine.barCenter = [round2(mx), round2(my)];
  }
  if (scene.props && (scene.props.db || scene.props.kb)) {
    person.dbN = [round2(armN.wrist[0]), round2(armN.wrist[1])];
    person.dbF = [round2(armF.wrist[0] + FAR_OFFSET[0]), round2(armF.wrist[1] + FAR_OFFSET[1])];
  }

  if (spec && spec.kind === "cable") {
    const anchorName = spec.anchors[0];
    const [px, py] = spec.pulley;
    // Baseline = solved contact at the start of the cycle, so the stack rise
    // tracks what the hand actually does.
    const startSolved = armPoints(lerpPose(scene.start, scene.end, 0), scene.bend.armN).wrist;
    const w1 = contactOf(anchorName);
    const d0 = dist(startSolved[0], startSolved[1], px, py);
    const d1 = dist(w1[0], w1[1], px, py);
    machine.rise = round2(clamp(d1 - d0, 0, 42));
  }

  return { person, machine };
}

/* ============================ cardio & mobility ============================ */

export const CARDIO_KINDS = ["treadmill", "elliptical", "home-walk"];

function cardioPose(kind, t) {
  const phase = t * Math.PI * 2;
  if (kind === "treadmill" || kind === "home-walk") {
    const cx = kind === "treadmill" ? 158 : 150;
    const beltY = 156;
    const bob = 1.4 * Math.abs(Math.sin(phase));
    const pelvis = [cx, 110 + bob];
    const neck = [cx - 2, 68 + bob];
    const swing = 24;
    const lift = 11;
    const footN = [cx + swing * Math.cos(phase), beltY - lift * Math.max(0, Math.sin(phase))];
    const footF = [cx + swing * Math.cos(phase + Math.PI), beltY - lift * Math.max(0, Math.sin(phase + Math.PI))];
    const armSwing = 15;
    const wristN = [cx + armSwing * Math.cos(phase + Math.PI), 100 + bob + 4 * Math.sin(phase)];
    const wristF = [cx + armSwing * Math.cos(phase), 100 + bob - 4 * Math.sin(phase)];
    return buildPerson(poseWrap(pelvis, neck, footN, footF, wristN, wristF), { armN: 1, armF: 1, legN: -1, legF: -1 }, {
      belt: round2(-t * 60)
    });
  }
  // elliptical: feet ride the crank, hands ride the swinging handles
  const crank = [168, 122];
  const r = 22;
  const pedalN = [crank[0] + r * Math.cos(phase), crank[1] + r * Math.sin(phase)];
  const pedalF = [crank[0] + r * Math.cos(phase + Math.PI), crank[1] + r * Math.sin(phase + Math.PI)];
  const bob = 1.2 * Math.abs(Math.sin(phase));
  const pelvis = [142, 100 + bob];
  const neck = [138, 58 + bob];
  const handleN = [206 + 8 * Math.sin(phase), 66];
  const handleF = [200 + 8 * Math.sin(phase + Math.PI), 70];
  return buildPerson(
    poseWrap(pelvis, neck, [pedalN[0], pedalN[1] - 4], [pedalF[0], pedalF[1] - 4], handleN, handleF),
    { armN: 1, armF: 1, legN: -1, legF: -1 },
    {
      pedalN: [round2(pedalN[0]), round2(pedalN[1])],
      pedalF: [round2(pedalF[0]), round2(pedalF[1])],
      crankAngle: round2((phase * 180) / Math.PI + 90)
    }
  );
}

function poseWrap(pelvis, neck, footN, footF, wristN, wristF) {
  return { pelvis, neck, footN, footF, wristN, wristF };
}

function buildPerson(pose, bend, machine) {
  const armN = armPoints(pose, bend.armN);
  const armF = armPoints({ ...pose, wristN: pose.wristF }, bend.armF);
  const legN = legPoints(pose, bend.legN);
  const legF = legPoints({ ...pose, footN: pose.footF }, bend.legF);
  const person = {
    torso: line(pose.pelvis, pose.neck),
    head: [
      round2(pose.neck[0] + ((pose.neck[0] - pose.pelvis[0]) / Math.max(1, dist(pose.pelvis[0], pose.pelvis[1], pose.neck[0], pose.neck[1]))) * 11.5),
      round2(pose.neck[1] + ((pose.neck[1] - pose.pelvis[1]) / Math.max(1, dist(pose.pelvis[0], pose.pelvis[1], pose.neck[0], pose.neck[1]))) * 11.5)
    ],
    an1: line(armN.shoulder, armN.elbow),
    an2: line(armN.elbow, armN.wrist),
    af1: line([armF.shoulder[0] + FAR_OFFSET[0], armF.shoulder[1] + FAR_OFFSET[1]], [armF.elbow[0] + FAR_OFFSET[0], armF.elbow[1] + FAR_OFFSET[1]]),
    af2: line([armF.elbow[0] + FAR_OFFSET[0], armF.elbow[1] + FAR_OFFSET[1]], [armF.wrist[0] + FAR_OFFSET[0], armF.wrist[1] + FAR_OFFSET[1]]),
    ln1: line(legN.hip, legN.knee),
    ln2: line(legN.knee, legN.foot),
    lf1: line([legF.hip[0] + FAR_OFFSET[0], legF.hip[1] + FAR_OFFSET[1]], [legF.knee[0] + FAR_OFFSET[0], legF.knee[1] + FAR_OFFSET[1]]),
    lf2: line([legF.knee[0] + FAR_OFFSET[0], legF.knee[1] + FAR_OFFSET[1]], [legF.foot[0] + FAR_OFFSET[0], legF.foot[1] + FAR_OFFSET[1]])
  };
  return { person, machine };
}

/* Mobility warms through four gentle segments across the cycle. */
function mobilityPose(t) {
  const seg = Math.min(3, Math.floor(t * 4));
  const u = (t * 4) % 1;
  const sway = Math.sin(u * Math.PI * 2);
  const base = poseWrap([152, 110], [150, 68], [162, 162], [146, 162], [158, 104], [150, 106]);
  if (seg === 0) {
    // arm circles: wrists orbit the shoulders
    const ang = u * Math.PI * 2 - Math.PI / 2;
    base.wristN = [156 + 24 * Math.cos(ang), 84 + 18 * Math.sin(ang)];
    base.wristF = [150 + 20 * Math.cos(ang + 0.6), 88 + 15 * Math.sin(ang + 0.6)];
  } else if (seg === 1) {
    // shoulder rolls: shoulders and wrists travel a small circle
    const ang = u * Math.PI * 2 - Math.PI / 2;
    base.neck = [150 + 3 * Math.cos(ang), 68 + 3 * Math.sin(ang)];
    base.wristN = [160 + 6 * Math.cos(ang), 100 + 5 * Math.sin(ang)];
    base.wristF = [148 + 6 * Math.cos(ang + Math.PI), 102 + 5 * Math.sin(ang + Math.PI)];
  } else if (seg === 2) {
    // torso twists: neck leans side to side, arms follow loosely
    base.neck = [150 + 8 * sway, 70 - 2 * Math.abs(sway)];
    base.wristN = [162 + 6 * sway, 102];
    base.wristF = [146 + 6 * sway, 104];
  } else {
    // shallow knee bends: pelvis travels down and back up
    const dip = Math.sin(u * Math.PI);
    base.pelvis = [152 - 4 * dip, 110 + 14 * dip];
    base.neck = [150 - 4 * dip, 68 + 12 * dip];
    base.wristN = [166, 100 + 8 * dip];
    base.wristF = [142, 102 + 8 * dip];
  }
  return buildPerson(base, { armN: 1, armF: 1, legN: -1, legF: -1 }, { segment: seg });
}

/* ============================ SVG rendering ============================ */

function lineAttrs(coords, cls, rig, targeted) {
  const pos = `x1="${coords[0]}" y1="${coords[1]}" x2="${coords[2]}" y2="${coords[3]}"`;
  if (cls.startsWith("rig-bar")) return `<line class="${cls}" data-rig="${rig}" ${pos}/>`;
  // Body segments get a darker outline pass underneath the brand-green fill
  // so the figure reads as a solid mannequin, not a stick figure.
  const base = cls.split(" ")[0];
  const far = cls.includes("rig-far") ? " rig-far" : "";
  const highlight = targeted ? " rig-muscle-target" : "";
  return `<line class="${base}-outline${far}${highlight}" data-rig="${rig}o" ${pos}/><line class="${cls}${highlight}" data-rig="${rig}" ${pos}/>`;
}

/* Maps exercise muscle-group subset ids to the rig segments that should glow
   while the movement runs, so a beginner can see which muscle is working. */
const DEMO_MUSCLE_TARGETS = {
  chest: { segments: ["torso"], label: "Chest" },
  lats: { segments: ["torso"], label: "Lats" },
  "upper-back": { segments: ["torso"], label: "Upper back" },
  abs: { segments: ["torso"], label: "Core" },
  "full-body": { segments: ["torso", "an1", "an2", "af1", "af2", "ln1", "ln2"], label: "Full body" },
  shoulders: { segments: ["an1", "af1", "torso"], label: "Shoulders" },
  biceps: { segments: ["an1", "af1"], label: "Biceps" },
  triceps: { segments: ["an1", "af1"], label: "Triceps" },
  quads: { segments: ["ln1", "lf1"], label: "Quadriceps" },
  hamstrings: { segments: ["ln1", "lf1"], label: "Hamstrings" },
  calves: { segments: ["ln2", "lf2"], label: "Calves" },
  glutes: { segments: ["torso", "ln1", "lf1"], label: "Glutes" },
};

function muscleTargetFor(muscleGroup) {
  return DEMO_MUSCLE_TARGETS[muscleGroup] || null;
}

function handMarkup(person) {
  const f = person.af2;
  const n = person.an2;
  return `<circle class="rig-hand rig-far" data-rig="handF" r="3.1" cx="${f[2]}" cy="${f[3]}"/>
    <circle class="rig-hand" data-rig="handN" r="3.4" cx="${n[2]}" cy="${n[3]}"/>`;
}

function footMarkup(person) {
  const f = person.lf2;
  const n = person.ln2;
  return `<line class="rig-foot rig-far" data-rig="footF" x1="${f[2]}" y1="${f[3]}" x2="${f[2] + 7.5}" y2="${f[3]}"/>
    <line class="rig-foot" data-rig="footN" x1="${n[2]}" y1="${n[3]}" x2="${n[2] + 8.5}" y2="${n[3]}"/>`;
}

function personMarkup(kind, muscleGroup) {
  const { person } = poseAt(kind, 0);
  const target = muscleTargetFor(muscleGroup);
  const isTargeted = (segment) => Boolean(target && target.segments.includes(segment));
  let extra = "";
  if (person.bar) {
    extra += lineAttrs(person.bar, "rig-bar", "bar");
  }
  if (person.dbN) {
    extra += `<g class="rig-db" data-rig="dbN" transform="translate(${person.dbN[0]} ${person.dbN[1]})">
      <line class="rig-db-bar" x1="-6" y1="0" x2="6" y2="0"/>
      <circle class="rig-db-end" cx="-8" cy="0" r="3.6"/><circle class="rig-db-end" cx="8" cy="0" r="3.6"/></g>
      <g class="rig-db rig-db-far" data-rig="dbF" transform="translate(${person.dbF[0]} ${person.dbF[1]})">
      <line class="rig-db-bar" x1="-6" y1="0" x2="6" y2="0"/>
      <circle class="rig-db-end" cx="-8" cy="0" r="3.6"/><circle class="rig-db-end" cx="8" cy="0" r="3.6"/></g>`;
  }
  return `<g class="rig-person">
    ${lineAttrs(person.af1, "rig-limb rig-far", "af1", isTargeted("af1"))}
    ${lineAttrs(person.af2, "rig-limb rig-far", "af2", isTargeted("af2"))}
    ${lineAttrs(person.lf1, "rig-limb rig-far", "lf1", isTargeted("lf1"))}
    ${lineAttrs(person.lf2, "rig-limb rig-far", "lf2", isTargeted("lf2"))}
    ${handMarkup(person)}
    ${lineAttrs(person.torso, "rig-torso", "torso", isTargeted("torso"))}
    <circle class="rig-head" data-rig="head" cx="${person.head[0]}" cy="${person.head[1]}" r="8.5"/>
    ${lineAttrs(person.an1, "rig-limb", "an1", isTargeted("an1"))}
    ${lineAttrs(person.an2, "rig-limb", "an2", isTargeted("an2"))}
    ${lineAttrs(person.ln1, "rig-limb", "ln1", isTargeted("ln1"))}
    ${lineAttrs(person.ln2, "rig-limb", "ln2", isTargeted("ln2"))}
    ${footMarkup(person)}
    ${extra}
  </g>`;
}

function arcPathMarkup(center, radius, fromDeg, toDeg) {
  const rad = (d) => (d * Math.PI) / 180;
  const [cx, cy] = center;
  const x1 = cx + radius * Math.cos(rad(fromDeg));
  const y1 = cy + radius * Math.sin(rad(fromDeg));
  const x2 = cx + radius * Math.cos(rad(toDeg));
  const y2 = cy + radius * Math.sin(rad(toDeg));
  const large = Math.abs(toDeg - fromDeg) > 180 ? 1 : 0;
  const sweep = toDeg > fromDeg ? 1 : 0;
  return `M${round2(x1)} ${round2(y1)} A${radius} ${radius} 0 ${large} ${sweep} ${round2(x2)} ${round2(y2)}`;
}

function machineMarkup(kind) {
  // Machine animations: weight stacks rise, sleds slide along fixed rails,
  // arcs and footpads ride the solved foot contact. Zero lines connect the
  // machine frame to the human.
  const scene = SCENES[kind];
  if (!scene || !scene.machine) return "";
  const spec = scene.machine;

  if (spec.kind === "sled") {
    const [ax, ay] = spec.railA;
    return `<g class="rig-sled" data-rig="sled" transform="translate(0,0)">
      <rect class="rig-sled-plate" x="${ax - 10}" y="${ay - 22}" width="20" height="10" rx="2"/>
      <rect class="rig-sled-plate" x="${ax - 10}" y="${ay - 9}" width="20" height="10" rx="2"/>
    </g>`;
  }

  if (spec.kind === "footpad") {
    // Initial placement = the solved near-foot contact at cycle start, so the
    // static render matches the first frame.
    const init = poseAt(kind, 0, 0);
    const [fx, fy] = (init && init.machine && init.machine.footpad) || [190, 130];
    return `<g class="rig-foot-pad" data-rig="footpad" transform="translate(${fx} ${fy})">
      <rect x="-5" y="-10" width="11" height="24" rx="3"/>
    </g>`;
  }

  if (spec.kind === "arc") {
    const init = poseAt(kind, 0, 0);
    const [fx, fy] = (init && init.machine && init.machine.arcFoot) || [172, 128];
    return `<g class="rig-arc" data-rig="arc">
      <path class="rig-arc-track" d="${arcPathMarkup(spec.center, spec.radius, spec.from, spec.to)}"/>
      <g class="rig-arc-pad" data-rig="arc-pad" transform="translate(${fx} ${fy})">
        <rect x="-5.5" y="-9" width="12" height="26" rx="4"/>
      </g>
    </g>`;
  }

  return "";
}

function slowToggle() {
  return `<g class="demo-slow-toggle" role="button" tabindex="0" aria-pressed="false" aria-label="Toggle slow motion playback" transform="translate(8,8)">
    <rect width="56" height="17" rx="8.5"/>
    <text class="demo-slow-label" x="28" y="11.5" text-anchor="middle">SLOW-MO</text>
  </g>`;
}

function phaseChips(kind) {
  const verb = EFFORT_VERBS[kind] || "MOVE";
  return `<g class="demo-phase" aria-hidden="true">
    <g class="demo-phase-effort" data-rig="chip-effort">
      <rect x="88" y="8" width="106" height="17" rx="8.5"/>
      <text x="141" y="19.5" text-anchor="middle">${esc(verb)} &middot; 2s</text>
    </g>
    <g class="demo-phase-return" data-rig="chip-return">
      <rect x="88" y="8" width="106" height="17" rx="8.5"/>
      <text x="141" y="19.5" text-anchor="middle">EASE BACK &middot; 2-3s</text>
    </g>
  </g>`;
}

function guideArrows(direction) {
  return {
    down: { path: "M300 120v26", head: "M293 139l7 8 7-8" },
    right: { path: "M268 60h30", head: "M291 53l8 7-8 7" },
    left: { path: "M306 60h-30", head: "M283 53l-8 7 8 7" },
    up: { path: "M300 96c8-24-22-36-36-16", head: "M263 77l-2 10 10-3" }
  }[direction] || { path: "", head: "" };
}

function guideMarkup(kind) {
  const [action, , direction] = LABELS[kind] || ["", "", "up"];
  const [lineOne, lineTwo, jointCue] = action.split("|");
  const arrows = guideArrows(direction);
  return `<g class="demo-guide" aria-hidden="true">
    ${phaseChips(kind)}
    ${arrows.path ? `<path class="demo-guide-path" d="${arrows.path}"/><path class="demo-guide-head" d="${arrows.head}"/>` : ""}
    <text class="demo-guide-action" x="242" y="146">${esc(lineOne)}</text>
    <text class="demo-guide-action" x="242" y="160">${esc(lineTwo)}</text>
    <text class="demo-guide-joint" x="242" y="174">${esc(jointCue)}</text>
  </g>`;
}

function muscleChipMarkup(muscleGroup) {
  const target = muscleTargetFor(muscleGroup);
  if (!target) return "";
  const text = `WORKING · ${target.label.toUpperCase()}`;
  const width = Math.round(text.length * 5.2) + 26;
  return `<g class="demo-muscle-chip" aria-hidden="true" transform="translate(${141 - width / 2},29)">
    <rect width="${width}" height="15" rx="7.5"/>
    <text x="${width / 2}" y="10.3" text-anchor="middle">${esc(text)}</text>
  </g>`;
}

export function renderExerciseDemo(kind, muscleGroup) {
  const scene = SCENES[kind];
  if (!scene) return "";
  const label = LABELS[kind] ? LABELS[kind][1] : kind;
  const target = muscleTargetFor(muscleGroup);
  const focusNote = target ? ` The highlighted segments show the working muscle: ${target.label.toLowerCase()}.` : "";
  return `<svg class="demo-svg demo-svg-exercise${target ? " demo-svg-targeted" : ""}" data-demo="${esc(kind)}" viewBox="0 0 320 190" role="img" aria-label="${esc(label)} movement demonstration.${esc(focusNote)}">${slowToggle()}
    ${FLOOR}
    ${scene.furniture}
    ${machineMarkup(kind)}
    ${personMarkup(kind, muscleGroup)}
    ${guideMarkup(kind)}
    ${muscleChipMarkup(muscleGroup)}
  </svg>`;
}

function cardioMarkup(kind, label) {
  const { person, machine } = cardioPose(kind, 0);
  let furniture = FLOOR;
  let machineSvg = "";
  if (kind === "treadmill") {
    furniture += `<path class="rig-machine" d="M96 158h128l-8 6H102z"/>
      <path class="rig-machine-light" d="M224 158V64h-26"/>
      <rect class="rig-pad" x="188" y="52" width="24" height="14" rx="3"/>`;
    // Treadmill belt (animated tread marks stay on the deck)
    machineSvg += `<g class="rig-belt">
      <path class="rig-belt-body" d="M100 158h120l-8 6H96z" fill="var(--muted)" opacity="0.6"/>
      <path class="rig-belt-marks" data-rig="belt" d="M106 161h110" fill="none" stroke="var(--line)" stroke-width="1.5" stroke-dasharray="10 10"/>
    </g>`;
  } else if (kind === "elliptical") {
    furniture += `<path class="rig-machine" d="M120 158h96M168 158v-36M216 158V60h-8"/>
      <circle class="rig-flywheel" cx="168" cy="122" r="15"/>
      <path class="rig-machine-light" d="M208 60l-14 60M200 62l-40 52"/>`;
    // Elliptical pedals and crank (animated)
    const pedalN = machine.pedalN || [168, 100];
    const pedalF = machine.pedalF || [168, 144];
    machineSvg += `<g class="rig-crank" data-rig="crank" transform="translate(168,122) rotate(0)">
      <line class="rig-crank-arm" x1="0" y1="0" x2="0" y2="-22"/>
      <circle class="rig-crank-pin" cx="0" cy="-22" r="3.5"/>
    </g>
    <g class="rig-pedal" data-rig="pedalN" transform="translate(${pedalN[0]} ${pedalN[1]})">
      <rect class="rig-pedal-body" x="-16" y="-4" width="32" height="10" rx="2"/>
    </g>
    <g class="rig-pedal rig-far" data-rig="pedalF" transform="translate(${pedalF[0]} ${pedalF[1]})">
      <rect class="rig-pedal-body" x="-16" y="-4" width="32" height="10" rx="2"/>
    </g>`;
  }
  const personSvg = personGroup(person);
  return `<svg class="demo-svg" data-demo="${esc(kind)}" viewBox="0 0 320 190" role="img" aria-label="${esc(label)}">${slowToggle()}
    ${furniture}
    ${machineSvg}
    ${personSvg}
  </svg>`;
}

function personGroup(person) {
  return `<g class="rig-person">
    ${lineAttrs(person.af1, "rig-limb rig-far", "af1")}
    ${lineAttrs(person.af2, "rig-limb rig-far", "af2")}
    ${lineAttrs(person.lf1, "rig-limb rig-far", "lf1")}
    ${lineAttrs(person.lf2, "rig-limb rig-far", "lf2")}
    ${handMarkup(person)}
    ${lineAttrs(person.torso, "rig-torso", "torso")}
    <circle class="rig-head" data-rig="head" cx="${person.head[0]}" cy="${person.head[1]}" r="8.5"/>
    ${lineAttrs(person.an1, "rig-limb", "an1")}
    ${lineAttrs(person.an2, "rig-limb", "an2")}
    ${lineAttrs(person.ln1, "rig-limb", "ln1")}
    ${lineAttrs(person.ln2, "rig-limb", "ln2")}
    ${footMarkup(person)}
  </g>`;
}

export function renderCardioDemo(session, location) {
  if (location === "home") return cardioMarkup("home-walk", "Person walking at an easy pace at home or outside");
  if (location !== "home" && session === "A") return cardioMarkup("elliptical", "Person using an elliptical trainer");
  return cardioMarkup("treadmill", "Person walking at an easy pace on a flat treadmill");
}

export function renderMobilityDemo() {
  const { person } = mobilityPose(0);
  return `<svg class="demo-svg" data-demo="mobility" viewBox="0 0 320 190" role="img" aria-label="Simple illustration of a person doing a gentle warm-up">${slowToggle()}
    ${FLOOR}
    ${personGroup(person)}
    <g class="demo-guide" aria-hidden="true">
      <text class="demo-guide-action" data-rig="mobility-label" x="196" y="60">ARM CIRCLES</text>
      <text class="demo-guide-joint" x="196" y="76">GENTLE &amp; CONTROLLED</text>
    </g>
  </svg>`;
}

/* ============================ engine ============================ */

const CYCLE_SECONDS = 4.8;
const SLOW_FACTOR = 2.2;
const REDUCED_POSE_T = 0.44; // mid-hold pose for prefers-reduced-motion

const MOBILITY_LABELS = ["ARM CIRCLES", "SHOULDER ROLLS", "TORSO TWISTS", "KNEE BENDS"];

function setLine(el, coords) {
  el.setAttribute("x1", coords[0]);
  el.setAttribute("y1", coords[1]);
  el.setAttribute("x2", coords[2]);
  el.setAttribute("y2", coords[3]);
}

function applyPose(svg, els, kind, t, cycle) {
  let result;
  if (CARDIO_KINDS.includes(kind)) result = cardioPose(kind, t);
  else if (kind === "mobility") result = mobilityPose(t);
  else result = poseAt(kind, t, cycle);
  if (!result) return;

  const { person, machine } = result;
  setLine(els.torso, person.torso);
  if (els["torsoo"]) setLine(els["torsoo"], person.torso);
  els.head.setAttribute("cx", person.head[0]);
  els.head.setAttribute("cy", person.head[1]);
  for (const key of ["an1", "an2", "af1", "af2", "ln1", "ln2", "lf1", "lf2"]) {
    if (els[key]) {
      setLine(els[key], person[key]);
      if (els[key + "o"]) setLine(els[key + "o"], person[key]);
    }
  }
  if (els.handN && person.an2) {
    els.handN.setAttribute("cx", person.an2[2]);
    els.handN.setAttribute("cy", person.an2[3]);
  }
  if (els.handF && person.af2) {
    els.handF.setAttribute("cx", person.af2[2]);
    els.handF.setAttribute("cy", person.af2[3]);
  }
  if (els.footN && person.ln2) {
    const [fx, fy] = [person.ln2[2], person.ln2[3]];
    els.footN.setAttribute("x1", fx);
    els.footN.setAttribute("y1", fy);
    els.footN.setAttribute("x2", fx + 8.5);
    els.footN.setAttribute("y2", fy);
  }
  if (els.footF && person.lf2) {
    const [fx, fy] = [person.lf2[2], person.lf2[3]];
    els.footF.setAttribute("x1", fx);
    els.footF.setAttribute("y1", fy);
    els.footF.setAttribute("x2", fx + 7.5);
    els.footF.setAttribute("y2", fy);
  }
  if (els.bar && person.bar) setLine(els.bar, person.bar);
  if (els.dbN && person.dbN) els.dbN.setAttribute("transform", `translate(${person.dbN[0]} ${person.dbN[1]})`);
  if (els.dbF && person.dbF) els.dbF.setAttribute("transform", `translate(${person.dbF[0]} ${person.dbF[1]})`);

  // Phase chips highlight in time with the movement cycle.
  if (els["chip-effort"] && els["chip-return"]) {
    const effortOn = t >= 0.12 && t < 0.5;
    const returnOn = t >= 0.5 && t < 0.75;
    els["chip-effort"].style.opacity = effortOn ? "1" : "0.28";
    els["chip-return"].style.opacity = returnOn ? "1" : "0.28";
  }
  if (els["mobility-label"] && machine.segment != null) {
    els["mobility-label"].textContent = MOBILITY_LABELS[machine.segment];
  }

  // Machine animations (no human-machine cables/levers - "puppeteer strings")
  if (els["stack-plates"] && machine.rise != null) {
    // Weight stack plates and cap rise as person pulls (y decreases = up)
    els["stack-plates"].setAttribute("transform", `translate(0 ${-machine.rise})`);
  }
  if (els.sled && machine.sled) {
    // Leg press sled slides along the fixed rails from railA
    const [sx, sy] = machine.sled;
    const spec = SCENES[kind] && SCENES[kind].machine;
    const [ax, ay] = spec && spec.railA ? spec.railA : [224, 146];
    els.sled.setAttribute("transform", `translate(${round2(sx - ax)} ${round2(sy - ay)})`);
  }
  if (els.footpad && machine.footpad) {
    els.footpad.setAttribute("transform", `translate(${machine.footpad[0]} ${machine.footpad[1]})`);
  }
  if (els["arc-pad"] && machine.arcFoot) {
    els["arc-pad"].setAttribute("transform", `translate(${machine.arcFoot[0]} ${machine.arcFoot[1]})`);
  }
  // Cardio machine animations
  if (els.belt && machine.belt != null) {
    // Treadmill tread marks scroll along the stationary deck
    els.belt.setAttribute("stroke-dashoffset", String(machine.belt));
  }
  if (els.crank && machine.crankAngle != null) {
    // Elliptical crank rotates
    els.crank.setAttribute("transform", `translate(168,122) rotate(${machine.crankAngle})`);
  }
  if (els.pedalN && machine.pedalN) {
    // Elliptical near pedal follows crank
    const [px, py] = machine.pedalN;
    els.pedalN.setAttribute("transform", `translate(${px} ${py})`);
  }
  if (els.pedalF && machine.pedalF) {
    // Elliptical far pedal follows crank
    const [px, py] = machine.pedalF;
    els.pedalF.setAttribute("transform", `translate(${px} ${py})`);
  }
}

class Demo {
  constructor(svg) {
    this.svg = svg;
    this.kind = svg.getAttribute("data-demo");
    this.els = {};
    for (const el of svg.querySelectorAll("[data-rig]")) {
      const key = el.getAttribute("data-rig");
      if (!this.els[key]) this.els[key] = el;
    }
    this.t = 0;
    this.cycle = 0;
    this.slow = false;
    this.visible = false;
    this.lastTs = null;
    this.toggle = svg.querySelector(".demo-slow-toggle");
    if (this.toggle) {
      const flip = () => {
        this.slow = !this.slow;
        this.toggle.setAttribute("aria-pressed", String(this.slow));
        const label = this.toggle.querySelector(".demo-slow-label");
        if (label) label.textContent = this.slow ? "SLOW ON" : "SLOW-MO";
      };
      this.toggle.addEventListener("click", flip);
      this.toggle.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          flip();
        }
      });
    }
    applyPose(svg, this.els, this.kind, 0, 0);
  }

  step(ts) {
    if (this.lastTs == null) this.lastTs = ts;
    const dt = Math.min(0.1, (ts - this.lastTs) / 1000);
    this.lastTs = ts;
    const speed = 1 / (CYCLE_SECONDS * (this.slow ? SLOW_FACTOR : 1));
    this.t = (this.t + dt * speed) % 1;
    this.cycle += dt * speed;
    applyPose(this.svg, this.els, this.kind, this.t, this.cycle);
  }
}

let engineState = null;

export function demoForTarget(demos, target) {
  // demos is a Set; lookups must not assume array methods.
  for (const demo of demos) {
    if (demo.svg === target) return demo;
  }
  return null;
}

function ensureEngine(doc) {
  if (engineState && engineState.doc === doc) return engineState;
  const reduced = typeof doc.defaultView !== "undefined" &&
    doc.defaultView.matchMedia &&
    doc.defaultView.matchMedia("(prefers-reduced-motion: reduce)").matches;
  engineState = {
    doc,
    reduced,
    demos: new Set(),
    observer: null,
    raf: null
  };
  engineState.observer = new doc.defaultView.IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const demo = demoForTarget(engineState.demos, entry.target);
        if (demo) {
          demo.visible = entry.isIntersecting;
          demo.lastTs = null;
        }
      }
      syncLoop();
    },
    { rootMargin: "120px 0px" }
  );
  return engineState;
}

function syncLoop() {
  const state = engineState;
  if (!state) return;
  const anyVisible = [...state.demos].some((d) => d.visible && !state.reduced);
  if (anyVisible && state.raf == null) {
    const tick = (ts) => {
      state.raf = requestAnimationFrame(tick);
      for (const demo of state.demos) {
        if (demo.visible && !state.reduced) demo.step(ts);
      }
    };
    state.raf = requestAnimationFrame(tick);
  } else if (!anyVisible && state.raf != null) {
    cancelAnimationFrame(state.raf);
    state.raf = null;
  }
}

export function initDemoEngine(root) {
  if (typeof document === "undefined") return;
  const doc = root && root.querySelectorAll ? (root.ownerDocument || document) : document;
  const scope = root && root.querySelectorAll ? root : doc;
  const state = ensureEngine(doc);
  const mount = (svg) => {
    if (svg.__demoMounted) return;
    svg.__demoMounted = true;
    const demo = new Demo(svg);
    state.demos.add(demo);
    state.observer.observe(svg);
    if (state.reduced) {
      applyPose(svg, demo.els, demo.kind, REDUCED_POSE_T, 0);
    }
  };
  for (const svg of scope.querySelectorAll("svg.demo-svg[data-demo]")) mount(svg);
  if (!state.scanner) {
    state.scanner = true;
    const observer = new doc.defaultView.MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.matches && node.matches("svg.demo-svg[data-demo]")) mount(node);
          if (node.querySelectorAll) {
            for (const svg of node.querySelectorAll("svg.demo-svg[data-demo]")) mount(svg);
          }
        }
      }
    });
    observer.observe(doc.body, { childList: true, subtree: true });
  }
}