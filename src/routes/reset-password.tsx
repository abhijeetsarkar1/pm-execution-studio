import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandMark } from "@/components/app-shell";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password · PM Execution OS" },
      { name: "description", content: "Choose a new password for your PM Execution OS account." },
      { property: "og:title", content: "Set a new password · PM Execution OS" },
      { property: "og:description", content: "Choose a new password for your PM Execution OS account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The emailed link carries type=recovery; the form unlocks once that recovery session is active.
  useEffect(() => {
    const isRecovery = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (isRecovery && session)) setReady(true);
    });
    void supabase.auth.getSession().then(({ data: s }) => {
      if (s.session) setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const { error: e } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (e) setError(e.message);
    else await navigate({ to: "/dashboard", replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-background bg-aurora">
      <header className="mx-auto w-full max-w-6xl px-6 py-6 lg:px-10">
        <Link to="/" aria-label="Execution OS home">
          <BrandMark />
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-6 pb-24">
        <div className="w-full max-w-md rounded-3xl bg-card p-8 shadow-lift sm:p-10">
          <h1 className="font-display text-4xl">Set a new password</h1>
          {ready ? (
            <form
              className="mt-8 grid gap-5"
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              <div className="grid gap-2">
                <Label htmlFor="new-password">New password</Label>
                <Input id="new-password" type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
              <Button type="submit" className="h-11 rounded-full" disabled={busy}>
                {busy ? "Saving…" : "Save password"}
              </Button>
            </form>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              Open this page from the reset link in your email.{" "}
              <Link to="/auth" className="font-medium text-foreground hover:underline">
                Back to sign in
              </Link>
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
