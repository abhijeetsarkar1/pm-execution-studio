import { useState } from "react";
import { createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Plus, Search as SearchIcon, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { GLOSSARY_CATEGORIES, glossaryQuery, type GlossaryTerm } from "@/lib/data";

type Search = { q?: string; category?: string };

export const Route = createFileRoute("/_authenticated/glossary")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const q = s["q"];
    const category = s["category"];
    return {
      ...(typeof q === "string" && q ? { q } : {}),
      ...(typeof category === "string" && category ? { category } : {}),
    };
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(glossaryQuery),
  head: () => ({
    meta: [
      { title: "PM Jargon & Frameworks Glossary · PM Execution OS" },
      { name: "description", content: "Plain-English definitions and real interview examples for essential PM and AI terms." },
      { property: "og:title", content: "PM Jargon & Frameworks Glossary" },
      { property: "og:description", content: "Plain-English definitions and real interview examples for essential PM and AI terms." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Glossary,
  errorComponent: GlossaryError,
  notFoundComponent: () => <p className="py-24 text-center text-muted-foreground">Page not found.</p>,
});

function GlossaryError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="py-24 text-center">
      <p className="font-display text-3xl">The glossary did not load</p>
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

function Glossary() {
  const { q = "", category } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: terms } = useSuspenseQuery(glossaryQuery);

  const setSearch = (next: { q: string; category: string | undefined }) =>
    void navigate({
      to: ".",
      search: { ...(next.q ? { q: next.q } : {}), ...(next.category ? { category: next.category } : {}) },
      replace: true,
      resetScroll: false,
    });

  const needle = q.trim().toLowerCase();
  const categories = [...new Set([...GLOSSARY_CATEGORIES, ...terms.map((t) => t.category)])].filter((c) =>
    terms.some((t) => t.category === c),
  );
  const visible = terms.filter(
    (t) =>
      (!category || t.category === category) &&
      (!needle ||
        t.term.toLowerCase().includes(needle) ||
        t.definition.toLowerCase().includes(needle) ||
        t.interview_example.toLowerCase().includes(needle)),
  );

  return (
    <div className="space-y-12 pt-8">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow">{terms.length} terms · speak the language of the loop</p>
          <h1 className="mt-3 font-display text-5xl leading-none tracking-tight sm:text-7xl">
            PM Jargon & <em className="text-signal">Frameworks</em>
          </h1>
        </div>
        <AddTermDialog />
      </div>

      <section aria-label="Search and filter" className="space-y-4">
        <div className="relative max-w-xl">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search glossary"
            placeholder="Search terms, definitions or examples"
            value={q}
            onChange={(e) => setSearch({ q: e.target.value, category })}
            className="h-14 rounded-full border-0 bg-card pl-12 text-base shadow-soft"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {[undefined, ...categories].map((c) => (
            <button
              key={c ?? "all"}
              type="button"
              aria-pressed={category === c}
              onClick={() => setSearch({ q, category: c })}
              className={cn(
                "rounded-full px-4 py-2 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden",
                category === c ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
            >
              {c ?? "All"}
            </button>
          ))}
        </div>
      </section>

      {visible.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">No terms match. Try another search, or add it as a new term.</p>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((t) => (
            <TermCard key={t.id} term={t} />
          ))}
        </div>
      )}
    </div>
  );
}

function TermCard({ term }: { term: GlossaryTerm }) {
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("glossary_terms").delete().eq("id", term.id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["glossary"] }),
    onError: () => toast.error("Could not delete this term."),
  });
  return (
    <article className="flex flex-col rounded-3xl bg-card p-6 shadow-soft">
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow">{term.category}</p>
        {term.user_id ? (
          <span className="flex items-center gap-1">
            <span className="rounded-full bg-signal/12 px-2 py-0.5 text-[0.6875rem] font-medium text-signal">Added by you</span>
            <Button variant="ghost" size="icon" className="size-7 rounded-full text-muted-foreground" onClick={() => remove.mutate()} disabled={remove.isPending} aria-label={`Delete ${term.term}`}>
              <Trash2 className="size-3.5" />
            </Button>
          </span>
        ) : null}
      </div>
      <h2 className="mt-3 font-display text-3xl leading-tight">{term.term}</h2>
      <p className="mt-3 text-sm leading-relaxed text-foreground/85">{term.definition}</p>
      {term.interview_example ? (
        <div className="mt-auto pt-5">
          <div className="rounded-2xl bg-surface p-4">
            <p className="eyebrow">In a real interview</p>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{term.interview_example}</p>
          </div>
        </div>
      ) : null}
    </article>
  );
}

function AddTermDialog() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [category, setCategory] = useState("Interview");
  const [definition, setDefinition] = useState("");
  const [example, setExample] = useState("");

  const add = useMutation({
    mutationFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Please sign in again.");
      const { error } = await supabase.from("glossary_terms").insert({
        user_id: auth.user.id,
        term: term.trim(),
        category,
        definition: definition.trim(),
        interview_example: example.trim(),
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["glossary"] });
      toast.success(`${term.trim()} added to your glossary.`);
      setTerm("");
      setDefinition("");
      setExample("");
      setOpen(false);
    },
    onError: () => toast.error("Could not add this term."),
  });

  const valid = term.trim().length > 0 && definition.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="rounded-full">
          <Plus className="size-4" /> Add New Term
        </Button>
      </DialogTrigger>
      <DialogContent className="rounded-3xl border-0 shadow-lift sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-normal">Add a new term</DialogTitle>
          <DialogDescription>Log jargon from reels and mock interviews while it is fresh.</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) add.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_11rem]">
            <div className="grid gap-2">
              <Label htmlFor="term-name">Term</Label>
              <Input id="term-name" value={term} onChange={(e) => setTerm(e.target.value)} maxLength={80} placeholder="e.g. Dogfooding" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="term-category">Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger id="term-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GLOSSARY_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="term-definition">Plain-English definition</Label>
            <Textarea id="term-definition" rows={3} value={definition} onChange={(e) => setDefinition(e.target.value)} maxLength={600} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="term-example">Real interview example (optional)</Label>
            <Textarea id="term-example" rows={3} value={example} onChange={(e) => setExample(e.target.value)} maxLength={600} />
          </div>
          <DialogFooter>
            <Button type="submit" className="rounded-full" disabled={!valid || add.isPending}>
              {add.isPending ? "Adding…" : "Save term"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
