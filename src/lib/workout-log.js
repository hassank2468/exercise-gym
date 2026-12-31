const numericOrNull = (value, max = Number.MAX_SAFE_INTEGER) => {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.min(max, number)) : null;
};

export function createQuickWorkoutLog(exercises, entries) {
  return exercises.map((exercise, index) => {
    const entry = entries[index] || {};
    const completed = entry.completed === true;
    const enteredSets = numericOrNull(entry.sets, 20);
    const enteredReps = numericOrNull(entry.reps, 99);
    const setCount = completed ? Math.trunc(enteredSets ?? (enteredReps !== null ? 1 : 0)) : 0;
    const reps = enteredReps || 0;
    const weight = numericOrNull(entry.weight, 1500);
    return {
      name: exercise.name,
      completed,
      weight: completed ? weight : null,
      duration: completed ? numericOrNull(entry.duration, 1440) : null,
      distance: completed ? numericOrNull(entry.distance, 1000) : null,
      speed: completed ? numericOrNull(entry.speed, 1000) : null,
      rest: completed ? numericOrNull(entry.rest, 1800) : null,
      controlled: false,
      sets: Array.from({ length: setCount }, () => ({ reps, rir: 0, done: true }))
    };
  });
}
