// Mirrors new rows from public.app_feedback to GitHub issues so the coding
// agent can read, triage, and act on feedback through GitHub.
// Required secrets (Supabase dashboard -> Edge Functions -> Secrets):
//   FEEDBACK_WEBHOOK_SECRET - shared secret sent by the database trigger
//   GITHUB_TOKEN            - fine-grained PAT: hassank2468/exercise-gym, Issues read & write
const GITHUB_REPO = "hassank2468/exercise-gym";
const MAX_TITLE = 120;
const MAX_BODY = 2000;
const CATEGORIES = new Set(["bug", "idea", "improvement", "other"]);

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }
  const secret = req.headers.get("x-feedback-webhook-secret") ?? "";
  const expected = Deno.env.get("FEEDBACK_WEBHOOK_SECRET") ?? "";
  if (!expected || secret !== expected) {
    return new Response("Unauthorized", { status: 401 });
  }

  let payload: { type?: string; record?: Record<string, unknown> };
  try {
    payload = await req.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }
  if (payload.type !== "INSERT" || !payload.record) {
    return new Response("Only INSERT events are mirrored", { status: 400 });
  }

  const record = payload.record;
  const title = text(record.title, MAX_TITLE);
  const body = text(record.body, MAX_BODY);
  const category = typeof record.category === "string" && CATEGORIES.has(record.category) ? record.category : "other";
  const createdAt = typeof record.created_at === "string" ? record.created_at : new Date().toISOString();
  if (title.length < 4 || body.length < 10) {
    return new Response("Feedback record failed validation", { status: 422 });
  }

  const token = Deno.env.get("GITHUB_TOKEN") ?? "";
  if (!token) {
    return new Response("GITHUB_TOKEN is not configured", { status: 500 });
  }

  const issueBody = [
    "Feedback shared through the in-app feedback board.",
    "",
    `**Category:** ${category}`,
    `**Shared at:** ${createdAt}`,
    "",
    "### Details",
    "",
    body,
  ].join("\n");

  const response = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/issues`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      "User-Agent": "exercise-app-feedback-mirror",
    },
    body: JSON.stringify({
      title: `[Feedback] ${title}`.slice(0, 200),
      body: issueBody,
      labels: ["feedback", category],
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    console.error("GitHub issue creation failed", response.status, detail);
    return new Response("GitHub issue creation failed", { status: 502 });
  }

  const issue = await response.json() as { number?: number; html_url?: string };
  return new Response(JSON.stringify({ mirrored: true, issue: issue.html_url ?? null }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});