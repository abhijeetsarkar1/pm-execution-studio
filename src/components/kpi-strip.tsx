import type { Progress, Settings, Task } from "@/lib/data";

function Kpi({ label, value, suffix, note }: { label: string; value: string; suffix?: string; note: string }) {
  return (
    <div className="rounded-3xl bg-card p-6 shadow-soft">
      <p className="eyebrow">{label}</p>
      <p className="mt-4 font-display text-6xl leading-none tracking-tight tabular-nums">
        {value}
        {suffix ? <span className="ml-1 text-3xl text-muted-foreground">{suffix}</span> : null}
      </p>
      <p className="mt-3 text-sm text-muted-foreground">{note}</p>
    </div>
  );
}

export function KpiStrip({
  tasks,
  progress,
  settings,
}: {
  tasks: Task[];
  progress: Progress[];
  settings: Settings | null;
}) {
  const done = new Set(progress.filter((p) => p.status === "complete").map((p) => p.task_id));
  const completed = tasks.filter((t) => done.has(t.id)).length;
  const readiness = tasks.length > 0 ? Math.round((completed / tasks.length) * 100) : 0;
  const artifacts = tasks.filter((t) => t.is_portfolio_artifact);
  const shipped = artifacts.filter((t) => done.has(t.id)).length;

  return (
    <section aria-label="Key numbers" className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
      <div className="relative overflow-hidden rounded-3xl bg-primary p-6 text-primary-foreground shadow-lift">
        <div className="absolute -top-16 -right-10 size-48 rounded-full bg-signal/50 blur-3xl" />
        <p className="eyebrow relative text-primary-foreground/70">Overall Readiness</p>
        <p className="relative mt-4 font-display text-6xl leading-none tracking-tight tabular-nums" data-testid="kpi-readiness">
          {readiness}
          <span className="ml-1 text-3xl text-primary-foreground/60">%</span>
        </p>
        <div className="relative mt-4 h-1 overflow-hidden rounded-full bg-primary-foreground/15">
          <div className="h-full rounded-full bg-signal" style={{ width: `${readiness}%` }} />
        </div>
        <p className="relative mt-3 text-sm text-primary-foreground/70">
          {completed} of {tasks.length} tasks verified
        </p>
      </div>
      <Kpi
        label="Verified SQL Problems Solved"
        value={String(settings?.sql_solved ?? 0)}
        note="Synced daily from HackerRank"
      />
      <Kpi
        label="GitHub Commits This Week"
        value={String(settings?.commits_this_week ?? 0)}
        note="Public commits since Monday"
      />
      <Kpi
        label="Shipped Portfolio Artifacts"
        value={String(shipped)}
        suffix={`/ ${artifacts.length}`}
        note="Deliverables with accepted proof"
      />
    </section>
  );
}
