import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { DEFAULT_GITHUB_USERNAME, DEFAULT_HACKERRANK_USERNAME } from "./data-defaults";

export type SourceResult = { ok: true; value: number } | { ok: false; error: string };
export type SyncResult = { github: SourceResult; hackerrank: SourceResult; newlyCompleted: number };

const USERNAME = /^[A-Za-z0-9_.-]{1,60}$/;

function field(obj: unknown, key: string): unknown {
  return typeof obj === "object" && obj !== null ? Reflect.get(obj, key) : undefined;
}

/** Monday of the current week (UTC), as YYYY-MM-DD. */
export function weekStart(now: Date): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

async function githubCommitsThisWeek(username: string): Promise<SourceResult> {
  if (!USERNAME.test(username)) return { ok: false, error: "GitHub username looks invalid." };
  try {
    const q = `author:${username} author-date:>=${weekStart(new Date())}`;
    const res = await fetch(
      `https://api.github.com/search/commits?q=${encodeURIComponent(q)}&per_page=1`,
      { headers: { Accept: "application/vnd.github+json", "User-Agent": "pm-execution-os" } },
    );
    if (!res.ok) {
      console.error(`GitHub sync failed [${res.status}]: ${await res.text()}`);
      return {
        ok: false,
        error: res.status === 403 || res.status === 429 ? "GitHub is rate-limiting requests. Try again in a minute." : res.status === 422 ? "GitHub could not find that username." : "GitHub did not respond.",
      };
    }
    const total = field(await res.json(), "total_count");
    return typeof total === "number" ? { ok: true, value: total } : { ok: false, error: "GitHub sent an unexpected reply." };
  } catch (e) {
    console.error("GitHub sync error", e);
    return { ok: false, error: "GitHub could not be reached." };
  }
}

async function hackerrankSqlSolved(username: string): Promise<SourceResult> {
  if (!USERNAME.test(username)) return { ok: false, error: "HackerRank username looks invalid." };
  try {
    const res = await fetch(
      `https://www.hackerrank.com/rest/hackers/${encodeURIComponent(username)}/badges`,
      { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (compatible; pm-execution-os)" } },
    );
    if (!res.ok) {
      console.error(`HackerRank sync failed [${res.status}]`);
      return { ok: false, error: res.status === 404 ? "HackerRank could not find that username." : "HackerRank did not respond." };
    }
    const models = field(await res.json(), "models");
    if (!Array.isArray(models)) return { ok: false, error: "HackerRank sent an unexpected reply." };
    const sql = models.find((m: unknown) => field(m, "badge_type") === "sql");
    const solved = field(sql, "solved");
    // No SQL badge yet means no SQL problems solved.
    return { ok: true, value: typeof solved === "number" ? solved : 0 };
  } catch (e) {
    console.error("HackerRank sync error", e);
    return { ok: false, error: "HackerRank could not be reached." };
  }
}

export async function runSync(supabase: SupabaseClient<Database>, userId: string): Promise<SyncResult> {
  const [settingsRes, tasksRes, progressRes] = await Promise.all([
    supabase.from("user_settings").select("*").maybeSingle(),
    supabase.from("tasks").select("id, sync_source, sync_target").eq("kind", "automated"),
    supabase.from("task_progress").select("task_id, status"),
  ]);
  if (settingsRes.error) throw settingsRes.error;
  if (tasksRes.error) throw tasksRes.error;
  if (progressRes.error) throw progressRes.error;

  const settings = settingsRes.data;
  const [github, hackerrank] = await Promise.all([
    githubCommitsThisWeek(settings?.github_username ?? DEFAULT_GITHUB_USERNAME),
    hackerrankSqlSolved(settings?.hackerrank_username ?? DEFAULT_HACKERRANK_USERNAME),
  ]);

  const done = new Set(progressRes.data.filter((p) => p.status === "complete").map((p) => p.task_id));
  const toComplete: string[] = [];
  const logs = tasksRes.data.map((task) => {
    const isGithub = task.sync_source === "github";
    const result = isGithub ? github : hackerrank;
    const target = task.sync_target ?? 0;
    const unit = isGithub ? "commits this week" : "SQL problems solved";
    const source = isGithub ? "github" : "hackerrank";
    if (!result.ok) {
      return { user_id: userId, task_id: task.id, kind: "sync", source, ok: false, message: `Sync failed: ${result.error}` };
    }
    const met = result.value >= target;
    if (met && !done.has(task.id)) toComplete.push(task.id);
    return {
      user_id: userId,
      task_id: task.id,
      kind: "sync",
      source,
      value: result.value,
      ok: met,
      message: met
        ? `Verified: ${result.value} ${unit} (target ${target}).`
        : `${result.value} of ${target} ${unit}. Not there yet.`,
    };
  });

  if (logs.length > 0) {
    const { error } = await supabase.from("activity_logs").insert(logs);
    if (error) throw error;
  }
  if (toComplete.length > 0) {
    const { error } = await supabase
      .from("task_progress")
      .upsert(
        toComplete.map((task_id) => ({ user_id: userId, task_id, status: "complete", verified_via: "sync" })),
        { onConflict: "user_id,task_id" },
      );
    if (error) throw error;
  }

  const now = new Date().toISOString();
  const { error } = await supabase.from("user_settings").upsert({
    user_id: userId,
    last_synced_at: now,
    updated_at: now,
    ...(github.ok ? { commits_this_week: github.value } : {}),
    ...(hackerrank.ok ? { sql_solved: hackerrank.value } : {}),
  });
  if (error) throw error;

  return { github, hackerrank, newlyCompleted: toComplete.length };
}
