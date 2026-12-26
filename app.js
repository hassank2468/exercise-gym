import { configurationError, supabase } from "./auth.js";

(() => {
  "use strict";

  const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const DAY_SHORT = ["M", "T", "W", "T", "F", "S", "S"];
  const CALENDAR_DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const APP_VERSION = "1.7";
  const RELEASE_HISTORY = [
    { version: "1.7", recordedAt: "2026-12-26T20:45:12Z", title: "Choose YouTube demo experience level", changes: ["Added Beginner, Intermediate, and Experienced selections for exercise video searches.", "Kept YouTube results clearly marked as unverified search results."] },
    { version: "1.6", recordedAt: "2026-12-26T20:42:48Z", title: "Clearer machine and weight form cues", changes: ["Added wrist alignment and safe grip-position guidance for machine and free-weight exercises.", "Clarified that inner, centre, and outer grip changes are equipment-specific, not a universal progression."] },
    { version: "1.5", recordedAt: "2026-12-26T20:40:02Z", title: "Version history at a glance", changes: ["Made the current version visible and clickable from the top bar.", "Added UTC timestamps to the complete version history."] },
    { version: "1.4", recordedAt: "2026-12-26T20:38:41Z", title: "A featured bodyweight video guide", changes: ["Added a direct link to Dr. Josh, PT's five-exercise, no-equipment video in the Bodyweight library."] },
    { version: "1.3", recordedAt: "2026-12-26T20:34:00Z", title: "More ways to train and share ideas", changes: ["Added dedicated bodyweight and low-impact, non-contact Boxercise plans.", "Separated Machines, Free weights, Bodyweight, and Boxercise in the exercise library.", "Added a shared signed-in feedback board with owner-only status changes and review updates.", "Added in-app version history and a release numbering guide."] },
    { version: "1.2", recordedAt: "2026-12-26T20:13:07Z", title: "Home workouts and personal safety", changes: ["Added a home strength plan and optional free-weight exercises.", "Added exercise demonstration searches, account display names, and optional age, weight, and health settings.", "Expanded safety guidance and made training location selectable."] },
    { version: "1.1", recordedAt: "2026-12-26T17:28:27Z", title: "Private accounts and progress", changes: ["Added sign-in and private, account-synced workout history.", "Added configured sign-in providers and safer account-data controls."] },
    { version: "1.0", recordedAt: "2026-12-26T17:09:05Z", title: "Initial release", changes: ["Introduced a beginner gym routine, weekly schedule, animated exercise demos, set logging, rest timer, and progress tracking.", "Added beginner-first form cues, pacing guidance, and safety reminders."] }
  ];
  const PREFERENCE_GOALS = {
    feel: "Feel more energetic",
    strength: "Build everyday strength",
    confidence: "Feel more confident exercising",
    routine: "Create a routine for myself",
    custom: "My own personal goal"
  };
  const HEALTH_CONSIDERATIONS = [
    { id: "heart", label: "Heart or circulation condition" },
    { id: "blood-pressure", label: "High blood pressure" },
    { id: "diabetes", label: "Diabetes" },
    { id: "breathing", label: "Asthma or breathing condition" },
    { id: "joint", label: "Joint, bone, or ongoing pain concern" },
    { id: "other", label: "Another health concern" },
    { id: "none", label: "None of these apply" }
  ];
  const EXERCISES = [
    { name: "Lat pulldown", load: "11 kg", machine: "Strength", cues: ["Set the thigh pad snugly; sit tall with feet flat.", "Take a comfortable overhand grip just wider than shoulder-width.", "Pull the bar toward your upper chest, elbows pointing down; don't lean back.", "Return the bar slowly until your arms are comfortably long."], breath: "Breathe out as you pull; breathe in as the bar returns. Keep the movement smooth — about 2 seconds each way.", demo: "pulldown" },
    { name: "Chest press", load: "9 kg + half-step add-on", machine: "Strength", cues: ["Adjust the seat so the handles are around mid-chest height.", "Keep your back against the pad, feet flat and wrists straight.", "Press the handles forward without locking your elbows.", "Let the handles return slowly; keep a soft bend in your elbows."], breath: "Breathe out as you press; breathe in on the slow return. Keep shoulders relaxed.", demo: "chest" },
    { name: "Leg press", load: "3rd weight down — confirm with an instructor", machine: "Strength", warning: true, cues: ["Ask a gym instructor to confirm the starting load and seat position.", "Place feet about hip-width apart on the platform; knees track in line with toes.", "Lower only as far as comfortable while keeping your lower back supported.", "Press through your feet without locking your knees at the top."], breath: "Breathe in as you lower; breathe out as you press. Rest 60–90 seconds between sets.", demo: "leg" },
    { name: "Seated row", load: "9 kg · seat/pad setting 4 (confirm on machine)", machine: "Strength", warning: true, cues: ["Confirm the seat and pad setting on the machine — setting 4 may be the seat/pad pin, not the weight.", "Sit tall with feet supported; start with arms long and shoulders relaxed.", "Pull the handles toward your torso, guiding elbows back without shrugging.", "Return slowly; avoid rounding your back or rocking your body."], breath: "Breathe out as you pull; breathe in on the controlled return.", demo: "row" },
    { name: "Bicep curl", load: "9 kg + half-step add-on", machine: "Strength", cues: ["Adjust the seat/pad so you can rest your upper arms comfortably.", "Sit upright with your back supported and grip the handles gently.", "Curl the handles toward your shoulders while keeping upper arms still.", "Lower slowly until your arms are almost straight, not locked."], breath: "Breathe out as you curl; breathe in as you lower. Keep your shoulders easy.", demo: "curl" }
  ];
  const LIBRARY_EXERCISES = [
    { id: "seated-leg-curl", name: "Seated leg curl", category: "Machines", machine: "Pin-loaded machine", load: "Start with a light, comfortable setting", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "leg-curl", cues: ["Adjust the seat and shin pad with an instructor; the pad should sit comfortably just above your ankles.", "Sit with your back against the support and knees aligned with the machine pivot.", "Curl your heels down and back smoothly without lifting your hips.", "Return slowly; use only a pain-free range and a light setting."] , breath: "Breathe out as you curl; breathe in on the slow return." },
    { id: "shoulder-press", name: "Seated shoulder press", category: "Machines", machine: "Pin-loaded machine", load: "Start with a light, comfortable setting", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "shoulder", cues: ["Adjust the seat so handles begin around shoulder height; ask an instructor to show the adjustment.", "Keep your back supported, feet planted and wrists straight.", "Press up in a comfortable range without shrugging or locking your elbows.", "Lower the handles slowly back to the start position."] , breath: "Breathe out as you press; breathe in as you lower." },
    { id: "cable-pressdown", name: "Cable triceps pressdown", category: "Machines", machine: "Cable station", load: "Use the lightest comfortable setting", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "pressdown", cues: ["Ask an instructor to set the pulley and attach a suitable handle.", "Stand comfortably with elbows close to your sides and shoulders relaxed.", "Press the handle down without leaning your body weight into it.", "Let your hands return slowly while keeping elbows comfortably near your sides."] , breath: "Breathe out as you press down; breathe in on the return." },
    { id: "dumbbell-curl", name: "Standing dumbbell curl", category: "Free weights", machine: "Dumbbells", load: "Choose a very light pair you can control", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "dumbbell-curl", cues: ["Choose light dumbbells and ask for help if unsure how to pick them up safely.", "Stand with feet comfortable, shoulders relaxed and elbows near your sides.", "Curl the weights toward your shoulders without swinging or leaning back.", "Lower slowly until your arms are comfortably long; don't lock your elbows."] , breath: "Breathe out as you curl; breathe in as you lower." },
    { id: "goblet-squat", name: "Goblet squat to a bench", category: "Free weights", machine: "Dumbbell or kettlebell · stable bench", load: "Begin with body weight; add a light weight only if ready", setCount: 2, repLabel: "8", rest: "60–90 sec between sets", demo: "goblet-squat", warning: true, cues: ["Set a stable bench or sturdy chair behind you; learn the movement with body weight first.", "If adding a dumbbell or kettlebell, hold it close to your chest and ask a qualified trainer to check your setup.", "Sit your hips back toward the bench, keeping feet planted and knees tracking with toes.", "Touch or approach the seat gently, then stand smoothly without locking your knees."] , breath: "Breathe in as you sit toward the bench; breathe out as you stand." },
    { id: "dumbbell-floor-press", name: "Dumbbell floor press", category: "Free weights", machine: "Dumbbells · floor mat", load: "Choose very light dumbbells; ask for setup help", setCount: 2, repLabel: "8", rest: "60–90 sec between sets", demo: "floor-press", warning: true, cues: ["Ask an instructor to demonstrate how to safely get into and out of position with dumbbells.", "Lie on a mat with knees bent and feet planted; begin with the weights beside your chest.", "Press up smoothly without banging the weights together or locking your elbows.", "Lower slowly until your upper arms lightly meet the floor; stop if your shoulders feel pinched."] , breath: "Breathe out as you press; breathe in on the slow lower." },
    { id: "leg-extension", name: "Leg extension", category: "Machines", machine: "Pin-loaded machine", load: "Start with a light, comfortable setting", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "leg-extension", cues: ["Ask an instructor to align the seat and shin pad with your knee and lower leg.", "Sit with your back supported and knees lined up with the machine pivot.", "Straighten your knees through a comfortable range without snapping or locking them.", "Lower the pad slowly; stop if you feel knee pain."] , breath: "Breathe out as you straighten your legs; breathe in as you lower." },
    { id: "pec-deck", name: "Pec deck chest fly", category: "Machines", machine: "Pec deck machine", load: "Start with a light, comfortable setting", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "pec-deck", cues: ["Ask an instructor to set the seat and handles so your elbows are around chest height.", "Sit with your back supported and keep a soft bend in your elbows.", "Bring the handles together smoothly without forcing your shoulders forward.", "Return slowly until you feel a gentle stretch; don't push into shoulder discomfort."] , breath: "Breathe out as the handles come together; breathe in on the slow return." },
    { id: "hip-abductor", name: "Hip abductor machine", category: "Machines", machine: "Pin-loaded machine", load: "Start with a light, comfortable setting", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "hip-abductor", cues: ["Ask an instructor to show you the seat and pad adjustment.", "Sit back with feet supported and pads resting comfortably on the outside of your thighs.", "Move your knees outward in a small, comfortable range without rocking your body.", "Return slowly; stop if you feel pinching or pain in your hips."] , breath: "Breathe out as your knees move apart; breathe in as they return." },
    { id: "dumbbell-lateral-raise", name: "Dumbbell lateral raise", category: "Free weights", machine: "Dumbbells", load: "Choose very light dumbbells you can control", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "lateral-raise", cues: ["Choose very light dumbbells; ask an instructor to show a comfortable starting position.", "Stand with feet steady, shoulders relaxed and elbows softly bent.", "Raise your arms out to the sides only as high as feels comfortable, usually below shoulder height.", "Lower slowly without swinging, shrugging or leaning."] , breath: "Breathe out as your arms rise; breathe in as they lower." },
    { id: "supported-dumbbell-row", name: "Bench-supported dumbbell row", category: "Free weights", machine: "Dumbbell · flat bench", load: "Choose a light dumbbell; ask for setup help", setCount: 2, repLabel: "8 each side", rest: "45–60 sec between sets", demo: "supported-row", cues: ["Use a stable bench and ask an instructor to demonstrate a secure hand-and-knee position.", "Support one hand on the bench, keep your back long, and hold a light dumbbell in the other hand.", "Pull the weight toward your hip with your elbow close to your side; avoid twisting your torso.", "Lower slowly, then switch sides. Stop if your back or shoulder hurts."] , breath: "Breathe out as you row; breathe in as you lower." },
    { id: "dumbbell-romanian-deadlift", name: "Dumbbell Romanian deadlift", category: "Free weights", machine: "Dumbbells", load: "Practice the hip hinge without weights first", setCount: 2, repLabel: "8", rest: "60–90 sec between sets", demo: "romanian-deadlift", warning: true, cues: ["Ask an instructor to teach the hip hinge; practice without weights before adding a light pair.", "Stand tall with dumbbells close to your thighs, knees softly bent and back neutral.", "Push your hips back and let the weights slide close to your legs; stop at a comfortable stretch.", "Stand by bringing your hips forward. Don't round your back or lower farther than comfortable."] , breath: "Breathe in as your hips move back; breathe out as you stand." },
    { id: "dumbbell-bench-press", name: "Dumbbell bench press", category: "Free weights", machine: "Light dumbbells · stable bench", load: "Start with very light dumbbells you can control", setCount: 2, repLabel: "8", rest: "60–90 sec between sets", demo: "bench-press", warning: true, cues: ["Use a stable, flat bench and ask a trainer to show you how to get into and out of position safely.", "Keep feet planted, wrists straight, and shoulder blades comfortably supported.", "Lower the dumbbells only as far as your shoulders feel comfortable; keep elbows softly bent.", "Press up smoothly without banging the weights together or locking your elbows."] , breath: "Breathe in as you lower; breathe out as you press." },
    { id: "kettlebell-deadlift", name: "Kettlebell deadlift", category: "Free weights", machine: "Light kettlebell", load: "Practice the hip hinge without weight first", setCount: 2, repLabel: "8", rest: "60–90 sec between sets", demo: "kettlebell-deadlift", warning: true, cues: ["Ask a qualified trainer to demonstrate the hip hinge and safe way to pick up and set down a kettlebell.", "Place a light kettlebell between your feet; stand comfortably with knees softly bent and back neutral.", "Push your hips back, hold the handle securely, and stand smoothly with the weight close to you.", "Return it slowly to the floor. Use a comfortable range; don't round your back or lock your knees."] , breath: "Breathe in before you hinge; breathe out as you stand." },
  ];
  const HOME_CORE_EXERCISES = [
    { name: "Sit-to-stand from a sturdy chair", category: "Bodyweight", machine: "Stable chair", load: "Body weight", setCount: 2, repLabel: "8", rest: "60–90 sec between sets", demo: "chair-squat", cues: ["Choose a stable chair that will not slide; keep it against a wall if needed.", "Sit near the front with feet planted about hip-width apart.", "Lean forward slightly from your hips and stand smoothly; use your hands for support if needed.", "Reach your hips back to sit slowly. Keep knees tracking with toes and stop if painful."] , breath: "Breathe out as you stand; breathe in as you sit." },
    { name: "Wall push-up", category: "Bodyweight", machine: "Clear wall space", load: "Body weight", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "wall-pushup", cues: ["Stand facing a clear wall, feet steady and hands on the wall around chest height.", "Keep your body in a comfortable straight line and elbows angled gently down.", "Bend your elbows to bring your chest toward the wall; stop before your shoulders feel strained.", "Push away smoothly without locking your elbows or shrugging your shoulders."] , breath: "Breathe in as you move toward the wall; breathe out as you push away." },
    { name: "Glute bridge", category: "Bodyweight", machine: "Clear floor space or mat", load: "Body weight", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "glute-bridge", cues: ["Lie on a mat with knees bent, feet flat and arms relaxed by your sides.", "Keep your head and shoulders resting comfortably on the floor.", "Gently lift your hips only as high as comfortable; avoid arching your lower back.", "Lower slowly. Keep knees pointing in the same direction as your toes."] , breath: "Breathe out as you lift; breathe in as you lower." }
  ];
  const BODYWEIGHT_CORE_EXERCISES = [
    ...HOME_CORE_EXERCISES,
    { name: "Bird dog", category: "Bodyweight", machine: "Clear floor space or mat", load: "Body weight", setCount: 2, repLabel: "8 each side", rest: "45–60 sec between sets", demo: "bird-dog", cues: ["Start on hands and knees on a comfortable surface; keep your hands under shoulders and knees under hips.", "Brace gently and reach one arm forward and the opposite leg back only as far as you can stay steady.", "Keep hips level and your back comfortable; do not lift the leg high or twist.", "Return slowly and alternate sides. Skip it if kneeling is uncomfortable."], breath: "Breathe out as you reach; breathe in as you return." },
    { name: "Supported calf raise", category: "Bodyweight", machine: "Stable chair or counter for balance", load: "Body weight", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "calf-raise", cues: ["Stand behind a stable chair or counter and rest your fingertips on it for balance.", "Keep feet about hip-width apart and rise onto your toes only as high as comfortable.", "Pause briefly without leaning forward or locking your knees.", "Lower your heels slowly. Stop if your ankles or calves hurt."], breath: "Breathe out as you rise; breathe in as you lower." }
  ];
  const BODYWEIGHT_LIBRARY_EXERCISES = [
    { id: "dead-bug", name: "Dead bug", category: "Bodyweight", machine: "Clear floor space or mat", load: "Body weight", setCount: 2, repLabel: "8 each side", rest: "45–60 sec between sets", demo: "dead-bug", cues: ["Lie on your back with knees bent and feet supported; keep your lower back comfortable.", "Move one heel away at a time, keeping the movement small and your trunk steady.", "Return to the start, then alternate sides; do not force your back flat.", "Make the movement smaller or stop if your back feels uncomfortable."], breath: "Breathe out as the leg moves away; breathe in as it returns." },
    { id: "wall-hinge", name: "Wall-supported hip hinge", category: "Bodyweight", machine: "Clear floor space and wall", load: "Body weight", setCount: 2, repLabel: "8", rest: "45–60 sec between sets", demo: "wall-hinge", cues: ["Stand with your back toward a wall, feet a short comfortable distance away.", "Keep knees soft and push your hips back to gently touch the wall.", "Keep your back long and stop if you feel strain; this is a small practice movement.", "Stand tall by bringing your hips forward without locking your knees."], breath: "Breathe in as your hips move back; breathe out as you stand." }
  ];
  const BOXERCISE_CORE_EXERCISES = [
    { name: "Boxer stance & step", category: "Boxercise", machine: "Clear, non-slip floor space", load: "No equipment · non-contact", setCount: 2, repLabel: "8 steps each way", rest: "45–60 sec between sets", demo: "boxer-step", cues: ["Stand comfortably with feet apart and knees soft; keep your hands relaxed near chest height.", "Take a small step forward and back, then side to side; return to a steady stance each time.", "Keep both feet close to the floor. No bouncing, jumping, or fast pivots are needed.", "Stay in clear space and keep the pace easy enough to talk."], breath: "Breathe naturally and keep the steps relaxed." },
    { name: "Alternating straight punches", category: "Boxercise", machine: "Clear, non-slip floor space", load: "No equipment · punch into open air only", setCount: 2, repLabel: "8 each arm", rest: "45–60 sec between sets", demo: "boxer-jab", cues: ["Keep feet steady, shoulders relaxed, and wrists straight.", "Reach one fist gently forward at chest height, then bring it back under control before switching arms.", "Stop each punch before your elbow straightens fully. Use no weights, bag, or contact.", "Keep your torso mostly facing forward; use only a small, comfortable turn."], breath: "Breathe out gently as you reach; breathe in as your hand returns." },
    { name: "Jab–cross combination", category: "Boxercise", machine: "Clear, non-slip floor space", load: "No equipment · non-contact", setCount: 2, repLabel: "6 combos", rest: "45–60 sec between sets", demo: "boxer-combo", cues: ["Start with a relaxed stance and hands near chest height.", "Reach one hand forward gently, return it, then reach the other; reset your stance after each pair.", "Keep wrists straight, elbows soft, and punches light. Do not lock your elbows or strike anything.", "Avoid twisting your knees; keep feet planted or use only a tiny, comfortable pivot."], breath: "Breathe out lightly with each reach; breathe in as you reset." },
    { name: "Low-impact side step & guard", category: "Boxercise", machine: "Clear, non-slip floor space", load: "No equipment · keep both feet low", setCount: 2, repLabel: "8 each side", rest: "45–60 sec between sets", demo: "boxer-step", cues: ["Begin in a comfortable stance with hands relaxed near chest height.", "Step a short distance to one side, bring the other foot in, then return to center.", "Repeat in the other direction without crossing your feet or rushing.", "Keep the floor clear and stay balanced; no jumping, contact, or fast turns."], breath: "Breathe naturally and move at an easy pace." }
  ];
  const BOXERCISE_LIBRARY_EXERCISES = [
    { id: "boxer-step-reset", name: "Boxer step & reset", category: "Boxercise", machine: "Clear, non-slip floor space", load: "No equipment · non-contact", setCount: 2, repLabel: "8 each side", rest: "45–60 sec between sets", demo: "boxer-step", cues: ["Stand comfortably with hands relaxed near chest height.", "Take one small step diagonally, then return to your original stance.", "Keep your feet low and knees soft; move slowly enough to stay balanced.", "No jumping, bag work, sparring, or quick pivots."], breath: "Breathe naturally and reset between steps." }
  ];
  const ALL_LIBRARY_EXERCISES = [...LIBRARY_EXERCISES, ...BODYWEIGHT_LIBRARY_EXERCISES, ...BOXERCISE_LIBRARY_EXERCISES];
  const LIBRARY_CATALOG = [
    ...EXERCISES.map((exercise, index) => ({ ...exercise, id: `gym-core-${index + 1}`, category: "Machines", machine: "Gym strength machine", setCount: 3, repLabel: "10", isCore: true, planStyle: "strength", requiredLocation: "gym" })),
    ...BODYWEIGHT_CORE_EXERCISES.map((exercise, index) => ({ ...exercise, id: `bodyweight-core-${index + 1}`, isCore: true, planStyle: "bodyweight", includedInHomeStrength: index < HOME_CORE_EXERCISES.length })),
    ...BOXERCISE_CORE_EXERCISES.map((exercise, index) => ({ ...exercise, id: `boxercise-core-${index + 1}`, isCore: true, planStyle: "boxercise" })),
    ...ALL_LIBRARY_EXERCISES
  ];
  const CARDIO = {
    A: { name: "Elliptical", duration: "10 minutes", details: "Easy to moderate pace", cue: "Move at a comfortable pace where you can still talk. Keep the resistance easy while you get familiar with the machine." },
    B: { name: "Treadmill walk", duration: "5 minutes", details: "Easy pace · start flat", cue: "Start at an easy walking pace and flat incline. One source mentions a 12% incline and another 2%; don't use either as a default — keep it flat and adjust only if comfortable." }
  };
  const JOINT_SAFETY_COPY = "Keep elbows, knees, shoulders and hips comfortable and naturally aligned. Never pull a joint into position or force, twist or lock it; stop if you feel joint pain.";
  const SCHEDULE_3 = [0, 2, 4];
  const SCHEDULE_4 = [0, 1, 3, 5];
  const FEEDBACK_PAGE_SIZE = 20;
  const FEEDBACK_STATUSES = [
    { value: "open", label: "Open" },
    { value: "under_review", label: "Under review" },
    { value: "planned", label: "Planned" },
    { value: "deployed", label: "Deployed" },
    { value: "cancelled", label: "Cancelled" }
  ];
  const FEEDBACK_CATEGORIES = {
    bug: "Something isn't working",
    idea: "New idea",
    improvement: "Improve something",
    other: "Something else"
  };

  let state = createDefaultState();
  let currentUser = null;
  let currentSession = null;
  let sessionGeneration = 0;
  let feedbackRequestGeneration = 0;
  let feedbackItems = [];
  let feedbackOffset = 0;
  let feedbackHasMore = false;
  let feedbackLoading = false;
  let feedbackError = "";
  let saveTimer = null;
  let saveQueue = Promise.resolve(true);
  let saveRevision = 0;
  let selectedPlanDay = (state.target === 4 ? SCHEDULE_4 : SCHEDULE_3)[0];
  let activeWorkout = null;
  let libraryFilter = "all";
  let librarySearch = "";
  let videoExperienceLevel = "beginner";
  let timerInterval = null;
  let timerRemaining = 60;
  let toastTimeout = null;
  let historyExpanded = false;
  let calendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  let selectedCalendarDate = toDateKey(new Date());

  function createDefaultState() {
    return {
      target: 3, goal: "feel", customGoal: "", workouts: [], addedExerciseIds: [],
      trainingLocation: "gym", trainingStyle: "strength", displayName: "", age: null, weight: null, weightUnit: "kg", healthConsiderations: []
    };
  }

  function toDateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }

  function loadState(saved) {
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return createDefaultState();
    return {
      target: saved.target === 4 ? 4 : 3,
      goal: Object.prototype.hasOwnProperty.call(PREFERENCE_GOALS, saved.goal) ? saved.goal : "feel",
      customGoal: typeof saved.customGoal === "string" ? saved.customGoal.slice(0, 100) : "",
      workouts: Array.isArray(saved.workouts) ? saved.workouts.map(sanitizeWorkout).filter(Boolean).slice(-200) : [],
      addedExerciseIds: Array.isArray(saved.addedExerciseIds) ? [...new Set(saved.addedExerciseIds.filter((id) => ALL_LIBRARY_EXERCISES.some((exercise) => exercise.id === id)))] : [],
      trainingLocation: saved.trainingLocation === "home" ? "home" : "gym",
      trainingStyle: ["bodyweight", "boxercise"].includes(saved.trainingStyle) ? saved.trainingStyle : "strength",
      displayName: typeof saved.displayName === "string" ? saved.displayName.trim().slice(0, 80) : "",
      age: Number.isInteger(Number(saved.age)) && Number(saved.age) >= 1 && Number(saved.age) <= 120 ? Number(saved.age) : null,
      weight: Number.isFinite(Number(saved.weight)) && Number(saved.weight) > 0 && Number(saved.weight) <= 1100 ? Number(saved.weight) : null,
      weightUnit: saved.weightUnit === "lb" ? "lb" : "kg",
      healthConsiderations: Array.isArray(saved.healthConsiderations)
        ? [...new Set(saved.healthConsiderations.filter((id) => HEALTH_CONSIDERATIONS.some((item) => item.id === id)))]
        : []
    };
  }

  function sanitizeWorkout(workout) {
    if (!workout || typeof workout !== "object" || typeof workout.date !== "string" ||
      !Number.isFinite(Date.parse(workout.date)) || !["A", "B"].includes(workout.session) ||
      !Array.isArray(workout.exercises)) return null;
    return {
      date: new Date(workout.date).toISOString(),
      session: workout.session,
      location: workout.location === "home" ? "home" : "gym",
      trainingStyle: ["bodyweight", "boxercise"].includes(workout.trainingStyle) ? workout.trainingStyle : "strength",
      minutes: Math.max(0, Math.min(1440, Number(workout.minutes) || 0)),
      notes: typeof workout.notes === "string" ? workout.notes.slice(0, 500) : "",
      completedSets: Math.max(0, Number(workout.completedSets) || 0),
      exercises: workout.exercises.filter((exercise) => exercise && typeof exercise.name === "string" && Array.isArray(exercise.sets)).map((exercise) => ({
        name: exercise.name.slice(0, 100),
        controlled: exercise.controlled === true,
        sets: exercise.sets.filter((set) => set && typeof set === "object").slice(0, 20).map((set) => ({
          reps: Math.max(0, Math.min(99, Number(set.reps) || 0)),
          rir: Math.max(0, Math.min(20, Number(set.rir) || 0)),
          done: set.done === true
        }))
      })).slice(0, 40)
    };
  }

  function setSyncStatus(message, failed) {
    const status = document.getElementById("sync-status");
    if (!status) return;
    status.textContent = message;
    status.classList.toggle("sync-error", Boolean(failed));
    document.getElementById("retry-sync").hidden = !failed;
  }

  async function writeProgress(userId, snapshot, revision) {
    if (!supabase || currentUser?.id !== userId) return false;
    try {
      const { error } = await supabase.from("user_progress").upsert({
        user_id: userId,
        data: snapshot,
        updated_at: new Date().toISOString()
      }, { onConflict: "user_id" });
      if (error) throw error;
      if (currentUser?.id === userId && revision === saveRevision) {
        setSyncStatus("All changes saved to your private account.", false);
      }
      return true;
    } catch (error) {
      console.error("Could not save your progress to your account.", error);
      if (currentUser?.id === userId && revision === saveRevision) {
        setSyncStatus("Sync failed. Your latest change may not be saved.", true);
        showToast("Your progress could not sync. Check your connection before signing out.");
      }
      return false;
    }
  }

  function enqueueProgressSave(userId, snapshot, revision) {
    const write = () => writeProgress(userId, snapshot, revision);
    saveQueue = saveQueue.then(write, write);
    return saveQueue;
  }

  function saveState(immediate) {
    if (!currentUser || !supabase) return Promise.resolve(false);
    const userId = currentUser.id;
    const snapshot = JSON.parse(JSON.stringify(state));
    const revision = ++saveRevision;
    setSyncStatus("Saving to your private account…", false);
    if (saveTimer) window.clearTimeout(saveTimer);
    if (immediate) {
      saveTimer = null;
      return enqueueProgressSave(userId, snapshot, revision);
    }
    saveTimer = window.setTimeout(() => {
      saveTimer = null;
      void enqueueProgressSave(userId, snapshot, revision);
    }, 350);
    return Promise.resolve(true);
  }

  async function flushPendingSave() {
    if (saveTimer) return saveState(true);
    return saveQueue;
  }

  function setAuthenticated(isAuthenticated) {
    const shell = document.getElementById("app-shell");
    const gate = document.getElementById("auth-gate");
    shell.inert = !isAuthenticated;
    shell.setAttribute("aria-hidden", String(!isAuthenticated));
    shell.hidden = !isAuthenticated;
    gate.hidden = isAuthenticated;
  }

  function setAuthStatus(message, showRetry) {
    document.getElementById("auth-status").textContent = message;
    document.getElementById("auth-retry").hidden = !showRetry;
  }

  async function applySession(session) {
    const user = session && session.user;
    const generation = ++sessionGeneration;
    currentSession = session;
    if (!user) {
      setAuthenticated(false);
      const authSignOut = document.getElementById("auth-signout");
      authSignOut.hidden = true;
      authSignOut.disabled = false;
      currentUser = null;
      feedbackRequestGeneration += 1;
      feedbackItems = [];
      feedbackOffset = 0;
      feedbackHasMore = false;
      feedbackLoading = false;
      feedbackError = "";
      activeWorkout = null;
      state = createDefaultState();
      stopTimer();
      renderAll();
      setAuthStatus("Sign in to open your private workout space.", false);
      return;
    }

    setAuthenticated(false);
    document.getElementById("auth-signout").hidden = false;
    currentUser = null;
    feedbackRequestGeneration += 1;
    feedbackItems = [];
    feedbackOffset = 0;
    feedbackHasMore = false;
    feedbackLoading = false;
    feedbackError = "";
    activeWorkout = null;
    state = createDefaultState();
    setAuthStatus("Loading your private progress…", false);
    let result;
    try {
      result = await supabase.from("user_progress").select("data").eq("user_id", user.id).maybeSingle();
    } catch (error) {
      if (generation !== sessionGeneration) return;
      console.error("Could not load this account's progress.", error);
      setAuthStatus("Could not load your account data. Check the connection and try again.", true);
      return;
    }
    const { data, error } = result;
    if (generation !== sessionGeneration) return;
    if (error) {
      console.error("Could not load this account's progress.", error);
      currentSession = session;
      setAuthStatus("Could not load your account data. Check the connection and try again.", true);
      return;
    }
    currentUser = user;
    state = loadState(data && data.data);
    selectedPlanDay = (state.target === 4 ? SCHEDULE_4 : SCHEDULE_3)[0];
    document.getElementById("auth-signout").hidden = true;
    setAuthenticated(true);
    renderAll();
    setSyncStatus("Progress syncs to your private account.", false);
    if (document.getElementById("feedback-view").classList.contains("active")) void loadFeedback(true);
  }

  async function initializeAuthentication() {
    const providerButtons = [...document.querySelectorAll("[data-auth-provider]")];
    const emailButton = document.getElementById("email-signin");
    if (configurationError) {
      console.error("The authentication configuration is invalid.", configurationError);
      setAuthStatus("Secure sign-in could not be initialized. Contact the site owner.", false);
      return;
    }
    if (!supabase) {
      setAuthStatus("Secure sign-in is not configured yet. Your workout data is unavailable until setup is complete.", false);
      return;
    }

    function getRedirectUrl() {
      const redirect = new URL(window.location.href);
      redirect.search = "";
      redirect.hash = "";
      return redirect.toString();
    }

    providerButtons.forEach((button) => {
      button.disabled = false;
      button.addEventListener("click", async () => {
        const provider = button.dataset.authProvider;
        const label = button.textContent.replace("Continue with ", "").replace("↗", "").trim();
        button.disabled = true;
        setAuthStatus(`Opening secure ${label} sign-in…`, false);
        const options = { redirectTo: getRedirectUrl() };
        if (provider === "azure") options.scopes = "email";
        try {
          const { error } = await supabase.auth.signInWithOAuth({ provider, options });
          if (error) throw error;
        } catch (error) {
          console.error(`${label} sign-in failed.`, error);
          button.disabled = false;
          setAuthStatus(`${label} sign-in could not start. The site owner may need to enable this provider.`, false);
        }
      });
    });

    emailButton.disabled = false;
    document.getElementById("email-signin-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const email = document.getElementById("auth-email").value.trim();
      emailButton.disabled = true;
      setAuthStatus("Sending your one-time sign-in link…", false);
      try {
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: getRedirectUrl() }
        });
        if (error) throw error;
        setAuthStatus("Check your inbox for a one-time sign-in link. It will return you to this app.", false);
      } catch (error) {
        console.error("Email sign-in link could not be sent.", error);
        setAuthStatus("The email link could not be sent. Check the address or contact the site owner.", false);
      } finally {
        emailButton.disabled = false;
      }
    });

    document.getElementById("auth-retry").addEventListener("click", async () => {
      if (currentSession) {
        await applySession(currentSession);
        return;
      }
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        await applySession(data.session);
      } catch (error) {
        console.error("Could not refresh the sign-in session.", error);
        setAuthStatus("Could not check your sign-in. Please try again.", true);
      }
    });

    document.getElementById("auth-signout").addEventListener("click", async () => {
      const button = document.getElementById("auth-signout");
      button.disabled = true;
      try {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
      } catch (error) {
        console.error("Could not sign out from the sign-in gate.", error);
        button.disabled = false;
        setAuthStatus("Sign-out failed. Please try again.", true);
      }
    });

    document.getElementById("sign-out").addEventListener("click", async () => {
      const signOutButton = document.getElementById("sign-out");
      if (activeWorkout && !window.confirm("You have an unfinished workout. Sign out and discard its unsubmitted set checks?")) return;
      signOutButton.disabled = true;
      const saved = await flushPendingSave();
      if (!saved && !window.confirm("Some changes may not have synced. Sign out anyway and leave them unsaved?")) {
        signOutButton.disabled = false;
        return;
      }
      try {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
      } catch (error) {
        console.error("Could not sign out.", error);
        signOutButton.disabled = false;
        showToast("Sign-out failed. Please try again.");
      }
    });

    document.getElementById("retry-sync").addEventListener("click", async () => {
      const retryButton = document.getElementById("retry-sync");
      retryButton.disabled = true;
      const saved = await saveState(true);
      retryButton.disabled = false;
      if (saved) showToast("Your progress is synced.");
    });

    supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") return;
      window.setTimeout(() => {
        void applySession(session).catch((error) => {
          console.error("Could not update the signed-in account.", error);
          setAuthStatus("Could not open your account data. Please try again.", true);
        });
      }, 0);
    });
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      await applySession(data.session);
    } catch (error) {
      console.error("Could not check the sign-in session.", error);
      setAuthStatus("Could not check your sign-in. Please try again.", true);
    }
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  }

  function formatDate(dateString, options) {
    return new Intl.DateTimeFormat(undefined, options || { month: "short", day: "numeric" }).format(new Date(dateString));
  }

  function formatTimestamp(timestamp) {
    return new Intl.DateTimeFormat(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      timeZone: "UTC",
      timeZoneName: "short"
    }).format(new Date(timestamp));
  }

  function isFeedbackAdmin() {
    return Boolean(currentUser && currentUser.app_metadata && currentUser.app_metadata.feedback_admin === true);
  }

  function renderReleaseNotes() {
    const versionLabel = `v${APP_VERSION}`;
    document.getElementById("app-version-visible").textContent = versionLabel;
    document.getElementById("app-version-menu").textContent = versionLabel;
    document.getElementById("app-version-dialog").textContent = versionLabel;
    document.getElementById("show-release-notes-visible").setAttribute("aria-label", `View version history for current version ${versionLabel}`);
    document.getElementById("release-history").innerHTML = RELEASE_HISTORY.map((release) => `
      <article class="release-entry">
        <div class="release-entry-heading"><strong>v${esc(release.version)}</strong><time datetime="${esc(release.recordedAt)}" title="Recorded in UTC">${esc(formatTimestamp(release.recordedAt))}</time></div>
        <h3>${esc(release.title)}</h3>
        <ul>${release.changes.map((change) => `<li>${esc(change)}</li>`).join("")}</ul>
      </article>
    `).join("");
  }

  function renderFeedback() {
    const list = document.getElementById("feedback-list");
    const statusMessage = document.getElementById("feedback-status-message");
    const loadMore = document.getElementById("feedback-load-more");
    const refresh = document.getElementById("refresh-feedback");
    list.setAttribute("aria-busy", String(feedbackLoading));
    statusMessage.textContent = feedbackError || (feedbackLoading ? "Loading the community board…" : "");
    statusMessage.classList.toggle("feedback-error", Boolean(feedbackError));
    refresh.disabled = feedbackLoading;
    loadMore.hidden = !feedbackHasMore;
    loadMore.disabled = feedbackLoading;

    if (!feedbackItems.length) {
      list.innerHTML = feedbackLoading || feedbackError
        ? ""
        : '<div class="card feedback-empty"><strong>No feedback yet.</strong><p>Be the first to share an idea or something that could work better.</p></div>';
      return;
    }

    const owner = isFeedbackAdmin();
    list.innerHTML = feedbackItems.map((item) => {
      const status = FEEDBACK_STATUSES.find((entry) => entry.value === item.status) || FEEDBACK_STATUSES[0];
      const category = FEEDBACK_CATEGORIES[item.category] || FEEDBACK_CATEGORIES.other;
      const ownerResponse = typeof item.owner_response === "string" ? item.owner_response : "";
      const ownerReview = owner
        ? `<div class="feedback-review"><label class="field-label">App owner review
              <select class="feedback-review-status" aria-label="Status for ${esc(item.title)}">${FEEDBACK_STATUSES.map((entry) => `<option value="${entry.value}"${entry.value === status.value ? " selected" : ""}>${entry.label}</option>`).join("")}</select>
            </label>
            <label class="field-label">Owner update <span>Optional · visible to signed-in members</span>
              <textarea class="feedback-review-response" maxlength="2000" rows="3" placeholder="Share a progress note or response…">${esc(ownerResponse)}</textarea>
            </label>
            <button class="button button-outline feedback-review-save" data-save-feedback-review>Save owner review</button>
          </div>`
        : ownerResponse
          ? `<div class="feedback-owner-response"><strong>App owner update</strong><p>${esc(ownerResponse)}</p></div>`
          : "";
      return `<article class="card feedback-item" data-feedback-id="${esc(item.id)}">
        <div class="feedback-item-top"><span class="feedback-category">${esc(category)}</span><span class="feedback-status status-${esc(status.value)}">${esc(status.label)}</span></div>
        <h3>${esc(item.title)}</h3>
        <p class="feedback-body">${esc(item.body)}</p>
        <div class="feedback-meta"><span>${item.user_id === currentUser.id ? "Your feedback" : "Community member"}</span><time datetime="${esc(item.created_at)}">${esc(formatDate(item.created_at, { month: "short", day: "numeric", year: "numeric" }))}</time></div>
        ${ownerReview}
      </article>`;
    }).join("");
  }

  async function loadFeedback(reset) {
    if (!supabase || !currentUser) return;
    const userId = currentUser.id;
    const request = ++feedbackRequestGeneration;
    const offset = reset ? 0 : feedbackOffset;
    const statusFilter = document.getElementById("feedback-status-filter").value;
    feedbackLoading = true;
    feedbackError = "";
    renderFeedback();
    try {
      let query = supabase.from("app_feedback")
        .select("id,user_id,title,category,body,status,owner_response,created_at")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(offset, offset + FEEDBACK_PAGE_SIZE - 1);
      if (statusFilter !== "all") query = query.eq("status", statusFilter);
      const { data, error } = await query;
      if (error) throw error;
      if (request !== feedbackRequestGeneration || currentUser?.id !== userId) return;
      const rows = Array.isArray(data) ? data : [];
      feedbackItems = reset ? rows : feedbackItems.concat(rows);
      feedbackOffset = offset + rows.length;
      feedbackHasMore = rows.length === FEEDBACK_PAGE_SIZE;
    } catch (error) {
      if (request !== feedbackRequestGeneration || currentUser?.id !== userId) return;
      console.error("Could not load the shared feedback board.", error);
      feedbackError = "Feedback could not load. Check your connection and confirm the feedback migration has been applied.";
    } finally {
      if (request === feedbackRequestGeneration && currentUser?.id === userId) {
        feedbackLoading = false;
        renderFeedback();
      }
    }
  }

  async function submitFeedback(form) {
    if (!supabase || !currentUser) return;
    const submitButton = form.querySelector('button[type="submit"]');
    const submitStatus = document.getElementById("feedback-submit-status");
    const title = document.getElementById("feedback-title").value.trim();
    const category = document.getElementById("feedback-category").value;
    const body = document.getElementById("feedback-body").value.trim();
    if (title.length < 4 || body.length < 10) {
      submitStatus.textContent = "Add a short title and at least 10 characters of detail.";
      submitStatus.classList.add("feedback-error");
      return;
    }
    submitButton.disabled = true;
    submitStatus.textContent = "Sending your feedback…";
    submitStatus.classList.remove("feedback-error");
    try {
      const { error } = await supabase.from("app_feedback").insert({
        user_id: currentUser.id,
        title,
        category,
        body
      });
      if (error) throw error;
      form.reset();
      submitStatus.textContent = "Feedback shared with signed-in members. Thank you for helping improve the app.";
      await loadFeedback(true);
    } catch (error) {
      console.error("Could not submit feedback.", error);
      submitStatus.textContent = "Your feedback could not be sent. Check your connection and try again.";
      submitStatus.classList.add("feedback-error");
    } finally {
      submitButton.disabled = false;
    }
  }

  async function saveFeedbackReview(button) {
    if (!supabase || !currentUser || !isFeedbackAdmin()) return;
    const card = button.closest("[data-feedback-id]");
    if (!card) return;
    const status = card.querySelector(".feedback-review-status").value;
    const ownerResponse = card.querySelector(".feedback-review-response").value.trim();
    button.disabled = true;
    try {
      const { data, error } = await supabase.from("app_feedback").update({
        status,
        owner_response: ownerResponse,
        reviewed_at: new Date().toISOString()
      }).eq("id", card.dataset.feedbackId).select("id").maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("No feedback row was updated; owner access may need a refreshed sign-in.");
      showToast("Owner review saved.");
      await loadFeedback(true);
    } catch (error) {
      console.error("Could not save the owner feedback review.", error);
      showToast("The review could not be saved. Confirm owner access and try again.");
    } finally {
      button.disabled = false;
    }
  }

  function getSchedule() {
    return state.target === 4 ? SCHEDULE_4 : SCHEDULE_3;
  }

  function getSetCount(exercise) {
    return exercise.setCount || 3;
  }

  function getTargetReps(exercise) {
    return Number.parseInt(exercise.repLabel, 10) || 10;
  }

  function renderJointComfortCue() {
    return `<div class="joint-comfort-note"><span aria-hidden="true">◇</span><p><strong>Joint comfort:</strong> ${esc(JOINT_SAFETY_COPY)}</p></div>`;
  }

  function renderProfileSafetyReminder() {
    const under18 = state.age !== null && state.age < 18;
    const hasHealthFlag = state.healthConsiderations.some((id) => id !== "none");
    if (!under18 && !hasHealthFlag) return "";
    const reminders = [];
    if (under18) reminders.push("Involve a parent/guardian and clinician before starting.");
    if (hasHealthFlag) reminders.push("Check with a clinician before starting or changing exercise.");
    return `<div class="session-safety profile-workout-warning" role="note"><span class="safety-icon" aria-hidden="true">!</span><p><strong>Profile safety reminder.</strong> ${reminders.join(" ")} This app does not diagnose or adapt exercises based on your profile.</p></div>`;
  }

  function getTrainingLocation(style) {
    return (style || state.trainingStyle) === "strength" ? state.trainingLocation : "home";
  }

  function getTrainingStyleLabel(style, location) {
    const selectedStyle = style || state.trainingStyle;
    if (selectedStyle === "bodyweight") return "Bodyweight";
    if (selectedStyle === "boxercise") return "Boxercise";
    return (location || state.trainingLocation) === "home" ? "Home strength" : "Gym strength";
  }

  function getCoreExercises(location, style) {
    const selectedStyle = style || state.trainingStyle;
    if (selectedStyle === "bodyweight") return BODYWEIGHT_CORE_EXERCISES;
    if (selectedStyle === "boxercise") return BOXERCISE_CORE_EXERCISES;
    return (location || state.trainingLocation) === "home" ? HOME_CORE_EXERCISES : EXERCISES;
  }

  function getAvailableLibraryExercises(location, style) {
    const selectedStyle = style || state.trainingStyle;
    if (selectedStyle === "bodyweight") return BODYWEIGHT_LIBRARY_EXERCISES;
    if (selectedStyle === "boxercise") return BOXERCISE_LIBRARY_EXERCISES;
    if ((location || state.trainingLocation) === "home") {
      return [...LIBRARY_EXERCISES.filter((exercise) => exercise.category === "Free weights"), ...BODYWEIGHT_LIBRARY_EXERCISES];
    }
    return LIBRARY_EXERCISES;
  }

  function getCardio(session, location, style) {
    const selectedStyle = style || state.trainingStyle;
    if (selectedStyle === "boxercise") {
      return { name: "Easy march in place", duration: "5 minutes", details: "Low impact · no equipment", cue: "March gently in place or take an easy walk. Keep both feet low, move at a conversational pace, and leave the punches for later in the session." };
    }
    if (selectedStyle === "bodyweight") {
      return { name: "Easy walk or march", duration: "5 minutes", details: "Comfortable, conversational pace", cue: "Choose an easy walk or march in place. Start gently and use a pace where you can still talk." };
    }
    if ((location || state.trainingLocation) === "home") {
      return { name: "Easy walk · treadmill optional", duration: "5 minutes", details: "Easy pace · flat if using a treadmill", cue: "Choose an easy walk, walk in place, or use a treadmill if you have one. Start flat and keep a pace where you can still talk." };
    }
    return CARDIO[session];
  }

  function getWorkoutExercises(location, style) {
    const selected = new Set(state.addedExerciseIds);
    const coreExercises = getCoreExercises(location, style);
    return [...coreExercises, ...getAvailableLibraryExercises(location, style).filter((exercise) => selected.has(exercise.id))];
  }

  function renderVideoSearchLink(exerciseName) {
    const searchLevel = videoExperienceLevel === "experienced" ? "advanced" : videoExperienceLevel;
    const levelLabel = videoExperienceLevel.charAt(0).toUpperCase() + videoExperienceLevel.slice(1);
    const query = encodeURIComponent(`${exerciseName} exercise demonstration ${searchLevel} proper form`);
    return `<a class="video-search-link" href="https://www.youtube.com/results?search_query=${query}" target="_blank" rel="noopener noreferrer" aria-label="Search YouTube for a ${esc(levelLabel.toLowerCase())}-level demonstration of ${esc(exerciseName)}">Find a ${esc(levelLabel.toLowerCase())} demo on YouTube <span aria-hidden="true">↗</span></a>`;
  }

  function renderGripReminder(exercise) {
    const usesResistanceEquipment = exercise.category === "Machines" || exercise.category === "Free weights" || exercise.machine === "Strength";
    if (!usesResistanceEquipment) return "";
    return `<p class="grip-reminder"><strong>Hands &amp; grip:</strong> Keep wrists straight and use the handle position shown for this exercise. If the machine offers inner, centre, and outer grips, change position only when it is designed for those options and an instructor has checked your form. There is no universal grip sequence for extra benefit.</p>`;
  }

  function applyLibrarySearch() {
    const cards = [...document.querySelectorAll(".library-card")];
    const guide = document.getElementById("bodyweight-video-guide");
    const searchTerm = librarySearch.trim().toLocaleLowerCase();
    const showGuide = Boolean(guide && libraryFilter === "Bodyweight" && guide.dataset.search.includes(searchTerm));
    if (guide) guide.hidden = !showGuide;
    let visible = 0;
    cards.forEach((card) => {
      const matches = (libraryFilter === "all" || card.dataset.category === libraryFilter) &&
        card.dataset.search.includes(searchTerm);
      card.hidden = !matches;
      if (matches) visible += 1;
    });
    document.getElementById("library-empty").hidden = visible > 0 || showGuide;
    document.getElementById("library-result-count").textContent = `${visible} ${visible === 1 ? "movement" : "movements"}${showGuide ? " · 1 featured video" : ""}`;
  }

  function renderLibrary() {
    const search = document.getElementById("library-search");
    if (!search) return;
    search.value = librarySearch;
    document.getElementById("video-level-filter").value = videoExperienceLevel;
    const availableExercises = LIBRARY_CATALOG;
    const availableToAdd = new Set(getAvailableLibraryExercises().map((exercise) => exercise.id));
    const availableCategories = new Set(availableExercises.map((exercise) => exercise.category));
    if (libraryFilter !== "all" && !availableCategories.has(libraryFilter)) libraryFilter = "all";
    document.querySelectorAll("[data-library-filter]").forEach((button) => {
      const selected = button.dataset.libraryFilter === libraryFilter;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
      button.hidden = button.dataset.libraryFilter !== "all" && !availableCategories.has(button.dataset.libraryFilter);
    });
    const selected = new Set(state.addedExerciseIds);
    const activeCount = availableToAdd.size ? [...availableToAdd].filter((id) => selected.has(id)).length : 0;
    const planLabel = getTrainingStyleLabel();
    document.getElementById("selected-exercise-count").textContent = activeCount
      ? `${activeCount} optional ${activeCount === 1 ? "movement" : "movements"} in your ${planLabel} plan`
      : `No optional movements in your ${planLabel} plan`;
    document.getElementById("library-grid").innerHTML = availableExercises.map((exercise) => {
      const isAdded = availableToAdd.has(exercise.id) && selected.has(exercise.id);
      const included = Boolean(exercise.isCore && (
        exercise.planStyle === state.trainingStyle &&
        (!exercise.requiredLocation || exercise.requiredLocation === state.trainingLocation) ||
        exercise.includedInHomeStrength && state.trainingStyle === "strength" && state.trainingLocation === "home"
      ));
      const switchPlan = exercise.planStyle === "boxercise" || exercise.category === "Boxercise"
        ? { value: "boxercise", label: "See Boxercise plan" }
        : exercise.planStyle === "bodyweight" || exercise.category === "Bodyweight"
          ? { value: "bodyweight", label: "See Bodyweight plan" }
          : exercise.requiredLocation === "gym" || exercise.category === "Machines"
            ? { value: "strength-gym", label: "See Gym strength plan" }
            : { value: "strength", label: "Choose a strength plan" };
      const action = included
        ? '<button class="button button-added library-add-button" disabled>Included in this routine <span aria-hidden="true">✓</span></button>'
        : availableToAdd.has(exercise.id)
          ? `<button class="button ${isAdded ? "button-added" : "button-dark"} library-add-button" data-toggle-exercise="${esc(exercise.id)}" aria-pressed="${isAdded}">${isAdded ? "Added to my plan" : "Add to my plan"} <span aria-hidden="true">${isAdded ? "✓" : "+"}</span></button>`
          : `<button class="button button-outline library-add-button" data-library-plan="${switchPlan.value}">${switchPlan.label} <span aria-hidden="true">→</span></button>`;
      const searchText = `${exercise.name} ${exercise.category} ${exercise.machine} ${exercise.cues.join(" ")}`.toLocaleLowerCase();
      return `<article class="card library-card" data-category="${esc(exercise.category)}" data-search="${esc(searchText)}">
        <div class="library-card-heading"><div><span class="library-category">${esc(exercise.category)}</span><h2>${esc(exercise.name)}</h2></div><span class="library-prescription">${getSetCount(exercise)} × ${esc(exercise.repLabel)}</span></div>
        <div class="exercise-demo library-demo">${renderExerciseDemo(exercise.demo)}<span class="demo-caption">START · MOVE · RETURN SLOWLY</span></div>
        ${renderJointComfortCue()}
        <p class="library-equipment">${esc(exercise.machine)}</p>
        <p class="library-load${exercise.warning ? " warning" : ""}">${esc(exercise.load)}</p>
        <details class="library-instructions"><summary>Setup &amp; form cues</summary><ul class="cue-list">${exercise.cues.map((cue) => `<li>${esc(cue)}</li>`).join("")}</ul><p class="breath-tip"><strong>Breathing:</strong> ${esc(exercise.breath)}</p>${renderGripReminder(exercise)}</details>
        ${renderVideoSearchLink(exercise.name)}
        ${action}
      </article>`;
    }).join("");
    applyLibrarySearch();
  }

  function renderExercisePicker() {
    const options = document.getElementById("exercise-picker-options");
    if (!options) return;
    const intro = {
      bodyweight: "Your five-movement bodyweight routine is included. Add optional floor-based variations if they feel comfortable.",
      boxercise: "Your non-contact, low-impact boxercise drills are included. Add a gentle footwork variation if you want; no bag or weights are used.",
      strength: state.trainingLocation === "home"
        ? "Your three bodyweight movements are included. Add optional free-weight or bodyweight exercises that match your space and equipment."
        : "Your five core machines are included. Add optional movements that match your equipment; start with one or two."
    }[state.trainingStyle];
    document.getElementById("exercise-picker-intro").textContent = intro;
    const availableExercises = getAvailableLibraryExercises();
    const selected = new Set(state.addedExerciseIds);
    const activeCount = availableExercises.filter((exercise) => selected.has(exercise.id)).length;
    document.getElementById("picker-selected-count").textContent = `${activeCount} ${activeCount === 1 ? "movement" : "movements"} selected`;
    options.innerHTML = availableExercises.map((exercise) => `
      <label class="picker-option${selected.has(exercise.id) ? " selected" : ""}">
        <input type="checkbox" data-picker-exercise="${esc(exercise.id)}" ${selected.has(exercise.id) ? "checked" : ""}>
        <span class="picker-option-copy"><strong>${esc(exercise.name)}</strong><small>${esc(exercise.category)} · ${getSetCount(exercise)} sets of ${esc(exercise.repLabel)}</small></span>
        <span class="picker-option-check" aria-hidden="true">${selected.has(exercise.id) ? "✓" : "+"}</span>
      </label>`).join("");
  }

  function sessionsThisWeek() {
    const now = new Date();
    const start = new Date(now);
    const day = (now.getDay() + 6) % 7;
    start.setDate(now.getDate() - day);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 7);
    return state.workouts.filter((workout) => {
      const date = new Date(workout.date);
      return date >= start && date < end;
    }).length;
  }

  function getNextSession() {
    const schedule = getSchedule();
    const now = new Date();
    const today = (now.getDay() + 6) % 7;
    const completedToday = state.workouts.some((workout) => isInCurrentWeek(workout.date) && new Date(workout.date).getDay() === now.getDay());
    const plannedDaysLeft = schedule.filter((day) => day > today || (day === today && !completedToday));
    const plannedDay = plannedDaysLeft.length ? plannedDaysLeft[0] : schedule[0];
    const number = state.workouts.length;
    return { day: plannedDay, session: number % 2 === 0 ? "A" : "B" };
  }

  function getProviderDisplayName() {
    const metadata = currentUser && currentUser.user_metadata ? currentUser.user_metadata : {};
    return [metadata.full_name, metadata.name, [metadata.given_name, metadata.family_name].filter(Boolean).join(" "), metadata.user_name, metadata.preferred_username]
      .find((value) => typeof value === "string" && value.trim()) || "";
  }

  function renderHeader() {
    const today = new Date();
    document.getElementById("today-label").textContent = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(today);
    document.getElementById("week-number").textContent = "WEEK 01";
    const email = currentUser && currentUser.email ? currentUser.email : "";
    const displayName = state.displayName || getProviderDisplayName().trim() || email || "Your account";
    document.getElementById("account-name").textContent = displayName;
    document.getElementById("account-email").textContent = email && email !== displayName ? email : "";
    document.getElementById("account-avatar").textContent = displayName.charAt(0).toUpperCase();
    document.querySelector(".account-summary").setAttribute("aria-label", `${displayName} account and privacy controls`);
  }

  function renderDashboard() {
    const next = getNextSession();
    const location = getTrainingLocation();
    const cardio = getCardio(next.session, location);
    const coreExercises = getCoreExercises(location);
    const coreLabel = state.trainingStyle === "boxercise"
      ? "gentle, non-contact boxercise drills"
      : state.trainingStyle === "bodyweight"
        ? "five bodyweight movements"
        : state.trainingLocation === "home" ? "three bodyweight movements" : "the five core machines";
    document.getElementById("next-day-label").textContent = `NEXT · ${DAY_NAMES[next.day].toUpperCase()}`;
    document.getElementById("next-session-tag").textContent = `${getTrainingStyleLabel()} · SESSION ${next.session}`;
    document.getElementById("next-title").innerHTML = next.session === "A" ? "Find your<br>starting stride." : "One step at<br>a time.";
    const addOnCount = getWorkoutExercises(location).length - coreExercises.length;
    const addOnText = addOnCount ? ` Plus ${addOnCount} optional ${addOnCount === 1 ? "movement" : "movements"}.` : "";
    document.getElementById("next-description").textContent = `${cardio.name} (${cardio.duration}), gentle mobility, and ${coreLabel}.${addOnText}`;
    document.getElementById("next-duration").textContent = state.trainingStyle !== "strength" || state.trainingLocation === "home"
      ? addOnCount ? "About 20–30 min · add-ons need extra time" : "About 20–30 min at your pace"
      : addOnCount ? "35–40 min core · extra time for add-ons" : "35–40 min core session";
    document.getElementById("week-summary").textContent = String(state.target);

    const schedule = getSchedule();
    document.getElementById("week-days").innerHTML = DAY_NAMES.map((day, index) => {
      const planned = schedule.includes(index);
      const done = planned && state.workouts.some((workout) => new Date(workout.date).getDay() === (index + 1) % 7 && isInCurrentWeek(workout.date));
      const session = sessionForDay(index);
      return `<div class="day-chip${planned ? " planned" : ""}${done ? " completed" : ""}" title="${day}${planned ? done ? " · completed" : ` · session ${session}` : " · rest day"}"><span>${DAY_SHORT[index]}</span><strong>${done ? "✓" : planned ? session : "·"}</strong></div>`;
    }).join("");

    const count = state.workouts.length;
    const minutes = state.workouts.reduce((total, workout) => total + (Number(workout.minutes) || 0), 0);
    const weeklyCount = sessionsThisWeek();
    document.getElementById("sessions-count").textContent = String(count);
    document.getElementById("sessions-label").innerHTML = `${count === 1 ? "session" : "sessions"}<br>completed`;
    document.getElementById("minutes-count").innerHTML = `${minutes}<span class="stat-unit">m</span>`;
    document.getElementById("goal-count").innerHTML = `${Math.min(weeklyCount, state.target)}<span class="stat-unit">/${state.target}</span>`;
    document.getElementById("weekly-progress").style.width = `${Math.min(100, weeklyCount / state.target * 100)}%`;
    document.getElementById("goal-message").textContent = weeklyCount >= state.target ? "Weekly target reached — well done." : count === 0 ? "Your first session is a win." : `${Math.max(0, state.target - weeklyCount)} more to your weekly target.`;
  }

  function isInCurrentWeek(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const start = new Date(now);
    start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(start.getDate() + 7);
    return date >= start && date < end;
  }

  function sessionForDay(day) {
    const schedule = getSchedule();
    const slot = schedule.indexOf(day);
    if (slot < 0) return "A";
    const completedOnDay = state.workouts.filter((workout) => isInCurrentWeek(workout.date) && new Date(workout.date).getDay() === (day + 1) % 7);
    if (completedOnDay.length) return completedOnDay[completedOnDay.length - 1].session;
    const next = getNextSession();
    const nextSlot = schedule.indexOf(next.day);
    const offset = (slot - nextSlot + schedule.length) % schedule.length;
    return (state.workouts.length + offset) % 2 === 0 ? "A" : "B";
  }

  function renderPlan() {
    document.querySelectorAll("[data-target]").forEach((button) => {
      const selected = Number(button.dataset.target) === state.target;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    document.querySelectorAll("[data-training-location]").forEach((button) => {
      const selected = button.dataset.trainingLocation === state.trainingLocation;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    document.querySelectorAll("[data-training-style]").forEach((button) => {
      const selected = button.dataset.trainingStyle === state.trainingStyle;
      button.classList.toggle("selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    document.getElementById("training-location-switch").hidden = state.trainingStyle !== "strength";
    document.getElementById("training-location-help").hidden = state.trainingStyle === "strength";
    document.getElementById("timing-note-copy").innerHTML = state.trainingStyle !== "strength"
      ? `<strong>Time estimate:</strong> around 20–30 minutes for the ${state.trainingStyle === "boxercise" ? "low-impact, non-contact boxercise" : "bodyweight"} session, including an easy warm-up and recovery breaks. Move at your own pace; optional variations take extra time.`
      : state.trainingLocation === "home"
        ? "<strong>Time estimate:</strong> around 20–30 minutes for the short home strength session; pace and optional equipment change the timing. A gentle walk or treadmill session may be used for the warm-up."
      : "<strong>Time estimate:</strong> around 35–40 minutes for the five-machine core session; allow 50–60 minutes if setup, rests and a slower pace take longer. Optional add-ons need extra time. The gentle walk home (~20 minutes) is optional cool-down time.";
    const schedule = getSchedule();
    const planList = document.getElementById("schedule-list");
    const rows = DAY_NAMES.map((day, index) => {
      const planned = schedule.includes(index);
      const completed = planned && state.workouts.some((workout) => new Date(workout.date).getDay() === (index + 1) % 7 && isInCurrentWeek(workout.date));
      const session = sessionForDay(index);
      const location = getTrainingLocation();
      const cardio = getCardio(session, location);
      const workoutType = state.trainingStyle === "boxercise"
        ? "low-impact, non-contact boxercise"
        : state.trainingStyle === "bodyweight"
          ? "bodyweight training"
          : state.trainingLocation === "home" ? "bodyweight & optional home equipment" : "strength machines";
      return `<button class="schedule-row${planned ? " planned" : ""}${completed ? " done" : ""}${selectedPlanDay === index ? " selected" : ""}" data-plan-day="${index}" aria-pressed="${selectedPlanDay === index}">
        <span class="schedule-day"><span>${DAY_SHORT[index]}</span><strong>${day}</strong></span>
        <span class="schedule-session"><strong>${planned ? `Session ${session} · ${cardio.name}` : "Rest & recover"}</strong><span>${planned ? `${cardio.duration} warm-up · ${workoutType}` : "Light movement if you feel like it"}</span></span>
        <span class="schedule-status">${completed ? "Done ✓" : planned ? "Planned" : "Rest day"}</span>
      </button>`;
    }).join("");
    planList.innerHTML = `<div class="schedule-head"><span>DAY</span><span>YOUR PLAN</span><span>STATUS</span></div>${rows}`;
    renderPlanDetail(selectedPlanDay);
  }

  function renderPlanDetail(day) {
    const planned = getSchedule().includes(day);
    const session = sessionForDay(day);
    const detail = document.getElementById("plan-session-detail");
    if (!planned) {
      detail.innerHTML = `<span class="session-tag">REST & RECOVER</span><h2>A day to recharge.</h2><p>${DAY_NAMES[day]} is an unplanned day. Rest is part of the routine — choose gentle movement only if it feels good.</p><ul class="detail-list"><li>Take an easy walk if you want to.</li><li>Drink water and let your body recover.</li><li>Feeling very sore? Give yourself more rest.</li></ul>`;
      return;
    }
    const location = getTrainingLocation();
    const cardio = getCardio(session, location);
    const coreExercises = getCoreExercises(location);
    const addOns = getWorkoutExercises(location).slice(coreExercises.length);
    const addOnLine = addOns.length
      ? `${addOns.map((exercise) => `<li>${esc(exercise.name)} · ${getSetCount(exercise)} × ${esc(exercise.repLabel)}</li>`).join("")}<li>Allow extra time for optional movements</li>`
      : "";
    const core = state.trainingStyle === "boxercise"
      ? `${coreExercises.length} non-contact boxercise drills · 2 sets each`
      : state.trainingStyle === "bodyweight"
        ? `${coreExercises.length} bodyweight movements · 2 × 8 each`
        : state.trainingLocation === "home" ? "3 bodyweight movements · 2 × 8 each" : "5 core machines · 3 × 10 each";
    const warmUp = `${cardio.duration} easy warm-up`;
    const safety = state.trainingStyle === "boxercise"
      ? "<li>Keep punches light and in the air; no contact, bag work, weights, or jumping</li>"
      : "";
    detail.innerHTML = `<span class="session-tag">${esc(getTrainingStyleLabel())} · SESSION ${session} · ${DAY_NAMES[day].toUpperCase()}</span><h2>${state.trainingStyle === "boxercise" ? "Boxercise & movement" : state.trainingStyle === "bodyweight" ? "Bodyweight training" : `${cardio.name} &amp; strength`}</h2><p>${cardio.cue}</p><ul class="detail-list"><li>${warmUp}</li><li>2–3 min of gentle mobility</li><li>${core}</li>${safety}${addOnLine}<li>~5 min relaxed cool-down stretches</li></ul><div class="session-detail-actions"><button class="button button-dark" data-start-session="${session}">Start session ${session} <span aria-hidden="true">↗</span></button><button class="text-button" data-open-exercise-picker>Choose exercises</button></div>`;
  }

  function renderTracking() {
    const count = state.workouts.length;
    const minutes = state.workouts.reduce((total, workout) => total + (Number(workout.minutes) || 0), 0);
    const weekCount = sessionsThisWeek();
    document.getElementById("tracking-stats").innerHTML = `
      <article class="card tracking-stat"><p class="eyebrow">SESSIONS</p><strong>${count}</strong><span>times you showed up</span></article>
      <article class="card tracking-stat"><p class="eyebrow">TIME IN MOTION</p><strong>${minutes}<small class="stat-unit"> min</small></strong><span>your movement adds up</span></article>
      <article class="card tracking-stat"><p class="eyebrow">THIS WEEK</p><strong>${Math.min(weekCount, state.target)}<small class="stat-unit"> / ${state.target}</small></strong><span>${weekCount >= state.target ? "your weekly goal is met" : "sessions toward your goal"}</span></article>`;
    const historyList = document.getElementById("history-list");
    document.getElementById("history-count").textContent = `${count} ${count === 1 ? "session" : "sessions"}`;
    document.getElementById("clear-history").hidden = count === 0;
    const historyToggle = document.getElementById("toggle-history");
    historyToggle.hidden = count <= 12;
    historyToggle.textContent = historyExpanded ? "Show recent" : `Show all (${count})`;
    if (count === 0) {
      historyList.innerHTML = `<div class="empty-state"><span aria-hidden="true">✳</span><strong>Your story starts here.</strong><p>Finish your first workout and it will appear here.</p></div>`;
    } else {
      const entries = state.workouts.map((workout, index) => ({ workout, index })).reverse();
      historyList.innerHTML = (historyExpanded ? entries : entries.slice(0, 12)).map(({ workout, index }) => {
        const doneSets = workout.exercises.reduce((total, exercise) => total + exercise.sets.filter((set) => set.done).length, 0);
        const totalSets = workout.exercises.reduce((total, exercise) => total + exercise.sets.length, 0);
        const full = totalSets > 0 && doneSets === totalSets;
        return `<div class="history-row"><span class="history-symbol" aria-hidden="true">${full ? "✓" : "↗"}</span><div><strong>${esc(getTrainingStyleLabel(workout.trainingStyle, workout.location))} · Session ${workout.session} · ${getCardio(workout.session, workout.location, workout.trainingStyle).name}</strong><small>${formatDate(workout.date, { weekday: "short", month: "short", day: "numeric" })} · ${doneSets}/${totalSets} sets logged${workout.notes ? ` · ${esc(workout.notes)}` : ""}</small></div><span>${Number(workout.minutes) || 0} min</span><button class="history-delete-button" data-delete-workout="${index}" aria-label="Delete session from ${formatDate(workout.date, { month: "long", day: "numeric", year: "numeric" })}">×</button></div>`;
      }).join("");
    }
    renderProgressChart();
    renderProgressCalendar();
    const goalName = state.goal === "custom" && state.customGoal ? state.customGoal : PREFERENCE_GOALS[state.goal];
    document.getElementById("goals-summary").textContent = goalName ? `Your focus: ${goalName}. Keep the routine gentle and consistent.` : "Set a personal goal to keep your plan focused on what matters to you.";
    document.getElementById("suggestions-list").innerHTML = getProgressionSuggestions().map((name) =>
      `<div class="suggestion"><strong>${esc(name)} · ready to consider</strong>You've met the controlled 3 × 10 + 2 reps-in-reserve guideline in two sessions. If it feels comfortable, ask an instructor and try just the smallest available increment.</div>`
    ).join("");
  }

  function getWeeklySessionCounts() {
    const now = new Date();
    const currentMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
    currentMonday.setHours(0, 0, 0, 0);
    return Array.from({ length: 8 }, (_, index) => {
      const start = new Date(currentMonday);
      start.setDate(currentMonday.getDate() - (7 * (7 - index)));
      const end = new Date(start);
      end.setDate(start.getDate() + 7);
      const count = state.workouts.filter((workout) => {
        const date = new Date(workout.date);
        return date >= start && date < end;
      }).length;
      return { start, count };
    });
  }

  function renderProgressChart() {
    const chart = document.getElementById("progress-chart");
    const weeks = getWeeklySessionCounts();
    const maxCount = Math.max(state.target, ...weeks.map((week) => week.count), 1);
    const goalPosition = Math.min(100, state.target / maxCount * 100);
    const bars = weeks.map(({ start, count }) => {
      const height = count === 0 ? 0 : Math.max(4, count / maxCount * 100);
      const label = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(start);
      return `<div class="chart-column" title="${label}: ${count} ${count === 1 ? "session" : "sessions"}"><span class="chart-value">${count || ""}</span><div class="chart-bar-track"><span class="chart-bar" style="--bar-height:${height}%"></span></div><span class="chart-week-label">${esc(label)}</span></div>`;
    }).join("");
    chart.innerHTML = `<div class="chart-goal-legend"><span class="chart-goal-key"></span>${state.target} session weekly target</div><div class="chart-plot" role="img" aria-label="Workout sessions per week over the last eight weeks. The dashed line marks your ${state.target} session goal." style="--goal-position:${goalPosition}%"><div class="chart-gridline chart-gridline-top"></div><div class="chart-gridline chart-gridline-middle"></div><div class="chart-goal-line"><span>GOAL</span></div><div class="chart-columns">${bars}</div><div class="chart-axis-labels"><span>${maxCount}</span><span>${Math.round(maxCount / 2)}</span><span>0</span></div></div>`;
    const plotHeight = chart.querySelector(".chart-columns").clientHeight;
    chart.querySelector(".chart-goal-line").style.setProperty("--goal-offset", `${Math.round(plotHeight * goalPosition / 100)}px`);
  }

  function renderProgressCalendar() {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const monthStart = new Date(year, month, 1);
    const dayCount = new Date(year, month + 1, 0).getDate();
    const counts = new Map();
    state.workouts.forEach((workout) => {
      const key = toDateKey(new Date(workout.date));
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    document.getElementById("calendar-month-label").textContent = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(monthStart);
    const headings = CALENDAR_DAY_NAMES.map((day) => `<span class="calendar-weekday" aria-hidden="true">${day}</span>`).join("");
    const blankDays = Array.from({ length: monthStart.getDay() }, () => `<span class="calendar-empty" aria-hidden="true"></span>`).join("");
    const todayKey = toDateKey(new Date());
    const days = Array.from({ length: dayCount }, (_, index) => {
      const day = index + 1;
      const date = new Date(year, month, day);
      const key = toDateKey(date);
      const workouts = counts.get(key) || 0;
      const selected = key === selectedCalendarDate;
      const label = `${new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(date)}${workouts ? `, ${workouts} ${workouts === 1 ? "workout" : "workouts"}` : ", no workouts"}`;
      return `<button class="calendar-day${workouts ? " has-workout" : ""}${selected ? " selected" : ""}${key === todayKey ? " today" : ""}" data-calendar-date="${key}" aria-label="${esc(label)}" aria-pressed="${selected}"><span>${day}</span>${workouts ? `<i aria-hidden="true">${workouts}</i>` : ""}</button>`;
    }).join("");
    document.getElementById("progress-calendar").innerHTML = headings + blankDays + days;
    const selectedDate = new Date(`${selectedCalendarDate}T12:00:00`);
    const selectedWorkouts = state.workouts.filter((workout) => toDateKey(new Date(workout.date)) === selectedCalendarDate);
    const detail = document.getElementById("calendar-day-detail");
    const dateLabel = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(selectedDate);
    detail.innerHTML = selectedWorkouts.length
      ? `<strong>${esc(dateLabel)}</strong><span>${selectedWorkouts.length} ${selectedWorkouts.length === 1 ? "session" : "sessions"} completed</span>`
      : `<strong>${esc(dateLabel)}</strong><span>No workouts logged</span>`;
  }

  function getProgressionSuggestions() {
    return EXERCISES.filter((exercise) => {
      const records = state.workouts.filter((workout) => workout.location !== "home").slice().reverse().map((workout) => workout.exercises.find((entry) => entry.name === exercise.name)).filter(Boolean);
      if (records.length < 2) return false;
      return records.slice(0, 2).every((record) => record.controlled === true && record.sets.length === 3 && record.sets.every((set) => set.done && Number(set.reps) === 10 && Number(set.rir) >= 2));
    }).map((exercise) => exercise.name);
  }

  function renderAll() {
    renderHeader();
    renderDashboard();
    renderPlan();
    renderTracking();
    renderLibrary();
    renderExercisePicker();
    renderFeedback();
    renderReleaseNotes();
  }

  function showView(name) {
    if (activeWorkout && name !== "workout") {
      const leave = window.confirm("Leave your current workout? Your checked sets won't be saved until you finish.");
      if (!leave) return;
      stopTimer();
      activeWorkout = null;
    }
    document.querySelectorAll(".view").forEach((view) => view.classList.toggle("active", view.id === `${name}-view`));
    document.querySelectorAll("[data-view]").forEach((button) => {
      const active = button.dataset.view === name;
      button.classList.toggle("active", active);
      if (button.classList.contains("nav-link")) {
        if (active) button.setAttribute("aria-current", "page");
        else button.removeAttribute("aria-current");
      }
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (name !== "workout") renderAll();
    if (name === "feedback") void loadFeedback(true);
  }

  function startWorkout(session) {
    stopTimer();
    const trainingStyle = state.trainingStyle;
    const location = getTrainingLocation(trainingStyle);
    activeWorkout = { session: session || (state.workouts.length % 2 === 0 ? "A" : "B"), location, trainingStyle, index: 0, exercises: getWorkoutExercises(location, trainingStyle), sets: {}, controlled: {}, startedAt: Date.now(), finished: false };
    renderWorkout();
    showView("workout");
  }

  function getCurrentExercise() {
    if (!activeWorkout || activeWorkout.index < 2 || activeWorkout.index >= activeWorkout.exercises.length + 2) return null;
    return activeWorkout.exercises[activeWorkout.index - 2];
  }

  function renderWorkout() {
    if (!activeWorkout) return;
    const content = document.getElementById("workout-content");
    const session = activeWorkout.session;
    const cardio = getCardio(session, activeWorkout.location, activeWorkout.trainingStyle);
    document.getElementById("workout-session-chip").textContent = `${getTrainingStyleLabel(activeWorkout.trainingStyle, activeWorkout.location).toUpperCase()} · SESSION ${session} · ${cardio.name.toUpperCase()}`;
    if (activeWorkout.finished) {
      const doneSets = Object.values(activeWorkout.sets).flat().filter((set) => set.done).length;
      const totalSets = activeWorkout.exercises.reduce((total, exercise) => total + getSetCount(exercise), 0);
      const minutes = Math.max(1, Math.round((Date.now() - activeWorkout.startedAt) / 60000));
      content.innerHTML = `<div class="card session-complete"><span class="completion-mark" aria-hidden="true">✓</span><p class="eyebrow">YOU SHOWED UP</p><h1>That counts.<br><em>All of it.</em></h1><p>You made time for yourself and moved your body. That's worth celebrating — whether or not every set was finished.</p><div class="completion-stats"><div><strong>${doneSets}/${totalSets}</strong><span>sets checked</span></div><div><strong>${minutes}</strong><span>minutes here</span></div></div><button class="button button-dark" data-complete-workout>Save this session <span aria-hidden="true">↗</span></button></div>`;
      return;
    }
    const index = activeWorkout.index;
    const total = activeWorkout.exercises.length + 3;
    const percent = index / total * 100;
    if (index === 0) {
      const isTreadmill = cardio.name.toLowerCase().includes("treadmill");
      const inclineControl = isTreadmill ? `<div class="incline-control"><label for="treadmill-incline">Treadmill incline <span id="incline-value">0%</span></label><input id="treadmill-incline" type="range" min="0" max="12" step="0.5" value="0" aria-describedby="incline-help"><small id="incline-help">Starts flat. Increase only if it feels easy and comfortable; otherwise stay at 0%.</small></div>` : "";
      content.innerHTML = `<div class="workout-heading"><div><p class="eyebrow">YOUR WARM-UP · STEP 1 OF ${total}</p><h1>Easy does it.</h1></div><p class="welcome-copy">${cardio.cue}</p></div><div class="workout-progress"><span style="width:${percent}%"></span></div><div class="workout-layout"><article class="card exercise-panel"><div class="exercise-top"><span class="exercise-tag">CARDIO · ${cardio.duration}</span><span class="exercise-count"><strong>01</strong> / ${total}</span></div><h2>${cardio.name}</h2><p class="exercise-load"><strong>${cardio.details}</strong></p>${inclineControl}<div class="exercise-demo">${renderCardioDemo(session, activeWorkout.location)}<span class="demo-caption">EASY, CONVERSATIONAL PACE</span></div><div class="form-cues"><p class="eyebrow">A FEW GENTLE REMINDERS</p><ul class="cue-list"><li>Start slow and settle into a pace that feels comfortable.</li><li>You should be able to talk while you're moving.</li>${isTreadmill ? "<li>Start flat; use a safe walking alternative if you don't have a treadmill.</li>" : "<li>Keep the resistance easy while you learn the machine.</li>"}</ul></div></article><aside class="workout-side"><article class="card mobility-panel"><p class="eyebrow">NEXT UP · 2–3 MIN</p><h2>Wake up gently.</h2><p>Move through these at an easy pace. Keep every movement comfortable and pain-free.</p><div class="mobility-moves"><span>Arm circles</span><span>Shoulder rolls</span><span>Torso twists</span><span>Shallow hip hinges</span><span>Easy knee bends</span></div></article><article class="card finish-card"><span class="finish-symbol" aria-hidden="true">↗</span><h2>Ready to move on?</h2><p>Take your time. When your warm-up feels good, continue to the mobility check-in.</p><button class="button button-dark" data-next>Warm-up complete <span aria-hidden="true">→</span></button></article><div class="session-safety"><span class="safety-icon" aria-hidden="true">!</span><p><strong>Stop if you feel unwell.</strong> Pause for chest discomfort, dizziness, unusual breathlessness, or sharp pain.</p></div></aside></div>`;
      content.querySelector(".exercise-panel").insertAdjacentHTML("beforeend", renderVideoSearchLink(cardio.name));
      const profileReminder = renderProfileSafetyReminder();
      if (profileReminder) content.querySelector(".workout-side").insertAdjacentHTML("afterbegin", profileReminder);
      return;
    }
    if (index === 1) {
      const coreExercises = getCoreExercises(activeWorkout.location, activeWorkout.trainingStyle);
      const addOnCount = activeWorkout.exercises.length - coreExercises.length;
      const addOnMessage = addOnCount ? ` ${addOnCount} selected add-on${addOnCount === 1 ? " comes" : "s come"} after the core routine, at 2 sets of 8 each.` : "";
      const addOnChips = activeWorkout.exercises.slice(coreExercises.length).map((exercise) => `<span>${esc(exercise.name)}</span>`).join("");
      const coreDescription = activeWorkout.trainingStyle === "boxercise"
        ? `${coreExercises.length} low-impact, non-contact drills · 2 sets each.`
        : activeWorkout.trainingStyle === "bodyweight"
          ? `${coreExercises.length} bodyweight movements · 2 × 8.`
          : activeWorkout.location === "home" ? `${coreExercises.length} bodyweight movements · 2 × 8.` : `${coreExercises.length} machines · 3 × 10.`;
      const restDescription = activeWorkout.location === "home" ? "Rest 45–90 sec between sets and take 1.5–2 minutes between movements." : "Rest 45–60 sec between most sets, 60–90 sec on leg press, and 1.5–2 minutes between machines.";
      const equipmentPrompt = activeWorkout.trainingStyle === "boxercise"
        ? "<strong>Non-contact only:</strong> clear a non-slip space; use no bag, weights, sparring, jumping or forceful punches."
        : activeWorkout.location === "home" ? "<strong>Check your space:</strong> use a stable chair or bench and clear the floor before starting." : "<strong>First time on a machine?</strong> Ask a gym instructor to show you the seat, pin and safe range.";
      content.innerHTML = `<div class="workout-heading"><div><p class="eyebrow">MOBILITY · STEP 2 OF ${total}</p><h1>Find your range.</h1></div><p class="welcome-copy">A couple minutes is enough. These easy movements are a warm hello to your joints — not a stretch test.</p></div><div class="workout-progress"><span style="width:${percent}%"></span></div><div class="workout-layout"><article class="card exercise-panel"><div class="exercise-top"><span class="exercise-tag">GENTLE MOVEMENT · 2–3 MIN</span><span class="exercise-count"><strong>02</strong> / ${total}</span></div><h2>A little mobility.</h2><p class="exercise-load"><strong>Keep it shallow &amp; easy</strong></p><div class="exercise-demo">${renderMobilityDemo()}<span class="demo-caption">MOVE WITHOUT PAIN</span></div>${renderJointComfortCue()}<div class="form-cues"><p class="eyebrow">MOVE WITH EASE</p><ul class="cue-list"><li>Arm circles and shoulder rolls — small, relaxed movements.</li><li>Gentle torso twists without forcing your range.</li><li>Shallow hip hinges and knee bends, only as comfortable.</li></ul></div></article><aside class="workout-side"><article class="card mobility-panel"><p class="eyebrow">YOUR CORE ROUTINE</p><h2>${coreDescription}</h2><p>${restDescription} Use a comfortable, controlled pace.${esc(addOnMessage)}</p>${addOnChips ? `<div class="selected-exercise-chips">${addOnChips}</div>` : ""}<button class="text-button mobility-picker-button" data-open-exercise-picker>Choose exercises <span aria-hidden="true">↗</span></button></article><article class="card finish-card"><span class="finish-symbol" aria-hidden="true">✓</span><h2>You're ready.</h2><p>Choose a movement, check your setup and move through one exercise at a time.</p><button class="button button-dark" data-next>Start with ${esc(activeWorkout.exercises[0].name)} <span aria-hidden="true">→</span></button></article><div class="session-safety"><span class="safety-icon" aria-hidden="true">!</span><p>${equipmentPrompt}</p></div></aside></div>`;
      return;
    }
    if (index < total - 1) {
      renderExerciseStep(content, index, total);
      enhanceRestTimer(content);
      return;
    }
    const timing = activeWorkout.location === "home" ? "A short home session may take around 20–30 minutes, depending on your pace and rest. Add-ons take extra time." : "Plan roughly 35–40 minutes for the session in the gym; allow 50–60 minutes if setup and rests take longer.";
    const hygiene = activeWorkout.location === "home" ? "Keep your floor space clear and put weights down carefully." : "Drink water and wipe down machines before you leave.";
    content.innerHTML = `<div class="workout-heading"><div><p class="eyebrow">COOL-DOWN · STEP ${total} OF ${total}</p><h1>Ease back out.</h1></div><p class="welcome-copy">Finish with a few gentle stretches, a drink of water, and a moment to notice how you feel.</p></div><div class="workout-progress"><span style="width:${percent}%"></span></div><div class="workout-layout"><article class="card exercise-panel"><div class="exercise-top"><span class="exercise-tag">COOL-DOWN · ABOUT 5 MIN</span><span class="exercise-count"><strong>${String(total).padStart(2, "0")}</strong> / ${total}</span></div><h2>Leave some room to breathe.</h2><p class="exercise-load"><strong>Easy, comfortable stretches</strong></p><div class="exercise-demo">${renderMobilityDemo()}<span class="demo-caption">NO BOUNCING · NO PAIN</span></div>${renderJointComfortCue()}<div class="form-cues"><p class="eyebrow">A QUIET FINISH</p><ul class="cue-list"><li>Choose a few gentle stretches for the muscles you used.</li><li>Hold only to a comfortable, gentle stretch; never pull or force a joint farther.</li><li>Drink some water and notice how your body feels.</li></ul></div></article><aside class="workout-side"><article class="card mobility-panel"><p class="eyebrow">A NOTE ON TIMING</p><h2>You set the pace.</h2><p>${timing} A slower pace is completely fine.</p></article><article class="card finish-card"><span class="finish-symbol" aria-hidden="true">✳</span><h2>That's your session.</h2><p>Check off any stretches you did, then save your visit to your history.</p><button class="button button-dark" data-finish>Finish &amp; save <span aria-hidden="true">✓</span></button></article><div class="session-safety"><span class="safety-icon" aria-hidden="true">!</span><p><strong>${hygiene}</strong> Take care as you finish.</p></div></aside></div>`;
  }

  function renderExerciseStep(content, index, total) {
    const exerciseIndex = index - 2;
    const exercise = activeWorkout.exercises[exerciseIndex];
    const setCount = getSetCount(exercise);
    const targetReps = getTargetReps(exercise);
    const targetDescription = exercise.repLabel || String(targetReps);
    const rows = activeWorkout.sets[exercise.name] || Array.from({ length: setCount }, () => ({ reps: Number(targetReps), rir: 2, done: false }));
    activeWorkout.sets[exercise.name] = rows;
    const rest = exercise.rest || (exerciseIndex === 2 ? "60–90 sec between sets" : "45–60 sec between sets");
    const equipment = exercise.category || exercise.machine;
    const formReminder = activeWorkout.location === "home"
      ? "Check that nearby furniture and equipment are stable; clear the floor before moving."
      : exercise.category ? "Use a comfortable range; ask an instructor if setup is unfamiliar." : "Selector pin secure, hydration nearby, wipe the machine after.";
    const styleLabel = activeWorkout.trainingStyle === "boxercise" ? "BOXERCISE" : activeWorkout.trainingStyle === "bodyweight" ? "BODYWEIGHT" : "STRENGTH";
    content.innerHTML = `<div class="workout-heading"><div><p class="eyebrow">${styleLabel} · STEP ${index + 1} OF ${total}</p><h1>One rep at a time.</h1></div><p class="welcome-copy">${setCount} sets of ${esc(targetDescription)} at a comfortable pace. Take your time between sets and between exercises. You can always pause or stop.</p></div><div class="workout-progress"><span style="width:${index / total * 100}%"></span></div><div class="workout-layout"><article class="card exercise-panel"><div class="exercise-top"><span class="exercise-tag">${esc(equipment)} · ${setCount} × ${esc(targetDescription)}</span><span class="exercise-count"><strong>${String(exerciseIndex + 3).padStart(2, "0")}</strong> / ${total}</span></div><h2>${esc(exercise.name)}</h2><span class="exercise-load${exercise.warning ? " warning" : ""}"><strong>${esc(exercise.load)}</strong></span><div class="exercise-demo">${renderExerciseDemo(exercise.demo)}<span class="demo-caption">CONTROLLED · COMFORTABLE RANGE</span></div>${renderJointComfortCue()}<div class="form-cues"><p class="eyebrow">SET UP &amp; MOVE WELL</p><ul class="cue-list">${exercise.cues.map((cue) => `<li>${esc(cue)}</li>`).join("")}</ul><p class="breath-tip"><strong>Breathing &amp; tempo:</strong> ${esc(exercise.breath)} ${esc(formReminder)}</p>${renderVideoSearchLink(exercise.name)}</div></article><aside class="workout-side"><article class="card sets-panel"><div class="card-heading"><div><p class="eyebrow">YOUR SETS</p><h2>Log your reps.</h2></div><span class="exercise-count">${rows.filter((row) => row.done).length}/${setCount} ✓</span></div><p class="sets-help">Mark each completed set. RIR = reps you feel you could still do; aim to finish with 2 or more in reserve. ${esc(rest)}.</p><div class="set-labels"><span>SET</span><span>REPS</span><span>REPS LEFT</span><span>✓</span></div>${rows.map((row, setIndex) => `<div class="set-row" data-set-row="${setIndex}"><span class="set-label">Set ${setIndex + 1}</span><label><span class="visually-hidden">Set ${setIndex + 1} reps</span><input type="number" min="0" max="99" inputmode="numeric" value="${esc(row.reps)}" data-set-field="reps" data-set-index="${setIndex}" aria-label="Set ${setIndex + 1} repetitions"></label><label><span class="visually-hidden">Set ${setIndex + 1} reps in reserve</span><input type="number" min="0" max="20" inputmode="numeric" value="${esc(row.rir)}" data-set-field="rir" data-set-index="${setIndex}" aria-label="Set ${setIndex + 1} reps left in reserve"></label><input class="set-done" type="checkbox" ${row.done ? "checked" : ""} data-set-field="done" data-set-index="${setIndex}" aria-label="Mark set ${setIndex + 1} completed"></div>`).join("")}<label class="controlled-check"><input type="checkbox" data-controlled-exercise="${esc(exercise.name)}" ${activeWorkout.controlled[exercise.name] ? "checked" : ""}><span>I kept all ${setCount} sets smooth and controlled.</span></label><div class="workout-actions"><button class="button button-outline" data-prev>Previous</button><button class="button button-dark" data-next>${exerciseIndex === activeWorkout.exercises.length - 1 ? "Cool down" : "Next exercise"} <span aria-hidden="true">→</span></button></div></article><article class="card timer-card"><div class="timer-copy"><p class="eyebrow">REST TIMER</p><p>1.5–2 min between exercises</p></div><span class="timer-readout" id="timer-readout">01:00</span><button class="button button-outline" data-timer="60">Start 1 min</button></article><div class="session-safety"><span class="safety-icon" aria-hidden="true">!</span><p><strong>Sharp pain, numbness or painful clicking?</strong> Stop that movement. Ask an instructor to check the setup before trying again.</p></div></aside></div>`;
    content.querySelector(".form-cues").insertAdjacentHTML("beforeend", renderGripReminder(exercise));
  }

  function enhanceRestTimer(content) {
    const timerCard = content.querySelector(".timer-card");
    const startButton = timerCard && timerCard.querySelector("[data-timer]");
    if (!startButton) return;
    const select = document.createElement("select");
    select.id = "timer-duration";
    select.setAttribute("aria-label", "Rest timer duration");
    [["45", "45 sec"], ["60", "1 min"], ["90", "1 min 30 sec"], ["120", "2 min"]].forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      if (value === "60") option.selected = true;
      select.append(option);
    });
    timerCard.insertBefore(select, startButton);
    startButton.textContent = "Start";
    timerRemaining = 60;
  }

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

  function renderCardioDemo(session, location) {
    if (location === "home") {
      return `${svgStart("Person walking at an easy pace at home or outside")}
        <path class="machine-light" d="M37 143h174"/>
        <circle class="head" cx="121" cy="48" r="8"/><path class="person moving" d="m119 59-5 30 14 20m-14-20-20 13m20-13 20-12m-20 22-9 25m13-15 20 16m-28-65 13 3m-13-3-7 3"/>
      </svg>`;
    }
    if (location !== "home" && session === "A") {
      return `${svgStart("Person using an elliptical trainer")}
        <path class="machine" d="M99 143h82m-66 0 15-28 15 28m-15-28-4-31m5 31 30-7m-31 6-26 19m2-45 3 48m-8 5a8 8 0 1 0 16 0 8 8 0 1 0-16 0m47 0a8 8 0 1 0 16 0 8 8 0 1 0-16 0m-49-57 14-13m34 0 12 13"/>
        <circle class="head" cx="141" cy="51" r="8"/><path class="person moving" d="m139 61-9 28 17 20m-17-20-20 16m30-13 19-17m-30 14 12 28m-10-56 13 4m-13-4-9 3"/>
      </svg>`;
    }
    return `${svgStart("Person walking at an easy pace on a flat treadmill")}
      <path class="machine" d="M52 132h124l-13 11H62zm20-8 10-49h74l12 49m-91-49-8-10h86l8 10M91 125l8-47m49 47-9-47"/>
      <circle class="head" cx="120" cy="47" r="8"/><path class="person moving" d="m118 58-5 30 14 20m-14-20-19 13m19-13 20-12m-20 22-9 25m13-15 20 16m-28-65 13 3m-13-3-7 3"/>
    </svg>`;
  }

  function renderMobilityDemo() {
    return `${svgStart("Simple illustration of a person doing a gentle warm-up")}
      <path class="machine-light" d="M30 143h180"/>
      <circle class="head" cx="120" cy="44" r="9"/><path class="person moving" d="m120 55-2 36m1-24-31-23m31 23 30-25m-31 49-21 26m21-26 19 27m-32-37-22-12m53 13 24-12"/>
    </svg>`;
  }

  function renderExerciseDemo(kind) {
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
      return `${start}${floor}<path class="demo-machine" d="M169 164v-42h37v42m-43 0h50"/><g class="demo-moving demo-chair-squat">${body}</g>${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "wall-pushup") {
      return `${start}${floor}<path class="demo-machine" d="M201 36v128"/><g class="demo-moving demo-wall-pushup"><circle class="demo-head" cx="87" cy="72" r="9"/><path class="demo-torso" d="m97 73 43 15-5 12-43-15z"/><path class="demo-pants" d="m134 97 20 24 20 2m-30-31 16-25 16-4"/><path class="demo-limb" d="m110 82 48 10 39-2m-48-2 34-21 25-2"/></g>${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "glute-bridge") {
      return `${start}${floor}<path class="demo-machine" d="M55 150h164"/><g class="demo-moving demo-glute-bridge"><circle class="demo-head" cx="74" cy="133" r="8"/><path class="demo-torso" d="M83 130h50l28-20 9 10-31 27H83z"/><path class="demo-pants" d="m160 119 27 21 15 3m-46-17 19 24 15 0"/></g>${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "bench-press") {
      return `${start}${floor}<path class="demo-machine" d="M57 147h164"/><path class="demo-pad" d="M75 132h95"/><circle class="demo-head" cx="69" cy="119" r="8"/><path class="demo-torso" d="M79 116h65v16H79z"/><path class="demo-pants" d="M144 120h40l12 12h-52z"/><g class="demo-moving demo-bench-press"><path class="demo-limb" d="M103 118V85m29 33V85"/><path class="demo-active" d="M96 85h14m-7-7v14m22-7h14m-7-7v14"/></g>${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "kettlebell-deadlift") {
      return `${start}${floor}<g class="demo-moving demo-romanian-deadlift">${body}<path class="demo-active" d="M112 98q0-9 10-9t10 9v8h-20z"/><path class="demo-active" d="M117 89q5-7 10 0"/></g>${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "pulldown") {
      return `${start}${floor}${machineBase}<path class="demo-machine" d="M179 74V26h-65"/><circle class="demo-pulley" cx="114" cy="27" r="5"/>${body}
        <g class="demo-moving demo-pulldown"><path class="demo-machine-light" d="M114 31v5"/><path class="demo-active" d="M91 36h46"/><path class="demo-limb" d="m113 66-14-19-8-11m36 30 15-19 4-11"/><circle class="demo-joint" cx="99" cy="47" r="4"/><circle class="demo-joint" cx="145" cy="47" r="4"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "chest") {
      return `${start}${floor}<path class="demo-machine" d="M55 164h150M77 164v-63m0 63h64m-59-58h60"/><path class="demo-pad" d="M95 117h45m-3-7v30"/><circle class="demo-head" cx="123" cy="65" r="9"/>
        <path class="demo-torso" d="M114 77q10-6 19 0l7 31q-12 9-27 2z"/><path class="demo-pants" d="m115 109-8 23-12 3m36-25 12 20 17 1"/>
        <path class="demo-machine-light" d="M159 83h38"/>
        <g class="demo-moving demo-press"><path class="demo-limb" d="m132 83 18 4 18 1"/><circle class="demo-joint" cx="150" cy="87" r="4"/><path class="demo-active" d="M167 75v25m-8-18h16m-8 18h-8"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "leg") {
      return `${start}${floor}<path class="demo-machine" d="M50 164h165m-14 0-23-76m-56 76V121m0 0 44-28m-44 28-23-10"/><path class="demo-pad" d="M91 115l38-25m-40 29 5 7m37-33 5 7"/><circle class="demo-head" cx="73" cy="88" r="9"/>
        <path class="demo-torso" d="M80 96q8-7 15-1l28 22-8 10-28-13z"/><path class="demo-pants" d="m114 120 29-19 14-9m-45 29 18 12 17-8"/>
        <g class="demo-moving demo-leg-press"><path class="demo-active" d="M175 66v52m-9-46h18m-18 40h18"/><path class="demo-person" d="m122 121 32-27 17 1"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "row") {
      return `${start}${floor}${machineBase}<path class="demo-machine" d="M179 73v46m0-45h16"/><circle class="demo-head" cx="125" cy="62" r="9"/>
        <path class="demo-torso" d="M116 74q9-6 18 0l6 31q-13 8-29 0z"/><path class="demo-pants" d="m112 105-9 23-14 3m39-26 8 22 15 1"/>
        <g class="demo-moving demo-row"><path class="demo-limb" d="m132 82 22 9 14 8m-52-17-8 18-2 17"/><circle class="demo-joint" cx="154" cy="91" r="4"/><path class="demo-active" d="M169 99h13m-8-6 8 6-8 6"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "leg-curl") {
      return `${start}${floor}<path class="demo-machine" d="M47 164h163m-129 0v-43h62v43m0-39 24-22m-83 18h61"/><path class="demo-pad" d="M82 116h59m-56-5v10m52-10v10"/>
        <circle class="demo-head" cx="106" cy="59" r="9"/><path class="demo-torso" d="M98 71q9-6 18 0l12 34-28 9-12-29z"/><path class="demo-pants" d="m99 111 42 4 14 22m-55-27-9 28-8 2"/>
        <g class="demo-moving demo-leg-curl"><path class="demo-limb" d="m141 115 24 16"/><circle class="demo-joint" cx="141" cy="115" r="4"/><path class="demo-pad" d="m160 128 9 8-5 5-9-8z"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "shoulder") {
      return `${start}${floor}<path class="demo-machine" d="M48 164h161m-126 0V93m0 71h76m-74-58h73m-65-5v43"/><path class="demo-pad" d="M94 111h47m-43-5v10m39-10v10"/>
        <circle class="demo-head" cx="119" cy="56" r="9"/><path class="demo-torso" d="M110 68q9-6 18 0l8 40-28 0-7-32z"/><path class="demo-pants" d="m108 107-8 26-10 3m32-29 9 25 12 3"/>
        <g class="demo-moving demo-shoulder"><path class="demo-limb" d="m111 78-13-8-1-21m28 29 14-8 1-21"/><path class="demo-active" d="M92 48h11v-8m19 8h11v-8"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "pressdown") {
      return `${start}${floor}<path class="demo-machine" d="M53 164h158m-25 0V44h-34m32-1a6 6 0 1 0 12 0"/><path class="demo-machine-light" d="M174 49v26"/>
        <circle class="demo-head" cx="117" cy="58" r="9"/><path class="demo-torso" d="M108 70q9-6 18 0l8 42-29 0-7-34z"/><path class="demo-pants" d="m106 111-8 25-10 2m31-27 9 24 12 2"/>
        <g class="demo-moving demo-pressdown"><path class="demo-limb" d="m111 78 24 13 25 1m-45-14 20 18 25-3"/><circle class="demo-joint" cx="135" cy="91" r="4"/><path class="demo-active" d="M159 93v22m-6-5 6 6 6-6"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "dumbbell-curl") {
      return `${start}${floor}<path class="demo-machine" d="M52 164h158"/><circle class="demo-head" cx="124" cy="49" r="9"/>
        <path class="demo-torso" d="M115 61q9-6 18 0l6 43q-14 8-29 0z"/><path class="demo-pants" d="m112 104-9 24-14 3m39-27 8 22 15 1"/>
        <g class="demo-moving demo-dumbbell-curl"><path class="demo-limb" d="m114 76 16 15 14 1"/><circle class="demo-joint" cx="130" cy="91" r="4"/><path class="demo-limb" d="m144 92v-10m-5 1h10m-10 7h10"/></g>
        <path class="demo-limb" d="m132 76 8 15 14 1"/><path class="demo-active" d="M151 87h9m-4-5v10"/>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "goblet-squat") {
      return `${start}${floor}<path class="demo-machine" d="M61 164h119m6 0v-35h32v35"/><circle class="demo-head" cx="123" cy="52" r="9"/>
        <g class="demo-moving demo-goblet"><path class="demo-torso" d="M114 64q9-6 18 0l6 39q-14 8-29 0z"/><path class="demo-pants" d="m111 102-5 27-16 5m48-32 10 25 16 2"/><path class="demo-active" d="M119 77h14m-12-3v12m10-12v12"/></g>
        <path class="demo-limb" d="m115 72-16 18m33-18 17 18"/><circle class="demo-joint" cx="99" cy="90" r="4"/><circle class="demo-joint" cx="149" cy="90" r="4"/>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "floor-press") {
      return `${start}${floor}<path class="demo-machine" d="M48 147h174"/><path class="demo-pad" d="M73 135h94"/>
        <circle class="demo-head" cx="70" cy="122" r="8"/><path class="demo-torso" d="M80 119h65v16H80z"/><path class="demo-pants" d="M145 123h40l12 10h-50z"/>
        <g class="demo-moving demo-floor-press"><path class="demo-limb" d="M101 120V89m29 31V89"/><circle class="demo-joint" cx="101" cy="120" r="4"/><circle class="demo-joint" cx="130" cy="120" r="4"/><path class="demo-active" d="M94 89h14m-7-7v14m22-7h14m-7-7v14"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "leg-extension") {
      return `${start}${floor}<path class="demo-machine" d="M48 164h162m-125 0v-44h74v44m-74-43h76"/><path class="demo-pad" d="M89 116h54m-51-5v10m48-10v10"/>
        <circle class="demo-head" cx="103" cy="61" r="9"/><path class="demo-torso" d="M95 73q9-6 18 0l17 35-27 8-16-30z"/><path class="demo-pants" d="m100 114 43 2"/>
        <g class="demo-moving demo-leg-extension"><path class="demo-limb" d="m143 116 25 24"/><circle class="demo-joint" cx="143" cy="116" r="4"/><path class="demo-pad" d="m164 137 10 5-3 6-10-5z"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "pec-deck") {
      return `${start}${floor}<path class="demo-machine" d="M45 164h168m-18 0V83m-132 81V83m0 0h24m85 0h23"/><path class="demo-pad" d="M111 111h27m-23-5v10m19-10v10"/>
        <circle class="demo-head" cx="124" cy="53" r="9"/><path class="demo-torso" d="M115 65q9-6 18 0l7 43h-32z"/><path class="demo-pants" d="m108 108-8 27-9 2m34-29 9 27 10 2"/>
        <g class="demo-moving demo-pec-deck"><path class="demo-limb" d="m114 77-24 5-17 14m28-16-23 6-17 14m63-23 24 5 17 14m-28-16 23 6 17 14"/><circle class="demo-joint" cx="90" cy="82" r="4"/><circle class="demo-joint" cx="158" cy="82" r="4"/><path class="demo-active" d="M73 96h-9m9-7v18m102-11h9m-9-7v18"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "hip-abductor") {
      return `${start}${floor}<path class="demo-machine" d="M45 164h170m-135 0V94h93v70m-93-52h91"/><path class="demo-pad" d="M94 111h50m-46-5v10m42-10v10"/>
        <circle class="demo-head" cx="120" cy="56" r="9"/><path class="demo-torso" d="M111 68q9-6 18 0l7 40h-31z"/><path class="demo-pants" d="m106 108-12 25-8 2m43-27 12 25 8 2"/>
        <g class="demo-moving demo-hip-abductor"><path class="demo-limb" d="m112 105-18 25m27-25 18 25"/><circle class="demo-joint" cx="112" cy="105" r="4"/><circle class="demo-joint" cx="139" cy="105" r="4"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "lateral-raise") {
      return `${start}${floor}<circle class="demo-head" cx="124" cy="48" r="9"/><path class="demo-torso" d="M115 60q9-6 18 0l6 45q-14 8-29 0z"/><path class="demo-pants" d="m112 105-9 23-14 3m39-26 8 22 15 1"/>
        <g class="demo-moving demo-lateral-left"><path class="demo-limb" d="m115 76-16 22-16 7"/><path class="demo-active" d="m80 105-8 0m4-4v8"/></g>
        <g class="demo-moving demo-lateral-right"><path class="demo-limb" d="m133 76 16 22 16 7"/><path class="demo-active" d="m166 105 8 0m-4-4v8"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "supported-row") {
      return `${start}${floor}<path class="demo-machine" d="M146 164v-43h55v43m-55-27h55"/><path class="demo-pad" d="M148 118h50"/>
        <circle class="demo-head" cx="95" cy="59" r="9"/><path class="demo-torso" d="M101 71q9-6 18 0l31 32-19 18-34-30z"/><path class="demo-pants" d="m130 118-10 23-14 2m28-23 21 20 17 0"/>
        <path class="demo-limb" d="m108 79-19 25-8 17"/><g class="demo-moving demo-supported-row"><path class="demo-limb" d="m134 92 14 21 2 25"/><circle class="demo-joint" cx="148" cy="113" r="4"/><path class="demo-active" d="M145 137h14m-7-6v14"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "romanian-deadlift") {
      return `${start}${floor}<path class="demo-pants" d="m113 104-9 28-14 3m41-31 10 26 15 2"/>
        <g class="demo-moving demo-romanian-deadlift"><circle class="demo-head" cx="123" cy="47" r="9"/><path class="demo-torso" d="M114 59q9-6 18 0l6 45q-14 8-29 0z"/><path class="demo-limb" d="m116 75-8 25m22-25 7 25"/><path class="demo-active" d="M105 99v12m-5-7h10m20-5v12m-5-7h10"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "bird-dog") {
      return `${start}${floor}<path class="demo-machine" d="M53 151h158"/>
        <circle class="demo-head" cx="89" cy="106" r="8"/><path class="demo-torso" d="M98 103h60v13H98z"/><path class="demo-pants" d="m112 116-10 27m44-27 10 27"/>
        <g class="demo-moving demo-bird-dog"><path class="demo-limb" d="m107 108-17 19-17 0m55-21 25-16 27 0"/><path class="demo-active" d="M155 90h24m-7-7 7 7-7 7"/></g>
        <path class="demo-limb" d="m101 110-18 17m60-17 18 17"/>${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "calf-raise") {
      return `${start}${floor}<path class="demo-machine" d="M177 61v102m-8 0h16"/>
        <g class="demo-moving demo-calf-raise"><circle class="demo-head" cx="122" cy="46" r="9"/><path class="demo-torso" d="M113 58q9-6 18 0l6 43-29 0-5-34z"/><path class="demo-pants" d="m108 101-3 40m30-40 5 40"/><path class="demo-limb" d="m111 72-20 24m29-24 21 20m-37-22-12 5m49 17 20-29"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "dead-bug") {
      return `${start}${floor}<path class="demo-machine" d="M47 148h168"/>
        <g class="demo-moving demo-dead-bug"><circle class="demo-head" cx="72" cy="132" r="8"/><path class="demo-torso" d="M82 126h55v14H82z"/><path class="demo-limb" d="m101 126-8-28-13-5m29 34 8-29 13-7m-28 47 20 16 24 0m-20-16 19-15 17-1"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "wall-hinge") {
      return `${start}${floor}<path class="demo-machine" d="M191 39v124"/>
        <g class="demo-moving demo-wall-hinge"><circle class="demo-head" cx="124" cy="47" r="9"/><path class="demo-torso" d="M115 59q9-6 18 0l6 43q-14 8-29 0z"/><path class="demo-pants" d="m112 102-8 34-15 4m41-38 10 34 15 4"/><path class="demo-limb" d="m116 74-8 29m21-29 8 29"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "boxer-step") {
      return `${start}${floor}<g class="demo-moving demo-boxer-step"><circle class="demo-head" cx="124" cy="47" r="9"/><path class="demo-torso" d="M115 59q9-6 18 0l6 42q-14 8-29 0z"/><path class="demo-pants" d="m112 101-11 30-10 3m40-33 10 23 14 2"/><path class="demo-limb" d="m115 72-13 12 7 11m23-23 13 12-7 11"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "boxer-jab") {
      return `${start}${floor}<circle class="demo-head" cx="124" cy="47" r="9"/><path class="demo-torso" d="M115 59q9-6 18 0l6 42q-14 8-29 0z"/><path class="demo-pants" d="m112 101-11 30-10 3m40-33 10 23 14 2"/>
        <path class="demo-limb" d="m115 72-13 12 7 11"/><g class="demo-moving demo-boxer-jab"><path class="demo-limb" d="m133 72 14 12 22 0"/><path class="demo-active" d="M169 78h12m-6-6v12"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    if (kind === "boxer-combo") {
      return `${start}${floor}<circle class="demo-head" cx="124" cy="47" r="9"/><path class="demo-torso" d="M115 59q9-6 18 0l6 42q-14 8-29 0z"/><path class="demo-pants" d="m112 101-11 30-10 3m40-33 10 23 14 2"/>
        <g class="demo-moving demo-boxer-jab"><path class="demo-limb" d="m115 72-13 12 7 11"/><path class="demo-active" d="M107 92h10"/></g>
        <g class="demo-moving demo-boxer-cross"><path class="demo-limb" d="m133 72 14 12 22 0"/><path class="demo-active" d="M169 78h12"/></g>
        ${renderDemoGuide(labels[0], labels[2])}</svg>`;
    }
    return `${start}${floor}${machineBase}<circle class="demo-head" cx="124" cy="61" r="9"/>
      <path class="demo-torso" d="M115 73q9-6 18 0l6 32q-14 8-29 0z"/><path class="demo-pants" d="m112 105-9 23-14 3m39-26 8 22 15 1"/>
      <path class="demo-limb" d="m132 82 8 13"/><circle class="demo-joint" cx="140" cy="95" r="4"/>
      <g class="demo-moving demo-curl"><path class="demo-limb" d="m140 95 18 19"/><path class="demo-active" d="M153 109h14m-7-7v14"/></g>
      ${renderDemoGuide(labels[0], labels[2])}</svg>`;
  }

  function handleSetChange(event) {
    if (event.target.id === "treadmill-incline" && activeWorkout) {
      activeWorkout.treadmillIncline = Number(event.target.value);
      const inclineValue = document.getElementById("incline-value");
      if (inclineValue) inclineValue.textContent = `${Number(event.target.value)}%`;
      return;
    }
    if (event.target.id === "timer-duration") {
      if (!timerInterval) {
        timerRemaining = Number(event.target.value) || 60;
        const readout = document.getElementById("timer-readout");
        if (readout) readout.textContent = `${String(Math.floor(timerRemaining / 60)).padStart(2, "0")}:${String(timerRemaining % 60).padStart(2, "0")}`;
      }
      return;
    }
    if (event.target.matches("[data-controlled-exercise]") && activeWorkout) {
      activeWorkout.controlled[event.target.dataset.controlledExercise] = event.target.checked;
      return;
    }
    if (!activeWorkout || !event.target.matches("[data-set-field]")) return;
    const exercise = getCurrentExercise();
    if (!exercise) return;
    const index = Number(event.target.dataset.setIndex);
    const field = event.target.dataset.setField;
    const sets = activeWorkout.sets[exercise.name];
    if (!sets || !sets[index]) return;
    if (field === "done") sets[index].done = event.target.checked;
    else {
      const value = Number(event.target.value);
      sets[index][field] = Number.isFinite(value) && value >= 0 ? value : 0;
    }
    const count = document.querySelector(".sets-panel .exercise-count");
    if (count) count.textContent = `${sets.filter((set) => set.done).length}/${getSetCount(exercise)} ✓`;
  }

  function nextStep() {
    if (!activeWorkout) return;
    activeWorkout.index = Math.min(activeWorkout.index + 1, activeWorkout.exercises.length + 2);
    stopTimer();
    renderWorkout();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function previousStep() {
    if (!activeWorkout) return;
    activeWorkout.index = Math.max(0, activeWorkout.index - 1);
    stopTimer();
    renderWorkout();
  }

  function finishWorkout() {
    if (!activeWorkout) return;
    activeWorkout.finished = true;
    stopTimer();
    renderWorkout();
  }

  async function persistWorkout() {
    if (!activeWorkout) return;
    const exercises = activeWorkout.exercises.map((exercise) => ({
      name: exercise.name,
      controlled: Boolean(activeWorkout.controlled[exercise.name]),
      sets: (activeWorkout.sets[exercise.name] || Array.from({ length: getSetCount(exercise) }, () => ({ reps: Number(getTargetReps(exercise)), rir: 0, done: false }))).map((set) => ({
        reps: Number(set.reps) || 0,
        rir: Number(set.rir) || 0,
        done: Boolean(set.done)
      }))
    }));
    const doneSets = exercises.reduce((total, exercise) => total + exercise.sets.filter((set) => set.done).length, 0);
    const totalSets = exercises.reduce((total, exercise) => total + exercise.sets.length, 0);
    const minutes = Math.max(1, Math.round((Date.now() - activeWorkout.startedAt) / 60000));
    state.workouts.push({ date: new Date().toISOString(), session: activeWorkout.session, location: activeWorkout.location, trainingStyle: activeWorkout.trainingStyle, minutes, exercises, completedSets: doneSets });
    state.workouts = state.workouts.slice(-200);
    activeWorkout = null;
    renderAll();
    showView("dashboard");
    const saved = await saveState(true);
    showToast(saved
      ? doneSets === totalSets ? "Session saved. You did it — take a moment to feel proud." : "Session saved. Every bit of movement counts."
      : "This session is not synced yet. Keep this page open and retry from your account menu.");
  }

  function startTimer(seconds) {
    if (timerInterval) window.clearInterval(timerInterval);
    timerInterval = null;
    if (Number.isFinite(seconds)) timerRemaining = seconds;
    const readout = document.getElementById("timer-readout");
    if (!readout) return;
    const button = document.querySelector("[data-timer]");
    const update = () => {
      const minutes = Math.floor(timerRemaining / 60);
      const secs = timerRemaining % 60;
      readout.textContent = `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    };
    update();
    if (button) button.textContent = "Pause";
    timerInterval = window.setInterval(() => {
      timerRemaining -= 1;
      update();
      if (timerRemaining <= 0) {
        window.clearInterval(timerInterval);
        timerInterval = null;
        if (button) button.textContent = "Start";
        showToast("Rest timer done — continue when you feel ready.");
        if (navigator.vibrate) navigator.vibrate(150);
      }
    }, 1000);
  }

  function stopTimer() {
    if (timerInterval) window.clearInterval(timerInterval);
    timerInterval = null;
    const selected = document.getElementById("timer-duration");
    timerRemaining = Number(selected && selected.value) || 60;
    const readout = document.getElementById("timer-readout");
    if (readout) readout.textContent = `${String(Math.floor(timerRemaining / 60)).padStart(2, "0")}:${String(timerRemaining % 60).padStart(2, "0")}`;
    const button = document.querySelector("[data-timer]");
    if (button) button.textContent = "Start";
  }

  function showToast(message) {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(toastTimeout);
    toastTimeout = window.setTimeout(() => toast.classList.remove("show"), 3200);
  }

  function openSettings() {
    document.getElementById("goal-select").value = state.goal;
    document.getElementById("goal-custom").value = state.customGoal;
    document.getElementById("weekly-target").value = String(state.target);
    document.getElementById("profile-display-name").value = state.displayName || getProviderDisplayName().trim();
    document.getElementById("profile-age").value = state.age === null ? "" : String(state.age);
    document.getElementById("profile-weight").value = state.weight === null ? "" : String(state.weight);
    document.getElementById("profile-weight-unit").value = state.weightUnit;
    document.getElementById("health-consideration-options").innerHTML = HEALTH_CONSIDERATIONS.map(({ id, label }) => `
      <label class="health-option"><input type="checkbox" data-health-consideration="${esc(id)}" ${state.healthConsiderations.includes(id) ? "checked" : ""}><span>${esc(label)}</span></label>
    `).join("");
    updateProfileSafetyNote();
    document.getElementById("settings-dialog").showModal();
  }

  function updateProfileSafetyNote() {
    const age = Number(document.getElementById("profile-age").value);
    const selected = [...document.querySelectorAll("[data-health-consideration]:checked")].map((input) => input.dataset.healthConsideration);
    const hasHealthFlag = selected.some((id) => id !== "none");
    const under18 = Number.isInteger(age) && age > 0 && age < 18;
    const note = document.getElementById("profile-safety-note");
    const messages = [];
    if (under18) messages.push("Because you are under 18, involve a parent/guardian and clinician before starting.");
    if (hasHealthFlag) messages.push("You noted a health consideration; check with a clinician before starting or changing exercise.");
    note.textContent = messages.length ? `${messages.join(" ")} Your saved profile does not automatically adapt exercise or loads.` : "";
    note.hidden = messages.length === 0;
  }

  function downloadProgress() {
    const file = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), progress: state }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = `exercise-app-progress-${toDateKey(new Date())}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  async function deleteAllAccountData() {
    if (!currentUser || !supabase) return;
    if (!window.confirm("Delete all saved workouts, goals, profile details, and exercise choices from your account? This cannot be undone. Your sign-in account will remain active.")) return;
    await flushPendingSave();
    try {
      const { error } = await supabase.from("user_progress").delete().eq("user_id", currentUser.id);
      if (error) throw error;
    } catch (error) {
      console.error("Could not delete this account's progress.", error);
      showToast("Your account data could not be deleted. Please try again.");
      return;
    }
    state = createDefaultState();
    activeWorkout = null;
    selectedPlanDay = SCHEDULE_3[0];
    renderAll();
    setSyncStatus("All saved progress was deleted from your account.", false);
    document.getElementById("account-menu").open = false;
    showToast("All saved progress was deleted.");
  }

  function removeWorkout(index) {
    const workout = state.workouts[index];
    if (!workout) return;
    const date = formatDate(workout.date, { month: "long", day: "numeric", year: "numeric" });
    if (!window.confirm(`Delete the Session ${workout.session} workout from ${date}? This cannot be undone.`)) return;
    state.workouts.splice(index, 1);
    renderAll();
    void saveState(true).then((saved) => showToast(saved ? "Workout removed from your history." : "Workout removed here, but the change could not sync."));
  }

  function clearWorkoutHistory() {
    if (!state.workouts.length) return;
    if (!window.confirm("Delete all workout sessions from your history? Your goals, profile details, and exercise choices will stay saved.")) return;
    state.workouts = [];
    historyExpanded = false;
    renderAll();
    void saveState(true).then((saved) => showToast(saved ? "Workout history cleared." : "History cleared here, but the change could not sync."));
  }

  document.addEventListener("click", (event) => {
    const target = event.target.closest("button");
    if (!target) return;
    if (target.dataset.calendarNav) {
      calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + Number(target.dataset.calendarNav), 1);
      selectedCalendarDate = toDateKey(calendarMonth);
      renderProgressCalendar();
      return;
    }
    if (target.dataset.calendarDate) {
      selectedCalendarDate = target.dataset.calendarDate;
      renderProgressCalendar();
      return;
    }
    if (target.dataset.deleteWorkout !== undefined) {
      removeWorkout(Number(target.dataset.deleteWorkout));
      return;
    }
    if (target.id === "clear-history") {
      clearWorkoutHistory();
      return;
    }
    if (target.id === "toggle-history") {
      historyExpanded = !historyExpanded;
      renderTracking();
      return;
    }
    if (target.id === "clear-account-data") {
      void deleteAllAccountData();
      return;
    }
    if (target.id === "show-release-notes" || target.id === "show-release-notes-visible") {
      renderReleaseNotes();
      document.getElementById("release-notes-dialog").showModal();
      return;
    }
    if (target.id === "refresh-feedback") {
      void loadFeedback(true);
      return;
    }
    if (target.id === "feedback-load-more") {
      void loadFeedback(false);
      return;
    }
    if (target.hasAttribute("data-save-feedback-review")) {
      void saveFeedbackReview(target);
      return;
    }
    if (target.id === "export-progress") {
      downloadProgress();
      return;
    }
    if (target.dataset.view) {
      showView(target.dataset.view);
      return;
    }
    if (target.hasAttribute("data-open-exercise-picker")) {
      renderExercisePicker();
      document.getElementById("exercise-picker-dialog").showModal();
      return;
    }
    if (target.dataset.libraryFilter) {
      libraryFilter = target.dataset.libraryFilter;
      applyLibrarySearch();
      document.querySelectorAll("[data-library-filter]").forEach((button) => {
        const selected = button.dataset.libraryFilter === libraryFilter;
        button.classList.toggle("selected", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
      return;
    }
    if (target.dataset.toggleExercise) {
      const id = target.dataset.toggleExercise;
      const exists = state.addedExerciseIds.includes(id);
      state.addedExerciseIds = exists ? state.addedExerciseIds.filter((exerciseId) => exerciseId !== id) : [...state.addedExerciseIds, id];
      saveState();
      renderAll();
      showToast(exists ? "Removed from your plan." : "Added to your plan. You can change this anytime.");
      return;
    }
    if (target.dataset.libraryPlan) {
      if (target.dataset.libraryPlan === "boxercise") state.trainingStyle = "boxercise";
      else if (target.dataset.libraryPlan === "bodyweight") state.trainingStyle = "bodyweight";
      else {
        state.trainingStyle = "strength";
        if (target.dataset.libraryPlan === "strength-gym") state.trainingLocation = "gym";
      }
      libraryFilter = "all";
      selectedPlanDay = getSchedule()[0];
      saveState();
      showView("plan");
      showToast(`Your ${getTrainingStyleLabel()} plan is ready.`);
      return;
    }
    if (target.id === "open-settings" || target.id === "edit-goals") {
      openSettings();
      return;
    }
    if (target.id === "open-safety") {
      document.getElementById("safety-dialog").showModal();
      return;
    }
    if (target.id === "start-workout") {
      startWorkout(getNextSession().session);
      return;
    }
    if (target.dataset.target) {
      state.target = Number(target.dataset.target) === 4 ? 4 : 3;
      selectedPlanDay = getSchedule()[0];
      saveState();
      renderAll();
      return;
    }
    if (target.dataset.trainingLocation) {
      state.trainingLocation = target.dataset.trainingLocation === "home" ? "home" : "gym";
      libraryFilter = "all";
      selectedPlanDay = getSchedule()[0];
      saveState();
      renderAll();
      showToast(`Your ${state.trainingLocation} plan is ready.`);
      return;
    }
    if (target.dataset.trainingStyle) {
      state.trainingStyle = ["bodyweight", "boxercise"].includes(target.dataset.trainingStyle) ? target.dataset.trainingStyle : "strength";
      libraryFilter = "all";
      selectedPlanDay = getSchedule()[0];
      saveState();
      renderAll();
      showToast(`Your ${getTrainingStyleLabel()} plan is ready.`);
      return;
    }
    if (target.dataset.planDay !== undefined) {
      selectedPlanDay = Number(target.dataset.planDay);
      renderPlan();
      return;
    }
    if (target.dataset.startSession) {
      startWorkout(target.dataset.startSession);
      return;
    }
    if (target.dataset.next !== undefined) {
      nextStep();
      return;
    }
    if (target.dataset.prev !== undefined) {
      previousStep();
      return;
    }
    if (target.dataset.finish !== undefined) {
      finishWorkout();
      return;
    }
    if (target.dataset.completeWorkout !== undefined) {
      persistWorkout();
      return;
    }
    if (target.id === "save-workout-early") {
      persistWorkout();
      return;
    }
    if (target.dataset.timer !== undefined) {
      if (timerInterval) {
        window.clearInterval(timerInterval);
        timerInterval = null;
        target.textContent = "Resume";
      } else {
        const duration = timerRemaining > 0 ? timerRemaining : Number(document.getElementById("timer-duration") && document.getElementById("timer-duration").value) || Number(target.dataset.timer);
        startTimer(duration);
      }
      return;
    }
    if (target.id === "exit-workout") {
      const leave = window.confirm("Leave your current workout? Your checked sets won't be saved until you finish.");
      if (leave) {
        activeWorkout = null;
        stopTimer();
        showView("dashboard");
      }
    }
  });

  document.addEventListener("input", (event) => {
    if (event.target.id === "library-search") {
      librarySearch = event.target.value;
      applyLibrarySearch();
      return;
    }
    if (event.target.id === "profile-age") {
      updateProfileSafetyNote();
      return;
    }
    handleSetChange(event);
  });
  document.addEventListener("change", (event) => {
    if (event.target.id === "video-level-filter") {
      videoExperienceLevel = ["beginner", "intermediate", "experienced"].includes(event.target.value)
        ? event.target.value
        : "beginner";
      renderLibrary();
      return;
    }
    if (event.target.id === "feedback-status-filter") {
      void loadFeedback(true);
      return;
    }
    if (event.target.matches("[data-health-consideration]")) {
      const selectedId = event.target.dataset.healthConsideration;
      if (event.target.checked && selectedId === "none") {
        document.querySelectorAll("[data-health-consideration]").forEach((input) => { if (input !== event.target) input.checked = false; });
      } else if (event.target.checked) {
        const noneOption = document.querySelector('[data-health-consideration="none"]');
        if (noneOption) noneOption.checked = false;
      }
      updateProfileSafetyNote();
      return;
    }
    if (event.target.matches("[data-picker-exercise]")) {
      const id = event.target.dataset.pickerExercise;
      state.addedExerciseIds = event.target.checked
        ? [...new Set([...state.addedExerciseIds, id])]
        : state.addedExerciseIds.filter((exerciseId) => exerciseId !== id);
      saveState();
      const option = event.target.closest(".picker-option");
      option.classList.toggle("selected", event.target.checked);
      option.querySelector(".picker-option-check").textContent = event.target.checked ? "✓" : "+";
      const count = getAvailableLibraryExercises().filter((exercise) => state.addedExerciseIds.includes(exercise.id)).length;
      document.getElementById("picker-selected-count").textContent = `${count} ${count === 1 ? "movement" : "movements"} selected`;
      renderDashboard();
      renderPlan();
      renderTracking();
      renderLibrary();
      if (activeWorkout && activeWorkout.index < 2) {
        activeWorkout.exercises = getWorkoutExercises();
        renderWorkout();
      }
      showToast(event.target.checked ? "Added to your plan." : "Removed from your plan.");
      return;
    }
    handleSetChange(event);
  });

  document.getElementById("settings-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const ageValue = document.getElementById("profile-age").value.trim();
    const weightValue = document.getElementById("profile-weight").value.trim();
    const age = ageValue ? Number(ageValue) : null;
    const weight = weightValue ? Number(weightValue) : null;
    if (age !== null && (!Number.isInteger(age) || age < 1 || age > 120)) {
      showToast("Enter an age from 1 to 120, or leave it blank.");
      return;
    }
    if (weight !== null && (!Number.isFinite(weight) || weight <= 0 || weight > 1100)) {
      showToast("Enter a positive weight up to 1,100, or leave it blank.");
      return;
    }
    state.goal = document.getElementById("goal-select").value;
    state.customGoal = document.getElementById("goal-custom").value.trim().slice(0, 100);
    state.target = Number(document.getElementById("weekly-target").value) === 4 ? 4 : 3;
    state.displayName = document.getElementById("profile-display-name").value.trim().slice(0, 80);
    state.age = age;
    state.weight = weight;
    state.weightUnit = document.getElementById("profile-weight-unit").value === "lb" ? "lb" : "kg";
    state.healthConsiderations = [...document.querySelectorAll("[data-health-consideration]:checked")].map((input) => input.dataset.healthConsideration);
    selectedPlanDay = getSchedule()[0];
    saveState();
    document.getElementById("settings-dialog").close();
    renderAll();
    showToast("Your plan has been updated.");
  });

  document.getElementById("feedback-form").addEventListener("submit", (event) => {
    event.preventDefault();
    void submitFeedback(event.currentTarget);
  });

  document.getElementById("settings-dialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  });
  document.getElementById("exercise-picker-dialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  });
  document.getElementById("safety-dialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  });
  document.getElementById("release-notes-dialog").addEventListener("click", (event) => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  });

  setAuthenticated(false);
  void initializeAuthentication();
})();
