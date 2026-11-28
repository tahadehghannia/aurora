"use client";

import { forwardRef, useId, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Clock, Hash, Loader2, Search as SearchIcon, Smile, User, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { DISTANCE, DURATION, EASE_IN, EASE_OUT } from "@/components/motion/tokens";
import type { SuggestionItem } from "@/lib/search/types";

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  /** Enter with no suggestion highlighted: the user commits to the query. */
  onSubmit: () => void;
  onPick: (item: SuggestionItem) => void;
  suggestions: SuggestionItem[];
  loading: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  didYouMean?: string | null;
}

/**
 * The search field, built as an ARIA combobox: the suggestion list is a
 * listbox the arrow keys move through, Enter opens the highlighted item (or
 * searches, when nothing is highlighted), Escape closes the list and then
 * clears, and Tab leaves normally. Screen readers hear the active option and
 * how many suggestions there are.
 */
export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(function SearchInput(
  { value, onChange, onSubmit, onPick, suggestions, loading, open, onOpenChange, didYouMean },
  ref
) {
  const reduced = useReducedMotion();
  const listId = useId();
  // The highlight belongs to one set of suggestions; a new set starts with none.
  const [highlight, setHighlight] = useState<{ list: SuggestionItem[]; index: number }>({ list: suggestions, index: -1 });
  const active = highlight.list === suggestions ? highlight.index : -1;
  const setActive = (next: number | ((i: number) => number)) =>
    setHighlight({ list: suggestions, index: typeof next === "function" ? next(active) : next });
  const showList = open && value.trim().length > 0 && (suggestions.length > 0 || !!didYouMean);

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" && suggestions.length > 0) {
      event.preventDefault();
      onOpenChange(true);
      setActive((i) => (i + 1) % suggestions.length);
    } else if (event.key === "ArrowUp" && suggestions.length > 0) {
      event.preventDefault();
      setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (showList && active >= 0 && suggestions[active]) onPick(suggestions[active]);
      else onSubmit();
      onOpenChange(false);
    } else if (event.key === "Escape") {
      if (showList) onOpenChange(false);
      else if (value) onChange("");
    } else if (event.key === "Tab") {
      onOpenChange(false);
    }
  };

  const activeId = active >= 0 && suggestions[active] ? `${listId}-${active}` : undefined;

  return (
    <div className="relative">
      <div className="group relative">
        <SearchIcon
          size={19}
          aria-hidden
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors duration-200 group-focus-within:text-foreground"
        />
        <input
          ref={ref}
          type="search"
          role="combobox"
          aria-label="Search Aurora"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            onOpenChange(true);
          }}
          onFocus={() => onOpenChange(true)}
          // Options cancel their own mousedown, so choosing one never blurs first.
          onBlur={() => onOpenChange(false)}
          onKeyDown={onKeyDown}
          placeholder="Search movies, shows, artists, albums, songs…"
          className="h-14 w-full rounded-2xl border border-border bg-card pl-12 pr-24 text-body-lg text-foreground shadow-sm transition-[border-color,box-shadow,background-color] duration-300 placeholder:text-muted-foreground focus:border-foreground/25 focus:bg-background focus:outline-none focus:ring-4 focus:ring-brand/10 [&::-webkit-search-cancel-button]:hidden"
        />
        <div className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1">
          {loading && <Loader2 size={16} aria-hidden className="motion-safe:animate-spin text-muted-foreground" />}
          {value ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => onChange("")}
              className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X size={16} aria-hidden />
            </button>
          ) : (
            <kbd className="hidden rounded-md border border-border px-1.5 py-0.5 text-caption text-muted-foreground sm:block" aria-hidden>
              /
            </kbd>
          )}
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {showList ? `${suggestions.length} suggestion${suggestions.length === 1 ? "" : "s"}. Use the arrow keys to choose.` : ""}
      </p>

      <AnimatePresence>
        {showList && (
          <motion.ul
            id={listId}
            role="listbox"
            aria-label="Suggestions"
            initial={{ opacity: 0, y: reduced ? 0 : -DISTANCE.micro }}
            animate={{ opacity: 1, y: 0, transition: { duration: DURATION.micro, ease: EASE_OUT } }}
            exit={{ opacity: 0, transition: { duration: DURATION.micro, ease: EASE_IN } }}
            className="absolute inset-x-0 top-[calc(100%+0.5rem)] z-30 max-h-[min(70vh,28rem)] overflow-y-auto rounded-2xl border border-border bg-popover p-1.5 shadow-lg"
          >
            {didYouMean && (
              <li role="presentation" className="px-3 pb-1.5 pt-2 text-caption text-muted-foreground">
                Showing matches for <span className="font-medium text-foreground">{didYouMean}</span>
              </li>
            )}
            {suggestions.map((item, index) => (
              <li
                key={item.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onPick(item);
                  onOpenChange(false);
                }}
                onMouseEnter={() => setActive(index)}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 transition-colors duration-150",
                  index === active ? "bg-muted" : "hover:bg-muted/60"
                )}
              >
                <SuggestionVisual item={item} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body-sm font-medium text-foreground">{item.label}</span>
                  {"sublabel" in item && <span className="block truncate text-caption text-muted-foreground">{item.sublabel}</span>}
                  {item.type === "recent" && <span className="block text-caption text-muted-foreground">Recent search</span>}
                </span>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
});

function SuggestionVisual({ item }: { item: SuggestionItem }) {
  if (item.type === "result") {
    const round = item.kind === "artist";
    const square = item.kind === "album" || item.kind === "song";
    return (
      <span
        className={cn(
          "relative shrink-0 overflow-hidden bg-muted",
          round ? "size-10 rounded-full" : square ? "size-10 rounded-md" : item.kind === "episode" ? "h-8 w-14 rounded-md" : "h-12 w-8 rounded-md"
        )}
      >
        {item.imageUrl && <Image src={item.imageUrl} alt="" fill sizes="56px" className="object-cover" />}
      </span>
    );
  }
  const Icon = item.type === "recent" ? Clock : item.type === "person" ? User : item.sublabel === "Mood" ? Smile : Hash;
  return (
    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
      <Icon size={16} aria-hidden />
    </span>
  );
}
