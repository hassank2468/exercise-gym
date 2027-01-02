// Embedded QA runner: technical, functional, security, and UX compliance
// gates for every release. Run with `npm run qa` (also used by the Pages
// workflows). Exits non-zero when any check fails; all phases run so a
// single invocation reports everything that is broken.
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const isWindows = process.platform === "win32";
const toPosix = (p) => (isWindows ? p.split(sep).join("/") : p);

let failures = 0;
const results = [];

function record(phase, name, ok, detail = "") {
  results.push({ phase, name, ok, detail });
  if (!ok) failures += 1;
  const mark = ok ? "PASS" : "FAIL";
  console.log(`[${phase}] ${mark} ${name}${detail ? ` - ${detail}` : ""}`);
}

function run(cmd, args) {
  const res = spawnSync(cmd, args, { cwd: ROOT, encoding: "utf8" });
  return { code: res.status ?? 1, output: `${res.stdout || ""}${res.stderr || ""}` };
}

function listRuntimeSources() {
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) {
        walk(full);
      } else if (full.endsWith(".ts") && !full.endsWith(".d.ts")) {
        files.push(full);
      }
    }
  };
  walk(join(ROOT, "src"));
  files.push(join(ROOT, "app.ts"), join(ROOT, "auth.ts"));
  return files.map((f) => toPosix(relative(ROOT, f)));
}

// ---------------------------------------------------------------------------
// Phase 1: technical — TypeScript compilation of every runtime module.
// ---------------------------------------------------------------------------
{
  // Invoke tsc directly (same as `npm run check`) so the runner never shells
  // out through npm, which Node 24 refuses to spawn without a shell on Windows.
  const res = run(process.execPath, [join(ROOT, "node_modules", "typescript", "bin", "tsc"), "-p", "tsconfig.json"]);
  record("technical", "typescript compiles cleanly", res.code === 0,
    res.code === 0 ? "" : res.output.trim().split(/\r?\n/).slice(0, 10).join(" | "));
}

// ---------------------------------------------------------------------------
// Phase 2: functional — the repository test suite against compiled output.
// ---------------------------------------------------------------------------
{
  const res = run("node", ["--test"]);
  const passLine = res.output.match(/ℹ pass (\d+)/);
  const failLine = res.output.match(/ℹ fail (\d+)/);
  record("functional", "test suite passes",
    res.code === 0 && failLine && failLine[1] === "0",
    passLine ? `${passLine[1]} passing` : res.output.trim().split(/\r?\n/).slice(0, 10).join(" | "));
}

// ---------------------------------------------------------------------------
// Phase 3: security — static scans over tracked frontend sources.
// The publishable/anon key is public by design; these checks guard against
// secrets, code-execution vectors, and insecure transport in the static app.
// ---------------------------------------------------------------------------
{
  const sources = listRuntimeSources();
  const indexHtml = existsSync(join(ROOT, "index.html"))
    ? readFileSync(join(ROOT, "index.html"), "utf8") : "";

  const jwtPattern = /eyJ[A-Za-z0-9_-]{20,}/;
  const jwtHits = sources.concat(["index.html"]).filter((rel) => {
    const path = join(ROOT, rel);
    return existsSync(path) && jwtPattern.test(readFileSync(path, "utf8"));
  });
  record("security", "no hardcoded JWT-like strings in frontend sources",
    jwtHits.length === 0, jwtHits.join(", "));

  const execHits = [];
  const execPattern = /(^|[^.\w])(eval\s*\(|new\s+Function\s*\(|document\.write\s*\()/;
  for (const rel of sources) {
    readFileSync(join(ROOT, rel), "utf8").split(/\r?\n/).forEach((line, i) => {
      if (execPattern.test(line)) execHits.push(`${rel}:${i + 1}`);
    });
  }
  record("security", "no eval / new Function / document.write",
    execHits.length === 0, execHits.join(", "));

  const roleHits = sources.concat(["index.html"]).filter((rel) => {
    const path = join(ROOT, rel);
    return existsSync(path) && /service_role/i.test(readFileSync(path, "utf8"));
  });
  record("security", "no service-role references in frontend sources",
    roleHits.length === 0, roleHits.join(", "));

  const httpHits = [];
  for (const rel of sources.concat(["index.html"])) {
    const path = join(ROOT, rel);
    if (!existsSync(path)) continue;
    readFileSync(path, "utf8").split(/\r?\n/).forEach((line, i) => {
      const match = line.match(/http:\/\/[^\s"'`)]*/);
      if (match && !/example|localhost|127\.0\.0\.1|w3\.org/.test(match[0])) {
        httpHits.push(`${rel}:${i + 1} ${match[0]}`);
      }
    });
  }
  record("security", "no insecure http:// URLs in runtime",
    httpHits.length === 0, httpHits.join(", "));

  const anonClientFiles = sources.filter((rel) =>
    /createClient\s*\(/.test(readFileSync(join(ROOT, rel), "utf8")));
  const unplumbed = anonClientFiles.filter((rel) =>
    !/FORM_CONFIG|formConfig|createGymSupabaseClient|gymSupabase/i.test(
      readFileSync(join(ROOT, rel), "utf8")));
  record("security", "Supabase client reads config from generated FORM_CONFIG",
    unplumbed.length === 0, unplumbed.join(", "));
}

// ---------------------------------------------------------------------------
// Phase 4: UX compliance — accessibility and consistency static checks.
// ---------------------------------------------------------------------------
{
  const indexHtml = readFileSync(join(ROOT, "index.html"), "utf8");
  const stylePath = join(ROOT, "styles.css");
  const styles = existsSync(stylePath) ? readFileSync(stylePath, "utf8") : "";
  const demoRig = readFileSync(join(ROOT, "src/ui/demo-rig.ts"), "utf8");
  const appSource = readFileSync(join(ROOT, "app.ts"), "utf8");

  record("ux", "index.html sets language, viewport, and title",
    /<html[^>]+lang="/.test(indexHtml) &&
    /name="viewport"/.test(indexHtml) &&
    /<title>[^<]+<\/title>/.test(indexHtml));

  record("ux", "index.html exposes labelled controls (aria attributes)",
    /aria-(label|labelledby|live|describedby)/.test(indexHtml));

  record("ux", "reduced-motion handling in styles and demos",
    styles.includes("prefers-reduced-motion") && demoRig.includes("prefers-reduced-motion"));

  const localeHits = [];
  for (const rel of listRuntimeSources()) {
    if (rel === "src/lib/date-time.ts") continue;
    readFileSync(join(ROOT, rel), "utf8").split(/\r?\n/).forEach((line, i) => {
      if (/\.toLocale(Date|Time)?String\(/.test(line)) localeHits.push(`${rel}:${i + 1}`);
    });
  }
  record("ux", "dates and times route through src/lib/date-time.js",
    localeHits.length === 0, localeHits.join(", "));

  record("ux", "app.ts escapes dynamic HTML via escapeHtml",
    appSource.includes("escapeHtml"));

  record("ux", "compiled runtime modules exist beside every entry source",
    ["app.ts", "auth.ts"].every((rel) => {
      const compiled = join(ROOT, rel.replace(/\.ts$/, ".js"));
      return existsSync(compiled) && statSync(compiled).size > 0;
    }));
}

// ---------------------------------------------------------------------------
console.log("");
if (failures === 0) {
  console.log(`QA complete: all ${results.length} checks passed.`);
} else {
  console.log(`QA complete: ${failures} of ${results.length} checks FAILED.`);
  process.exitCode = 1;
}