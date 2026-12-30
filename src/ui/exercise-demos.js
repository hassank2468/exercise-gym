import { escapeHtml as esc } from "../lib/html.js";

function svgStart(label) {
  return `<svg class="demo-svg" viewBox="0 0 240 170" role="img" aria-label="${esc(label)} posture demonstration">`;
}

function exerciseSvgStart(label) {
  return `<svg class="demo-svg demo-svg-exercise" viewBox="0 0 320 190" role="img" aria-label="${esc(label)} movement demonstration">${slowToggle()}`;
}

/* Small keyboard-accessible control that halves playback speed for every demo animation. */
function slowToggle() {
  return `<g class="demo-slow-toggle" role="button" tabindex="0" aria-pressed="false" aria-label="Toggle slow motion playback" transform="translate(8,8)">
    <rect width="56" height="17" rx="8.5"/>
    <text class="demo-slow-label" x="28" y="11.5" text-anchor="middle">SLOW-MO</text>
  </g>`;
}

const EFFORT_VERBS = {
  pulldown: "PULL", chest: "PRESS", leg: "PRESS", row: "PULL", curl: "CURL",
  "leg-curl": "CURL", shoulder: "PRESS", pressdown: "PRESS", "dumbbell-curl": "CURL",
  "goblet-squat": "LOWER", "floor-press": "PRESS", "leg-extension": "EXTEND",
  "pec-deck": "SQUEEZE", "hip-abductor": "OPEN", "lateral-raise": "LIFT",
  "supported-row": "PULL", "romanian-deadlift": "HINGE", "kettlebell-deadlift": "HINGE",
  "chair-squat": "STAND", "wall-pushup": "PRESS", "glute-bridge": "LIFT",
  "bench-press": "PRESS", "bird-dog": "REACH", "calf-raise": "RISE",
  "dead-bug": "REACH", "wall-hinge": "HINGE", "boxer-step": "STEP",
  "boxer-jab": "JAB", "boxer-combo": "JAB & CROSS"
};

/* Phase chips flash the current movement phase in time with the 4.8s demo cycle. */
function phaseChips(kind) {
  const verb = EFFORT_VERBS[kind] || "MOVE";
  return `<g class="demo-phase" aria-hidden="true">
    <g class="demo-phase-effort">
      <rect x="76" y="8" width="106" height="17" rx="8.5"/>
      <text x="129" y="19.5" text-anchor="middle">${esc(verb)} &middot; 2s</text>
    </g>
    <g class="demo-phase-return">
      <rect x="76" y="8" width="106" height="17" rx="8.5"/>
      <text x="129" y="19.5" text-anchor="middle">EASE BACK &middot; 2-3s</text>
    </g>
  </g>`;
}

/* Selectorized weight stack: guide rods stay put while the selected plates ride the cable. */
function weightStack({ cx = 269, bottom = 152, plates = 5, rise = 0, rodTop = 44 }) {
  const width = 30;
  const plateHeight = 6.5;
  const gap = 0.8;
  let plateMarkup = "";
  for (let i = 0; i < plates; i += 1) {
    const y = bottom - i * (plateHeight + gap);
    const active = i === 0 ? " demo-stack-active" : "";
    plateMarkup += `<rect class="demo-stack-plate${active}" x="${cx - width / 2}" y="${y}" width="${width}" height="${plateHeight}" rx="1.5"/>`;
  }
  const capY = bottom - plates * (plateHeight + gap);
  return `<path class="demo-machine-light demo-stack-rods" d="M${cx - 11} ${rodTop}V158M${cx + 11} ${rodTop}V158"/>
    <g class="demo-machine-move" style="--mach-tx-start: 0; --mach-ty-start: 0; --mach-tx-end: 0; --mach-ty-end: ${-rise};">
      <rect class="demo-stack-cap" x="${cx - width / 2 - 2}" y="${capY - 3}" width="${width + 4}" height="3" rx="1"/>
      ${plateMarkup}
    </g>`;
}

/* Static cable run drawn behind the stack so exposed length reads as pulled cable. */
function cable(d) {
  return `<path class="demo-cable" d="${d}"/>`;
}

function renderDemoGuide(kind, action, direction) {
  const arrows = {
    down: { path: "M276 56v28", head: "M269 77l7 8 7-8", length: 30 },
    right: { path: "M238 71h39", head: "M270 64l8 7-8 7", length: 42 },
    left: { path: "M278 71h-39", head: "M246 64l-8 7 8 7", length: 42 },
    up: { path: "M276 83c9-29-24-42-40-18", head: "M235 58l-2 10 10-3", length: 55 }
  }[direction];
  const [lineOne, lineTwo, jointCue] = action.split("|");
  return `<g class="demo-guide" aria-hidden="true">
    ${phaseChips(kind)}
    <text class="demo-guide-kicker" x="232" y="39">START</text>
    <path class="demo-guide-path" d="${arrows.path}" style="--guide-length: ${arrows.length};"/>
    <path class="demo-guide-head" d="${arrows.head}"/>
    <text class="demo-guide-action" x="232" y="111">${esc(lineOne)}</text>
    <text class="demo-guide-action" x="232" y="126">${esc(lineTwo)}</text>
    <text class="demo-guide-return" x="232" y="149">RETURN SLOWLY</text>
    <text class="demo-guide-joint" x="232" y="163">${esc(jointCue)}</text>
  </g>`;
}

export function renderCardioDemo(session, location) {
  if (location === "home") {
    return `${svgStart("Person walking at an easy pace at home or outside")}
      <path class="machine-light" d="M37 143h174"/>
      <circle class="head" cx="121" cy="48" r="8"/><path class="person moving demo-walk" d="m119 59-5 30 14 20m-14-20-20 13m20-13 20-12m-20 22-9 25m13-15 20 16m-28-65 13 3m-13-3-7 3"/>
    </svg>`;
  }
  if (location !== "home" && session === "A") {
    return `${svgStart("Person using an elliptical trainer")}
      <path class="machine" d="M99 143h82m-66 0 15-28 15 28m-15-28-4-31m5 31 30-7m-31 6-26 19m2-45 3 48m-8 5a8 8 0 1 0 16 0 8 8 0 1 0-16 0m47 0a8 8 0 1 0 16 0 8 8 0 1 0-16 0m-49-57 14-13m34 0 12 13"/>
      <!-- Pedals sweep in opposite phase so the stride reads clearly -->
      <rect class="machine-light demo-pedal" x="130" y="130" width="20" height="4" rx="2"/>
      <rect class="machine-light demo-pedal demo-pedal-b" x="98" y="130" width="20" height="4" rx="2"/>
      <circle class="head" cx="141" cy="51" r="8"/><path class="person moving demo-walk" d="m139 61-9 28 17 20m-17-20-20 16m30-13 19-17m-30 14 12 28m-10-56 13 4m-13-4-9 3"/>
    </svg>`;
  }
  return `${svgStart("Person walking at an easy pace on a flat treadmill")}
    <path class="machine" d="M52 132h124l-13 11H62zm20-8 10-49h74l12 49m-91-49-8-10h86l8 10M91 125l8-47m49 47-9-47"/>
    <!-- Dashed belt scrolls backward under the walker -->
    <path class="machine-light demo-belt" d="M64 134h102"/>
    <circle class="head" cx="120" cy="47" r="8"/><path class="person moving demo-walk" d="m118 58-5 30 14 20m-14-20-19 13m19-13 20-12m-20 22-9 25m13-15 20 16m-28-65 13 3m-13-3-7 3"/>
  </svg>`;
}

export function renderMobilityDemo() {
  return `${svgStart("Simple illustration of a person doing a gentle warm-up")}
    <path class="machine-light" d="M30 143h180"/>
    <circle class="head" cx="120" cy="44" r="9"/><path class="person moving demo-walk" d="m120 55-2 36m1-24-31-23m31 23 30-25m-31 49-21 26m21-26 19 27m-32-37-22-12m53 13 24-12"/>
  </svg>`;
}

/* 
 * NEW KINEMATIC CHAIN APPROACH:
 * Each exercise is built with proper joint hierarchies:
 * - Shoulder (cx, cy) -> Upper arm (rotates at shoulder) -> Elbow (moves with upper arm) -> Forearm (rotates at elbow)
 * - Hip (cx, cy) -> Thigh (rotates at hip) -> Knee (moves with thigh) -> Shin (rotates at knee)
 * - Torso hinges at hips for deadlifts/squats
 * 
 * Animation classes:
 * - .demo-joint-rotate: rotates around transform-origin (joint center)
 * - .demo-limb-translate: translates linearly (for machine movements)
 * - .demo-torso-hinge: rotates torso at hip center
 * - .demo-knee-flex: rotates shin at knee
 * - .demo-hip-abduct: rotates thigh at hip
 * - .demo-ankle-flex: rotates foot at ankle
 * - .demo-scapular: translates scapula/shoulder blade
 * - .demo-machine-move: moves machine elements (weight stack, platform, pulley)
 * 
 * CSS custom properties define start/end positions per exercise
 */

export function renderExerciseDemo(kind) {
  const labels = {
    pulldown: ["Pull bar|to chest|SHOULDERS DOWN", "Lat pulldown: sit tall, pull the bar toward the upper chest, then return it slowly.", "down"],
    chest: ["Press|forward|ELBOWS SOFT", "Chest press: keep the back supported and press the handles forward without locking the elbows.", "right"],
    leg: ["Press|platform away|KNEES TRACK TOES", "Leg press: keep the back supported, knees tracking with toes, and press the platform away without locking knees.", "right"],
    row: ["Pull|to ribs|SHOULDERS EASY", "Seated row: sit tall, pull the handles toward the torso, then extend the arms slowly.", "left"],
    curl: ["Curl|up gently|ELBOWS BY SIDES", "Bicep curl: keep upper arms steady, curl the handles toward the shoulders, then lower slowly.", "up"],
    "leg-curl": ["Curl heels|back gently|HIPS STAY DOWN", "Seated leg curl: keep your back supported, curl your heels down and back, then return slowly.", "up"],
    shoulder: ["Press|up gently|NO SHOULDER SHRUG", "Seated shoulder press: press upward in a comfortable range, then lower the handles slowly.", "up"],
    pressdown: ["Press|down gently|ELBOWS BY SIDES", "Cable triceps pressdown: keep elbows comfortably near your sides, press down, then return slowly.", "down"],
    "dumbbell-curl": ["Curl weights|toward shoulders|ELBOWS STILL", "Standing dumbbell curl: keep elbows near your sides, curl without swinging, then lower slowly.", "up"],
    "goblet-squat": ["Sit hips|back & down|KNEES FOLLOW TOES", "Goblet squat to a bench: sit your hips back toward the bench, then stand smoothly with feet planted.", "down"],
    "floor-press": ["Press weights|up gently|SHOULDERS COMFORTABLE", "Dumbbell floor press: press up without locking elbows, then lower until upper arms lightly touch the floor.", "up"],
    "leg-extension": ["Straighten leg|then lower|NO KNEE SNAP", "Leg extension: straighten your knee in a comfortable range without snapping it, then lower the pad slowly.", "up"],
    "pec-deck": ["Bring handles|together gently|ELBOWS SOFT", "Pec deck chest fly: bring the handles together with soft elbows, then return slowly without stretching into discomfort.", "left"],
    "hip-abductor": ["Move knees|out gently|HIPS COMFORTABLE", "Hip abductor machine: move your knees outward a small amount, then return slowly without rocking.", "right"],
    "lateral-raise": ["Raise arms|out to sides|ELBOWS SOFT", "Dumbbell lateral raise: lift very light weights out to the sides below shoulder height, then lower slowly.", "up"],
    "supported-row": ["Pull weight|toward your hip|HIPS STAY LEVEL", "Bench-supported dumbbell row: keep your back long, row the weight toward your hip without twisting, then lower slowly.", "up"],
    "romanian-deadlift": ["Hips back|then stand tall|HIPS MOVE BACK", "Dumbbell Romanian deadlift: hinge at the hips with a long back, weights close to the legs, then stand smoothly.", "down"],
    "kettlebell-deadlift": ["Hips back|then stand tall|BACK STAYS LONG", "Kettlebell deadlift: hinge at the hips with a long back, hold the kettlebell close, then stand smoothly.", "down"],
    "chair-squat": ["Stand up|then sit slowly|FEET STAY PLANTED", "Sit-to-stand: stand smoothly from a stable chair, then sit back down with control.", "up"],
    "wall-pushup": ["Press away|from the wall|BODY STAYS LONG", "Wall push-up: bend your elbows to move toward the wall, then push away smoothly.", "left"],
    "glute-bridge": ["Lift hips|then lower slowly|NO BACK ARCH", "Glute bridge: gently lift your hips without arching your lower back, then lower slowly.", "up"],
    "bench-press": ["Press weights|up gently|SHOULDERS EASY", "Dumbbell bench press: press light weights smoothly without locking elbows, then lower only as far as comfortable.", "up"],
    "bird-dog": ["Reach opposite|arm & leg|HIPS STAY LEVEL", "Bird dog: reach one arm and the opposite leg while keeping your back comfortable and hips steady.", "right"],
    "calf-raise": ["Rise gently|then lower|HOLD SUPPORT", "Supported calf raise: hold a stable support, rise onto your toes comfortably, then lower slowly.", "up"],
    "dead-bug": ["Move one heel|then return|BACK COMFORTABLE", "Dead bug: move one heel away at a time while keeping your trunk steady and range comfortable.", "down"],
    "wall-hinge": ["Hips back|touch the wall|BACK STAYS LONG", "Wall-supported hip hinge: push your hips back to gently touch the wall, then stand tall.", "down"],
    "boxer-step": ["Small steps|then reset|STAY BALANCED", "Boxer step: take small, low-impact steps and return to a comfortable stance without jumping.", "right"],
    "boxer-jab": ["Reach gently|then return|ELBOWS SOFT", "Alternating straight punches: reach into open air, stop before locking the elbow, and return gently.", "right"],
    "boxer-combo": ["Jab, cross|then reset|NO CONTACT", "Jab–cross: reach each hand gently in turn, then reset your stance without striking anything.", "right"]
  }[kind];

  const start = exerciseSvgStart(labels[1]);
  const floor = `<path class="demo-machine" d="M36 164h178"/>`;
  const guide = renderDemoGuide(kind, labels[0], labels[2]);

  // ============ MACHINE EXERCISES ============

  if (kind === "pulldown") {
    // Lat pulldown: seated, pull the bar down to the upper chest while the stack rises.
    // Arm solved with two-bone IK so hands stay on the bar: shoulder (118,66),
    // elbow (140,67) -> hand (150,50) start; hand ends on the bar at (150,76).
    return `${start}${floor}
      <path class="demo-machine" d="M246 164V28h46v136M112 164v-40"/>
      <path class="demo-machine-light" d="M258 40v118m22-118v118"/>
      ${cable("M150 52 L150 38 Q150 33 155 33 L264 33 Q269 33 269 38 L269 150")}
      ${weightStack({ cx: 269, bottom: 152, plates: 5, rise: 26 })}
      <circle class="demo-pulley" cx="150" cy="35" r="4"/>
      <circle class="demo-pulley" cx="269" cy="35" r="5"/>
      <path class="demo-pad" d="M96 124h36m-32-4v8"/>
      <path class="demo-machine-light" d="M144 104v14"/>
      <circle class="demo-head" cx="118" cy="50" r="9"/>
      <path class="demo-torso" d="M110 62q8-6 16 0l6 52q-13 7-28 0z"/>
      <path class="demo-pants" d="m120 116 30-4"/>
      <path class="demo-limb" d="M150 112 L153 148h9"/>
      <!-- Ghost shows the starting arm pose -->
      <path class="demo-ghost" d="M118 66 L140 67 L150 50"/>
      <g transform-origin="118 66">
        <path class="demo-limb demo-joint-rotate" d="M118 66 L140 67" style="--joint-angle-start: 0deg; --joint-angle-end: 49deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="140" cy="67" r="4"/>
        <g transform-origin="140 67">
          <path class="demo-limb demo-joint-rotate" d="M140 67 L150 50" style="--joint-angle-start: 0deg; --joint-angle-end: -12deg;"/>
          <circle class="demo-joint" cx="150" cy="50" r="3.5"/>
        </g>
      </g>
      <path class="demo-machine-light demo-machine-move" d="M130 50 Q150 56 170 50" style="--mach-tx-start: 0; --mach-ty-start: 0; --mach-tx-end: 0; --mach-ty-end: 26;"/>
      ${guide}</svg>`;
  }

  if (kind === "chest") {
    // Seated chest press: press the handles away while the stack rises.
    // Arm IK: shoulder (114,68), elbow (126,89), hand (146,76) start -> (160,76) end.
    return `${start}${floor}
      <path class="demo-machine" d="M246 164V28h46v136M112 164v-42"/>
      <path class="demo-machine-light" d="M258 40v118m22-118v118"/>
      ${cable("M146 70 L146 38 Q146 33 151 33 L264 33 Q269 33 269 38 L269 150")}
      ${weightStack({ cx: 269, bottom: 152, plates: 5, rise: 14 })}
      <circle class="demo-pulley" cx="146" cy="35" r="4"/>
      <circle class="demo-pulley" cx="269" cy="35" r="5"/>
      <path class="demo-pad" d="M96 122h34m-30-4v8"/>
      <path class="demo-pad" d="M102 72v44"/>
      <circle class="demo-head" cx="112" cy="50" r="9"/>
      <path class="demo-torso" d="M106 62q8-6 16 0l4 50q-12 7-24 0z"/>
      <path class="demo-pants" d="m112 114 26 2"/>
      <path class="demo-limb" d="M138 116 L142 150h9"/>
      <path class="demo-ghost" d="M114 68 L126 89 L146 76"/>
      <g transform-origin="114 68">
        <path class="demo-limb demo-joint-rotate" d="M114 68 L126 89" style="--joint-angle-start: 0deg; --joint-angle-end: -37deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="126" cy="89" r="4"/>
        <g transform-origin="126 89">
          <path class="demo-limb demo-joint-rotate" d="M126 89 L146 76" style="--joint-angle-start: 0deg; --joint-angle-end: 66deg;"/>
          <circle class="demo-joint" cx="146" cy="76" r="3.5"/>
        </g>
      </g>
      <!-- Handle carriage slides forward on its rail -->
      <path class="demo-machine-light" d="M140 62h44"/>
      <path class="demo-machine-light demo-machine-move" d="M146 66v18" stroke-width="5" style="--mach-tx-start: 0; --mach-ty-start: 0; --mach-tx-end: 14; --mach-ty-end: 0;"/>
      ${guide}</svg>`;
  }

  if (kind === "leg") {
    // 45-degree leg press: reclined, knees bend down and the weighted sled slides
    // up the rails. Hip (96,126), knee (128,102), ankle (140,138); sled travels
    // (12,-16) along the rails while the knee straightens.
    return `${start}${floor}
      <path class="demo-machine" d="M236 66 244 72M100 164v-30M66 164h70"/>
      <path class="demo-machine-light demo-rail" d="M156 160 236 66M164 166 244 72"/>
      <path class="demo-pad" d="M72 130 90 90"/>
      <path class="demo-pad" d="M84 130h26"/>
      <circle class="demo-head" cx="78" cy="88" r="9"/>
      <path class="demo-torso" d="M80 92q9-5 15 2l12 30-13 5-14-29z"/>
      <!-- Sled: footplate plus stacked plates, slides along the rails -->
      <g class="demo-machine-move" style="--mach-tx-start: 0; --mach-ty-start: 0; --mach-tx-end: 12; --mach-ty-end: -16;">
        <path class="demo-machine" d="M122 125 158 151" stroke-width="6"/>
        <path class="demo-stack-plate" d="M139 117 160 133"/>
        <path class="demo-stack-plate" d="M147 106 169 122"/>
        <path class="demo-stack-plate" d="M156 95 177 110"/>
      </g>
      <!-- Ghost shows the extended end pose the foot travels toward -->
      <path class="demo-ghost" d="M96 126 L123 97 L152 122"/>
      <g transform-origin="96 126">
        <path class="demo-pants demo-joint-rotate" d="M96 126 L128 102" style="--joint-angle-start: 0deg; --joint-angle-end: -10deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="128" cy="102" r="4"/>
        <g transform-origin="128 102">
          <path class="demo-limb demo-joint-rotate" d="M128 102 L140 138" style="--joint-angle-start: 0deg; --joint-angle-end: -20deg;"/>
          <circle class="demo-joint" cx="140" cy="138" r="3.5"/>
          <path class="demo-limb" d="M136 141l9-4"/>
        </g>
      </g>
      ${guide}</svg>`;
  }

  if (kind === "row") {
    // Seated low-pulley row: feet on the plate, pull the handle to the ribs
    // while the stack rises. Arm IK: shoulder (122,70), elbow (135,88),
    // hand (152,100) start -> hand ends tucked at (138,96).
    return `${start}${floor}
      <path class="demo-machine" d="M246 164V56h46v108M112 164v-38"/>
      <path class="demo-machine-light" d="M258 66v92m22-92v92"/>
      ${cable("M152 100 Q212 138 262 146 Q269 148 269 141 L269 96")}
      ${weightStack({ cx: 269, bottom: 152, plates: 5, rise: 14, rodTop: 66 })}
      <circle class="demo-pulley" cx="269" cy="150" r="5"/>
      <path class="demo-pad" d="M96 126h34m-30-4v8"/>
      <path class="demo-pad" d="M158 118v36"/>
      <circle class="demo-head" cx="118" cy="52" r="9"/>
      <path class="demo-torso" d="M110 64q8-6 16 0l6 52q-13 7-28 0z"/>
      <path class="demo-pants" d="m118 118 28-2"/>
      <path class="demo-limb" d="M146 116 L150 150"/>
      <path class="demo-ghost" d="M122 70 L135 88 L152 100"/>
      <g transform-origin="122 70">
        <path class="demo-limb demo-joint-rotate" d="M122 70 L135 88" style="--joint-angle-start: 0deg; --joint-angle-end: 48deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="135" cy="88" r="4"/>
        <g transform-origin="135 88">
          <path class="demo-limb demo-joint-rotate" d="M135 88 L152 100" style="--joint-angle-start: 0deg; --joint-angle-end: -71deg;"/>
          <circle class="demo-joint" cx="152" cy="100" r="3.5"/>
        </g>
      </g>
      <path class="demo-machine-light demo-machine-move" d="M152 94v12" stroke-width="5" style="--mach-tx-start: 0; --mach-ty-start: 0; --mach-tx-end: -14; --mach-ty-end: 0;"/>
      ${guide}</svg>`;
  }

  if (kind === "curl") {
    // Bicep curl machine: upper arm stays pinned, forearm curls the pad up
    // and the cable lifts the stack. Elbow (120,92) fixed; hand (148,88)
    // rises to (127,65); pad follows the hand (-21,-23).
    return `${start}${floor}
      <path class="demo-machine" d="M246 164V28h46v136M112 164v-38"/>
      <path class="demo-machine-light" d="M258 40v118m22-118v118"/>
      ${cable("M148 86 L148 38 Q148 33 153 33 L264 33 Q269 33 269 38 L269 150")}
      ${weightStack({ cx: 269, bottom: 152, plates: 5, rise: 24 })}
      <circle class="demo-pulley" cx="148" cy="35" r="4"/>
      <circle class="demo-pulley" cx="269" cy="35" r="5"/>
      <path class="demo-pad" d="M94 126h34m-30-4v8"/>
      <circle class="demo-head" cx="116" cy="50" r="9"/>
      <path class="demo-torso" d="M108 62q8-6 16 0l6 54q-13 7-28 0z"/>
      <path class="demo-pants" d="m116 118 26-2"/>
      <path class="demo-limb" d="M142 116 L146 150h9"/>
      <!-- Upper arm stays fixed against the body -->
      <path class="demo-limb" d="M118 64 L120 92"/>
      <circle class="demo-joint" cx="120" cy="92" r="4"/>
      <path class="demo-ghost" d="M120 92 L148 88"/>
      <g transform-origin="120 92">
        <path class="demo-limb demo-joint-rotate" d="M120 92 L148 88" style="--joint-angle-start: 0deg; --joint-angle-end: -67deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="148" cy="88" r="3.5"/>
      </g>
      <path class="demo-pad demo-machine-move" d="M138 93h22" style="--mach-tx-start: 0; --mach-ty-start: 0; --mach-tx-end: -21; --mach-ty-end: -23;"/>
      ${guide}</svg>`;
  }

  if (kind === "leg-curl") {
    // Seated leg curl: knee flexion, hips stay fixed
    // Knees at (141, 115), ankles curl back
    return `${start}${floor}
      <path class="demo-machine" d="M47 164h163m-129 0v-43h62v43m0-39 24-22m-83 18h61"/>
      <path class="demo-pad" d="M82 116h59m-56-5v10m52-10v10"/>
      <circle class="demo-head" cx="106" cy="59" r="9"/>
      <path class="demo-torso" d="M98 71q9-6 18 0l12 34-28 9-12-29z"/>
      <path class="demo-pants" d="m99 111 42 4 14 22m-55-27-9 28-8 2"/>
      <!-- Shins rotate at knees -->
      <g transform-origin="141 115">
        <path class="demo-limb demo-knee-flex" d="M141 115 L165 131" style="--knee-angle-start: 20deg; --knee-angle-end: -34deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="141" cy="115" r="4"/>
      </g>
      <g transform-origin="168 115">
        <path class="demo-limb demo-knee-flex" d="M168 115 L192 131" style="--knee-angle-start: 20deg; --knee-angle-end: -34deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="168" cy="115" r="4"/>
      </g>
      <!-- Pad moves -->
      <path class="demo-machine-move" d="M165 131 L192 131" style="--mach-tx-start: 0; --mach-ty-start: 0; --mach-tx-end: -5; --mach-ty-end: 10;"/>
      ${guide}</svg>`;
  }

  if (kind === "shoulder") {
    // Seated shoulder press: shoulder flexion + elbow extension
    // Shoulders at (111, 78) and (137, 78), press overhead
    return `${start}${floor}
      <path class="demo-machine" d="M48 164h161m-126 0V93m0 71h76m-74-58h73m-65-5v43"/>
      <path class="demo-pad" d="M94 111h47m-43-5v10m39-10v10"/>
      <circle class="demo-head" cx="119" cy="56" r="9"/>
      <path class="demo-torso" d="M110 68q9-6 18 0l8 40-28 0-7-32z"/>
      <path class="demo-pants" d="m108 107-8 26-10 3m32-29 9 25 12 3"/>
      <!-- Left arm -->
      <g transform-origin="111 78">
        <path class="demo-limb demo-joint-rotate" d="M111 78 L98 70" style="--joint-angle-start: 30deg; --joint-angle-end: -60deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="98" cy="70" r="4"/>
      </g>
      <g transform-origin="98 70">
        <path class="demo-limb demo-joint-rotate" d="M98 70 L85 50" style="--joint-angle-start: 80deg; --joint-angle-end: 0deg;"/>
      </g>
      <!-- Right arm -->
      <g transform-origin="137 78">
        <path class="demo-limb demo-joint-rotate" d="M137 78 L150 70" style="--joint-angle-start: 30deg; --joint-angle-end: -60deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="150" cy="70" r="4"/>
      </g>
      <g transform-origin="150 70">
        <path class="demo-limb demo-joint-rotate" d="M150 70 L163 50" style="--joint-angle-start: 80deg; --joint-angle-end: 0deg;"/>
      </g>
      <!-- Handles -->
      <path class="demo-machine-move" d="M85 50 L163 50" style="--mach-tx-start: 0; --mach-ty-start: 0; --mach-tx-end: 0; --mach-ty-end: -17;"/>
      ${guide}</svg>`;
  }

  if (kind === "pressdown") {
    // Cable triceps pressdown: elbow extension, shoulders fixed
    // Elbows at (111, 78) and (135, 78), press down
    return `${start}${floor}
      <path class="demo-machine" d="M53 164h158m-25 0V44h-34m32-1a6 6 0 1 0 12 0"/>
      <path class="demo-machine-light" d="M174 49v26"/>
      <circle class="demo-head" cx="117" cy="58" r="9"/>
      <path class="demo-torso" d="M108 70q9-6 18 0l8 42-29 0-7-34z"/>
      <path class="demo-pants" d="m106 111-8 25-10 2m31-27 9 24 12 2"/>
      <!-- Left arm: upper arm fixed, forearm extends down -->
      <path class="demo-limb" d="M111 78 L111 95"/>
      <circle class="demo-joint demo-joint-highlight" cx="111" cy="95" r="4"/>
      <g transform-origin="111 95">
        <path class="demo-limb demo-joint-rotate" d="M111 95 L111 115" style="--joint-angle-start: -60deg; --joint-angle-end: 0deg;"/>
      </g>
      <!-- Right arm -->
      <path class="demo-limb" d="M135 78 L135 95"/>
      <circle class="demo-joint demo-joint-highlight" cx="135" cy="95" r="4"/>
      <g transform-origin="135 95">
        <path class="demo-limb demo-joint-rotate" d="M135 95 L135 115" style="--joint-angle-start: -60deg; --joint-angle-end: 0deg;"/>
      </g>
      <!-- Cable/bar -->
      <path class="demo-machine-move" d="M111 115 L135 115" style="--mach-tx-start: 0; --mach-ty-start: 0; --mach-tx-end: 0; --mach-ty-end: 18;"/>
      ${guide}</svg>`;
  }

  // ============ FREE WEIGHT / BODYWEIGHT EXERCISES ============

  if (kind === "dumbbell-curl") {
    // Standing dumbbell curl: elbow flexion, elbows at sides
    // Elbows at (114, 76) and (138, 76)
    return `${start}${floor}
      <path class="demo-machine" d="M52 164h158"/>
      <circle class="demo-head" cx="124" cy="49" r="9"/>
      <path class="demo-torso" d="M115 61q9-6 18 0l6 43q-14 8-29 0z"/>
      <path class="demo-pants" d="m112 104-9 24-14 3m39-27 8 22 15 1"/>
      <!-- Left arm -->
      <path class="demo-limb" d="M114 76 L114 92"/>
      <circle class="demo-joint demo-joint-highlight" cx="114" cy="92" r="4"/>
      <g transform-origin="114 92">
        <path class="demo-limb demo-joint-rotate" d="M114 92 L114 110" style="--joint-angle-start: 0deg; --joint-angle-end: -50deg;"/>
        <path class="demo-limb" d="M114 110 L119 112"/> <!-- dumbbell -->
      </g>
      <!-- Right arm -->
      <path class="demo-limb" d="M138 76 L138 92"/>
      <circle class="demo-joint demo-joint-highlight" cx="138" cy="92" r="4"/>
      <g transform-origin="138 92">
        <path class="demo-limb demo-joint-rotate" d="M138 92 L138 110" style="--joint-angle-start: 0deg; --joint-angle-end: -50deg;"/>
        <path class="demo-limb" d="M138 110 L143 112"/> <!-- dumbbell -->
      </g>
      ${guide}</svg>`;
  }

  if (kind === "goblet-squat") {
    // Goblet squat: hip hinge + knee flexion + ankle dorsiflexion
    // Hips at (124, 102), knees at (110, 128) and (138, 128)
    return `${start}${floor}
      <path class="demo-machine" d="M61 164h119m6 0v-35h32v35"/>
      <circle class="demo-head" cx="123" cy="52" r="9"/>
      <!-- Torso hinges at hips -->
      <g transform-origin="124 102" class="demo-torso-hinge" style="--torso-angle-start: 0deg; --torso-angle-end: 22deg;">
        <path class="demo-torso" d="M114 64q9-6 18 0l6 39q-14 8-29 0z"/>
        <path class="demo-pants" d="m111 102-5 27-16 5m48-32 10 25 16 2"/>
        <!-- Arms holding weight -->
        <path class="demo-limb" d="m115 72-16 18m33-18 17 18"/>
      </g>
      <!-- Left leg: hip -> knee -> ankle -->
      <g transform-origin="110 128">
        <path class="demo-limb demo-joint-rotate" d="M110 128 L110 150" style="--joint-angle-start: 0deg; --joint-angle-end: 20deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="110" cy="128" r="4"/>
      </g>
      <g transform-origin="110 150">
        <path class="demo-limb demo-knee-flex" d="M110 150 L100 165" style="--knee-angle-start: 0deg; --knee-angle-end: 45deg;"/>
      </g>
      <!-- Right leg -->
      <g transform-origin="138 128">
        <path class="demo-limb demo-joint-rotate" d="M138 128 L138 150" style="--joint-angle-start: 0deg; --joint-angle-end: 20deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="138" cy="128" r="4"/>
      </g>
      <g transform-origin="138 150">
        <path class="demo-limb demo-knee-flex" d="M138 150 L148 165" style="--knee-angle-start: 0deg; --knee-angle-end: 45deg;"/>
      </g>
      ${guide}</svg>`;
  }

  if (kind === "floor-press") {
    // Dumbbell floor press: shoulder horizontal flexion + elbow extension
    // Shoulders at (101, 120) and (130, 120), lying on floor
    return `${start}${floor}
      <path class="demo-machine" d="M48 147h174"/>
      <path class="demo-pad" d="M73 135h94"/>
      <circle class="demo-head" cx="70" cy="122" r="8"/>
      <path class="demo-torso" d="M80 119h65v16H80z"/>
      <path class="demo-pants" d="M145 123h40l12 10h-50z"/>
      <!-- Left arm -->
      <g transform-origin="101 120">
        <path class="demo-limb demo-joint-rotate" d="M101 120 L101 100" style="--joint-angle-start: 90deg; --joint-angle-end: 10deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="101" cy="100" r="4"/>
      </g>
      <g transform-origin="101 100">
        <path class="demo-limb demo-joint-rotate" d="M101 100 L90 85" style="--joint-angle-start: 90deg; --joint-angle-end: 0deg;"/>
        <path class="demo-limb" d="M90 85 L95 83"/> <!-- dumbbell -->
      </g>
      <!-- Right arm -->
      <g transform-origin="130 120">
        <path class="demo-limb demo-joint-rotate" d="M130 120 L130 100" style="--joint-angle-start: 90deg; --joint-angle-end: 10deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="130" cy="100" r="4"/>
      </g>
      <g transform-origin="130 100">
        <path class="demo-limb demo-joint-rotate" d="M130 100 L141 85" style="--joint-angle-start: 90deg; --joint-angle-end: 0deg;"/>
        <path class="demo-limb" d="M141 85 L136 83"/> <!-- dumbbell -->
      </g>
      ${guide}</svg>`;
  }

  if (kind === "leg-extension") {
    // Leg extension: knee extension only
    // Knee at (143, 116), ankle extends
    return `${start}${floor}
      <path class="demo-machine" d="M48 164h162m-125 0v-44h74v44m-74-43h76"/>
      <path class="demo-pad" d="M89 116h54m-51-5v10m48-10v10"/>
      <circle class="demo-head" cx="103" cy="61" r="9"/>
      <path class="demo-torso" d="M95 73q9-6 18 0l17 35-27 8-16-30z"/>
      <path class="demo-pants" d="m100 114 43 2"/>
      <!-- Left leg fixed, right leg extends -->
      <g transform-origin="143 116">
        <path class="demo-limb demo-knee-flex" d="M143 116 L168 140" style="--knee-angle-start: 75deg; --knee-angle-end: -45deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="143" cy="116" r="4"/>
      </g>
      <!-- Pad moves with ankle -->
      <path class="demo-machine-move" d="M168 140 L178 145" style="--mach-tx-start: 0; --mach-ty-start: 0; --mach-tx-end: 10; --mach-ty-end: 5;"/>
      ${guide}</svg>`;
  }

  if (kind === "pec-deck") {
    // Pec deck: horizontal shoulder adduction (arms come together)
    // Shoulders at (115, 77) and (133, 77), elbows at 90deg
    return `${start}${floor}
      <path class="demo-machine" d="M45 164h168m-18 0V83m-132 81V83m0 0h24m85 0h23"/>
      <path class="demo-pad" d="M111 111h27m-23-5v10m19-10v10"/>
      <circle class="demo-head" cx="124" cy="53" r="9"/>
      <path class="demo-torso" d="M115 65q9-6 18 0l7 43h-32z"/>
      <path class="demo-pants" d="m108 108-8 27-9 2m34-29 9 27 10 2"/>
      <!-- Left arm: shoulder at (115,77) -> elbow (90, 82) -->
      <g transform-origin="115 77">
        <path class="demo-limb demo-joint-rotate" d="M115 77 L90 82" style="--joint-angle-start: 20deg; --joint-angle-end: -30deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="90" cy="82" r="4"/>
      </g>
      <g transform-origin="90 82">
        <path class="demo-limb demo-joint-rotate" d="M90 82 L70 90" style="--joint-angle-start: 20deg; --joint-angle-end: 10deg;"/>
      </g>
      <!-- Right arm: shoulder at (133,77) -> elbow (158, 82) -->
      <g transform-origin="133 77">
        <path class="demo-limb demo-joint-rotate" d="M133 77 L158 82" style="--joint-angle-start: -20deg; --joint-angle-end: 30deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="158" cy="82" r="4"/>
      </g>
      <g transform-origin="158 82">
        <path class="demo-limb demo-joint-rotate" d="M158 82 L178 90" style="--joint-angle-start: -20deg; --joint-angle-end: -10deg;"/>
      </g>
      <!-- Pads move together -->
      <path class="demo-machine-move" d="M70 90 L178 90" style="--mach-tx-start: 0; --mach-ty-start: 0; --mach-tx-end: 25; --mach-ty-end: 0;"/>
      ${guide}</svg>`;
  }

  if (kind === "hip-abductor") {
    // Hip abduction: thighs move outward
    // Hips at (112, 105) and (139, 105)
    return `${start}${floor}
      <path class="demo-machine" d="M45 164h170m-135 0V94h93v70m-93-52h91"/>
      <path class="demo-pad" d="M94 111h50m-46-5v10m42-10v10"/>
      <circle class="demo-head" cx="120" cy="56" r="9"/>
      <path class="demo-torso" d="M111 68q9-6 18 0l7 40h-31z"/>
      <path class="demo-pants" d="m106 108-12 25-8 2m43-27 12 25 8 2"/>
      <!-- Left thigh abducts -->
      <g transform-origin="112 105">
        <path class="demo-limb demo-hip-abduct" d="M112 105 L94 130" style="--hip-angle-start: -5deg; --hip-angle-end: 20deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="112" cy="105" r="4"/>
      </g>
      <g transform-origin="94 130">
        <path class="demo-limb" d="M94 130 L88 150"/> <!-- shin -->
      </g>
      <!-- Right thigh abducts -->
      <g transform-origin="139 105">
        <path class="demo-limb demo-hip-abduct" d="M139 105 L157 130" style="--hip-angle-start: 5deg; --hip-angle-end: -20deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="139" cy="105" r="4"/>
      </g>
      <g transform-origin="157 130">
        <path class="demo-limb" d="M157 130 L163 150"/> <!-- shin -->
      </g>
      <!-- Pads move out -->
      <path class="demo-machine-move" d="M94 130 L157 130" style="--mach-tx-start: 0; --mach-ty-start: 0; --mach-tx-end: -12; --mach-ty-end: 0;"/>
      ${guide}</svg>`;
  }

  if (kind === "lateral-raise") {
    // Lateral raise: shoulder abduction
    // Shoulders at (115, 76) and (133, 76), arms raise to side
    return `${start}${floor}
      <circle class="demo-head" cx="124" cy="48" r="9"/>
      <path class="demo-torso" d="M115 60q9-6 18 0l6 45q-14 8-29 0z"/>
      <path class="demo-pants" d="m112 105-9 23-14 3m39-26 8 22 15 1"/>
      <!-- Left arm -->
      <g transform-origin="115 76">
        <path class="demo-limb demo-joint-rotate" d="M115 76 L99 98" style="--joint-angle-start: 80deg; --joint-angle-end: 38deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="99" cy="98" r="4"/>
      </g>
      <g transform-origin="99 98">
        <path class="demo-limb" d="M99 98 L80 105"/> <!-- forearm/dumbbell -->
      </g>
      <!-- Right arm -->
      <g transform-origin="133 76">
        <path class="demo-limb demo-joint-rotate" d="M133 76 L149 98" style="--joint-angle-start: -80deg; --joint-angle-end: -38deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="149" cy="98" r="4"/>
      </g>
      <g transform-origin="149 98">
        <path class="demo-limb" d="M149 98 L168 105"/> <!-- forearm/dumbbell -->
      </g>
      ${guide}</svg>`;
  }

  if (kind === "supported-row") {
    // Bench-supported row: scapular retraction + shoulder extension + elbow flexion
    // Working arm: shoulder at (134, 92) -> elbow -> hand
    return `${start}${floor}
      <path class="demo-machine" d="M146 164v-43h55v43m-55-27h55"/>
      <path class="demo-pad" d="M148 118h50"/>
      <circle class="demo-head" cx="95" cy="59" r="9"/>
      <path class="demo-torso" d="M101 71q9-6 18 0l31 32-19 18-34-30z"/>
      <path class="demo-pants" d="m130 118-10 23-14 2m28-23 21 20 17 0"/>
      <!-- Support arm -->
      <path class="demo-limb" d="m108 79-19 25-8 17"/>
      <!-- Rowing arm -->
      <g transform-origin="134 92">
        <path class="demo-limb demo-scapular" d="M134 92 L148 92" style="--scap-tx-start: 0; --scap-tx-end: -8;"/>
        <path class="demo-limb demo-joint-rotate" d="M148 92 L148 115" style="--joint-angle-start: -20deg; --joint-angle-end: -50deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="148" cy="115" r="4"/>
      </g>
      <g transform-origin="148 115">
        <path class="demo-limb demo-joint-rotate" d="M148 115 L134 125" style="--joint-angle-start: 60deg; --joint-angle-end: 20deg;"/>
        <path class="demo-limb" d="M134 125 L129 127"/> <!-- dumbbell -->
      </g>
      ${guide}</svg>`;
  }

  if (kind === "romanian-deadlift" || kind === "kettlebell-deadlift") {
    // RDL/Kettlebell DL: hip hinge, torso rotates at hips
    // Hips at (124, 102), head at (123, 47)
    return `${start}${floor}
      <path class="demo-pants" d="m113 104-9 28-14 3m41-31 10 26 15 2"/>
      <g transform-origin="124 102" class="demo-torso-hinge" style="--torso-angle-start: 0deg; --torso-angle-end: 22deg;">
        <circle class="demo-head" cx="123" cy="47" r="9"/>
        <path class="demo-torso" d="M114 59q9-6 18 0l6 45q-14 8-29 0z"/>
        <path class="demo-limb" d="m116 75-8 25m22-25 7 25"/> <!-- arms hanging -->
        <path class="demo-limb" d="M124 102 L124 120"/> <!-- weight/kettlebell -->
      </g>
      ${guide}</svg>`;
  }

  if (kind === "chair-squat") {
    // Sit-to-stand: hip extension + knee extension
    // Hips at (124, 110), knees at (110, 130) and (138, 130)
    return `${start}${floor}
      <path class="demo-machine" d="M169 164v-42h37v42m-43 0h50"/>
      <g transform-origin="124 110" class="demo-torso-hinge" style="--torso-angle-start: 20deg; --torso-angle-end: 0deg;">
        <circle class="demo-head" cx="124" cy="47" r="9"/>
        <path class="demo-torso" d="M115 59q9-6 18 0l6 42q-14 8-29 0z"/>
        <path class="demo-pants" d="m112 101-11 30-10 3m40-33 10 23 14 2"/>
      </g>
      <!-- Left leg -->
      <g transform-origin="110 130">
        <path class="demo-limb demo-joint-rotate" d="M110 130 L110 150" style="--joint-angle-start: 30deg; --joint-angle-end: 0deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="110" cy="130" r="4"/>
      </g>
      <g transform-origin="110 150">
        <path class="demo-limb demo-knee-flex" d="M110 150 L100 165" style="--knee-angle-start: 60deg; --knee-angle-end: 10deg;"/>
      </g>
      <!-- Right leg -->
      <g transform-origin="138 130">
        <path class="demo-limb demo-joint-rotate" d="M138 130 L138 150" style="--joint-angle-start: 30deg; --joint-angle-end: 0deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="138" cy="130" r="4"/>
      </g>
      <g transform-origin="138 150">
        <path class="demo-limb demo-knee-flex" d="M138 150 L148 165" style="--knee-angle-start: 60deg; --knee-angle-end: 10deg;"/>
      </g>
      ${guide}</svg>`;
  }

  if (kind === "wall-pushup") {
    // Wall pushup: horizontal shoulder flexion/extension + elbow flexion/extension
    // Feet away from wall, hands on wall at shoulder height
    return `${start}${floor}
      <path class="demo-machine" d="M201 36v128"/>
      <g transform-origin="124 100" class="demo-torso-hinge" style="--torso-angle-start: 0deg; --torso-angle-end: -5deg;">
        <circle class="demo-head" cx="87" cy="72" r="9"/>
        <path class="demo-torso" d="m97 73 43 15-5 12-43-15z"/>
        <path class="demo-pants" d="m134 97 20 24 20 2m-30-31 16-25 16-4"/>
        <!-- Left arm: shoulder (110,82) -> elbow (158,92) -->
        <g transform-origin="110 82">
          <path class="demo-limb demo-joint-rotate" d="M110 82 L158 92" style="--joint-angle-start: 15deg; --joint-angle-end: 0deg;"/>
          <circle class="demo-joint demo-joint-highlight" cx="158" cy="92" r="4"/>
        </g>
        <g transform-origin="158 92">
          <path class="demo-limb demo-joint-rotate" d="M158 92 L170 90" style="--joint-angle-start: 80deg; --joint-angle-end: 10deg;"/>
        </g>
        <!-- Right arm -->
        <g transform-origin="110 82">
          <path class="demo-limb demo-joint-rotate" d="M110 82 L158 92" style="--joint-angle-start: 15deg; --joint-angle-end: 0deg;"/>
        </g>
      </g>
      ${guide}</svg>`;
  }

  if (kind === "glute-bridge") {
    // Glute bridge: hip extension, torso lifts
    // Shoulders on floor at (74, 133), hips lift
    return `${start}${floor}
      <path class="demo-machine" d="M55 150h164"/>
      <g transform-origin="112 130" class="demo-torso-hinge" style="--torso-angle-start: 15deg; --torso-angle-end: -10deg;">
        <circle class="demo-head" cx="74" cy="133" r="8"/>
        <path class="demo-torso" d="M83 130h50l28-20 9 10-31 27H83z"/>
        <path class="demo-pants" d="m160 119 27 21 15 3m-46-17 19 24 15 0"/>
        <!-- Knees bend -->
        <g transform-origin="112 130">
          <path class="demo-limb demo-joint-rotate" d="M112 130 L112 150" style="--joint-angle-start: 0deg; --joint-angle-end: -5deg;"/>
        </g>
      </g>
      ${guide}</svg>`;
  }

  if (kind === "bench-press") {
    // Dumbbell bench press: shoulder horizontal flexion + elbow extension
    // Lying on bench, shoulders at (103, 118) and (132, 118)
    return `${start}${floor}
      <path class="demo-machine" d="M57 147h164"/>
      <path class="demo-pad" d="M75 132h95"/>
      <circle class="demo-head" cx="69" cy="119" r="8"/>
      <path class="demo-torso" d="M79 116h65v16H79z"/>
      <path class="demo-pants" d="M144 120h40l12 12h-52z"/>
      <!-- Left arm -->
      <g transform-origin="103 118">
        <path class="demo-limb demo-joint-rotate" d="M103 118 L103 95" style="--joint-angle-start: 90deg; --joint-angle-end: 10deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="103" cy="95" r="4"/>
      </g>
      <g transform-origin="103 95">
        <path class="demo-limb demo-joint-rotate" d="M103 95 L92 80" style="--joint-angle-start: 90deg; --joint-angle-end: 0deg;"/>
        <path class="demo-limb" d="M92 80 L97 78"/> <!-- dumbbell -->
      </g>
      <!-- Right arm -->
      <g transform-origin="132 118">
        <path class="demo-limb demo-joint-rotate" d="M132 118 L132 95" style="--joint-angle-start: 90deg; --joint-angle-end: 10deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="132" cy="95" r="4"/>
      </g>
      <g transform-origin="132 95">
        <path class="demo-limb demo-joint-rotate" d="M132 95 L143 80" style="--joint-angle-start: 90deg; --joint-angle-end: 0deg;"/>
        <path class="demo-limb" d="M143 80 L138 78"/> <!-- dumbbell -->
      </g>
      ${guide}</svg>`;
  }

  if (kind === "bird-dog") {
    // Bird dog: opposite arm/leg reach, torso stable
    // On hands and knees, right arm + left leg extend
    return `${start}${floor}
      <path class="demo-machine" d="M53 151h158"/>
      <circle class="demo-head" cx="89" cy="106" r="8"/>
      <path class="demo-torso" d="M98 103h60v13H98z"/>
      <path class="demo-pants" d="m112 116-10 27m44-27 10 27"/>
      <!-- Left arm (support) -->
      <path class="demo-limb" d="M107 108 L107 130"/>
      <circle class="demo-joint" cx="107" cy="130" r="4"/>
      <!-- Right arm (reaching) -->
      <g transform-origin="155 108">
        <path class="demo-limb demo-joint-rotate" d="M155 108 L180 92" style="--joint-angle-start: 20deg; --joint-angle-end: -20deg;"/>
      </g>
      <!-- Left leg (reaching back) -->
      <g transform-origin="90 127">
        <path class="demo-limb demo-joint-rotate" d="M90 127 L70 110" style="--joint-angle-start: 20deg; --joint-angle-end: -30deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="90" cy="127" r="4"/>
      </g>
      <g transform-origin="70 110">
        <path class="demo-limb demo-knee-flex" d="M70 110 L60 90" style="--knee-angle-start: 90deg; --knee-angle-end: 160deg;"/>
      </g>
      <!-- Right leg (support) -->
      <path class="demo-limb" d="m155 108 18 17"/>
      <circle class="demo-joint" cx="155" cy="125" r="4"/>
      ${guide}</svg>`;
  }

  if (kind === "calf-raise") {
    // Calf raise: ankle plantarflexion
    // Ankles at (108, 141) and (138, 141)
    return `${start}${floor}
      <path class="demo-machine" d="M177 61v102m-8 0h16"/>
      <circle class="demo-head" cx="122" cy="46" r="9"/>
      <path class="demo-torso" d="M113 58q9-6 18 0l6 43-29 0-5-34z"/>
      <path class="demo-pants" d="m108 101-3 40m30-40 5 40"/>
      <!-- Left ankle -->
      <g transform-origin="108 141">
        <path class="demo-limb demo-ankle-flex" d="M108 141 L108 155" style="--ankle-angle-start: 0deg; --ankle-angle-end: -20deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="108" cy="141" r="4"/>
      </g>
      <!-- Right ankle -->
      <g transform-origin="138 141">
        <path class="demo-limb demo-ankle-flex" d="M138 141 L138 155" style="--ankle-angle-start: 0deg; --ankle-angle-end: -20deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="138" cy="141" r="4"/>
      </g>
      ${guide}</svg>`;
  }

  if (kind === "dead-bug") {
    // Dead bug: alternating heel taps, low back pressed to floor
    // Lying supine, hips at (100, 126), knees at 90deg
    return `${start}${floor}
      <path class="demo-machine" d="M47 148h168"/>
      <g transform-origin="112 126" class="demo-torso-hinge" style="--torso-angle-start: 0deg; --torso-angle-end: 5deg;">
        <circle class="demo-head" cx="72" cy="132" r="8"/>
        <path class="demo-torso" d="M82 126h55v14H82z"/>
        <!-- Left leg: hip (93,126) -> knee -> ankle -->
        <g transform-origin="93 126">
          <path class="demo-limb demo-joint-rotate" d="M93 126 L93 150" style="--joint-angle-start: 0deg; --joint-angle-end: -5deg;"/>
          <circle class="demo-joint demo-joint-highlight" cx="93" cy="126" r="4"/>
        </g>
        <g transform-origin="93 150">
          <path class="demo-limb demo-knee-flex" d="M93 150 L80 165" style="--knee-angle-start: 90deg; --knee-angle-end: 120deg;"/>
        </g>
        <!-- Right leg: hip (114,126) -> knee -> ankle -->
        <g transform-origin="114 126">
          <path class="demo-limb demo-joint-rotate" d="M114 126 L114 150" style="--joint-angle-start: 0deg; --joint-angle-end: -5deg;"/>
          <circle class="demo-joint demo-joint-highlight" cx="114" cy="126" r="4"/>
        </g>
        <g transform-origin="114 150">
          <path class="demo-limb demo-knee-flex" d="M114 150 L127 165" style="--knee-angle-start: 90deg; --knee-angle-end: 120deg;"/>
        </g>
      </g>
      ${guide}</svg>`;
  }

  if (kind === "wall-hinge") {
    // Wall hip hinge: hips push back to touch wall
    // Hips at (124, 103), head at (124, 47)
    return `${start}${floor}
      <path class="demo-machine" d="M191 39v124"/>
      <g transform-origin="124 103" class="demo-torso-hinge" style="--torso-angle-start: 0deg; --torso-angle-end: 10deg;">
        <circle class="demo-head" cx="124" cy="47" r="9"/>
        <path class="demo-torso" d="M115 59q9-6 18 0l6 43q-14 8-29 0z"/>
        <path class="demo-pants" d="m112 102-8 34-15 4m41-38 10 34 15 4"/>
        <path class="demo-limb" d="m116 74-8 29m21-29 8 29"/>
      </g>
      ${guide}</svg>`;
  }

  if (kind === "boxer-step") {
    // Boxer step: small lateral steps
    return `${start}${floor}
      <g class="demo-animate" style="transform-origin: 123px 100px;">
        <circle class="demo-head" cx="124" cy="47" r="9"/>
        <path class="demo-torso" d="M115 59q9-6 18 0l6 42q-14 8-29 0z"/>
        <path class="demo-pants" d="m112 101-11 30-10 3m40-33 10 23 14 2"/>
        <circle class="demo-joint demo-joint-highlight" cx="102" cy="131" r="4"/>
        <circle class="demo-joint demo-joint-highlight" cx="146" cy="124" r="4"/>
        <path class="demo-limb" d="m115 72-13 12 7 11m23-23 13 12-7 11"/>
      </g>
      ${guide}</svg>`;
  }

  if (kind === "boxer-jab") {
    // Jab: shoulder flexion + elbow extension
    return `${start}${floor}
      <circle class="demo-head" cx="124" cy="47" r="9"/>
      <path class="demo-torso" d="M115 59q9-6 18 0l6 42q-14 8-29 0z"/>
      <path class="demo-pants" d="m112 101-11 30-10 3m40-33 10 23 14 2"/>
      <!-- Rear hand (guard) -->
      <path class="demo-limb" d="m115 72-13 12 7 11"/>
      <circle class="demo-joint" cx="102" cy="84" r="4"/>
      <!-- Lead hand (jab) -->
      <g transform-origin="133 72">
        <path class="demo-limb demo-joint-rotate" d="M133 72 L147 84" style="--joint-angle-start: 20deg; --joint-angle-end: 0deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="147" cy="84" r="4"/>
      </g>
      <g transform-origin="147 84">
        <path class="demo-limb demo-joint-rotate" d="M147 84 L170 78" style="--joint-angle-start: 90deg; --joint-angle-end: 0deg;"/>
      </g>
      ${guide}</svg>`;
  }

  if (kind === "boxer-combo") {
    // Jab-cross combo
    return `${start}${floor}
      <circle class="demo-head" cx="124" cy="47" r="9"/>
      <path class="demo-torso" d="M115 59q9-6 18 0l6 42q-14 8-29 0z"/>
      <path class="demo-pants" d="m112 101-11 30-10 3m40-33 10 23 14 2"/>
      <!-- Jab (left) -->
      <g transform-origin="115 72">
        <path class="demo-limb demo-joint-rotate" d="M115 72 L102 84" style="--joint-angle-start: 20deg; --joint-angle-end: 0deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="102" cy="84" r="4"/>
      </g>
      <g transform-origin="102 84">
        <path class="demo-limb demo-joint-rotate" d="M102 84 L80 78" style="--joint-angle-start: 90deg; --joint-angle-end: 0deg;"/>
      </g>
      <!-- Cross (right) -->
      <g transform-origin="133 72">
        <path class="demo-limb demo-joint-rotate" d="M133 72 L147 84" style="--joint-angle-start: 20deg; --joint-angle-end: 0deg;"/>
        <circle class="demo-joint demo-joint-highlight" cx="147" cy="84" r="4"/>
      </g>
      <g transform-origin="147 84">
        <path class="demo-limb demo-joint-rotate" d="M147 84 L170 78" style="--joint-angle-start: 90deg; --joint-angle-end: 0deg;"/>
      </g>
      ${guide}</svg>`;
  }

  // Default: generic curl
  return `${start}${floor}
    <path class="demo-machine" d="M51 164h158m-18 0V73m-128 91V105m0 0h58m-35 22h44"/>
    <circle class="demo-head" cx="124" cy="61" r="9"/>
    <path class="demo-torso" d="M115 73q9-6 18 0l6 32q-14 8-29 0z"/>
    <path class="demo-pants" d="m112 105-9 23-14 3m39-26 8 22 15 1"/>
    <path class="demo-limb" d="m132 82 8 13"/>
    <circle class="demo-joint" cx="140" cy="95" r="4"/>
    <g transform-origin="140 95">
      <path class="demo-limb demo-joint-rotate" d="M140 95 L158 114" style="--joint-angle-start: 0deg; --joint-angle-end: -55deg;"/>
    </g>
    ${guide}</svg>`;
}