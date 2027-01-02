export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const DAY_SHORT = ["M", "T", "W", "T", "F", "S", "S"];
export const CALENDAR_DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const PREFERENCE_GOALS = {
  feel: "Feel more energetic",
  strength: "Build everyday strength",
  confidence: "Feel more confident exercising",
  routine: "Create a routine for myself",
  custom: "My own personal goal"
};
export const HEALTH_CONSIDERATIONS = [
  { id: "heart", label: "Heart or circulation condition" },
  { id: "blood-pressure", label: "High blood pressure" },
  { id: "diabetes", label: "Diabetes" },
  { id: "breathing", label: "Asthma or breathing condition" },
  { id: "joint", label: "Joint, bone, or ongoing pain concern" },
  { id: "other", label: "Another health concern" },
  { id: "none", label: "None of these apply" }
];
/* Two-level muscle taxonomy: body part (filter tier 1) and the muscle
   subsets inside it (filter tier 2). Subset ids are lowercase slugs used
   directly as exercise.muscleGroup values. */
export const MUSCLE_GROUPS = {
  Chest: ["chest"],
  Back: ["lats", "upper-back"],
  Shoulders: ["shoulders"],
  Arms: ["biceps", "triceps"],
  "Legs & glutes": ["quads", "hamstrings", "calves", "glutes"],
  Core: ["abs"],
  "Full body": ["full-body"],
};

export const MAIN_MUSCLE_GROUPS = Object.keys(MUSCLE_GROUPS);

export const MUSCLE_GROUP_LABELS = {
  chest: "Chest",
  lats: "Lats",
  "upper-back": "Upper back",
  shoulders: "Shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  quads: "Quadriceps",
  hamstrings: "Hamstrings",
  calves: "Calves",
  glutes: "Glutes",
  abs: "Abs",
  "full-body": "Full body",
};

export function muscleGroupLabel(group) {
  return MUSCLE_GROUP_LABELS[group] || group;
}

/* Matches both filter tiers: a body-part key matches any of its subsets,
   a subset id matches exactly, and "all" matches everything. */
export function muscleGroupBelongsTo(group, filter) {
  if (!filter || filter === "all") return true;
  const subsets = MUSCLE_GROUPS[filter];
  if (subsets) return subsets.includes(group);
  return group === filter;
}

/* Exercise catalog entry. Fields are optional because different catalog
   tiers (gym, home, bodyweight, boxercise) populate different subsets, and
   LIBRARY_CATALOG derives ids and planning metadata from the base entries. */
export interface ExerciseVariation {
  option: string;
  targets: string[];
  note?: string;
}

export interface Exercise {
  id?: string;
  name?: string;
  muscleGroup?: string;
  category?: string;
  machine?: string;
  load?: string;
  weightKg?: number;
  setCount?: number;
  repLabel?: string;
  rest?: string;
  demo?: string;
  cues?: string[];
  breath?: string;
  warning?: boolean;
  isCore?: boolean;
  planStyle?: string;
  requiredLocation?: string;
  includedInHomeStrength?: boolean;
  variations?: ExerciseVariation[];
}

export const EXERCISES: Exercise[] = [
  { name: "Lat pulldown", muscleGroup: "lats", category: "Machines", load: "11 kg", weightKg: 11, machine: "Strength", setCount: 3, repLabel: "10", cues: ["Set the thigh pad snugly; sit tall with feet flat.", "Take a comfortable overhand grip just wider than shoulder-width.", "Pull the bar toward your upper chest, elbows pointing down; don't lean back.", "Return the bar slowly until your arms are comfortably long."], breath: "Breathe out as you pull; breathe in as the bar returns. Keep the movement smooth — about 2 seconds each way.", variations: [{ option: "Wider overhand grip", targets: ["lats", "upper-back"] }, { option: "Shoulder-width underhand grip", targets: ["lats", "biceps"], note: "keeps the pull friendly on the shoulders" }], demo: "pulldown" },
  { name: "Chest press", muscleGroup: "chest", category: "Machines", load: "9 kg + half-step add-on", weightKg: 9, machine: "Strength", setCount: 3, repLabel: "10", cues: ["Adjust the seat so the handles are around mid-chest height.", "Keep your back against the pad, feet flat and wrists straight.", "Press the handles forward without locking your elbows.", "Let the handles return slowly; keep a soft bend in your elbows."], breath: "Breathe out as you press; breathe in on the slow return. Keep shoulders relaxed.", variations: [{ option: "Neutral grip (palms facing each other)", targets: ["chest"], note: "often easier on the shoulders" }, { option: "Standard overhand grip", targets: ["chest", "triceps"] }], demo: "chest" },
  { name: "Leg press", muscleGroup: "quads", category: "Machines", load: "3rd weight down — confirm with an instructor", machine: "Strength", warning: true, setCount: 3, repLabel: "10", cues: ["Ask a gym instructor to confirm the starting load and seat position.", "Place feet about hip-width apart on the platform; knees track in line with toes.", "Lower only as far as comfortable while keeping your lower back supported.", "Press through your feet without locking your knees at the top."], breath: "Breathe in as you lower; breathe out as you press. Rest 60–90 seconds between sets.", variations: [{ option: "Feet mid-platform, hip-width", targets: ["quads"] }, { option: "Feet higher and wider on the platform", targets: ["glutes", "hamstrings"], note: "ask an instructor to confirm placement" }], demo: "leg" },
  { name: "Seated row", muscleGroup: "upper-back", category: "Machines", load: "9 kg · seat/pad setting 4 (confirm on machine)", weightKg: 9, machine: "Strength", warning: true, setCount: 3, repLabel: "10", cues: ["Confirm the seat and pad setting on the machine — setting 4 may be the seat/pad pin, not the weight.", "Sit tall with feet supported; start with arms long and shoulders relaxed.", "Pull the handles toward your torso, guiding elbows back without shrugging.", "Return slowly; avoid rounding your back or rocking your body."], breath: "Breathe out as you pull; breathe in on the controlled return.", variations: [{ option: "Wide overhand grip", targets: ["upper-back"] }, { option: "Close underhand grip", targets: ["lats", "biceps"] }], demo: "row" },
  { name: "Bicep curl", muscleGroup: "biceps", category: "Machines", load: "9 kg + half-step add-on", weightKg: 9, machine: "Strength", setCount: 3, repLabel: "10", cues: ["Adjust the seat/pad so you can rest your upper arms comfortably.", "Sit upright with your back supported and grip the handles gently.", "Curl the handles toward your shoulders while keeping upper arms still.", "Lower slowly until your arms are almost straight, not locked."], breath: "Breathe out as you curl; breathe in as you lower. Keep your shoulders easy.", variations: [{ option: "Underhand grip (palms up)", targets: ["biceps"] }, { option: "Neutral grip (palms facing each other)", targets: ["biceps"], note: "gentler on the wrists" }], demo: "curl" }
];
export const LIBRARY_EXERCISES: Exercise[] = [
  { id: "seated-leg-curl", name: "Seated leg curl", muscleGroup: "hamstrings", category: "Machines", machine: "Pin-loaded machine", load: "Start with a light, comfortable setting", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "leg-curl", cues: ["Adjust the seat and shin pad with an instructor; the pad should sit comfortably just above your ankles.", "Sit with your back against the support and knees aligned with the machine pivot.", "Curl your heels down and back smoothly without lifting your hips.", "Return slowly; use only a pain-free range and a light setting."] , breath: "Breathe out as you curl; breathe in on the slow return." },
  { id: "shoulder-press", name: "Seated shoulder press", muscleGroup: "shoulders", category: "Machines", machine: "Pin-loaded machine", load: "Start with a light, comfortable setting", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "shoulder", cues: ["Adjust the seat so handles begin around shoulder height; ask an instructor to show the adjustment.", "Keep your back supported, feet planted and wrists straight.", "Press up in a comfortable range without shrugging or locking your elbows.", "Lower the handles slowly back to the start position."] , breath: "Breathe out as you press; breathe in as you lower." },
  { id: "cable-pressdown", name: "Cable triceps pressdown", muscleGroup: "triceps", category: "Machines", machine: "Cable station", load: "Use the lightest comfortable setting", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "pressdown", cues: ["Ask an instructor to set the pulley and attach a suitable handle.", "Stand comfortably with elbows close to your sides and shoulders relaxed.", "Press the handle down without leaning your body weight into it.", "Let your hands return slowly while keeping elbows comfortably near your sides."] , breath: "Breathe out as you press down; breathe in on the return." },
  { id: "dumbbell-curl", name: "Standing dumbbell curl", muscleGroup: "biceps", category: "Free weights", machine: "Dumbbells", load: "Choose a very light pair you can control", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "dumbbell-curl", cues: ["Choose light dumbbells and ask for help if unsure how to pick them up safely.", "Stand with feet comfortable, shoulders relaxed and elbows near your sides.", "Curl the weights toward your shoulders without swinging or leaning back.", "Lower slowly until your arms are comfortably long; don't lock your elbows."] ,   breath: "Breathe out as you curl; breathe in as you lower.", variations: [{ option: "Underhand grip (palms up)", targets: ["biceps"] }, { option: "Neutral grip (palms facing each other)", targets: ["biceps"], note: "a wrist-friendly hold" }] },
  { id: "goblet-squat", name: "Goblet squat to a bench", muscleGroup: "glutes", category: "Free weights", machine: "Dumbbell or kettlebell · stable bench", load: "Begin with body weight; add a light weight only if ready", setCount: 2, repLabel: "8", rest: "60–90 sec between sets", demo: "goblet-squat", warning: true, cues: ["Set a stable bench or sturdy chair behind you; learn the movement with body weight first.", "If adding a dumbbell or kettlebell, hold it close to your chest and ask a qualified trainer to check your setup.", "Sit your hips back toward the bench, keeping feet planted and knees tracking with toes.", "Touch or approach the seat gently, then stand smoothly without locking your knees."] , breath: "Breathe in as you sit toward the bench; breathe out as you stand.", variations: [{ option: "Hold the weight at your chest", targets: ["glutes", "quads"] }, { option: "Wider stance with toes slightly out", targets: ["glutes", "hamstrings"], note: "keep the bench behind you for safety" }] },
  { id: "dumbbell-floor-press", name: "Dumbbell floor press", muscleGroup: "chest", category: "Free weights", machine: "Dumbbells · floor mat", load: "Choose very light dumbbells; ask for setup help", setCount: 2, repLabel: "8", rest: "60–90 sec between sets", demo: "floor-press", warning: true, cues: ["Ask an instructor to demonstrate how to safely get into and out of position with dumbbells.", "Lie on a mat with knees bent and feet planted; begin with the weights beside your chest.", "Press up smoothly without banging the weights together or locking your elbows.", "Lower slowly until your upper arms lightly meet the floor; stop if your shoulders feel pinched."] , breath: "Breathe out as you press; breathe in on the slow lower." },
  { id: "leg-extension", name: "Leg extension", muscleGroup: "quads", category: "Machines", machine: "Pin-loaded machine", load: "Start with a light, comfortable setting", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "leg-extension", cues: ["Ask an instructor to align the seat and shin pad with your knee and lower leg.", "Sit with your back supported and knees lined up with the machine pivot.", "Straighten your knees through a comfortable range without snapping or locking them.", "Lower the pad slowly; stop if you feel knee pain."] , breath: "Breathe out as you straighten your legs; breathe in as you lower." },
  { id: "pec-deck", name: "Pec deck chest fly", muscleGroup: "chest", category: "Machines", machine: "Pec deck machine", load: "Start with a light, comfortable setting", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "pec-deck", cues: ["Ask an instructor to set the seat and handles so your elbows are around chest height.", "Sit with your back supported and keep a soft bend in your elbows.", "Bring the handles together smoothly without forcing your shoulders forward.", "Return slowly until you feel a gentle stretch; don't push into shoulder discomfort."] , breath: "Breathe out as the handles come together; breathe in on the slow return." },
  { id: "hip-abductor", name: "Hip abductor machine", muscleGroup: "glutes", category: "Machines", machine: "Pin-loaded machine", load: "Start with a light, comfortable setting", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "hip-abductor", cues: ["Ask an instructor to show you the seat and pad adjustment.", "Sit back with feet supported and pads resting comfortably on the outside of your thighs.", "Move your knees outward in a small, comfortable range without rocking your body.", "Return slowly; stop if you feel pinching or pain in your hips."] , breath: "Breathe out as your knees move apart; breathe in as they return." },
  { id: "dumbbell-lateral-raise", name: "Dumbbell lateral raise", muscleGroup: "shoulders", category: "Free weights", machine: "Dumbbells", load: "Choose very light dumbbells you can control", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "lateral-raise", cues: ["Choose very light dumbbells; ask an instructor to show a comfortable starting position.", "Stand with feet steady, shoulders relaxed and elbows softly bent.", "Raise your arms out to the sides only as high as feels comfortable, usually below shoulder height.", "Lower slowly without swinging, shrugging or leaning."] , breath: "Breathe out as your arms rise; breathe in as they lower." },
  { id: "supported-dumbbell-row", name: "Bench-supported dumbbell row", muscleGroup: "upper-back", category: "Free weights", machine: "Dumbbell · flat bench", load: "Choose a light dumbbell; ask for setup help", setCount: 2, repLabel: "8 each side", rest: "45–60 sec between sets", demo: "supported-row", cues: ["Use a stable bench and ask an instructor to demonstrate a secure hand-and-knee position.", "Support one hand on the bench, keep your back long, and hold a light dumbbell in the other hand.", "Pull the weight toward your hip with your elbow close to your side; avoid twisting your torso.", "Lower slowly, then switch sides. Stop if your back or shoulder hurts."] , breath: "Breathe out as you row; breathe in as you lower." },
  { id: "dumbbell-romanian-deadlift", name: "Dumbbell Romanian deadlift", muscleGroup: "hamstrings", category: "Free weights", machine: "Dumbbells", load: "Practice the hip hinge without weights first", setCount: 2, repLabel: "8", rest: "60–90 sec between sets", demo: "romanian-deadlift", warning: true, cues: ["Ask an instructor to teach the hip hinge; practice without weights before adding a light pair.", "Stand tall with dumbbells close to your thighs, knees softly bent and back neutral.", "Push your hips back and let the weights slide close to your legs; stop at a comfortable stretch.", "Stand by bringing your hips forward. Don't round your back or lower farther than comfortable."] , breath: "Breathe in as your hips move back; breathe out as you stand." },
  { id: "dumbbell-bench-press", name: "Dumbbell bench press", muscleGroup: "chest", category: "Free weights", machine: "Light dumbbells · stable bench", load: "Start with very light dumbbells you can control", setCount: 2, repLabel: "8", rest: "60–90 sec between sets", demo: "bench-press", warning: true, cues: ["Use a stable, flat bench and ask a trainer to show you how to get into and out of position safely.", "Keep feet planted, wrists straight, and shoulder blades comfortably supported.", "Lower the dumbbells only as far as your shoulders feel comfortable; keep elbows softly bent.", "Press up smoothly without banging the weights together or locking your elbows."] , breath: "Breathe in as you lower; breathe out as you press.", variations: [{ option: "Standard overhand grip", targets: ["chest"] }, { option: "Slight neutral grip (palms angled inward)", targets: ["chest", "triceps"], note: "keep elbows comfortable; never force a position" }] },
  { id: "kettlebell-deadlift", name: "Kettlebell deadlift", muscleGroup: "hamstrings", category: "Free weights", machine: "Light kettlebell", load: "Practice the hip hinge without weight first", setCount: 2, repLabel: "8", rest: "60–90 sec between sets", demo: "kettlebell-deadlift", warning: true, cues: ["Ask a qualified trainer to demonstrate the hip hinge and safe way to pick up and set down a kettlebell.", "Place a light kettlebell between your feet; stand comfortably with knees softly bent and back neutral.", "Push your hips back, hold the handle securely, and stand smoothly with the weight close to you.", "Return it slowly to the floor. Use a comfortable range; don't round your back or lock your knees."] , breath: "Breathe in before you hinge; breathe out as you stand." },
  { id: "assisted-pullup", name: "Assisted pull-up", muscleGroup: "lats", category: "Machines", machine: "Assisted pull-up machine", load: "Start with the lightest comfortable assistance", setCount: 2, repLabel: "6", rest: "60–90 sec between sets", demo: "assisted-pullup", warning: true, cues: ["Ask an instructor to set the assistance and show you how to get on and off safely.", "Grip the handles with palms facing away, hands about shoulder-width apart.", "Pull your chin toward the bar with shoulders down and away from your ears.", "Lower yourself slowly with control; do not drop or swing."] , breath: "Breathe out as you pull up; breathe in as you lower." },
  { id: "triceps-extension-machine", name: "Triceps extension machine", muscleGroup: "triceps", category: "Machines", machine: "Pin-loaded machine", load: "Start with a light, comfortable setting", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "triceps-extension", cues: ["Ask an instructor to adjust the seat so your elbows rest comfortably on the pad.", "Keep your upper arms supported and your back against the seat.", "Press the handles down smoothly without locking your elbows.", "Return slowly until you feel a gentle stretch in your triceps."] , breath: "Breathe out as you press down; breathe in on the return." },
  { id: "ab-crunch-machine", name: "Ab crunch machine", muscleGroup: "abs", category: "Machines", machine: "Pin-loaded machine", load: "Start with a light, comfortable setting", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "ab-crunch", warning: true, cues: ["Ask an instructor to set the seat and pad height so the pads rest on your upper chest/shoulders.", "Keep your feet flat and your lower back against the support.", "Curl your upper body forward in a small, comfortable range; do not pull with your neck.", "Return slowly without letting the weight stack slam down."] , breath: "Breathe out as you crunch; breathe in as you return." },
  { id: "hip-thrust-machine", name: "Hip thrust machine", muscleGroup: "glutes", category: "Machines", machine: "Hip thrust machine", load: "Start with body weight; add light load only if ready", setCount: 2, repLabel: "8", rest: "60–90 sec between sets", demo: "hip-thrust", warning: true, cues: ["Ask an instructor to show the pad position and how to load the machine safely.", "Position the pad across your hips and keep your upper back supported.", "Push your hips upward until your body forms a comfortable line; do not overarch your back.", "Lower slowly with control."] , breath: "Breathe out as you lift your hips; breathe in as you lower." },
  { id: "dumbbell-shoulder-press", name: "Dumbbell shoulder press", muscleGroup: "shoulders", category: "Free weights", machine: "Light dumbbells · stable bench", load: "Choose very light dumbbells you can control", setCount: 2, repLabel: "8", rest: "60–90 sec between sets", demo: "dumbbell-shoulder-press", warning: true, cues: ["Sit on a stable bench with back support; ask for setup help if needed.", "Hold dumbbells at shoulder height with palms facing forward and wrists straight.", "Press upward smoothly without shrugging or locking your elbows.", "Lower slowly until the weights are around shoulder level again."] , breath: "Breathe out as you press up; breathe in as you lower.", variations: [{ option: "Palms facing forward", targets: ["shoulders"] }, { option: "Neutral grip (palms facing each other)", targets: ["shoulders"], note: "often easier on the shoulders" }] },
  { id: "dumbbell-hammer-curl", name: "Dumbbell hammer curl", muscleGroup: "biceps", category: "Free weights", machine: "Light dumbbells", load: "Choose very light dumbbells you can control", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "dumbbell-hammer-curl", cues: ["Stand with feet steady, shoulders relaxed and elbows close to your sides.", "Hold dumbbells with palms facing each other (neutral grip).", "Curl the weights toward your shoulders without swinging or leaning back.", "Lower slowly until your arms are comfortably long; don't lock your elbows."] ,   breath: "Breathe out as you curl; breathe in as you lower.", variations: [{ option: "Neutral grip (palms facing each other)", targets: ["biceps"], note: "also works the forearms gently" }] },
  { id: "dumbbell-triceps-extension", name: "Dumbbell overhead triceps extension", muscleGroup: "triceps", category: "Free weights", machine: "Light dumbbell", load: "Choose one very light dumbbell you can control", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "dumbbell-triceps-extension", warning: true, cues: ["Sit or stand comfortably with your back supported and core gently engaged.", "Hold one dumbbell with both hands and lift it overhead, arms long but elbows soft.", "Lower the weight behind your head only as far as your shoulders feel comfortable.", "Press back up smoothly without locking your elbows or arching your back."] , breath: "Breathe in as you lower; breathe out as you press up." },
  { id: "dumbbell-lunge", name: "Dumbbell walking lunge", muscleGroup: "quads", category: "Free weights", machine: "Light dumbbells · clear floor space", load: "Start with body weight; add light dumbbells only if steady", setCount: 2, repLabel: "8 each leg", rest: "60–90 sec between sets", demo: "dumbbell-lunge", warning: true, cues: ["Practice the lunge without weights first; hold a stable surface for balance if needed.", "Step forward far enough that both knees bend comfortably, back knee lowering toward the floor.", "Keep your front knee tracking with your toes and your torso upright.", "Push back to standing and alternate legs; stop if your knees or hips hurt."] , breath: "Breathe in as you step down; breathe out as you return to standing." },
  { id: "dumbbell-upright-row", name: "Dumbbell upright row", muscleGroup: "shoulders", category: "Free weights", machine: "Light dumbbells", load: "Choose very light dumbbells you can control", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "dumbbell-upright-row", cues: ["Stand with feet steady and dumbbells in front of your thighs, palms facing your body.", "Lift the dumbbells toward your chest, leading with your elbows and keeping them higher than your wrists.", "Only lift to about chest height; do not pull higher if your shoulders pinch.", "Lower slowly with control."] , breath: "Breathe out as you lift; breathe in as you lower." },
  { id: "plank", name: "Plank", muscleGroup: "abs", category: "Bodyweight", machine: "Clear floor space or mat", load: "Body weight", setCount: 2, repLabel: "15–20 sec hold", rest: "45–60 sec between sets", demo: "plank", cues: ["Start on your forearms and knees on a mat, elbows under shoulders.", "Step your feet back so your body forms a straight line from head to heels.", "Keep your hips level — do not let them sag or lift too high.", "Hold only as long as you can keep good form; rest if your back aches."] , breath: "Breathe steadily through your nose; do not hold your breath." },
];
export const HOME_CORE_EXERCISES: Exercise[] = [
  { name: "Sit-to-stand from a sturdy chair", muscleGroup: "quads", category: "Bodyweight", machine: "Stable chair", load: "Body weight", setCount: 2, repLabel: "8", rest: "60–90 sec between sets", demo: "chair-squat", cues: ["Choose a stable chair that will not slide; keep it against a wall if needed.", "Sit near the front with feet planted about hip-width apart.", "Lean forward slightly from your hips and stand smoothly; use your hands for support if needed.", "Reach your hips back to sit slowly. Keep knees tracking with toes and stop if painful."] , breath: "Breathe out as you stand; breathe in as you sit." },
  { name: "Wall push-up", muscleGroup: "chest", category: "Bodyweight", machine: "Clear wall space", load: "Body weight", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "wall-pushup", cues: ["Stand facing a clear wall, feet steady and hands on the wall around chest height.", "Keep your body in a comfortable straight line and elbows angled gently down.", "Bend your elbows to bring your chest toward the wall; stop before your shoulders feel strained.", "Push away smoothly without locking your elbows or shrugging your shoulders."] , breath: "Breathe in as you move toward the wall; breathe out as you push away." },
  { name: "Glute bridge", muscleGroup: "glutes", category: "Bodyweight", machine: "Clear floor space or mat", load: "Body weight", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "glute-bridge", cues: ["Lie on a mat with knees bent, feet flat and arms relaxed by your sides.", "Keep your head and shoulders resting comfortably on the floor.", "Gently lift your hips only as high as comfortable; avoid arching your lower back.", "Lower slowly. Keep knees pointing in the same direction as your toes."] , breath: "Breathe out as you lift; breathe in as you lower.", variations: [{ option: "Feet flat, close to your hips", targets: ["glutes"] }, { option: "Feet a little farther forward", targets: ["glutes", "hamstrings"] }] }
];
export const BODYWEIGHT_CORE_EXERCISES: Exercise[] = [
  ...HOME_CORE_EXERCISES,
  { name: "Bird dog", muscleGroup: "abs", category: "Bodyweight", machine: "Clear floor space or mat", load: "Body weight", setCount: 2, repLabel: "8 each side", rest: "45–60 sec between sets", demo: "bird-dog", cues: ["Start on hands and knees on a comfortable surface; keep your hands under shoulders and knees under hips.", "Brace gently and reach one arm forward and the opposite leg back only as far as you can stay steady.", "Keep hips level and your back comfortable; do not lift the leg high or twist.", "Return slowly and alternate sides. Skip it if kneeling is uncomfortable."], breath: "Breathe out as you reach; breathe in as you return." },
  { name: "Supported calf raise", muscleGroup: "calves", category: "Bodyweight", machine: "Stable chair or counter for balance", load: "Body weight", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "calf-raise", cues: ["Stand behind a stable chair or counter and rest your fingertips on it for balance.", "Keep feet about hip-width apart and rise onto your toes only as high as comfortable.", "Pause briefly without leaning forward or locking your knees.", "Lower your heels slowly. Stop if your ankles or calves hurt."], breath: "Breathe out as you rise; breathe in as you lower." }
];
export const BODYWEIGHT_LIBRARY_EXERCISES: Exercise[] = [
  { id: "dead-bug", name: "Dead bug", muscleGroup: "abs", category: "Bodyweight", machine: "Clear floor space or mat", load: "Body weight", setCount: 2, repLabel: "8 each side", rest: "45–60 sec between sets", demo: "dead-bug", cues: ["Lie on your back with knees bent and feet supported; keep your lower back comfortable.", "Move one heel away at a time, keeping the movement small and your trunk steady.", "Return to the start, then alternate sides; do not force your back flat.", "Make the movement smaller or stop if your back feels uncomfortable."], breath: "Breathe out as the leg moves away; breathe in as it returns." },
  { id: "wall-hinge", name: "Wall-supported hip hinge", muscleGroup: "hamstrings", category: "Bodyweight", machine: "Clear floor space and wall", load: "Body weight", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "wall-hinge", cues: ["Stand with your back toward a wall, feet a short comfortable distance away.", "Keep knees soft and push your hips back to gently touch the wall.", "Keep your back long and stop if you feel strain; this is a small practice movement.", "Stand tall by bringing your hips forward without locking your knees."], breath: "Breathe in as your hips move back; breathe out as you stand." }
];
export const BOXERCISE_CORE_EXERCISES: Exercise[] = [
  { name: "Boxer stance & step", muscleGroup: "full-body", category: "Boxercise", machine: "Clear, non-slip floor space", load: "No equipment · non-contact", setCount: 2, repLabel: "8 steps each way", rest: "45–60 sec between sets", demo: "boxer-step", cues: ["Stand comfortably with feet apart and knees soft; keep your hands relaxed near chest height.", "Take a small step forward and back, then side to side; return to a steady stance each time.", "Keep both feet close to the floor. No bouncing, jumping, or fast pivots are needed.", "Stay in clear space and keep the pace easy enough to talk."], breath: "Breathe naturally and keep the steps relaxed." },
  { name: "Alternating straight punches", muscleGroup: "shoulders", category: "Boxercise", machine: "Clear, non-slip floor space", load: "No equipment · punch into open air only", setCount: 2, repLabel: "8 each arm", rest: "45–60 sec between sets", demo: "boxer-jab", cues: ["Keep feet steady, shoulders relaxed, and wrists straight.", "Reach one fist gently forward at chest height, then bring it back under control before switching arms.", "Stop each punch before your elbow straightens fully. Use no weights, bag, or contact.", "Keep your torso mostly facing forward; use only a small, comfortable turn."], breath: "Breathe out gently as you reach; breathe in as your hand returns." },
  { name: "Jab–cross combination", muscleGroup: "shoulders", category: "Boxercise", machine: "Clear, non-slip floor space", load: "No equipment · non-contact", setCount: 2, repLabel: "6 combos", rest: "45–60 sec between sets", demo: "boxer-combo", cues: ["Start with a relaxed stance and hands near chest height.", "Reach one hand forward gently, return it, then reach the other; reset your stance after each pair.", "Keep wrists straight, elbows soft, and punches light. Do not lock your elbows or strike anything.", "Avoid twisting your knees; keep feet planted or use only a tiny, comfortable pivot."], breath: "Breathe out lightly with each reach; breathe in as you reset." },
  { name: "Low-impact side step & guard", muscleGroup: "full-body", category: "Boxercise", machine: "Clear, non-slip floor space", load: "No equipment · keep both feet low", setCount: 2, repLabel: "8 each side", rest: "45–60 sec between sets", demo: "boxer-step", cues: ["Begin in a comfortable stance with hands relaxed near chest height.", "Step a short distance to one side, bring the other foot in, then return to center.", "Repeat in the other direction without crossing your feet or rushing.", "Keep the floor clear and stay balanced; no jumping, contact, or fast turns."], breath: "Breathe naturally and move at an easy pace." }
];
export const BOXERCISE_LIBRARY_EXERCISES: Exercise[] = [
  { id: "boxer-step-reset", name: "Boxer step & reset", muscleGroup: "full-body", category: "Boxercise", machine: "Clear, non-slip floor space", load: "No equipment · non-contact", setCount: 2, repLabel: "8 each side", rest: "45–60 sec between sets", demo: "boxer-step", cues: ["Stand comfortably with hands relaxed near chest height.", "Take one small step diagonally, then return to your original stance.", "Keep your feet low and knees soft; move slowly enough to stay balanced.", "No jumping, bag work, sparring, or quick pivots."], breath: "Breathe naturally and reset between steps." }
];
export const ALL_LIBRARY_EXERCISES: Exercise[] = [...LIBRARY_EXERCISES, ...BODYWEIGHT_LIBRARY_EXERCISES, ...BOXERCISE_LIBRARY_EXERCISES];
export const LIBRARY_CATALOG: Exercise[] = [
  ...EXERCISES.map((exercise, index) => ({ ...exercise, id: `gym-core-${index + 1}`, category: "Machines", machine: "Gym strength machine", setCount: 3, repLabel: "10", isCore: true, planStyle: "strength", requiredLocation: "gym" })),
  ...BODYWEIGHT_CORE_EXERCISES.map((exercise, index) => ({ ...exercise, id: `bodyweight-core-${index + 1}`, isCore: true, planStyle: "bodyweight", includedInHomeStrength: index < HOME_CORE_EXERCISES.length })),
  ...BOXERCISE_CORE_EXERCISES.map((exercise, index) => ({ ...exercise, id: `boxercise-core-${index + 1}`, isCore: true, planStyle: "boxercise" })),
  ...ALL_LIBRARY_EXERCISES
];
export const CARDIO = {
  A: { name: "Elliptical", duration: "10 minutes", minutes: 10, pace: "Easy to moderate", distanceKm: null, details: "Easy to moderate pace", cue: "Move at a comfortable pace where you can still talk. Keep the resistance easy while you get familiar with the machine." },
  B: { name: "Treadmill walk", duration: "5 minutes", minutes: 5, pace: "Easy walk · flat incline", distanceKm: null, details: "Easy pace · start flat", cue: "Start at an easy walking pace and flat incline. One source mentions a 12% incline and another 2%; don't use either as a default — keep it flat and adjust only if comfortable." }
};

/* Structured metrics used by library chips and workout logging.
   Defaults come from the beginner source documents; unknown values stay
   null instead of being invented. */
export function exerciseWeightKg(exercise) {
  if (!exercise || typeof exercise !== "object") return null;
  if (typeof exercise.weightKg === "number" && Number.isFinite(exercise.weightKg)) return exercise.weightKg;
  const match = /(\d+(?:\.\d+)?)\s*kg/i.exec(String(exercise.load || ""));
  return match ? Number(match[1]) : null;
}

export function exerciseMetrics(exercise) {
  if (!exercise || typeof exercise !== "object") return null;
  const sets = Number.isFinite(exercise.setCount) ? exercise.setCount : 3;
  const repMatch = /(\d+)/.exec(String(exercise.repLabel || ""));
  const reps = repMatch ? Number(repMatch[1]) : 10;
  const weightKg = exerciseWeightKg(exercise);
  return { sets, reps, weightKg };
}
export const JOINT_SAFETY_COPY = "Keep elbows, knees, shoulders and hips comfortable and naturally aligned. Never pull a joint into position or force, twist or lock it; stop if you feel joint pain.";
export const SCHEDULE_3 = [0, 2, 4];
export const SCHEDULE_4 = [0, 1, 3, 5];
export const FEEDBACK_PAGE_SIZE = 20;
export const FEEDBACK_STATUSES = [
  { value: "open", label: "Open" },
  { value: "under_review", label: "Under review" },
  { value: "planned", label: "Planned" },
  { value: "accepted", label: "Accepted" },
  { value: "deployed", label: "Deployed" },
  { value: "cancelled", label: "Not accepted" }
];
export const FEEDBACK_CATEGORIES = {
  bug: "Something isn't working",
  idea: "New idea",
  improvement: "Improve something",
  other: "Something else"
};

function deepFreeze(value) {
if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
Object.values(value).forEach(deepFreeze);
return Object.freeze(value);
}

for (const value of [
DAY_NAMES, DAY_SHORT, CALENDAR_DAY_NAMES, PREFERENCE_GOALS, HEALTH_CONSIDERATIONS, EXERCISES, LIBRARY_EXERCISES, HOME_CORE_EXERCISES, BODYWEIGHT_CORE_EXERCISES, BODYWEIGHT_LIBRARY_EXERCISES, BOXERCISE_CORE_EXERCISES, BOXERCISE_LIBRARY_EXERCISES, ALL_LIBRARY_EXERCISES, LIBRARY_CATALOG, CARDIO, JOINT_SAFETY_COPY, SCHEDULE_3, SCHEDULE_4, FEEDBACK_PAGE_SIZE, FEEDBACK_STATUSES, FEEDBACK_CATEGORIES]
) deepFreeze(value);
