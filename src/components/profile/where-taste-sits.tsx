"use client";

import { useId, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowRight, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { DURATION, EASE_IN, EASE_OUT } from "@/components/motion/tokens";
import {
  byStrength,
  clusterOffset,
  describeLean,
  exploreHref,
  interpretation,
  spokenPosition,
} from "@/components/profile/where-taste-sits-model";
import type { SpectrumKey, TasteSpectrum } from "@/lib/taste/identity-types";

/**
 * Where your taste sits: a landscape, not a chart.
 *
 * One dimension at a time fills a dark stage. Its two poles sit at either
 * edge; a quiet texture shifts between them (light to dark, dense to sparse);
 * the user's marker travels from the centre to where they are; and the real
 * titles behind that position gather on their side. Switching dimension moves
 * the same marker across the same stage, so it reads as exploring one
 * landscape rather than flipping between charts.
 *
 * Every number, label and title comes from the taste model unchanged. This
 * file only decides how they look and move.
 */

const MARKER_TRAVEL = 1.1;
/** Room at each end so a marker at an extreme stays inside the stage; phones need more. */
const AXIS_INSET = "var(--axis-inset)";

export function WhereTasteSits({ spectrums }: { spectrums: TasteSpectrum[] }) {
  const reduced = useReducedMotion() ?? false;
  const ordered = useMemo(() => byStrength(spectrums), [spectrums]);
  const [selectedKey, setSelectedKey] = useState<SpectrumKey | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const inView = useInView(sectionRef, { once: true, amount: 0.25 });
  const stageId = useId();

  if (ordered.length === 0) return null;
  const selected = ordered.find((s) => s.key === selectedKey) ?? ordered[0];
  const isStrongest = selected.key === ordered[0].key;

  return (
    <section ref={sectionRef} aria-labelledby={`${stageId}-title`} className="flex max-w-5xl flex-col gap-5">
      <motion.div
        initial={{ opacity: 0 }}
        animate={inView ? { opacity: 1 } : undefined}
        transition={{ duration: reduced ? 0 : DURATION.reveal, ease: EASE_OUT }}
        className="space-y-1"
      >
        <h3 id={`${stageId}-title`} className="text-h5 font-semibold tracking-tight text-foreground">
          Where your taste sits
        </h3>
        <p className="text-body-sm text-muted-foreground">
          Four dimensions, measured from your own library. Neither end is better than the other.
        </p>
      </motion.div>

      <TasteLandscape
        id={stageId}
        spectrum={selected}
        caption={isStrongest ? "Your strongest tendency" : `${selected.leftLabel} to ${selected.rightLabel}`}
        revealed={inView}
        reduced={reduced}
      />

      <TasteReading spectrum={selected} reduced={reduced} />

      <DimensionSwitcher
        spectrums={ordered}
        selected={selected.key}
        onSelect={setSelectedKey}
        controls={stageId}
        revealed={inView}
        reduced={reduced}
      />
    </section>
  );
}

/* --- The stage ------------------------------------------------------------- */

function TasteLandscape({
  id,
  spectrum,
  caption,
  revealed,
  reduced,
}: {
  id: string;
  spectrum: TasteSpectrum;
  caption: string;
  revealed: boolean;
  reduced: boolean;
}) {
  const lean = describeLean(spectrum);
  // Before the section is seen, everything waits at the centre.
  const position = revealed ? spectrum.position : 50;
  const travel = reduced ? { duration: 0 } : { duration: MARKER_TRAVEL, ease: EASE_OUT };
  const leftStrong = lean.leansRight === false;
  const rightStrong = lean.leansRight === true;

  return (
    <motion.div
      id={id}
      role="tabpanel"
      aria-live="polite"
      initial={{ opacity: 0, clipPath: reduced ? "inset(0% 0% 0% 0% round 20px)" : "inset(6% 3% 6% 3% round 20px)" }}
      animate={revealed ? { opacity: 1, clipPath: "inset(0% 0% 0% 0% round 20px)" } : undefined}
      transition={{ duration: reduced ? 0 : DURATION.reveal, ease: EASE_OUT }}
      className="relative isolate h-[19rem] overflow-hidden rounded-[20px] [--axis-inset:12%] sm:[--axis-inset:6%] bg-neutral-950 text-neutral-50 ring-1 ring-white/[0.06] sm:h-[24rem]"
    >
      {/* Atmosphere: a texture that changes character from one pole to the other. */}
      <AnimatePresence initial={false}>
        <motion.div
          key={spectrum.key}
          aria-hidden
          className="absolute inset-0 -z-10"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : DURATION.content }}
        >
          <AxisTexture axis={spectrum.key} />
        </motion.div>
      </AnimatePresence>

      {/* A soft pool of light that follows the marker: where you are is lit. */}
      <div aria-hidden className="pointer-events-none absolute inset-y-0 -z-10" style={{ left: AXIS_INSET, right: AXIS_INSET }}>
        <motion.div className="absolute inset-y-0 left-0 w-full" initial={{ x: "50%" }} animate={{ x: `${position}%` }} transition={travel}>
          <div className="absolute left-0 top-[64%] h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(194,59,74,0.22),rgba(194,59,74,0.06)_45%,transparent)]" />
        </motion.div>
      </div>

      <p className="absolute left-5 top-4 text-caption font-medium text-neutral-400 sm:left-7 sm:top-6">{caption}</p>

      {/* The titles behind the position, gathered on its side. */}
      <div className="absolute inset-x-0 top-[12%] h-[44%]" style={{ left: AXIS_INSET, right: AXIS_INSET }}>
        <AnimatePresence mode="popLayout">
          {/* Always in the document, so the links exist for keyboard and screen
              reader users; they only become visible once the stage is revealed. */}
          {spectrum.exemplars.map((exemplar, index, all) => {
              const left = clusterOffset(index, all.length, spectrum.position);
              const tilt = [-4, 2.5, -1.5, 3.5][index % 4];
              return (
                <motion.div
                  key={`${spectrum.key}-${exemplar.id}`}
                  className="absolute top-1/2"
                  style={{ left: `${left}%`, zIndex: 10 + index }}
                  initial={{ opacity: 0, x: "-50%", y: "-40%", rotate: 0, scale: reduced ? 1 : 0.9 }}
                  animate={
                    revealed
                      ? { opacity: 1, x: "-50%", y: "-50%", rotate: reduced ? 0 : tilt, scale: 1 }
                      : { opacity: 0, x: "-50%", y: "-40%", rotate: 0, scale: reduced ? 1 : 0.9 }
                  }
                  exit={{ opacity: 0, scale: reduced ? 1 : 0.94, transition: { duration: DURATION.exit, ease: EASE_IN } }}
                  transition={{ duration: reduced ? 0 : DURATION.reveal, delay: reduced ? 0 : 0.45 + index * 0.08, ease: EASE_OUT }}
                >
                  <Link
                    href={exemplar.href}
                    aria-label={exemplar.title}
                    title={exemplar.title}
                    className="group block overflow-hidden rounded-md shadow-[0_18px_40px_-16px_rgba(0,0,0,0.9)] ring-1 ring-white/15 transition-transform duration-300 ease-out hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cinematic-400"
                  >
                    <span className="relative block h-[4.5rem] w-12 sm:h-28 sm:w-[4.6rem]">
                      <Image
                        src={exemplar.imageUrl}
                        alt=""
                        fill
                        sizes="80px"
                        className={cn("object-cover", !reduced && "dna-motion-zoom")}
                      />
                    </span>
                  </Link>
                </motion.div>
              );
            })}
        </AnimatePresence>
      </div>

      {/* The axis and the marker: the part a screen reader hears in words. */}
      <div role="img" aria-label={spokenPosition(spectrum)} className="absolute inset-x-0 top-[64%]" style={{ left: AXIS_INSET, right: AXIS_INSET }}>
        <span aria-hidden className="absolute inset-x-0 top-0 h-px bg-white/15" />
        <span aria-hidden className="absolute left-1/2 top-0 h-2.5 w-px -translate-x-1/2 -translate-y-1/2 bg-white/30" />
        {/* The distance travelled from the centre, drawn in the accent. */}
        <motion.span
          aria-hidden
          className="absolute top-0 h-px origin-left bg-cinematic-400/80"
          style={{ left: `${Math.min(50, spectrum.position)}%`, width: `${Math.abs(spectrum.position - 50)}%`, transformOrigin: rightStrong ? "left" : "right" }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: revealed ? 1 : 0 }}
          key={`rail-${spectrum.key}`}
          transition={reduced ? { duration: 0 } : { duration: MARKER_TRAVEL, ease: EASE_OUT }}
        />
        <motion.div aria-hidden className="absolute left-0 top-0 w-full" initial={{ x: "50%" }} animate={{ x: `${position}%` }} transition={travel}>
          <TasteMarker imageUrl={spectrum.exemplars[0]?.imageUrl} />
        </motion.div>
      </div>

      {/* The poles. The side you lean toward is written brighter and larger. */}
      <PoleLabel side="left" label={spectrum.leftLabel} strong={leftStrong} reduced={reduced} />
      <PoleLabel side="right" label={spectrum.rightLabel} strong={rightStrong} reduced={reduced} />
    </motion.div>
  );
}

function PoleLabel({ side, label, strong, reduced }: { side: "left" | "right"; label: string; strong: boolean; reduced: boolean }) {
  return (
    <motion.span
      aria-hidden
      className={cn(
        "absolute bottom-5 font-semibold leading-none tracking-tight sm:bottom-7",
        side === "left" ? "left-5 sm:left-7" : "right-5 text-right sm:right-7"
      )}
      animate={{ opacity: strong ? 0.95 : 0.28, scale: strong ? 1 : 0.92 }}
      style={{ transformOrigin: side === "left" ? "left bottom" : "right bottom" }}
      transition={{ duration: reduced ? 0 : DURATION.content, ease: EASE_OUT }}
    >
      <span className="text-h5 sm:text-h3">{label}</span>
    </motion.span>
  );
}

/**
 * "You are here." A small portrait made from the user's own leading title,
 * held in a burgundy ring, rather than a generic dot.
 */
function TasteMarker({ imageUrl }: { imageUrl?: string }) {
  return (
    <span className="absolute left-0 top-0 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
      <span className="relative block size-12 overflow-hidden rounded-full bg-neutral-800 shadow-[0_0_0_2px_#0a0a0a,0_0_0_4px_rgba(217,74,89,0.9),0_12px_30px_-8px_rgba(0,0,0,0.9)] sm:size-14">
        {imageUrl && <Image src={imageUrl} alt="" fill sizes="56px" className="object-cover" />}
      </span>
      <span className="mt-2 rounded-full bg-neutral-50 px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-neutral-950">You</span>
    </span>
  );
}

/**
 * A faint texture per dimension that changes character across the axis, so
 * the two poles feel different before any word is read. Same palette and
 * weight for every axis; only the rhythm changes.
 */
function AxisTexture({ axis }: { axis: SpectrumKey }) {
  const lines = useMemo(() => textureFor(axis), [axis]);
  return (
    <>
      {axis === "tone" && <div className="absolute inset-0 bg-gradient-to-r from-white/[0.09] via-white/[0.02] to-black" />}
      <svg viewBox="0 0 100 60" preserveAspectRatio="none" className="absolute inset-0 h-full w-full text-white/[0.07]">
        {lines.map((d, i) => (
          <path key={i} d={d} fill="none" stroke="currentColor" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <div className="absolute inset-0 bg-gradient-to-b from-neutral-950/40 via-transparent to-neutral-950/70" />
    </>
  );
}

/** Deterministic paths, so the texture is the same on every render and every device. */
function textureFor(axis: SpectrumKey): string[] {
  const paths: string[] = [];
  switch (axis) {
    case "pace": {
      // Fast on the left: tight vertical rhythm, loosening into long pauses.
      let x = 1.5;
      let step = 0.9;
      while (x < 99) {
        paths.push(`M${x.toFixed(2)} 0 V60`);
        x += step;
        step *= 1.13;
      }
      break;
    }
    case "reach": {
      // Mainstream: an even, crowded grid. Niche: the grid thins to a few points.
      for (let gx = 2; gx < 100; gx += 2.5) {
        for (let gy = 3; gy < 60; gy += 4) {
          const keep = hash(gx * 31 + gy * 7) > gx / 100;
          if (keep) paths.push(`M${gx} ${gy} h0.35`);
        }
      }
      break;
    }
    case "breadth": {
      // Comfort: straight, ordered lines. Exploration: the same lines start to wander.
      for (let y = 6; y < 60; y += 6) {
        let d = `M0 ${y}`;
        for (let x = 2; x <= 100; x += 2) {
          const amplitude = Math.pow(x / 100, 2) * 3.2;
          d += ` L${x} ${(y + Math.sin(x * 0.35 + y) * amplitude).toFixed(2)}`;
        }
        paths.push(d);
      }
      break;
    }
    case "tone": {
      // Light to dark is carried by the gradient; a few horizon lines give it depth.
      for (let y = 10; y < 60; y += 10) paths.push(`M0 ${y} H100`);
      break;
    }
  }
  return paths;
}

function hash(n: number): number {
  const x = Math.sin(n) * 10000;
  return x - Math.floor(x);
}

/* --- The reading and its evidence ----------------------------------------- */

function TasteReading({ spectrum, reduced }: { spectrum: TasteSpectrum; reduced: boolean }) {
  const [open, setOpen] = useState(false);
  const lean = describeLean(spectrum);
  const explore = exploreHref(spectrum);
  const panelId = useId();

  return (
    <div className="flex flex-col gap-4">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={spectrum.key}
          initial={{ opacity: 0, y: reduced ? 0 : 6 }}
          animate={{ opacity: 1, y: 0, transition: { duration: DURATION.content, delay: reduced ? 0 : 0.15, ease: EASE_OUT } }}
          exit={{ opacity: 0, transition: { duration: DURATION.exit, ease: EASE_IN } }}
          className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3"
        >
          <div className="min-w-0">
            <p className="text-body-sm text-muted-foreground">{lean.strength}</p>
            <p className="text-h4 font-semibold leading-tight tracking-tight text-foreground sm:text-h3">{lean.label}</p>
            <p className="mt-1 max-w-xl text-body-md text-muted-foreground">{interpretation(spectrum)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls={panelId}
              className="inline-flex items-center gap-1 rounded-sm text-body-sm font-medium text-foreground transition-colors hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Why you lean this way
              <ChevronDown size={14} aria-hidden className={cn("transition-transform duration-300", open && "rotate-180")} />
            </button>
            {explore && (
              <Link
                href={explore}
                className="group inline-flex items-center gap-1 rounded-sm text-body-sm font-medium text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Explore this side of your taste
                <ArrowRight size={14} aria-hidden className="transition-transform duration-300 motion-safe:group-hover:translate-x-0.5" />
              </Link>
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            key={`evidence-${spectrum.key}`}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: reduced ? 0 : DURATION.content, ease: EASE_OUT }}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-4 border-t border-border pt-4 sm:flex-row sm:items-start sm:gap-8">
              <div className="space-y-1 sm:max-w-sm">
                {/* The model's own evidence, word for word. */}
                <p className="text-body-sm text-foreground">{spectrum.evidence}</p>
                <p className="text-caption text-muted-foreground">
                  Measured from {spectrum.sampleSize} {spectrum.sampleSize === 1 ? "title" : "titles"} in your library.
                </p>
              </div>
              {spectrum.exemplars.length > 0 && (
                <ul className="flex flex-wrap gap-3" aria-label="Titles behind this reading">
                  {spectrum.exemplars.map((exemplar) => (
                    <li key={exemplar.id}>
                      <Link
                        href={exemplar.href}
                        className="group flex w-20 flex-col gap-1.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span className="relative block aspect-[2/3] overflow-hidden rounded-md bg-muted">
                          <Image src={exemplar.imageUrl} alt="" fill sizes="80px" className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-105" />
                        </span>
                        <span className="line-clamp-2 text-caption text-muted-foreground group-hover:text-foreground">{exemplar.title}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* --- Moving between dimensions --------------------------------------------- */

function DimensionSwitcher({
  spectrums,
  selected,
  onSelect,
  controls,
  revealed,
  reduced,
}: {
  spectrums: TasteSpectrum[];
  selected: SpectrumKey;
  onSelect: (key: SpectrumKey) => void;
  controls: string;
  revealed: boolean;
  reduced: boolean;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  // Arrow keys move between dimensions, as in any tab list.
  const onKeyDown = (event: React.KeyboardEvent, index: number) => {
    const delta = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = (index + delta + spectrums.length) % spectrums.length;
    onSelect(spectrums[next].key);
    refs.current[next]?.focus();
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-body-sm font-medium text-muted-foreground">All four dimensions</p>
      <div
        role="tablist"
        aria-label="Taste dimensions"
        className="no-scrollbar -mx-4 flex snap-x gap-2 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4"
      >
        {spectrums.map((spectrum, index) => {
          const active = spectrum.key === selected;
          const lean = describeLean(spectrum);
          return (
            <motion.button
              key={spectrum.key}
              ref={(el) => {
                refs.current[index] = el;
              }}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={controls}
              tabIndex={active ? 0 : -1}
              onClick={() => onSelect(spectrum.key)}
              onKeyDown={(e) => onKeyDown(e, index)}
              initial={{ opacity: 0, y: reduced ? 0 : 6 }}
              animate={revealed ? { opacity: 1, y: 0 } : undefined}
              transition={{ duration: reduced ? 0 : DURATION.content, delay: reduced ? 0 : 0.9 + index * 0.06, ease: EASE_OUT }}
              className={cn(
                "group flex w-[15rem] shrink-0 snap-start flex-col gap-3 rounded-2xl border p-4 text-left transition-[background-color,border-color] duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-auto",
                active ? "border-brand/40 bg-card" : "border-border bg-card/40 hover:border-foreground/20 hover:bg-card/70"
              )}
            >
              <span className="flex items-baseline justify-between gap-2 text-caption text-muted-foreground">
                <span className={cn(lean.leansRight === false && "font-medium text-foreground")}>{spectrum.leftLabel}</span>
                <span className={cn(lean.leansRight === true && "font-medium text-foreground")}>{spectrum.rightLabel}</span>
              </span>
              {/* A miniature of the same landscape: centre tick, travelled distance, marker. */}
              <span aria-hidden className="relative block h-3">
                <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
                <span className="absolute left-1/2 top-1/2 h-2 w-px -translate-x-1/2 -translate-y-1/2 bg-muted-foreground/40" />
                <span
                  className={cn("absolute top-1/2 h-px transition-colors duration-300", active ? "bg-brand" : "bg-muted-foreground/50")}
                  style={{ left: `${Math.min(50, spectrum.position)}%`, width: `${Math.abs(spectrum.position - 50)}%` }}
                />
                <span
                  className={cn(
                    "absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card transition-[background-color,transform] duration-300",
                    active ? "scale-125 bg-brand" : "bg-muted-foreground group-hover:scale-110 group-hover:bg-foreground"
                  )}
                  style={{ left: `${spectrum.position}%` }}
                />
              </span>
              <span className="text-body-sm text-foreground">
                <span className="text-muted-foreground">{lean.strength} </span>
                <span className="font-medium">{lean.label}</span>
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
