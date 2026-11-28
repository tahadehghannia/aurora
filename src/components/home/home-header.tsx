"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Search } from "lucide-react";
import { greetingFor } from "@/lib/home/home-model";
import { DISTANCE, DURATION, EASE_OUT } from "@/components/motion/tokens";

const noop = () => () => {};

/**
 * The greeting uses the viewer's own clock. The server has no idea what time
 * it is where the user is, so it renders a neutral line and the client
 * replaces it once on hydration.
 */
function useGreeting(): string {
  return useSyncExternalStore(
    noop,
    () => greetingFor(new Date().getHours()),
    () => "Welcome back"
  );
}

interface HomeHeaderProps {
  firstName?: string | null;
  /** The identity line, streamed separately because it may involve a model call. */
  identity: React.ReactNode;
}

/**
 * Personal context before anything else: who this is for and how Aurora reads
 * their taste. Kept to two lines so the pick below still lands in the first
 * viewport.
 */
export function HomeHeader({ firstName, identity }: HomeHeaderProps) {
  const greeting = useGreeting();
  const reduced = useReducedMotion();

  return (
    <header className="flex items-start justify-between gap-6 px-4 pt-6 sm:px-8 sm:pt-8">
      <motion.div
        className="min-w-0 space-y-1"
        initial={{ opacity: 0, y: reduced ? 0 : DISTANCE.content }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: DURATION.content, ease: EASE_OUT }}
      >
        <h1 className="text-h5 font-semibold tracking-tight text-foreground sm:text-h4">
          {greeting}
          {firstName ? `, ${firstName}` : ""}.
        </h1>
        {identity}
      </motion.div>

      <Link
        href="/search"
        transitionTypes={["home-leave"]}
        aria-label="Search movies, shows and music"
        className="group flex h-10 shrink-0 items-center gap-2.5 rounded-full border border-border bg-card/60 px-3 text-body-sm text-muted-foreground transition-colors duration-300 hover:border-foreground/20 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-72 sm:px-4 lg:w-80"
      >
        <Search size={16} aria-hidden className="shrink-0" />
        <span className="hidden truncate sm:inline">Search movies, shows, artists…</span>
      </Link>
    </header>
  );
}
