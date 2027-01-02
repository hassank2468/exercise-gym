const DEFAULT_DATE_OPTIONS = Object.freeze({ month: "short", day: "numeric" });
const DEFAULT_TIMESTAMP_OPTIONS = Object.freeze({
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
  timeZoneName: "short"
});
const DEFAULT_DATE_TIME_OPTIONS = Object.freeze({
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short"
});
const FORMATTER_CACHE_LIMIT = 32;
const formatterCache = new Map();

export function getUserTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function getFormatter(options: Intl.DateTimeFormatOptions, timeZone?: string, locale?: string) {
  const resolvedTimeZone = timeZone || "UTC";
  const formatterOptions = { ...options, timeZone: resolvedTimeZone };
  const cacheKey = JSON.stringify([locale || "", formatterOptions]);
  const cached = formatterCache.get(cacheKey);
  if (cached) return cached;

  if (formatterCache.size >= FORMATTER_CACHE_LIMIT) {
    formatterCache.delete(formatterCache.keys().next().value);
  }
  const formatter = new Intl.DateTimeFormat(locale, formatterOptions);
  formatterCache.set(cacheKey, formatter);
  return formatter;
}

export function formatDate(value, options: Intl.DateTimeFormatOptions = DEFAULT_DATE_OPTIONS, timeZone = getUserTimeZone(), locale?: string) {
  return getFormatter(options, timeZone, locale).format(value instanceof Date ? value : new Date(value));
}

export function formatDateTime(value, options: Intl.DateTimeFormatOptions = DEFAULT_DATE_TIME_OPTIONS, timeZone = getUserTimeZone(), locale?: string) {
  return getFormatter(options, timeZone, locale).format(value instanceof Date ? value : new Date(value));
}

export function formatTimestamp(value, timeZone = getUserTimeZone(), locale?: string) {
  return formatDateTime(value, DEFAULT_TIMESTAMP_OPTIONS, timeZone, locale);
}

export function toDateKey(value, timeZone = getUserTimeZone()) {
  const parts = getFormatter({ year: "numeric", month: "2-digit", day: "2-digit" }, timeZone, "en").formatToParts(
    value instanceof Date ? value : new Date(value)
  );
  const values = Object.fromEntries(parts.map(({ type, value: partValue }) => [type, partValue]));
  return `${values.year}-${values.month}-${values.day}`;
}
