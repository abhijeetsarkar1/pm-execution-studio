import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { runSync } from "./sync.server";

/** Checks GitHub and HackerRank for the signed-in user and records the result. */
export const syncSources = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => runSync(context.supabase, context.userId));
