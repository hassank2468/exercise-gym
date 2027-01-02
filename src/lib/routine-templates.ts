function boundedMetric(value, max) {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.min(max, number)) : null;
}

function boundedCount(value, max) {
  const number = boundedMetric(value, max);
  return number === null ? null : Math.max(1, Math.round(number));
}

export function sanitizeExerciseMetrics(metrics, allowedExerciseIds) {
  if (!metrics || typeof metrics !== "object" || Array.isArray(metrics)) return {};
  const allowed = new Set(allowedExerciseIds);
  return Object.fromEntries(Object.entries(metrics).filter(([id]) => allowed.has(id)).map(([id, value]) => {
    const metric: Record<string, unknown> = value && typeof value === "object" ? value as Record<string, unknown> : {};
    return [id, {
      sets: boundedCount(metric.sets, 20),
      reps: boundedCount(metric.reps, 99),
      weight: boundedMetric(metric.weight, 1500),
      duration: boundedMetric(metric.duration, 1440),
      distance: boundedMetric(metric.distance, 1000),
      speed: boundedMetric(metric.speed, 1000),
      rest: boundedMetric(metric.rest, 1800)
    }];
  }));
}

export function sanitizeRoutineTemplate(template, allowedExerciseIds) {
  if (!template || typeof template !== "object" || typeof template.id !== "string" || typeof template.name !== "string") return null;
  const id = template.id.trim().slice(0, 80);
  const name = template.name.trim().slice(0, 60);
  if (!id || !name) return null;
  const trainingStyle = ["strength", "bodyweight", "boxercise"].includes(template.trainingStyle) ? template.trainingStyle : "strength";
  const location = template.location === "home" ? "home" : "gym";
  const allowed = new Set(allowedExerciseIds);
  const exerciseIds = Array.isArray(template.exerciseIds)
    ? [...new Set(template.exerciseIds.filter((id) => allowed.has(id)))]
    : [];
  if (!exerciseIds.length) return null;
  const sessionMinutes = boundedMetric(template.sessionMinutes, 240);
  return {
    id,
    name,
    target: template.target === 4 ? 4 : 3,
    location,
    trainingStyle,
    sessionMinutes: sessionMinutes > 0 ? sessionMinutes : 30,
    weightUnit: template.weightUnit === "lb" ? "lb" : "kg",
    exerciseIds,
    exerciseMetrics: sanitizeExerciseMetrics(template.exerciseMetrics, allowedExerciseIds)
  };
}
