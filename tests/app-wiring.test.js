import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as appData from "../src/data/app-data.js";

// QA — technical: app.js must only use app-data exports that are pulled in
// through the appData destructuring block. A missing destructured name throws
// a ReferenceError at render time and silently blanks whole views — this is
// what broke the exercise library across several releases (v1.27 shipped
// MAIN_MUSCLE_GROUPS / MUSCLE_GROUPS / muscleGroupBelongsTo references
// without destructuring them, so renderLibrary() always crashed).

// Masks non-code regions (comments, string/template literals, regex literals)
// while keeping real code — including ${...} expressions inside templates —
// so nested template literals cannot fool the scan.
function maskNonCode(src) {
  const mask = new Uint8Array(src.length); // 1 = not code
  // Stack of brace depths for enclosing ${...} expressions. A template's
  // closing backtick always returns to code mode; nested templates inside an
  // expression are handled because the enclosing expression stays on the
  // stack and keeps tracking its own braces.
  const exprStack = [];
  let mode = "code";
  let i = 0;
  let prevSignificant = "";
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (mode === "template") {
      if (c === "\\") { mask[i] = mask[i + 1] = 1; i += 2; }
      else if (c === "`") { mask[i] = 1; i += 1; mode = "code"; }
      else if (c === "$" && n === "{") { mask[i] = mask[i + 1] = 1; i += 2; exprStack.push(1); mode = "code"; }
      else { mask[i] = 1; i += 1; }
    } else if (mode === "line") {
      if (c === "\n") { mode = "code"; } else { mask[i] = 1; }
      i += 1;
    } else if (mode === "block") {
      if (c === "*" && n === "/") { mask[i] = mask[i + 1] = 1; i += 2; mode = "code"; }
      else { mask[i] = c === "\n" ? 0 : 1; i += 1; }
    } else if (mode === "squote" || mode === "dquote") {
      const quote = mode === "squote" ? "'" : '"';
      if (c === "\\") { mask[i] = mask[i + 1] = 1; i += 2; }
      else if (c === quote) { mask[i] = 1; i += 1; mode = "code"; }
      else { mask[i] = 1; i += 1; }
    } else if (mode === "regex" || mode === "regex-class") {
      if (c === "\\") { mask[i] = mask[i + 1] = 1; i += 2; }
      else if (mode === "regex" && c === "[") { mask[i] = 1; i += 1; mode = "regex-class"; }
      else if (mode === "regex-class" && c === "]") { mask[i] = 1; i += 1; mode = "regex"; }
      else if (mode === "regex" && c === "/") { mask[i] = 1; i += 1; mode = "code"; prevSignificant = "/"; }
      else { mask[i] = 1; i += 1; }
    } else { // code
      if (c === "/" && n === "/") {
        mask[i] = mask[i + 1] = 1; i += 2; mode = "line";
      } else if (c === "/" && n === "*") {
        mask[i] = mask[i + 1] = 1; i += 2; mode = "block";
      } else if (c === "/" && "(,=:[!&|?{};+".includes(prevSignificant)) {
        // Regex literal (heuristic: follows an operator, comma, or opening bracket).
        mask[i] = 1; i += 1; mode = "regex";
      } else if (c === "'") { mask[i] = 1; i += 1; mode = "squote"; }
      else if (c === '"') { mask[i] = 1; i += 1; mode = "dquote"; }
      else if (c === "`") { mask[i] = 1; i += 1; mode = "template"; }
      else {
        if (!/\s/.test(c)) prevSignificant = c;
        if (exprStack.length) {
          if (c === "{") exprStack[exprStack.length - 1] += 1;
          else if (c === "}") {
            exprStack[exprStack.length - 1] -= 1;
            if (exprStack[exprStack.length - 1] === 0) { exprStack.pop(); mode = "template"; mask[i] = 1; }
          }
        }
        i += 1;
      }
    }
  }
  let out = "";
  for (let k = 0; k < src.length; k += 1) out += mask[k] ? " " : src[k];
  return out;
}

test("app.js only uses app-data exports through the appData destructuring", () => {
  const appSource = readFileSync(fileURLToPath(new URL("../app.js", import.meta.url)), "utf8");

  const destructuringMatch = appSource.match(/const\s*\{([\s\S]*?)\}\s*=\s*appData\s*;/);
  assert.ok(destructuringMatch, "app.js should destructure its app-data imports");
  const destructured = new Set(
    destructuringMatch[1].split(",").map((name) => name.trim()).filter(Boolean)
  );

  const code = maskNonCode(appSource.replace(destructuringMatch[0], " "));

  const problems = [];
  for (const exportName of Object.keys(appData)) {
    const pattern = new RegExp(`(^|[^.\\w$])${exportName}\\b\\s*(:)?`, "g");
    for (const match of code.matchAll(pattern)) {
      // Object property keys (NAME: value) are not free references.
      if (match[2]) continue;
      problems.push(exportName);
      break;
    }
  }
  assert.deepEqual(
    problems.filter((name) => !destructured.has(name)),
    [],
    "app.js references app-data exports that are not destructured from appData"
  );
});

test("v1.34 features are wired into the compiled app", () => {
  const appSource = readFileSync(fileURLToPath(new URL("../app.js", import.meta.url)), "utf8");
  // Each user-facing v1.34 feature must stay behind a featureEnabled() gate
  // and every admin-toggled key must be registered in the defaults list.
  for (const key of ["unified-plan", "session-names", "post-workout-review"]) {
    assert.ok(appSource.includes(`"${key}"`), `app.js should register the ${key} feature flag`);
    assert.ok(appSource.includes(`featureEnabled("${key}")`), `${key} should be gated through featureEnabled()`);
  }
  assert.ok(appSource.includes("function sessionLabel("), "sessionLabel helper should exist");
  assert.ok(appSource.includes("sanitizeSessionNames"), "session names should be sanitized on load");
  assert.ok(appSource.includes("data-quick-went-well"), "reflection fields should be rendered");
  assert.ok(appSource.includes("data-admin-set-flag-toggle"), "user-set flag toggles should be rendered");
  assert.ok(appSource.includes("data-admin-flag-audience"), "feature cards should offer an audience picker");
  const indexHtml = readFileSync(fileURLToPath(new URL("../index.html", import.meta.url)), "utf8");
  assert.ok(indexHtml.includes('id="plan-controls-slot"'), "unified plan slot should exist in the page");
  assert.ok(indexHtml.includes('id="session-name-config"'), "session name config should exist in the page");
});

test("the scanner keeps code inside template placeholders visible", () => {
  const sample = "const a = `text ${MAIN_MUSCLE_GROUPS} more`; const s = \"`not a template\";";
  const masked = maskNonCode(sample);
  assert.ok(masked.includes("MAIN_MUSCLE_GROUPS"), "template placeholder code must stay visible");
  assert.ok(!masked.includes("not a template"), "string contents must be masked");
});

test("the scanner survives nested templates inside placeholders", () => {
  // Regression: a closing backtick must not pop the enclosing ${...} context,
  // otherwise everything after the template is masked and real references go
  // unseen.
  const sample = "const a = `outer ${cond ? `inner one` : `inner ${MAIN_MUSCLE_GROUPS} two`} end`; const b = MUSCLE_GROUPS;";
  const masked = maskNonCode(sample);
  assert.ok(masked.includes("MAIN_MUSCLE_GROUPS"), "nested placeholder code must stay visible");
  assert.ok(masked.includes("MUSCLE_GROUPS"), "code after nested templates must stay visible");
  assert.ok(!masked.includes("outer"), "template text must be masked");
  assert.ok(!masked.includes("inner one"), "nested template text must be masked");
});