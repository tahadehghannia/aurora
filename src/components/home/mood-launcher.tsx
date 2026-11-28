"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchJson } from "@/lib/api/client";
import { DISTANCE, DURATION, EASE_IN, EASE_OUT, STAGGER } from "@/components/motion/tokens";
import { CONTENT_ROUTE, type ContentCard } from "@/types/content";

/** Each chip is a real request, resolved by the same parser the mood page uses. */
const MOODS = [
  { key: "calm", label: "Calm", prompt: "Something calm and beautiful" },
  { key: "dark", label: "Dark", prompt: "Something dark but not horror" },
  { key: "emotional", label: "Emotional", prompt: "Something emotional tonight" },
  { key: "funny", label: "Funny", prompt: "Something funny and easy to watch" },
  { key: "romantic", label: "Romantic", prompt: "Something romantic" },
  { key: "thoughtful", label: "Thought-provoking", prompt: "Something thought-provoking" },
] as const;

type MoodKey = (typeof MOODS)[number]["key"] | "surprise";

interface MoodPreview {
  intent: { moods: string[]; genres: string[] };
  items: (ContentCard & { reason: string })[];
}
interface Surprise {
  card: ContentCard;
  reason: string;
}

type PreviewState =
  | { status: "idle" }
  | { status: "loading"; key: MoodKey }
  | { status: "error"; key: MoodKey }
  | { status: "mood"; key: MoodKey; prompt: string; data: MoodPreview }
  | { status: "surprise"; data: Surprise | null };

/**
 * "What are you in the mood for?"
 *
 * Typing a request hands off to the full mood creator. A chip answers right
 * here: it is emphasized, the preview area makes room, and real titles for
 * that mood arrive along with how Aurora interpreted the request. That line
 * ("Read as: calm, atmospheric") is the proof it understood, which is the
 * whole job of this section.
 */
export function MoodLauncher() {
  const router = useRouter();
  const reduced = useReducedMotion();
  const [text, setText] = useState("");
  const [state, setState] = useState<PreviewState>({ status: "idle" });
  const cache = useRef(new Map<MoodKey, PreviewState>());
  const inflight = useRef<AbortController | null>(null);

  const active = state.status === "idle" ? null : state.status === "surprise" ? "surprise" : state.key;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const prompt = text.trim();
    if (prompt.length < 3) return;
    router.push(`/mood?q=${encodeURIComponent(prompt)}&go=1`);
  };

  const choose = async (key: MoodKey) => {
    // Any newer choice wins; a slow earlier response must not overwrite it.
    inflight.current?.abort();
    if (key === active && state.status !== "error") {
      setState({ status: "idle" }); // Tapping the selected chip again closes the preview.
      return;
    }
    const cached = cache.current.get(key);
    if (cached) {
      setState(cached);
      return;
    }

    const controller = new AbortController();
    inflight.current = controller;
    setState({ status: "loading", key });

    try {
      let next: PreviewState;
      if (key === "surprise") {
        const data = await fetchJson<Surprise | null>("/api/taste/surprise", { signal: controller.signal });
        next = { status: "surprise", data };
      } else {
        const mood = MOODS.find((m) => m.key === key)!;
        const data = await fetchJson<MoodPreview>("/api/ai/mood-discover", {
          method: "POST",
          body: JSON.stringify({ prompt: mood.prompt }),
          signal: controller.signal,
        });
        next = { status: "mood", key, prompt: mood.prompt, data };
      }
      cache.current.set(key, next);
      if (!controller.signal.aborted) setState(next);
    } catch {
      if (!controller.signal.aborted) setState({ status: "error", key });
    }
  };

  return (
    <section aria-labelledby="mood-launcher" className="flex min-w-0 flex-col gap-4">
      <h2 id="mood-launcher" className="text-h6 font-semibold tracking-tight text-foreground sm:text-h5">
        What are you in the mood for?
      </h2>

      <form onSubmit={submit} className="group relative">
        <label htmlFor="home-mood-input" className="sr-only">
          Describe what you&apos;re in the mood for
        </label>
        <input
          id="home-mood-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={300}
          placeholder="Something calm and beautiful, music for studying…"
          className="h-12 w-full rounded-full border border-border bg-card pl-5 pr-14 text-body-md text-foreground placeholder:text-muted-foreground transition-[border-color,box-shadow] duration-300 focus:border-brand/60 focus:outline-none focus:ring-4 focus:ring-brand/15"
        />
        <button
          type="submit"
          aria-label="Build a watchlist from this"
          disabled={text.trim().length < 3}
          className="absolute right-1.5 top-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground transition-[opacity,transform] duration-200 hover:bg-brand-hover active:scale-95 disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowRight size={16} aria-hidden />
        </button>
      </form>

      <LayoutGroup id="mood-chips">
        <div role="group" aria-label="Quick moods" className="-mx-1 flex flex-wrap gap-1.5">
          {[...MOODS.map((m) => ({ key: m.key as MoodKey, label: m.label })), { key: "surprise" as MoodKey, label: "Surprise me" }].map(
            ({ key, label }) => {
              const selected = active === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => choose(key)}
                  aria-pressed={selected}
                  className={cn(
                    "relative isolate inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-body-sm transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]",
                    selected ? "text-brand-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  {/* One pill travels to whichever mood is chosen. */}
                  {selected && (
                    <motion.span
                      layoutId="mood-chip-active"
                      className="absolute inset-0 -z-10 rounded-full bg-primary"
                      transition={reduced ? { duration: 0 } : { duration: DURATION.hover, ease: EASE_OUT }}
                    />
                  )}
                  {key === "surprise" && <Sparkles size={13} aria-hidden />}
                  {label}
                </button>
              );
            }
          )}
        </div>
      </LayoutGroup>

      <div aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          {state.status !== "idle" && (
            <motion.div
              key={state.status === "surprise" ? "surprise" : `${state.status}-${"key" in state ? state.key : ""}`}
              initial={{ opacity: 0, y: reduced ? 0 : DISTANCE.content }}
              animate={{ opacity: 1, y: 0, transition: { duration: DURATION.content, ease: EASE_OUT } }}
              exit={{ opacity: 0, transition: { duration: DURATION.exit, ease: EASE_IN } }}
            >
              <PreviewBody state={state} onRetry={choose} reduced={!!reduced} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

function PreviewBody({
  state,
  onRetry,
  reduced,
}: {
  state: Exclude<PreviewState, { status: "idle" }>;
  onRetry: (key: MoodKey) => void;
  reduced: boolean;
}) {
  if (state.status === "loading") {
    return (
      <div aria-label="Finding titles" className="flex gap-3 overflow-hidden">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="home-skeleton aspect-[2/3] w-20 shrink-0 rounded-md bg-muted sm:w-24" />
        ))}
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <p className="text-body-sm text-muted-foreground">
        Couldn&apos;t load that mood.{" "}
        <button type="button" onClick={() => onRetry(state.key)} className="font-medium text-foreground underline underline-offset-4">
          Try again
        </button>
      </p>
    );
  }

  if (state.status === "surprise") {
    if (!state.data) {
      return (
        <p className="text-body-sm text-muted-foreground">
          Aurora needs a bit more of your taste before it can surprise you well. Rate a few things you love first.
        </p>
      );
    }
    const { card, reason } = state.data;
    return (
      <Link
        href={`/${CONTENT_ROUTE[card.kind]}/${card.slug}`}
        className="group flex items-center gap-4 rounded-xl border border-border p-3 transition-colors duration-300 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="relative aspect-[2/3] w-16 shrink-0 overflow-hidden rounded-md bg-muted">
          <Image src={card.imageUrl} alt="" fill sizes="64px" className="object-cover transition-transform duration-700 motion-safe:group-hover:scale-105" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-body-md font-medium text-foreground">{card.title}</p>
          <p className="line-clamp-2 text-body-sm text-muted-foreground">{reason}</p>
        </div>
      </Link>
    );
  }

  const { data, prompt } = state;
  const understood = [...data.intent.moods, ...data.intent.genres].slice(0, 4);
  // A song and its album share artwork; showing both reads as a duplicate.
  const seenArt = new Set<string>();
  const items = data.items.filter((item) => {
    const title = item.title.toLowerCase().replace(/\s*\(.*?\)\s*/g, "").trim();
    if (seenArt.has(item.imageUrl) || seenArt.has(title)) return false;
    seenArt.add(item.imageUrl);
    seenArt.add(title);
    return true;
  });

  return (
    <div className="flex flex-col gap-3">
      {items.length === 0 ? (
        <p className="text-body-sm text-muted-foreground">Nothing in the catalogue fits that yet. Try describing it in your own words.</p>
      ) : (
        <ul className="no-scrollbar -mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1">
          {items.slice(0, 10).map((item, index) => (
            <motion.li
              key={`${item.kind}-${item.id}`}
              // Same height for every tile: posters are narrow, covers square.
              className={cn(
                "shrink-0 snap-start",
                item.kind === "album" || item.kind === "song" ? "w-30 sm:w-36" : "w-20 sm:w-24"
              )}
              initial={{ opacity: 0, y: reduced ? 0 : DISTANCE.micro }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: DURATION.content, delay: reduced ? 0 : index * STAGGER.tight, ease: EASE_OUT }}
            >
              <Link
                href={`/${CONTENT_ROUTE[item.kind]}/${item.slug}?from=mood`}
                title={item.reason}
                className="group flex flex-col gap-1.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div
                  className={cn(
                    "relative overflow-hidden bg-muted",
                    item.kind === "album" || item.kind === "song" ? "aspect-square rounded-md" : "aspect-[2/3] rounded-md"
                  )}
                >
                  <Image src={item.imageUrl} alt="" fill sizes="96px" className="object-cover transition-transform duration-700 motion-safe:group-hover:scale-105" />
                </div>
                <span className="truncate text-caption text-muted-foreground group-hover:text-foreground">{item.title}</span>
              </Link>
            </motion.li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        {understood.length > 0 && (
          <p className="text-caption text-muted-foreground">
            Read as: <span className="text-foreground">{understood.join(", ").toLowerCase()}</span>
          </p>
        )}
        <Link
          href={`/mood?q=${encodeURIComponent(prompt)}&go=1`}
          className="group inline-flex items-center gap-1 rounded-sm text-body-sm font-medium text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Build a full watchlist
          <ArrowRight size={14} aria-hidden className="transition-transform duration-300 motion-safe:group-hover:translate-x-0.5" />
        </Link>
      </div>
    </div>
  );
}
