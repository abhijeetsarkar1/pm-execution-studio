import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Task = Tables<"tasks">;
export type Progress = Tables<"task_progress">;
export type GlossaryTerm = Tables<"glossary_terms">;
export type ActivityLog = Tables<"activity_logs">;
export type Settings = Tables<"user_settings">;

export { DEFAULT_GITHUB_USERNAME, DEFAULT_HACKERRANK_USERNAME } from "./data-defaults";

export const PHASES = [
  { id: 1, name: "Foundation & App #1" },
  { id: 2, name: "AI Evals & Teardowns" },
  { id: 3, name: "SQL & Telemetry" },
  { id: 4, name: "Final Loops" },
];

export const LANES = [
  { id: "build", label: "Build", dot: "bg-lane-build", text: "text-lane-build" },
  { id: "tech_data", label: "Tech/Data", dot: "bg-lane-tech", text: "text-lane-tech" },
  { id: "brand_outreach", label: "Brand/Outreach", dot: "bg-lane-brand", text: "text-lane-brand" },
];

export const GLOSSARY_CATEGORIES = [
  "Prioritization",
  "Discovery",
  "Metrics",
  "Experimentation",
  "Strategy",
  "AI & Evals",
  "Delivery",
  "Interview",
];

export function laneOf(id: string) {
  return LANES.find((l) => l.id === id) ?? { id, label: id, dot: "bg-muted-foreground", text: "text-muted-foreground" };
}

export function sourceLabel(source: string | null) {
  return source === "github" ? "GitHub API" : "HackerRank";
}

export const tasksQuery = queryOptions({
  queryKey: ["tasks"],
  staleTime: Infinity,
  queryFn: async () => {
    const { data, error } = await supabase.from("tasks").select("*").order("sort_order");
    if (error) throw error;
    return data;
  },
});

export const progressQuery = queryOptions({
  queryKey: ["progress"],
  queryFn: async () => {
    const { data, error } = await supabase.from("task_progress").select("*");
    if (error) throw error;
    return data;
  },
});

export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: async () => {
    const { data, error } = await supabase.from("user_settings").select("*").maybeSingle();
    if (error) throw error;
    return data;
  },
});

export const glossaryQuery = queryOptions({
  queryKey: ["glossary"],
  queryFn: async () => {
    const { data, error } = await supabase.from("glossary_terms").select("*").order("term");
    if (error) throw error;
    return data;
  },
});

export const logsQuery = (taskId: string) =>
  queryOptions({
    queryKey: ["logs", taskId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("activity_logs")
        .select("*")
        .eq("task_id", taskId)
        .order("created_at", { ascending: false })
        .limit(40);
      if (error) throw error;
      return data;
    },
  });

/** Latest synced number for an automated task's source. */
export function syncedValue(task: Task, settings: Settings | null): number {
  if (!settings) return 0;
  return task.sync_source === "github" ? settings.commits_this_week : settings.sql_solved;
}
