import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const LOG_MESSAGE = {
  proof: "Proof submitted. Task marked complete.",
  sync: "Marked complete from a verified sync.",
  fallback: "Marked complete with a fallback proof link.",
};

const onError = (e: Error) => toast.error(e.message || "Could not save. Please try again.");

export function useTaskActions(taskId: string) {
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["progress"] }),
      queryClient.invalidateQueries({ queryKey: ["logs", taskId] }),
    ]);

  const saveSteps = useMutation({
    mutationFn: async (input: { checked: number[]; isComplete: boolean }) => {
      const base = { task_id: taskId, checked_steps: input.checked };
      const row = input.isComplete
        ? base
        : { ...base, status: input.checked.length > 0 ? "in_progress" : "todo" };
      const { error } = await supabase.from("task_progress").upsert(row, { onConflict: "user_id,task_id" });
      if (error) throw error;
    },
    onSuccess: refresh,
    onError,
  });

  const complete = useMutation({
    mutationFn: async (input: { proofUrl: string; takeaway: string; via: "proof" | "sync" | "fallback" }) => {
      const proofUrl = input.proofUrl.trim() || null;
      const { error } = await supabase.from("task_progress").upsert(
        {
          task_id: taskId,
          status: "complete",
          proof_url: proofUrl,
          takeaway: input.takeaway.trim() || null,
          verified_via: input.via,
        },
        { onConflict: "user_id,task_id" },
      );
      if (error) throw error;
      const log = await supabase
        .from("activity_logs")
        .insert({ task_id: taskId, kind: "proof", message: LOG_MESSAGE[input.via], proof_url: proofUrl });
      if (log.error) throw log.error;
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Task complete. Nicely shipped.");
    },
    onError,
  });

  const reopen = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("task_progress")
        .update({ status: "in_progress", verified_via: null })
        .eq("task_id", taskId);
      if (error) throw error;
      const log = await supabase
        .from("activity_logs")
        .insert({ task_id: taskId, kind: "reopen", message: "Task reopened." });
      if (log.error) throw log.error;
    },
    onSuccess: refresh,
    onError,
  });

  return { saveSteps, complete, reopen };
}
