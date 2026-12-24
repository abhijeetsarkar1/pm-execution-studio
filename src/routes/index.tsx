import { useEffect } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { BrandMark } from "@/components/app-shell";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PM Execution OS — a proof-first Technical PM roadmap tracker" },
      { name: "description", content: "Track a 4-phase Google and Microsoft Technical PM roadmap where every task needs proof: synced SQL practice, GitHub commits and shipped portfolio artifacts." },
      { property: "og:title", content: "PM Execution OS" },
      { property: "og:description", content: "A proof-first tracker for the Technical PM roadmap: synced SQL and GitHub progress, and shipped portfolio artifacts." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const PILLARS = [
  { n: "01", title: "Four phases, three lanes", body: "Build, Tech/Data and Brand/Outreach run in parallel from foundation to final loops." },
  { n: "02", title: "Checks & balances", body: "Nothing is done until a proof link and takeaway, or a verified sync, says so." },
  { n: "03", title: "Jargon, decoded", body: "Every framework in your tasks opens to a plain-English definition and interview example." },
];

function Index() {
  const navigate = useNavigate();
  // Signed-in visitors go straight to their Command Center.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  return (
    <div className="min-h-screen bg-background bg-aurora">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6 lg:px-10">
        <BrandMark />
        <Link to="/auth" className="rounded-full px-4 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
          Sign in
        </Link>
      </header>
      <main className="mx-auto max-w-6xl px-6 pt-20 pb-24 lg:px-10 lg:pt-28">
        <p className="eyebrow">Personal Product Manager Execution OS</p>
        <h1 className="mt-6 max-w-4xl font-display text-6xl leading-[0.95] tracking-tight sm:text-8xl">
          Ship proof, <em className="text-signal">not promises.</em>
        </h1>
        <p className="mt-8 max-w-xl text-lg leading-relaxed text-muted-foreground">
          A private command center for the Google and Microsoft Technical PM roadmap. Every task is verified by a
          link, a note or a live sync.
        </p>
        <Link
          to="/dashboard"
          className="mt-10 inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3.5 text-sm font-medium text-primary-foreground shadow-lift transition-transform hover:-translate-y-0.5"
        >
          Open Command Center <ArrowRight className="size-4" />
        </Link>
        <div className="mt-28 grid gap-12 md:grid-cols-3">
          {PILLARS.map((p) => (
            <div key={p.n}>
              <span className="font-display text-5xl text-muted-foreground/40 italic">{p.n}</span>
              <h2 className="mt-3 font-display text-2xl">{p.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.body}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
