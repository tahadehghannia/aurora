"use client";

import { useSyncExternalStore } from "react";

/**
 * The viewer's rating for the title on screen, shared between the rating
 * control in the hero and the Ratings section further down, so rating once
 * updates both without a reload.
 */
const scores = new Map<string, number>();
const listeners = new Set<() => void>();

export function setRatingFor(contentId: string, score: number) {
  scores.set(contentId, score);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useRatingFor(contentId: string, initial: number): number {
  return useSyncExternalStore(
    subscribe,
    () => scores.get(contentId) ?? initial,
    () => initial
  );
}
