"use client";

import { motion, useReducedMotion } from "framer-motion";
import { DISTANCE, DURATION, EASE_OUT } from "@/components/motion/tokens";

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  /** Seconds to wait after entering the viewport. Use sparingly. */
  delay?: number;
  as?: "div" | "section";
  /** Accessible name, when rendered as a section. */
  "aria-labelledby"?: string;
}

/**
 * The one section-entrance on Home: a short fade and a 16px rise, once, as the
 * section scrolls into view. Sections reveal as a whole rather than every card
 * animating on its own, which keeps the page's rhythm calm.
 *
 * With reduced motion it becomes a plain fade with no travel.
 */
export function Reveal({ children, className, delay = 0, as = "div", ...rest }: RevealProps) {
  const reduced = useReducedMotion();
  const Component = as === "section" ? motion.section : motion.div;

  return (
    <Component
      className={className}
      initial={{ opacity: 0, y: reduced ? 0 : DISTANCE.reveal }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      transition={{ duration: reduced ? DURATION.micro : DURATION.reveal, delay: reduced ? 0 : delay, ease: EASE_OUT }}
      {...rest}
    >
      {children}
    </Component>
  );
}
