import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { syncSources } from "@/lib/sync.functions";

export function useSync() {
  const queryClient = useQueryClient();
  const sync = useServerFn(syncSources);
  return useMutation({
    mutationFn: () => sync(),
    onSuccess: async (result) => {
      await Promise.all(
        ["progress", "settings", "logs"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      );
      const failures = [result.github, result.hackerrank].flatMap((r) => (r.ok ? [] : [r.error]));
      if (failures.length > 0) {
        toast.warning("Sync finished with problems", { description: failures.join(" ") });
      } else if (result.newlyCompleted > 0) {
        toast.success(`Synced. ${result.newlyCompleted} task${result.newlyCompleted === 1 ? "" : "s"} verified complete.`);
      } else {
        toast.success("Synced with GitHub and HackerRank.");
      }
    },
    onError: () => toast.error("Sync failed. Please try again."),
  });
}
