import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Check, CircleAlert, ExternalLink, Lock, RefreshCw, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { JargonText } from "@/components/jargon-text";
import { VerificationBadge } from "@/components/task-card";
import { useSync } from "@/hooks/use-sync";
import { useTaskActions } from "@/hooks/use-task-actions";
import { cn } from "@/lib/utils";
import { checkCompletion, proofHost } from "@/lib/proof";
import {
  PHASES,
  laneOf,
  logsQuery,
  sourceLabel,
  syncedValue,
  type ActivityLog,
  type GlossaryTerm,
  type Progress,
  type Settings,
  type Task,
} from "@/lib/data";

type Props = {
  task: Task | undefined;
  progress: Progress | undefined;
  settings: Settings | null;
  terms: GlossaryTerm[];
  onClose: () => void;
};

export function TaskDrawer({ task, onClose, ...rest }: Props) {
  return (
    <Sheet open={task !== undefined} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto border-0 bg-background p-0 shadow-lift sm:max-w-xl">
        {task ? <DrawerBody key={task.id} task={task} {...rest} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function SectionTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div>
      <p className="eyebrow">{eyebrow}</p>
      <h3 className="mt-1 font-display text-2xl">{title}</h3>
    </div>
  );
}

function DrawerBody({ task, progress, settings, terms }: Omit<Props, "onClose" | "task"> & { task: Task }) {
  const lane = laneOf(task.lane);
  const phase = PHASES.find((p) => p.id === task.phase);
  const { data: logs = [] } = useQuery(logsQuery(task.id));
  const { saveSteps, complete, reopen } = useTaskActions(task.id);
  const sync = useSync();

  const [proofUrl, setProofUrl] = useState(progress?.proof_url ?? "");
  const [takeaway, setTakeaway] = useState(progress?.takeaway ?? "");

  const done = progress?.status === "complete";
  const checked = progress?.checked_steps ?? [];
  const automated = task.kind === "automated";
  const hasVerifiedSync = logs.some((l) => l.kind === "sync" && l.ok);
  const check = checkCompletion({ kind: task.kind, proofUrl, takeaway, hasVerifiedSync });
  const host = proofHost(proofUrl);
  const target = task.sync_target ?? 0;
  const value = syncedValue(task, settings);

  const toggleStep = (index: number) => {
    const next = checked.includes(index) ? checked.filter((i) => i !== index) : [...checked, index];
    saveSteps.mutate({ checked: next, isComplete: done });
  };

  return (
    <div className="flex flex-col gap-10 p-8 sm:p-10">
      <SheetHeader className="space-y-0 text-left">
        <p className={cn("flex items-center gap-2 text-xs font-medium", lane.text)}>
          <span className={cn("size-1.5 rounded-full", lane.dot)} />
          Phase {task.phase} · {phase?.name} · {lane.label}
        </p>
        <SheetTitle className="mt-3 font-display text-4xl leading-[1.05] font-normal">{task.title}</SheetTitle>
        <SheetDescription className="mt-3 text-base leading-relaxed">
          <JargonText text={task.summary} terms={terms} />
        </SheetDescription>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <VerificationBadge task={task} />
          {done ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-success/12 px-2.5 py-1 text-[0.6875rem] font-medium text-success">
              <Check className="size-3" /> Complete
            </span>
          ) : null}
        </div>
      </SheetHeader>

      <section>
        <SectionTitle eyebrow="Checklist" title="What exactly needs to be done" />
        <ol className="mt-5 space-y-1">
          {task.steps.map((step, i) => {
            const id = `step-${task.id}-${i}`;
            const isChecked = checked.includes(i);
            return (
              <li key={id} className="flex gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-card">
                <Checkbox id={id} className="mt-1 rounded-md" checked={isChecked} onCheckedChange={() => toggleStep(i)} aria-label={`Step ${i + 1}`} />
                <div className={cn("text-sm leading-relaxed", isChecked && "text-muted-foreground")}>
                  <span className="mr-2 font-mono text-xs text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                  <JargonText text={step} terms={terms} />
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section>
        <SectionTitle eyebrow="What good looks like to Google & Microsoft PM recruiters" title="Acceptance criteria" />
        <ul className="mt-5 space-y-3">
          {task.acceptance_criteria.map((criterion) => (
            <li key={criterion} className="flex gap-3 text-sm leading-relaxed">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-signal" />
              <span>
                <JargonText text={criterion} terms={terms} />
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-3xl bg-card p-6 shadow-soft">
        <SectionTitle eyebrow={automated ? "Live sync" : "Proof submission"} title={automated ? "Sync verification" : "Submit your proof"} />

        {automated ? (
          <div className="mt-5 rounded-2xl bg-surface p-4">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="font-display text-4xl leading-none tabular-nums">
                  {value}
                  <span className="ml-1 text-xl text-muted-foreground">/ {target}</span>
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {task.sync_source === "github" ? "commits this week" : "SQL problems solved"} · via {sourceLabel(task.sync_source)}
                </p>
              </div>
              <Button variant="secondary" size="sm" className="rounded-full" onClick={() => sync.mutate()} disabled={sync.isPending}>
                <RefreshCw className={cn("size-3.5", sync.isPending && "animate-spin")} />
                {sync.isPending ? "Syncing…" : "Sync now"}
              </Button>
            </div>
          </div>
        ) : null}

        {done ? (
          <div className="mt-5 space-y-4">
            {progress.proof_url ? (
              <a href={progress.proof_url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm font-medium text-signal hover:underline">
                <ExternalLink className="size-4 shrink-0" />
                <span className="truncate">{progress.proof_url}</span>
              </a>
            ) : (
              <p className="text-sm text-muted-foreground">Verified automatically by sync.</p>
            )}
            {progress.takeaway ? <p className="text-sm leading-relaxed italic">“{progress.takeaway}”</p> : null}
            <Button variant="ghost" size="sm" className="rounded-full" onClick={() => reopen.mutate()} disabled={reopen.isPending}>
              <RotateCcw className="size-3.5" /> Reopen task
            </Button>
          </div>
        ) : (
          <div className="mt-5 grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="proof-url">{automated ? "Fallback proof URL (only if sync cannot verify)" : "Proof URL"}</Label>
              <Input id="proof-url" type="url" inputMode="url" placeholder="https://github.com/you/your-repo" value={proofUrl} onChange={(e) => setProofUrl(e.target.value)} />
              <p className={cn("text-xs", proofUrl && !host ? "text-destructive" : "text-muted-foreground")}>
                {host ? `Accepted: ${host}` : proofUrl ? "Must be an https link on GitHub, Figma, Notion or Loom." : task.deliverable ? `Expected: ${task.deliverable}. GitHub, Figma, Notion or Loom links only.` : "GitHub, Figma, Notion or Loom links only."}
              </p>
            </div>
            {automated ? null : (
              <div className="grid gap-2">
                <Label htmlFor="takeaway">Takeaway note</Label>
                <Textarea id="takeaway" rows={3} placeholder="One thing you learned or would do differently." value={takeaway} onChange={(e) => setTakeaway(e.target.value)} />
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button
                className="rounded-full"
                disabled={!check.ok || complete.isPending}
                onClick={() => check.ok && complete.mutate({ proofUrl, takeaway, via: check.via })}
              >
                {check.ok ? <Check className="size-4" /> : <Lock className="size-4" />}
                Mark Complete
              </Button>
              {check.ok ? null : <p className="min-w-0 flex-1 text-xs text-muted-foreground">{check.reason}</p>}
            </div>
          </div>
        )}
      </section>

      <section>
        <SectionTitle eyebrow="History" title={automated ? "Live sync & proof log" : "Proof submission log"} />
        {logs.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Nothing logged yet. {automated ? "Run a sync to see results here." : "Your submissions will appear here."}
          </p>
        ) : (
          <ul className="mt-5 space-y-4">
            {logs.map((log) => (
              <LogRow key={log.id} log={log} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function LogRow({ log }: { log: ActivityLog }) {
  return (
    <li className="flex gap-3 text-sm">
      <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full", log.ok ? "bg-success/15 text-success" : "bg-secondary text-muted-foreground")}>
        {log.ok ? <Check className="size-3" /> : <CircleAlert className="size-3" />}
      </span>
      <div className="min-w-0">
        <p className="leading-snug">{log.message}</p>
        <p className="mt-0.5 truncate font-mono text-[0.6875rem] text-muted-foreground">
          {log.kind === "sync" ? `sync · ${log.source ?? ""}` : log.kind} · {formatDistanceToNow(new Date(log.created_at), { addSuffix: true })}
          {log.proof_url ? ` · ${log.proof_url}` : ""}
        </p>
      </div>
    </li>
  );
}
