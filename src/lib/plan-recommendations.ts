export const EXPERIENCE_LEVELS = Object.freeze(["beginner", "intermediate", "experienced"]);
export const TRAINING_LOCATIONS = Object.freeze(["gym", "home"]);

/**
 * @typedef {"beginner"|"intermediate"|"experienced"} ExperienceLevel
 * @typedef {"gym"|"home"} TrainingLocation
 */

export function sanitizeExperienceLevel(value) {
  if (typeof value === "string" && EXPERIENCE_LEVELS.includes(value)) {
    return value;
  }
  return "beginner";
}

export function sanitizeTrainingLocation(value) {
  if (typeof value === "string" && TRAINING_LOCATIONS.includes(value)) {
    return value;
  }
  return "gym";
}

export function getDefaultTrainingStyle(location) {
  return location === "gym" ? "strength" : "bodyweight";
}

/**
 * @typedef {{
 *   suggestedTarget: number,
 *   defaultStyle: "strength" | "bodyweight" | "boxercise",
 *   coreRoutine: string[],
 *   optionalAddOns: string[],
 *   notes: string[]
 * }} PlanRecommendation
 */

const GYM_STRENGTH_CORE = [
  "lat-pulldown",
  "chest-press",
  "leg-press",
  "seated-row",
  "bicep-curl"
];

const HOME_STRENGTH_CORE = [
  "goblet-squat",
  "dumbbell-floor-press",
  "supported-dumbbell-row",
  "dumbbell-romanian-deadlift",
  "dumbbell-lateral-raise"
];

const BODYWEIGHT_CORE = [
  "dead-bug",
  "wall-hinge",
  "glute-bridge",
  "bird-dog",
  "side-plank"
];

const BOXERCISE_CORE = [
  "boxer-stance",
  "jab-cross",
  "slip-step",
  "bodyweight-squat",
  "plank-shoulder-tap"
];

function getAvailableOptionalExercises(location, style) {
  if (style === "boxercise") return ["boxer-step-reset"];
  if (style === "bodyweight") return ["dead-bug", "wall-hinge"];
  if (location === "home") {
    return [
      "goblet-squat",
      "supported-dumbbell-row",
      "dumbbell-floor-press",
      "dumbbell-lateral-raise",
      "dumbbell-romanian-deadlift",
      "dumbbell-curl",
      "kettlebell-deadlift",
      "dumbbell-bench-press",
      "dead-bug",
      "wall-hinge"
    ];
  }
  return [
    "seated-leg-curl",
    "shoulder-press",
    "cable-pressdown",
    "leg-extension",
    "pec-deck",
    "hip-abductor",
    "dumbbell-curl",
    "goblet-squat",
    "dumbbell-floor-press",
    "dumbbell-lateral-raise",
    "supported-dumbbell-row",
    "dumbbell-romanian-deadlift",
    "dumbbell-bench-press",
    "kettlebell-deadlift"
  ];
}

export function getPlanRecommendation(experienceLevel, trainingLocation, trainingStyle) {
  const availableOptional = getAvailableOptionalExercises(trainingLocation, trainingStyle);

  switch (experienceLevel) {
    case "beginner": {
      const coreRoutine = trainingStyle === "strength"
        ? (trainingLocation === "gym" ? GYM_STRENGTH_CORE : HOME_STRENGTH_CORE)
        : trainingStyle === "bodyweight" ? BODYWEIGHT_CORE : BOXERCISE_CORE;
      const optionalAddOns = trainingStyle === "strength" && trainingLocation === "gym"
        ? ["seated-leg-curl"].filter((id) => availableOptional.includes(id))
        : trainingStyle === "strength" && trainingLocation === "home"
          ? ["wall-hinge"].filter((id) => availableOptional.includes(id))
          : trainingStyle === "bodyweight"
            ? ["wall-hinge"].filter((id) => availableOptional.includes(id))
            : ["boxer-step-reset"].filter((id) => availableOptional.includes(id));
      return {
        suggestedTarget: 3,
        defaultStyle: trainingStyle,
        coreRoutine,
        optionalAddOns,
        notes: [
          "Start with 3 days/week (Mon/Wed/Fri or Tue/Thu/Sat).",
          "Optional add-ons are gentle and only applied when you choose “Apply suggested routine”.",
          "Rest 45–60 sec between sets (leg press 60–90 sec), 1.5–2 min between exercises."
        ]
      };
    }
    case "intermediate": {
      const coreRoutine = trainingStyle === "strength"
        ? (trainingLocation === "gym" ? GYM_STRENGTH_CORE : HOME_STRENGTH_CORE)
        : trainingStyle === "bodyweight" ? BODYWEIGHT_CORE : BOXERCISE_CORE;
      const optionalAddOns = trainingStyle === "strength" && trainingLocation === "gym"
        ? ["seated-leg-curl", "goblet-squat"].filter((id) => availableOptional.includes(id))
        : trainingStyle === "strength" && trainingLocation === "home"
          ? ["goblet-squat", "supported-dumbbell-row"].filter((id) => availableOptional.includes(id))
          : trainingStyle === "bodyweight"
            ? ["dead-bug", "wall-hinge"].filter((id) => availableOptional.includes(id))
            : ["boxer-step-reset"].filter((id) => availableOptional.includes(id));
      return {
        suggestedTarget: 3,
        defaultStyle: trainingStyle,
        coreRoutine,
        optionalAddOns,
        notes: [
          "3 days/week is the base; a 4th day is optional once you recover well.",
          "Optional add-ons use the smallest increment and only when you apply them.",
          "Keep rest periods; never increase load automatically."
        ]
      };
    }
    case "experienced": {
      const coreRoutine = trainingStyle === "strength"
        ? (trainingLocation === "gym" ? GYM_STRENGTH_CORE : HOME_STRENGTH_CORE)
        : trainingStyle === "bodyweight" ? BODYWEIGHT_CORE : BOXERCISE_CORE;
      const optionalAddOns = trainingStyle === "strength" && trainingLocation === "gym"
        ? ["goblet-squat", "dumbbell-romanian-deadlift", "shoulder-press"].filter((id) => availableOptional.includes(id))
        : trainingStyle === "strength" && trainingLocation === "home"
          ? ["goblet-squat", "supported-dumbbell-row", "dumbbell-floor-press"].filter((id) => availableOptional.includes(id))
          : trainingStyle === "bodyweight"
            ? ["dead-bug", "wall-hinge"].filter((id) => availableOptional.includes(id))
            : ["boxer-step-reset"].filter((id) => availableOptional.includes(id));
      return {
        suggestedTarget: 4,
        defaultStyle: trainingStyle,
        coreRoutine,
        optionalAddOns,
        notes: [
          "Up to 4 days/week if recovery allows; keep back-to-back sessions lighter.",
          "Optional add-ons are suggestions only — apply explicitly.",
          "Progression remains user-controlled; smallest increment only after 3×10 controlled with 2+ RIR on consecutive sessions."
        ]
      };
    }
  }
}

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  Object.values(value).forEach(deepFreeze);
  return Object.freeze(value);
}

deepFreeze(EXPERIENCE_LEVELS);
deepFreeze(TRAINING_LOCATIONS);