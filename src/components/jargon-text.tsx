import { Link } from "@tanstack/react-router";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { GlossaryTerm } from "@/lib/data";

/** Renders text where [[Term]] markers become clickable jargon chips. */
export function JargonText({ text, terms }: { text: string; terms: GlossaryTerm[] }) {
  const parts = text.split(/\[\[(.+?)\]\]/g);
  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 0) return <span key={i}>{part}</span>;
        const term = terms.find((t) => t.term.toLowerCase() === part.toLowerCase());
        return term ? <JargonChip key={i} term={term} /> : <span key={i}>{part}</span>;
      })}
    </>
  );
}

function JargonChip({ term }: { term: GlossaryTerm }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="mx-0.5 inline-flex items-center rounded-full bg-signal/12 px-2 py-0.5 text-[0.8125em] font-medium text-signal transition-colors hover:bg-signal/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          {term.term}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 rounded-2xl border-0 p-5 shadow-lift" align="start">
        <p className="eyebrow">{term.category}</p>
        <h4 className="mt-1 font-display text-2xl leading-tight">{term.term}</h4>
        <p className="mt-2 text-sm leading-relaxed text-foreground/85">{term.definition}</p>
        {term.interview_example ? (
          <div className="mt-4 rounded-xl bg-surface p-3">
            <p className="eyebrow">In a real interview</p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{term.interview_example}</p>
          </div>
        ) : null}
        <Link
          to="/glossary"
          search={{ q: term.term }}
          className="mt-4 inline-block text-xs font-medium text-signal hover:underline"
        >
          Open in glossary →
        </Link>
      </PopoverContent>
    </Popover>
  );
}
