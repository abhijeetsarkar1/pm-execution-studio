import { useEffect, useRef } from "react";
import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { KpiStrip } from "@/components/kpi-strip";
import { TaskCard } from "@/components/task-card";
import { TaskDrawer } from "@/components/task-drawer";
import { useSync } from "@/hooks/use-sync";
import { cn } from "@/lib/utils";
import { LANES, PHASES, glossaryQuery, progressQuery, settingsQuery, tasksQuery } from "@/lib/data";

type Search = { phase?: number; lane?: string; task?: string };

function buildSearch(phase: number | undefined, lane: string | undefined, task: string | undefined): Search {
  return { ...(phase ? { phase } : {}), ...(lane ? { lane } : {}), ...(task ? { task } : {}) };
}

const SYNC_MAX_AGE_MS = 20 * 60 * 60 * 1000;

export const Route = createFileRoute("/_authenticated/dashboard")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const phase = Number(s["phase"]);
    const lane = s["lane"];
    const task = s["task"];
    return buildSearch(
      PHASES.some((p) => p.id === phase) ? phase : undefined,
      typeof lane === "string" && LANES.some((l) => l.id === lane) ? lane : undefined,
      typeof task === "string" ? task : undefined,
    );
  },
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(tasksQuery),
      context.queryClient.ensureQueryData(progressQuery),
      context.queryClient.ensureQueryData(settingsQuery),
      context.queryClient.ensureQueryData(glossaryQuery),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Execution Command Center · PM Execution OS" },
      { name: "description", content: "Your Technical PM roadmap: readiness, synced SQL and GitHub progress, and proof for every deliverable." },
      { property: "og:title", content: "Execution Command Center · PM Execution OS" },
      { property: "og:description", content: "Your Technical PM roadmap with proof for every deliverable." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Dashboard,
  errorComponent: DashboardError,
  notFoundComponent: () => <p className="py-24 text-center text-muted-foreground">Page not found.</p>,
});

function DashboardError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="py-24 text-center">
      <p className="font-display text-3xl">Your roadmap did not load</p>
      <Button
        className="mt-6 rounded-full"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Try again
      </Button>
    </div>
  );
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "rounded-full px-4 py-2 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
        active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function Dashboard() {
  const { phase, lane, task: openTaskId } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: tasks } = useSuspenseQuery(tasksQuery);
  const { data: progress } = useSuspenseQuery(progressQuery);
  const { data: settings } = useSuspenseQuery(settingsQuery);
  const { data: terms } = useSuspenseQuery(glossaryQuery);
  const sync = useSync();
  const { mutate: runSync } = sync;

  // Daily sync: refresh once on open when the last check is older than 20 hours.
  const autoSynced = useRef(false);
  const lastSynced = settings?.last_synced_at ?? null;
  useEffect(() => {
    if (autoSynced.current) return;
    autoSynced.current = true;
    if (!lastSynced || Date.now() - new Date(lastSynced).getTime() > SYNC_MAX_AGE_MS) runSync();
  }, [lastSynced, runSync]);

  const setSearch = (nextPhase: number | undefined, nextLane: string | undefined, nextTask?: string) =>
    void navigate({ to: ".", search: buildSearch(nextPhase, nextLane, nextTask), replace: true, resetScroll: false });

  const progressByTask = new Map(progress.map((p) => [p.task_id, p]));
  const visible = tasks.filter((t) => (!phase || t.phase === phase) && (!lane || t.lane === lane));
  const openTask = tasks.find((t) => t.id === openTaskId);

  return (
    <div className="space-y-14 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow">Google · Microsoft · Technical PM roadmap</p>
          <h1 className="mt-3 font-display text-5xl leading-none tracking-tight sm:text-7xl">
            Execution <em className="text-signal">Command</em> Center
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-xs text-muted-foreground">
            {lastSynced ? `Synced ${formatDistanceToNow(new Date(lastSynced), { addSuffix: true })}` : "Not synced yet"}
          </p>
          <Button variant="secondary" className="rounded-full" onClick={() => runSync()} disabled={sync.isPending}>
            <RefreshCw className={cn("size-4", sync.isPending && "animate-spin")} />
            {sync.isPending ? "Syncing…" : "Sync now"}
          </Button>
        </div>
      </div>

      <KpiStrip tasks={tasks} progress={progress} settings={settings} />

      <section aria-label="Filters" className="space-y-3">
        <div className="flex flex-wrap items-center gap-1">
          <span className="eyebrow mr-3 w-14">Phase</span>
          <Pill active={!phase} onClick={() => setSearch(undefined, lane)}>
            All phases
          </Pill>
          {PHASES.map((p) => (
            <Pill key={p.id} active={phase === p.id} onClick={() => setSearch(p.id, lane)}>
              Phase {p.id}: {p.name}
            </Pill>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <span className="eyebrow mr-3 w-14">Lane</span>
          <Pill active={!lane} onClick={() => setSearch(phase, undefined)}>
            All lanes
          </Pill>
          {LANES.map((l) => (
            <Pill key={l.id} active={lane === l.id} onClick={() => setSearch(phase, l.id)}>
              <span className="flex items-center gap-2">
                <span className={cn("size-1.5 rounded-full", l.dot)} />
                {l.label}
              </span>
            </Pill>
          ))}
        </div>
      </section>

      {PHASES.filter((p) => visible.some((t) => t.phase === p.id)).map((p) => {
        const phaseTasks = visible.filter((t) => t.phase === p.id);
        const doneCount = phaseTasks.filter((t) => progressByTask.get(t.id)?.status === "complete").length;
        return (
          <section key={p.id} aria-labelledby={`phase-${p.id}`}>
            <div className="flex items-baseline gap-5">
              <span className="font-display text-6xl leading-none text-muted-foreground/40 italic">0{p.id}</span>
              <div>
                <h2 id={`phase-${p.id}`} className="font-display text-3xl">
                  {p.name}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {doneCount} of {phaseTasks.length} complete
                </p>
              </div>
            </div>
            <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {phaseTasks.map((t) => (
                <TaskCard
                  key={t.id}
                  task={t}
                  progress={progressByTask.get(t.id)}
                  settings={settings}
                  onOpen={() => setSearch(phase, lane, t.id)}
                />
              ))}
            </div>
          </section>
        );
      })}

      <TaskDrawer
        task={openTask}
        progress={openTask ? progressByTask.get(openTask.id) : undefined}
        settings={settings}
        terms={terms}
        onClose={() => setSearch(phase, lane)}
      />
    </div>
  );
}
