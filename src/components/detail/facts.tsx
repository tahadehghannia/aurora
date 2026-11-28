import { cn } from "@/lib/utils";

export interface Fact {
  label: string;
  value: React.ReactNode;
}

/**
 * The reference facts: who made it, when, how long. Only facts with a value
 * are passed in, so missing data leaves no empty rows or "Unknown" filler.
 */
export function FactList({ facts, className }: { facts: Fact[]; className?: string }) {
  if (facts.length === 0) return null;
  return (
    <dl className={cn("grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2", className)}>
      {facts.map((fact) => (
        <div key={fact.label} className="min-w-0 border-t border-border pt-3">
          <dt className="text-caption text-muted-foreground">{fact.label}</dt>
          <dd className="mt-0.5 text-body-sm text-foreground">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Cast names, first few in full, the rest behind a count, never a wall of text. */
export function CastList({ cast, visible = 8 }: { cast: string[]; visible?: number }) {
  if (cast.length === 0) return null;
  const shown = cast.slice(0, visible);
  const rest = cast.length - shown.length;
  return (
    <p className="text-body-sm text-foreground">
      {shown.join(", ")}
      {rest > 0 && <span className="text-muted-foreground">, and {rest} more</span>}
    </p>
  );
}
