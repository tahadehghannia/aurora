import { cn } from "@/lib/utils";
import { Reveal } from "@/components/motion/reveal";

interface DetailSectionProps {
  id: string;
  title: string;
  subtitle?: React.ReactNode;
  /** A link or control aligned with the heading, e.g. "Explore". */
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  /** Rows that scroll edge to edge manage their own gutters. */
  bleed?: boolean;
}

/** One section of a detail page: a heading, an optional line under it, and a single reveal as it scrolls in. */
export function DetailSection({ id, title, subtitle, action, children, className, bleed = false }: DetailSectionProps) {
  return (
    <Reveal as="section" aria-labelledby={`${id}-heading`} className={cn("flex flex-col gap-4", className)}>
      <div className="flex items-end justify-between gap-4 px-4 sm:px-8">
        <div className="min-w-0">
          <h2 id={`${id}-heading`} className="text-h6 font-semibold tracking-tight text-foreground sm:text-h5">
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-body-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className={cn(!bleed && "px-4 sm:px-8")}>{children}</div>
    </Reveal>
  );
}
