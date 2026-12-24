// Rules for when a task may be marked complete ("checks & balances").
// The database enforces the same rules in the task_progress trigger.

export const PROOF_HOSTS = ["github.com", "figma.com", "notion.so", "notion.site", "loom.com"];
export const MIN_TAKEAWAY_LENGTH = 15;

/** Returns the accepted host a proof link belongs to, or null when the link is not accepted. */
export function proofHost(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" || parsed.pathname.length < 2) return null;
  const host = parsed.hostname.toLowerCase();
  return PROOF_HOSTS.find((allowed) => host === allowed || host.endsWith(`.${allowed}`)) ?? null;
}

export function isValidProofUrl(url: string): boolean {
  return proofHost(url) !== null;
}

export type CompletionCheck =
  | { ok: true; via: "proof" | "sync" | "fallback" }
  | { ok: false; reason: string };

export function checkCompletion(input: {
  kind: string;
  proofUrl: string;
  takeaway: string;
  hasVerifiedSync: boolean;
}): CompletionCheck {
  const hasProof = isValidProofUrl(input.proofUrl);
  if (input.kind === "automated") {
    if (input.hasVerifiedSync) return { ok: true, via: "sync" };
    if (hasProof) return { ok: true, via: "fallback" };
    return {
      ok: false,
      reason: "Needs a verified sync, or a fallback proof link from GitHub, Figma, Notion or Loom.",
    };
  }
  if (!hasProof) {
    return { ok: false, reason: "Paste a proof link from GitHub, Figma, Notion or Loom." };
  }
  if (input.takeaway.trim().length < MIN_TAKEAWAY_LENGTH) {
    return {
      ok: false,
      reason: `Add a takeaway note of at least ${MIN_TAKEAWAY_LENGTH} characters.`,
    };
  }
  return { ok: true, via: "proof" };
}
