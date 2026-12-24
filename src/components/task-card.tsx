import { Check, Link2, RefreshCw, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { laneOf, sourceLabel, syncedValue, type Progress, type Settings, type Task } from "@/lib/data";

export function VerificationBadge({ task }: { task: Task }) {
  if (task.kind === "automated") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-lane-tech/12 px-2.5 py-1 text-[0.6875rem] font-medium text-lane-tech">
        <RefreshCw className="size-3" />
        Sync Verification · Synced via {sourceLabel(task.sync_source)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-[0.6875rem] font-medium text-muted-foreground">
      <Link2 className="size-3" />
      Proof link + takeaway required
    </span>
  );
}

export function TaskCard({
  task,
  progress,
  settings,
  onOpen,
}: {
  task: Task;
  progress: Progress | undefined;
  settings: Settings | null;
  onOpen: () => void;
}) {
  const lane = laneOf(task.lane);
  const done = progress?.status === "complete";
  const checked = progress?.checked_steps.length ?? 0;
  const target = task.sync_target ?? 0;
  const value = syncedValue(task, settings);
  const ratio = done
    ? 1
    : task.kind === "automated"
      ? Math.min(1, target > 0 ? value / target : 0)
      : task.steps.length > 0
        ? checked / task.steps.length
        : 0;

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "group flex h-full flex-col rounded-3xl bg-card p-6 text-left shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
        done && "bg-card/60",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <span className={cn("flex items-center gap-2 text-xs font-medium", lane.text)}>
          <span className={cn("size-1.5 rounded-full", lane.dot)} />
          {lane.label}
        </span>
        {done ? (
          <span className="flex items-center gap-1 text-xs font-medium text-success">
            <Check className="size-3.5" /> Complete
          </span>
        ) : task.is_portfolio_artifact ? (
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Sparkles className="size-3.5" /> Portfolio artifact
          </span>
        ) : null}
      </div>

      <h3 className={cn("mt-4 font-display text-2xl leading-[1.15]", done && "text-muted-foreground")}>
        {task.title}
      </h3>
      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{task.summary}</p>

      <div className="mt-auto pt-6">
        <VerificationBadge task={task} />
        <div className="mt-4 flex items-center gap-3">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-secondary">
            <div
              className={cn("h-full rounded-full transition-all", done ? "bg-success" : lane.dot)}
              style={{ width: `${Math.round(ratio * 100)}%` }}
            />
          </div>
          <span className="font-mono text-[0.6875rem] text-muted-foreground tabular-nums">
            {task.kind === "automated" ? `${value}/${target}` : `${checked}/${task.steps.length} steps`}
          </span>
        </div>
      </div>
    </button>
  );
}
