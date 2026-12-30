import { escapeHtml as esc } from "../lib/html.js";

function svgStart(label) {
  return `<svg class="demo-svg" viewBox="0 0 240 170" role="img" aria-label="${esc(label)} posture demonstration">`;
}

function exerciseSvgStart(label) {
  return `<svg class="demo-svg demo-svg-exercise" viewBox="0 0 320 190" role="img" aria-label="${esc(label)} movement demonstration">`;
}

function renderDemoGuide(action, direction) {
  const arrows = {
    down: { path: "M276 56v28", head: "M269 77l7 8 7-8" },
    right: { path: "M238 71h39", head: "M270 64l8 7-8 7" },
    left: { path: "M278 71h-39", head: "M246 64l-8 7 8 7" },
    up: { path: "M276 83c9-29-24-42-40-18", head: "M235 58l-2 10 10-3" }
  }[direction];
  const [lineOne, lineTwo, jointCue] = action.split("|");
  return `<g class="demo-guide" aria-hidden="true">
    <text class="demo-guide-kicker" x="232" y="39">START</text>
    <path class="demo-guide-path" d="${arrows.path}"/>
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
      <circle class="head" cx="141" cy="51" r="8"/><path class="person moving demo-walk" d="m139 61-9 28 17 20m-17-20-20 16m30-13 19-17m-30 14 12 28m-10-56 13 4m-13-4-9 3"/>
    </svg>`;
  }
  return `${svgStart("Person walking at an easy pace on a flat treadmill")}
    <path class="machine" d="M52 132h124l-13 11H62zm20-8 10-49h74l12 49m-91-49-8-10h86l8 10M91 125l8-47m49 47-9-47"/>
    <circle class="head" cx="120" cy="47" r="8"/><path class="person moving demo-walk" d="m118 58-5 30 14 20m-14-20-19 13m19-13 20-12m-20 22-9 25m13-15 20 16m-28-65 13 3m-13-3-7 3"/>
  </svg>`;
}

export function renderMobilityDemo() {
  return `${svgStart("Simple illustration of a person doing a gentle warm-up")}
    <path class="machine-light" d="M30 143h180"/>
    <circle class="head" cx="120" cy="44" r="9"/><path class="person moving demo-walk" d="m120 55-2 36m1-24-31-23m31 23 30-25m-31 49-21 26m21-26 19 27m-32-37-22-12m53 13 24-12"/>
  </svg>`;
}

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
  const body = `<circle class="demo-head" cx="124" cy="48" r="9"/><path class="demo-torso" d="M115 60q9-6 18 0l6 45q-14 8-29 0z"/><path class="demo-pants" d="m112 105-9 23-14 3m39-26 8 22 15 1"/>`;
  const machineBase = `<path class="demo-machine" d="M51 164h158m-18 0V73m-128 91V105m0 0h58m-35 22h44"/><path class="demo-pad" d="M89 126h47m-43-4v8m39-8v8"/>`;
  if (kind === "chair-squat") {
    return `${start}${floor}<path class="demo-machine" d="M169 164v-42h37v42m-43 0h50"/><g class="demo-moving demo-chair-squat">${body}<path class="demo-active animate" d="M119 77h14m-12-3v12m10-12v12"/></g>${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "wall-pushup") {
    return `${start}${floor}<path class="demo-machine" d="M201 36v128"/><g class="demo-moving demo-wall-pushup"><circle class="demo-head" cx="87" cy="72" r="9"/><path class="demo-torso" d="m97 73 43 15-5 12-43-15z"/><path class="demo-pants" d="m134 97 20 24 20 2m-30-31 16-25 16-4"/><path class="demo-limb" d="m110 82 48 10 39-2m-48-2 34-21 25-2"/><path class="demo-active animate" d="M135 78h16m-8-8v16"/></g>${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "glute-bridge") {
    return `${start}${floor}<path class="demo-machine" d="M55 150h164"/><g class="demo-moving demo-glute-bridge"><circle class="demo-head" cx="74" cy="133" r="8"/><path class="demo-torso" d="M83 130h50l28-20 9 10-31 27H83z"/><path class="demo-pants" d="m160 119 27 21 15 3m-46-17 19 24 15 0"/><path class="demo-active animate" d="M112 130v-12m-12 12h24"/></g>${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "bench-press") {
    return `${start}${floor}<path class="demo-machine" d="M57 147h164"/><path class="demo-pad" d="M75 132h95"/><circle class="demo-head" cx="69" cy="119" r="8"/><path class="demo-torso" d="M79 116h65v16H79z"/><path class="demo-pants" d="M144 120h40l12 12h-52z"/><g class="demo-moving demo-bench-press"><path class="demo-limb" d="M103 118V85m29 33V85"/><circle class="demo-joint" cx="103" cy="118" r="4"/><circle class="demo-joint" cx="132" cy="118" r="4"/><path class="demo-active animate" d="M96 85h14m-7-7v14m22-7h14m-7-7v14"/></g>${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "kettlebell-deadlift") {
    return `${start}${floor}<g class="demo-moving demo-romanian-deadlift">${body}<path class="demo-active animate" d="M112 98q0-9 10-9t10 9v8h-20z"/><path class="demo-active animate" d="M117 89q5-7 10 0"/></g>${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "pulldown") {
    return `${start}${floor}${machineBase}<path class="demo-machine" d="M179 74V26h-65"/><circle class="demo-pulley" cx="114" cy="27" r="5"/>${body}
      <g class="demo-moving demo-pulldown"><path class="demo-machine-light" d="M114 31v5"/><path class="demo-active animate" d="M91 36h46"/><path class="demo-limb" d="m113 66-14-19-8-11m36 30 15-19 4-11"/><circle class="demo-joint" cx="99" cy="47" r="4"/><circle class="demo-joint" cx="145" cy="47" r="4"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "chest") {
    return `${start}${floor}<path class="demo-machine" d="M55 164h150M77 164v-63m0 63h64m-59-58h60"/><path class="demo-pad" d="M95 117h45m-3-7v30"/><circle class="demo-head" cx="123" cy="65" r="9"/>
      <path class="demo-torso" d="M114 77q10-6 19 0l7 31q-12 9-27 2z"/><path class="demo-pants" d="m115 109-8 23-12 3m36-25 12 20 17 1"/>
      <path class="demo-machine-light" d="M159 83h38"/>
      <g class="demo-moving demo-press"><path class="demo-limb" d="m132 83 18 4 18 1"/><circle class="demo-joint" cx="150" cy="87" r="4"/><path class="demo-active animate" d="M167 75v25m-8-18h16m-8 18h-8"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "leg") {
    return `${start}${floor}<path class="demo-machine" d="M50 164h165m-14 0-23-76m-56 76V121m0 0 44-28m-44 28-23-10"/><path class="demo-pad" d="M91 115l38-25m-40 29 5 7m37-33 5 7"/><circle class="demo-head" cx="73" cy="88" r="9"/>
      <path class="demo-torso" d="M80 96q8-7 15-1l28 22-8 10-28-13z"/><path class="demo-pants" d="m114 120 29-19 14-9m-45 29 18 12 17-8"/>
      <g class="demo-moving demo-leg-press"><path class="demo-active animate" d="M175 66v52m-9-46h18m-18 40h18"/><path class="demo-person" d="m122 121 32-27 17 1"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "row") {
    return `${start}${floor}${machineBase}<path class="demo-machine" d="M179 73v46m0-45h16"/><circle class="demo-head" cx="125" cy="62" r="9"/>
      <path class="demo-torso" d="M116 74q9-6 18 0l6 31q-13 8-29 0z"/><path class="demo-pants" d="m112 105-9 23-14 3m39-26 8 22 15 1"/>
      <g class="demo-moving demo-row"><path class="demo-limb" d="m132 82 22 9 14 8m-52-17-8 18-2 17"/><circle class="demo-joint" cx="154" cy="91" r="4"/><path class="demo-active animate" d="M169 99h13m-8-6 8 6-8 6"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "leg-curl") {
    return `${start}${floor}<path class="demo-machine" d="M47 164h163m-129 0v-43h62v43m0-39 24-22m-83 18h61"/><path class="demo-pad" d="M82 116h59m-56-5v10m52-10v10"/>
      <circle class="demo-head" cx="106" cy="59" r="9"/><path class="demo-torso" d="M98 71q9-6 18 0l12 34-28 9-12-29z"/><path class="demo-pants" d="m99 111 42 4 14 22m-55-27-9 28-8 2"/>
      <g class="demo-moving demo-leg-curl"><path class="demo-limb" d="m141 115 24 16"/><circle class="demo-joint" cx="141" cy="115" r="4"/><path class="demo-active animate" d="m160 128 9 8-5 5-9-8z"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "shoulder") {
    return `${start}${floor}<path class="demo-machine" d="M48 164h161m-126 0V93m0 71h76m-74-58h73m-65-5v43"/><path class="demo-pad" d="M94 111h47m-43-5v10m39-10v10"/>
      <circle class="demo-head" cx="119" cy="56" r="9"/><path class="demo-torso" d="M110 68q9-6 18 0l8 40-28 0-7-32z"/><path class="demo-pants" d="m108 107-8 26-10 3m32-29 9 25 12 3"/>
      <g class="demo-moving demo-shoulder"><path class="demo-limb" d="m111 78-13-8-1-21m28 29 14-8 1-21"/><path class="demo-active animate" d="M92 48h11v-8m19 8h11v-8"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "pressdown") {
    return `${start}${floor}<path class="demo-machine" d="M53 164h158m-25 0V44h-34m32-1a6 6 0 1 0 12 0"/><path class="demo-machine-light" d="M174 49v26"/>
      <circle class="demo-head" cx="117" cy="58" r="9"/><path class="demo-torso" d="M108 70q9-6 18 0l8 42-29 0-7-34z"/><path class="demo-pants" d="m106 111-8 25-10 2m31-27 9 24 12 2"/>
      <g class="demo-moving demo-pressdown"><path class="demo-limb" d="m111 78 24 13 25 1m-45-14 20 18 25-3"/><circle class="demo-joint" cx="135" cy="91" r="4"/><path class="demo-active animate" d="M159 93v22m-6-5 6 6 6-6"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "dumbbell-curl") {
    return `${start}${floor}<path class="demo-machine" d="M52 164h158"/><circle class="demo-head" cx="124" cy="49" r="9"/>
      <path class="demo-torso" d="M115 61q9-6 18 0l6 43q-14 8-29 0z"/><path class="demo-pants" d="m112 104-9 24-14 3m39-27 8 22 15 1"/>
      <g class="demo-moving demo-dumbbell-curl"><path class="demo-limb" d="m114 76 16 15 14 1"/><circle class="demo-joint" cx="130" cy="91" r="4"/><path class="demo-limb" d="m144 92v-10m-5 1h10m-10 7h10"/></g>
      <path class="demo-limb" d="m132 76 8 15 14 1"/><path class="demo-active animate" d="M151 87h9m-4-5v10"/>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "goblet-squat") {
    return `${start}${floor}<path class="demo-machine" d="M61 164h119m6 0v-35h32v35"/><circle class="demo-head" cx="123" cy="52" r="9"/>
      <g class="demo-moving demo-goblet"><path class="demo-torso" d="M114 64q9-6 18 0l6 39q-14 8-29 0z"/><path class="demo-pants" d="m111 102-5 27-16 5m48-32 10 25 16 2"/><circle class="demo-joint" cx="99" cy="90" r="4"/><circle class="demo-joint" cx="149" cy="90" r="4"/><path class="demo-active animate" d="M119 77h14m-12-3v12m10-12v12"/></g>
      <path class="demo-limb" d="m115 72-16 18m33-18 17 18"/>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "floor-press") {
    return `${start}${floor}<path class="demo-machine" d="M48 147h174"/><path class="demo-pad" d="M73 135h94"/>
      <circle class="demo-head" cx="70" cy="122" r="8"/><path class="demo-torso" d="M80 119h65v16H80z"/><path class="demo-pants" d="M145 123h40l12 10h-50z"/>
      <g class="demo-moving demo-floor-press"><path class="demo-limb" d="M101 120V89m29 31V89"/><circle class="demo-joint" cx="101" cy="120" r="4"/><circle class="demo-joint" cx="130" cy="120" r="4"/><path class="demo-active animate" d="M94 89h14m-7-7v14m22-7h14m-7-7v14"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "leg-extension") {
    return `${start}${floor}<path class="demo-machine" d="M48 164h162m-125 0v-44h74v44m-74-43h76"/><path class="demo-pad" d="M89 116h54m-51-5v10m48-10v10"/>
      <circle class="demo-head" cx="103" cy="61" r="9"/><path class="demo-torso" d="M95 73q9-6 18 0l17 35-27 8-16-30z"/><path class="demo-pants" d="m100 114 43 2"/>
      <g class="demo-moving demo-leg-extension"><path class="demo-limb" d="m143 116 25 24"/><circle class="demo-joint" cx="143" cy="116" r="4"/><path class="demo-active animate" d="m164 137 10 5-3 6-10-5z"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "pec-deck") {
    return `${start}${floor}<path class="demo-machine" d="M45 164h168m-18 0V83m-132 81V83m0 0h24m85 0h23"/><path class="demo-pad" d="M111 111h27m-23-5v10m19-10v10"/>
      <circle class="demo-head" cx="124" cy="53" r="9"/><path class="demo-torso" d="M115 65q9-6 18 0l7 43h-32z"/><path class="demo-pants" d="m108 108-8 27-9 2m34-29 9 27 10 2"/>
      <g class="demo-moving demo-pec-deck"><path class="demo-limb" d="m114 77-24 5-17 14m28-16-23 6-17 14m63-23 24 5 17 14m-28-16 23 6 17 14"/><circle class="demo-joint" cx="90" cy="82" r="4"/><circle class="demo-joint" cx="158" cy="82" r="4"/><path class="demo-active animate" d="M73 96h-9m9-7v18m102-11h9m-9-7v18"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "hip-abductor") {
    return `${start}${floor}<path class="demo-machine" d="M45 164h170m-135 0V94h93v70m-93-52h91"/><path class="demo-pad" d="M94 111h50m-46-5v10m42-10v10"/>
      <circle class="demo-head" cx="120" cy="56" r="9"/><path class="demo-torso" d="M111 68q9-6 18 0l7 40h-31z"/><path class="demo-pants" d="m106 108-12 25-8 2m43-27 12 25 8 2"/>
      <g class="demo-moving demo-hip-abductor"><path class="demo-limb" d="m112 105-18 25m27-25 18 25"/><circle class="demo-joint" cx="112" cy="105" r="4"/><circle class="demo-joint" cx="139" cy="105" r="4"/><path class="demo-active animate" d="M112 105v-12m27 0v-12"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "lateral-raise") {
    return `${start}${floor}<circle class="demo-head" cx="124" cy="48" r="9"/><path class="demo-torso" d="M115 60q9-6 18 0l6 45q-14 8-29 0z"/><path class="demo-pants" d="m112 105-9 23-14 3m39-26 8 22 15 1"/>
      <g class="demo-moving demo-lateral-left"><path class="demo-limb" d="m115 76-16 22-16 7"/><circle class="demo-joint" cx="99" cy="98" r="4"/><path class="demo-active animate" d="m80 105-8 0m4-4v8"/></g>
      <g class="demo-moving demo-lateral-right"><path class="demo-limb" d="m133 76 16 22 16 7"/><circle class="demo-joint" cx="149" cy="98" r="4"/><path class="demo-active animate" d="m166 105 8 0m-4-4v8"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "supported-row") {
    return `${start}${floor}<path class="demo-machine" d="M146 164v-43h55v43m-55-27h55"/><path class="demo-pad" d="M148 118h50"/>
      <circle class="demo-head" cx="95" cy="59" r="9"/><path class="demo-torso" d="M101 71q9-6 18 0l31 32-19 18-34-30z"/><path class="demo-pants" d="m130 118-10 23-14 2m28-23 21 20 17 0"/>
      <path class="demo-limb" d="m108 79-19 25-8 17"/><g class="demo-moving demo-supported-row"><path class="demo-limb" d="m134 92 14 21 2 25"/><circle class="demo-joint" cx="148" cy="113" r="4"/><path class="demo-active animate" d="M145 137h14m-7-6v14"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "romanian-deadlift") {
    return `${start}${floor}<path class="demo-pants" d="m113 104-9 28-14 3m41-31 10 26 15 2"/>
      <g class="demo-moving demo-romanian-deadlift"><circle class="demo-head" cx="123" cy="47" r="9"/><path class="demo-torso" d="M114 59q9-6 18 0l6 45q-14 8-29 0z"/><path class="demo-limb" d="m116 75-8 25m22-25 7 25"/><path class="demo-active animate" d="M105 99v12m-5-7h10m20-5v12m-5-7h10"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "bird-dog") {
    return `${start}${floor}<path class="demo-machine" d="M53 151h158"/>
      <circle class="demo-head" cx="89" cy="106" r="8"/><path class="demo-torso" d="M98 103h60v13H98z"/><path class="demo-pants" d="m112 116-10 27m44-27 10 27"/>
      <g class="demo-moving demo-bird-dog"><path class="demo-limb" d="m107 108-17 19-17 0m55-21 25-16 27 0"/><circle class="demo-joint" cx="90" cy="127" r="4"/><circle class="demo-joint" cx="155" cy="87" r="4"/><path class="demo-active animate" d="M155 90h24m-7-7 7 7-7 7"/></g>
      <path class="demo-limb" d="m101 110-18 17m60-17 18 17"/>${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "calf-raise") {
    return `${start}${floor}<path class="demo-machine" d="M177 61v102m-8 0h16"/>
      <g class="demo-moving demo-calf-raise"><circle class="demo-head" cx="122" cy="46" r="9"/><path class="demo-torso" d="M113 58q9-6 18 0l6 43-29 0-5-34z"/><path class="demo-pants" d="m108 101-3 40m30-40 5 40"/><circle class="demo-joint" cx="108" cy="141" r="4"/><circle class="demo-joint" cx="138" cy="141" r="4"/><path class="demo-active animate" d="M108 141v-12m30 0v-12"/><path class="demo-limb" d="m111 72-20 24m29-24 21 20m-37-22-12 5m49 17 20-29"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "dead-bug") {
    return `${start}${floor}<path class="demo-machine" d="M47 148h168"/>
      <g class="demo-moving demo-dead-bug"><circle class="demo-head" cx="72" cy="132" r="8"/><path class="demo-torso" d="M82 126h55v14H82z"/><circle class="demo-joint" cx="93" cy="126" r="4"/><circle class="demo-joint" cx="114" cy="126" r="4"/><path class="demo-active animate" d="M93 98v-28m0 28-13-5m29-34 8-29 13-7m-28 47 20 16 24 0m-20-16 19-15 17-1"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "wall-hinge") {
    return `${start}${floor}<path class="demo-machine" d="M191 39v124"/>
      <g class="demo-moving demo-wall-hinge"><circle class="demo-head" cx="124" cy="47" r="9"/><path class="demo-torso" d="M115 59q9-6 18 0l6 43q-14 8-29 0z"/><path class="demo-pants" d="m112 102-8 34-15 4m41-38 10 34 15 4"/><circle class="demo-joint" cx="116" cy="103" r="4"/><circle class="demo-joint" cx="137" cy="103" r="4"/><path class="demo-active animate" d="M116 103v-25m21 0v-25"/><path class="demo-limb" d="m116 74-8 29m21-29 8 29"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "boxer-step") {
    return `${start}${floor}<g class="demo-moving demo-boxer-step"><circle class="demo-head" cx="124" cy="47" r="9"/><path class="demo-torso" d="M115 59q9-6 18 0l6 42q-14 8-29 0z"/><path class="demo-pants" d="m112 101-11 30-10 3m40-33 10 23 14 2"/><circle class="demo-joint" cx="102" cy="131" r="4"/><circle class="demo-joint" cx="146" cy="124" r="4"/><path class="demo-active animate" d="M102 131v-12m44 0v-12"/><path class="demo-limb" d="m115 72-13 12 7 11m23-23 13 12-7 11"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "boxer-jab") {
    return `${start}${floor}<circle class="demo-head" cx="124" cy="47" r="9"/><path class="demo-torso" d="M115 59q9-6 18 0l6 42q-14 8-29 0z"/><path class="demo-pants" d="m112 101-11 30-10 3m40-33 10 23 14 2"/>
      <path class="demo-limb" d="m115 72-13 12 7 11"/><g class="demo-moving demo-boxer-jab"><path class="demo-limb" d="m133 72 14 12 22 0"/><circle class="demo-joint" cx="147" cy="84" r="4"/><path class="demo-active animate" d="M169 78h12m-6-6v12"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  if (kind === "boxer-combo") {
    return `${start}${floor}<circle class="demo-head" cx="124" cy="47" r="9"/><path class="demo-torso" d="M115 59q9-6 18 0l6 42q-14 8-29 0z"/><path class="demo-pants" d="m112 101-11 30-10 3m40-33 10 23 14 2"/>
      <g class="demo-moving demo-boxer-jab"><path class="demo-limb" d="m115 72-13 12 7 11"/><circle class="demo-joint" cx="102" cy="84" r="4"/><path class="demo-active animate" d="M107 92h10"/></g>
      <g class="demo-moving demo-boxer-cross"><path class="demo-limb" d="m133 72 14 12 22 0"/><circle class="demo-joint" cx="147" cy="84" r="4"/><path class="demo-active animate" d="M169 78h12"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }
  return `${start}${floor}${machineBase}<circle class="demo-head" cx="124" cy="61" r="9"/>
    <path class="demo-torso" d="M115 73q9-6 18 0l6 32q-14 8-29 0z"/><path class="demo-pants" d="m112 105-9 23-14 3m39-26 8 22 15 1"/>
    <path class="demo-limb" d="m132 82 8 13"/><circle class="demo-joint" cx="140" cy="95" r="4"/>
    <g class="demo-moving demo-curl"><path class="demo-limb" d="m140 95 18 19"/><path class="demo-active animate" d="M153 109h14m-7-7v14"/></g>
    ${renderDemoGuide(labels[0], labels[2])}</svg>`;
}
