/* Current-weather lookup via Open-Meteo (no API key required).
   Location coordinates are used only for the in-browser request and are
   never stored server-side; only the parsed result is cached locally. */

const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";

export function buildWeatherUrl(latitude, longitude) {
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new RangeError("Latitude must be a number between -90 and 90.");
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new RangeError("Longitude must be a number between -180 and 180.");
  }
  const url = new URL(OPEN_METEO_URL);
  url.searchParams.set("latitude", latitude.toFixed(4));
  url.searchParams.set("longitude", longitude.toFixed(4));
  url.searchParams.set("current", "temperature_2m,apparent_temperature,weather_code,wind_speed_10m");
  url.searchParams.set("wind_speed_unit", "kmh");
  url.searchParams.set("timezone", "auto");
  return url.toString();
}

function finiteOrNull(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function parseWeatherResponse(payload) {
  const current = payload && typeof payload === "object" ? payload.current : null;
  if (!current) return null;
  const code = finiteOrNull(current.weather_code);
  const temperatureC = finiteOrNull(current.temperature_2m);
  if (code == null || temperatureC == null) return null;
  return {
    code: Math.round(code),
    temperatureC,
    apparentC: finiteOrNull(current.apparent_temperature),
    windKmph: finiteOrNull(current.wind_speed_10m)
  };
}

const WEATHER_CODES = [
  { max: 0, icon: "☀", label: "Clear sky" },
  { max: 2, icon: "🌤", label: "Mostly sunny" },
  { max: 3, icon: "⛅", label: "Partly cloudy" },
  { max: 48, icon: "🌫", label: "Foggy" },
  { max: 57, icon: "🌦", label: "Drizzle" },
  { max: 67, icon: "🌧", label: "Rainy" },
  { max: 77, icon: "🌨", label: "Snowy" },
  { max: 82, icon: "🌧", label: "Rain showers" },
  { max: 86, icon: "🌨", label: "Snow showers" },
  { max: Infinity, icon: "⛈", label: "Thunderstorms" }
];

export function describeWeatherCode(code) {
  const numeric = finiteOrNull(code);
  if (numeric == null) return null;
  const entry = WEATHER_CODES.find((item) => numeric <= item.max);
  return entry ? { icon: entry.icon, label: entry.label } : null;
}

/* Beginner-safe guidance: keep it conservative, never medical. */
export function classifyWeather(weather) {
  if (!weather || !Number.isFinite(weather.code) || !Number.isFinite(weather.temperatureC)) return null;
  const { code, temperatureC, windKmph } = weather;
  const wind = Number.isFinite(windKmph) ? windKmph : 0;
  const stormy = code >= 95;
  const snowy = code >= 71 && code <= 86;
  const rainy = (code >= 51 && code <= 67) || (code >= 80 && code <= 82);
  const foggy = code >= 45 && code <= 48;
  const freezing = temperatureC <= 0;
  const scorching = temperatureC >= 33;
  const veryWindy = wind >= 45;

  if (stormy || snowy || freezing || scorching || veryWindy) {
    return {
      guidance: "indoor",
      tip: "Conditions look rough outside — keep today's session indoors and follow the plan as written."
    };
  }
  if (rainy || foggy) {
    return {
      guidance: "either",
      tip: "A bit unsettled outside. The indoor session is the safe choice; step out only if you're comfortable."
    };
  }
  if (code <= 3 && temperatureC >= 8 && temperatureC <= 28 && wind < 35) {
    return {
      guidance: "outdoor",
      tip: "Lovely conditions — your warm-up walk could be an easy outdoor walk instead of the treadmill."
    };
  }
  return {
    guidance: "either",
    tip: "Conditions are fine either way — pick whichever keeps you moving comfortably."
  };
}

export async function fetchCurrentWeather(latitude, longitude, fetchImpl?) {
  const fetcher = typeof fetchImpl === "function" ? fetchImpl : globalThis.fetch;
  if (typeof fetcher !== "function") throw new Error("Weather lookup is unavailable in this browser.");
  const response = await fetcher(buildWeatherUrl(latitude, longitude), { cache: "no-store" });
  if (!response || typeof response.json !== "function") throw new Error("Weather service returned an unexpected response.");
  if (!response.ok) throw new Error(`Weather service responded with status ${response.status}.`);
  return parseWeatherResponse(await response.json());
}