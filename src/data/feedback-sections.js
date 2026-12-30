// App-area taxonomy for structured feedback. Sections group the UI,
// subsections name a screen area, and elements point at the concrete piece
// so feedback lands in the right place without free-typing the location.

export const ANY_AREA_ID = "any";
export const GENERAL_ELEMENT_LABEL = "General";

export const FEEDBACK_SECTIONS = [
  {
    id: "general",
    label: "General (whole app)",
    subsections: [
      { id: "multiple-areas", label: "Spans multiple areas", elements: ["Consistency between areas", "Overall feel", "Something else"] },
      { id: "design", label: "Look & feel", elements: ["Colors & theme", "Text & font size", "Spacing & layout", "Something else"] },
      { id: "performance", label: "Speed & reliability", elements: ["Loading speed", "Errors & crashes", "Something else"] },
      { id: "content", label: "Content & guidance", elements: ["Accuracy", "Wording", "Safety guidance", "Something else"] },
      { id: "navigation", label: "Navigation", elements: ["Menus & tabs", "Back buttons", "Something else"] }
    ]
  },
  {
    id: "home",
    label: "Home & dashboard",
    subsections: [
      { id: "next-session", label: "Next session card", elements: ["Layout", "Text & font size", "Start workout button", "Animations", "Other"] },
      { id: "weekly-plan", label: "Weekly plan card", elements: ["Layout", "Text & font size", "Day labels", "Other"] },
      { id: "progress", label: "Progress tracking", elements: ["Stats", "Charts", "Streaks & goals", "Text & font size", "Other"] },
      { id: "safety-banner", label: "Safety banner", elements: ["Text & font size", "Visibility", "Wording", "Other"] },
      { id: "version-history", label: "Version history", elements: ["Layout", "Text & font size", "Wording", "Other"] }
    ]
  },
  {
    id: "workout",
    label: "Workout session",
    subsections: [
      { id: "exercise-view", label: "Exercise walkthrough", elements: ["Layout", "Text & font size", "Exercise animations", "Next/back buttons", "Other"] },
      { id: "rest-timer", label: "Rest timer", elements: ["Duration", "Visibility", "Sound & vibration", "Other"] },
      { id: "set-logging", label: "Sets & reps logging", elements: ["Ease of logging", "Weights display", "Correction after a mistake", "Other"] },
      { id: "form-cues", label: "Form cues & breathing", elements: ["Wording", "Visibility", "Animation sync", "Other"] }
    ]
  },
  {
    id: "animations",
    label: "Animations & demos",
    subsections: [
      { id: "machine-demos", label: "Machine demos", elements: ["Clarity of movement", "Speed", "Loop & pause", "Text & font size", "Other"] },
      { id: "free-weight-demos", label: "Free-weight demos", elements: ["Clarity of movement", "Speed", "Loop & pause", "Text & font size", "Other"] },
      { id: "cardio-demos", label: "Cardio & warm-up demos", elements: ["Clarity of movement", "Speed", "Loop & pause", "Text & font size", "Other"] },
      { id: "mobility-demos", label: "Mobility & cooldown demos", elements: ["Clarity of movement", "Speed", "Loop & pause", "Text & font size", "Other"] }
    ]
  },
  {
    id: "library",
    label: "Exercise library",
    subsections: [
      { id: "machines", label: "Machines", elements: ["Missing exercises", "Descriptions", "Settings & weights", "Filters & search", "Other"] },
      { id: "free-weights", label: "Free weights", elements: ["Missing exercises", "Descriptions", "Filters & search", "Other"] },
      { id: "bodyweight", label: "Bodyweight & core", elements: ["Missing exercises", "Descriptions", "Filters & search", "Other"] },
      { id: "boxercise", label: "Boxercise", elements: ["Missing exercises", "Descriptions", "Filters & search", "Other"] }
    ]
  },
  {
    id: "settings",
    label: "Settings & plan",
    subsections: [
      { id: "appearance", label: "Appearance & theme", elements: ["Dark mode", "Text & font size", "Other"] },
      { id: "plan", label: "Weekly plan & goals", elements: ["Session count options", "Goals", "Progression settings", "Other"] },
      { id: "health", label: "Health considerations", elements: ["Options offered", "Wording", "Other"] }
    ]
  },
  {
    id: "feedback-area",
    label: "Feedback board",
    subsections: [
      { id: "submit-form", label: "Feedback form", elements: ["Dropdowns & options", "Text & font size", "Validation messages", "Other"] },
      { id: "board", label: "Community board", elements: ["Layout", "Status labels", "Filters", "Other"] },
      { id: "owner-review", label: "Owner review tools", elements: ["Status options", "Response helpers", "Other"] }
    ]
  },
  {
    id: "account",
    label: "Account & access",
    subsections: [
      { id: "sign-in", label: "Sign in & sign out", elements: ["Options offered", "Error messages", "Other"] },
      { id: "guest-mode", label: "Guest mode", elements: ["What is available", "Export data", "Other"] },
      { id: "data", label: "Data & export", elements: ["Export formats", "Sync between devices", "Other"] }
    ]
  }
];

export function findFeedbackSection(sectionId) {
  return FEEDBACK_SECTIONS.find((section) => section.id === sectionId) || null;
}

export function findFeedbackSubsection(sectionId, subsectionId) {
  const section = findFeedbackSection(sectionId);
  if (!section) return null;
  return section.subsections.find((subsection) => subsection.id === subsectionId) || null;
}

// Builds a compact "Section › Subsection › Element" label for stored feedback.
// "Any part of this section" and the "General" element are deliberately
// omitted from the label so broad feedback stays broad.
export function formatFeedbackLocation(sectionId, subsectionId, element) {
  const section = findFeedbackSection(sectionId);
  if (!section) return "";
  const subsection = findFeedbackSubsection(sectionId, subsectionId);
  const parts = [section.label];
  if (subsection && subsectionId !== ANY_AREA_ID) parts.push(subsection.label);
  const trimmedElement = typeof element === "string" ? element.trim() : "";
  if (trimmedElement && trimmedElement !== GENERAL_ELEMENT_LABEL) parts.push(trimmedElement);
  return parts.join(" › ");
}