import assert from "node:assert/strict";
import test from "node:test";
import {
  buildWeatherUrl,
  parseWeatherResponse,
  describeWeatherCode,
  classifyWeather,
  fetchCurrentWeather
} from "../src/services/weather.js";

test("builds a validated Open-Meteo URL with bounded coordinates", () => {
  const url = buildWeatherUrl(51.5074, -0.1278);
  assert.match(url, /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?/);
  assert.ok(url.includes("latitude=51.5074"));
  assert.ok(url.includes("longitude=-0.1278"));
  assert.ok(url.includes("wind_speed_unit=kmh"));
  assert.throws(() => buildWeatherUrl(91, 0), RangeError);
  assert.throws(() => buildWeatherUrl(0, 181), RangeError);
  assert.throws(() => buildWeatherUrl("51.5", 0), RangeError);
});

test("parses only complete weather payloads and rejects malformed ones", () => {
  const parsed = parseWeatherResponse({
    current: { weather_code: 61, temperature_2m: 12.4, apparent_temperature: 10.9, wind_speed_10m: 18.2 }
  });
  assert.deepEqual(parsed, { code: 61, temperatureC: 12.4, apparentC: 10.9, windKmph: 18.2 });
  assert.equal(parseWeatherResponse(null), null);
  assert.equal(parseWeatherResponse({}), null);
  assert.equal(parseWeatherResponse({ current: { temperature_2m: 12 } }), null);
});

test("describes weather codes with icons and beginner-friendly labels", () => {
  assert.deepEqual(describeWeatherCode(0), { icon: "☀", label: "Clear sky" });
  assert.equal(describeWeatherCode(61).label, "Rainy");
  assert.equal(describeWeatherCode(95).label, "Thunderstorms");
  assert.equal(describeWeatherCode(null), null);
});

test("classifies conditions conservatively for beginners", () => {
  assert.equal(classifyWeather({ code: 95, temperatureC: 20, windKmph: 10 }).guidance, "indoor");
  assert.equal(classifyWeather({ code: 73, temperatureC: 20, windKmph: 10 }).guidance, "indoor");
  assert.equal(classifyWeather({ code: 1, temperatureC: -2, windKmph: 5 }).guidance, "indoor");
  assert.equal(classifyWeather({ code: 1, temperatureC: 20, windKmph: 50 }).guidance, "indoor");
  assert.equal(classifyWeather({ code: 61, temperatureC: 15, windKmph: 12 }).guidance, "either");
  assert.equal(classifyWeather({ code: 47, temperatureC: 15, windKmph: 12 }).guidance, "either");
  assert.equal(classifyWeather({ code: 1, temperatureC: 20, windKmph: 12 }).guidance, "outdoor");
  assert.equal(classifyWeather(null), null);
  for (const result of [
    classifyWeather({ code: 0, temperatureC: 20 }),
    classifyWeather({ code: 95, temperatureC: 20 })
  ]) {
    assert.ok(result.tip.length > 0);
    assert.doesNotMatch(result.tip, /medical|doctor|diagnos/i);
  }
});

test("fetch surfaces HTTP failures instead of returning null weather", async () => {
  const ok = {
    ok: true,
    json: async () => ({ current: { weather_code: 2, temperature_2m: 17, apparent_temperature: 16.5, wind_speed_10m: 9 } })
  };
  const parsed = await fetchCurrentWeather(51.5, -0.1, async () => ok);
  assert.equal(parsed.temperatureC, 17);

  await assert.rejects(
    () => fetchCurrentWeather(51.5, -0.1, async () => ({ ok: false, status: 503, json: async () => ({}) })),
    /503/
  );
  await assert.rejects(() => fetchCurrentWeather(51.5, -0.1, async () => null));
});