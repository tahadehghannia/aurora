"use client";

import { useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { SORT_LABEL, SORTS, type SearchSort } from "@/lib/search/types";
import { STAR_OPTIONS, YEAR_RANGES, activeFilterCount, yearLabel, type SearchState } from "@/components/search/search-state";

interface FiltersProps {
  state: SearchState;
  genres: { name: string; slug: string }[];
  onChange: (patch: Partial<SearchState>) => void;
}

const selectClass =
  "h-9 rounded-full border border-border bg-card pl-3.5 pr-8 text-body-sm text-foreground transition-colors duration-200 hover:border-foreground/25 focus:border-foreground/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring appearance-none bg-[length:12px] bg-[right_0.75rem_center] bg-no-repeat";
// A plain chevron drawn with CSS, so native selects stay native (and accessible).
const chevron = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12' fill='none' stroke='%23a1a1a6' stroke-width='1.5'%3E%3Cpath d='M3 4.5l3 3 3-3'/%3E%3C/svg%3E\")",
};

/**
 * Refinement, kept secondary: a compact row beside the results on larger
 * screens, a single Filters button that opens a sheet on phones. Every
 * change goes to the server; nothing filters an already-loaded page.
 */
export function SearchFilterBar({ state, genres, onChange }: FiltersProps) {
  const yearKey = YEAR_RANGES.findIndex((r) => r.from === state.yearFrom && r.to === state.yearTo);
  const count = activeFilterCount(state);

  return (
    <div className="flex flex-col gap-3">
      {/* Larger screens: compact inline controls. */}
      <div className="hidden flex-wrap items-center gap-2 md:flex" role="group" aria-label="Filter and sort results">
        <label className="sr-only" htmlFor="filter-genre">Genre</label>
        <select id="filter-genre" className={selectClass} style={chevron} value={state.genre ?? ""} onChange={(e) => onChange({ genre: e.target.value || undefined })}>
          <option value="">Any genre</option>
          {genres.map((g) => (
            <option key={g.slug} value={g.slug}>{g.name}</option>
          ))}
        </select>
        <label className="sr-only" htmlFor="filter-year">Release year</label>
        <select
          id="filter-year"
          className={selectClass}
          style={chevron}
          value={yearKey}
          onChange={(e) => {
            const range = YEAR_RANGES[Number(e.target.value)];
            onChange({ yearFrom: range?.from, yearTo: range?.to });
          }}
        >
          <option value={-1}>Any year</option>
          {YEAR_RANGES.map((range, i) => (
            <option key={range.label} value={i}>{range.label}</option>
          ))}
        </select>
        <label className="sr-only" htmlFor="filter-rating">Minimum rating</label>
        <select id="filter-rating" className={selectClass} style={chevron} value={state.minStars ?? ""} onChange={(e) => onChange({ minStars: e.target.value ? Number(e.target.value) : undefined })}>
          <option value="">Any rating</option>
          {STAR_OPTIONS.map((s) => (
            <option key={s} value={s}>{s}★ and up</option>
          ))}
        </select>
        <div className="ml-auto flex items-center gap-2">
          <label htmlFor="filter-sort" className="text-body-sm text-muted-foreground">Sort</label>
          <SortSelect id="filter-sort" value={state.sort} onChange={(sort) => onChange({ sort })} />
        </div>
      </div>

      {/* Phones: one button, then a sheet. */}
      <div className="flex items-center gap-2 md:hidden">
        <MobileFilterSheet state={state} genres={genres} onChange={onChange} count={count} />
        <label className="sr-only" htmlFor="filter-sort-mobile">Sort</label>
        <SortSelect id="filter-sort-mobile" value={state.sort} onChange={(sort) => onChange({ sort })} />
      </div>

      <ActiveFilters state={state} genres={genres} onChange={onChange} />
    </div>
  );
}

function SortSelect({ id, value, onChange }: { id: string; value: SearchSort; onChange: (sort: SearchSort) => void }) {
  return (
    <select id={id} className={selectClass} style={chevron} value={value} onChange={(e) => onChange(e.target.value as SearchSort)}>
      {SORTS.map((sort) => (
        <option key={sort} value={sort}>{SORT_LABEL[sort]}</option>
      ))}
    </select>
  );
}

/** Every active filter is visible and removable on its own, with one way to clear them all. */
function ActiveFilters({ state, genres, onChange }: FiltersProps) {
  const chips: { key: string; label: string; clear: Partial<SearchState> }[] = [];
  if (state.creator) chips.push({ key: "creator", label: `By ${state.creator}`, clear: { creator: undefined } });
  if (state.genre) chips.push({ key: "genre", label: genres.find((g) => g.slug === state.genre)?.name ?? state.genre, clear: { genre: undefined } });
  const years = yearLabel(state.yearFrom, state.yearTo);
  if (years) chips.push({ key: "year", label: years, clear: { yearFrom: undefined, yearTo: undefined } });
  if (state.minStars) chips.push({ key: "stars", label: `${state.minStars}★ and up`, clear: { minStars: undefined } });
  if (chips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Active filters" role="list">
      {chips.map((chip) => (
        <span key={chip.key} role="listitem" className="inline-flex h-8 items-center gap-1 rounded-full bg-brand-subtle pl-3 pr-1 text-body-sm font-medium text-foreground">
          {chip.label}
          <button
            type="button"
            onClick={() => onChange(chip.clear)}
            aria-label={`Remove filter: ${chip.label}`}
            className="flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-background/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X size={13} aria-hidden />
          </button>
        </span>
      ))}
      {chips.length > 1 && (
        <button
          type="button"
          onClick={() => onChange({ genre: undefined, yearFrom: undefined, yearTo: undefined, minStars: undefined, creator: undefined })}
          className="rounded-sm text-body-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Clear all
        </button>
      )}
    </div>
  );
}

/** A bottom sheet: pick filters, then apply them together. */
function MobileFilterSheet({ state, genres, onChange, count }: FiltersProps & { count: number }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Partial<SearchState>>({});
  const merged = { ...state, ...draft };
  const yearKey = YEAR_RANGES.findIndex((r) => r.from === merged.yearFrom && r.to === merged.yearTo);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setDraft({});
      }}
    >
      <DialogTrigger
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-full border border-border bg-card px-4 text-body-sm font-medium text-foreground active:scale-[0.97]",
          count > 0 && "border-brand/50"
        )}
      >
        <SlidersHorizontal size={15} aria-hidden />
        Filters
        {count > 0 && <span className="rounded-full bg-brand px-1.5 text-caption text-brand-foreground">{count}</span>}
      </DialogTrigger>
      <DialogContent className="top-auto bottom-0 left-0 max-w-none translate-x-0 translate-y-0 rounded-b-none rounded-t-3xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] data-open:slide-in-from-bottom-8 data-open:zoom-in-100 data-closed:slide-out-to-bottom-8 data-closed:zoom-out-100 sm:max-w-none">
        <DialogTitle className="text-h6 font-semibold">Filters</DialogTitle>
        <div className="flex flex-col gap-5 py-2">
          <SheetField label="Genre" htmlFor="sheet-genre">
            <select id="sheet-genre" className={cn(selectClass, "h-11 w-full")} style={chevron} value={merged.genre ?? ""} onChange={(e) => setDraft((d) => ({ ...d, genre: e.target.value || undefined }))}>
              <option value="">Any genre</option>
              {genres.map((g) => (
                <option key={g.slug} value={g.slug}>{g.name}</option>
              ))}
            </select>
          </SheetField>
          <SheetField label="Release year">
            <div className="flex flex-wrap gap-2">
              {YEAR_RANGES.map((range, i) => (
                <button
                  key={range.label}
                  type="button"
                  aria-pressed={yearKey === i}
                  onClick={() => setDraft((d) => (yearKey === i ? { ...d, yearFrom: undefined, yearTo: undefined } : { ...d, yearFrom: range.from, yearTo: range.to }))}
                  className={cn(
                    "h-10 rounded-full border px-4 text-body-sm transition-colors",
                    yearKey === i ? "border-brand bg-brand-subtle text-foreground" : "border-transparent bg-muted text-foreground/80"
                  )}
                >
                  {range.label}
                </button>
              ))}
            </div>
          </SheetField>
          <SheetField label="Rating">
            <div className="flex flex-wrap gap-2">
              {STAR_OPTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={merged.minStars === s}
                  onClick={() => setDraft((d) => ({ ...d, minStars: merged.minStars === s ? undefined : s }))}
                  className={cn(
                    "h-10 rounded-full border px-4 text-body-sm transition-colors",
                    merged.minStars === s ? "border-brand bg-brand-subtle text-foreground" : "border-transparent bg-muted text-foreground/80"
                  )}
                >
                  {s}★+
                </button>
              ))}
            </div>
          </SheetField>
        </div>
        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setDraft({ genre: undefined, yearFrom: undefined, yearTo: undefined, minStars: undefined })}
            className="h-11 flex-1 rounded-full border border-border text-body-sm font-medium text-foreground"
          >
            Clear all
          </button>
          <button
            type="button"
            onClick={() => {
              onChange(draft);
              setOpen(false);
            }}
            className="h-11 flex-[2] rounded-full bg-primary text-body-sm font-medium text-primary-foreground active:scale-[0.98]"
          >
            Apply
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SheetField({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      {htmlFor ? (
        <label htmlFor={htmlFor} className="text-body-sm font-medium text-foreground">{label}</label>
      ) : (
        <p className="text-body-sm font-medium text-foreground">{label}</p>
      )}
      {children}
    </div>
  );
}
