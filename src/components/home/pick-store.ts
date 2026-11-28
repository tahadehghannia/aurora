"use client";

import { useSyncExternalStore } from "react";

/**
 * Which title Tonight's Pick is currently showing, so the rows below can step
 * around it. Kept outside React state because the pick and the rows are
 * separate islands that stream in independently; neither waits for the other.
 */
let current: string | null = null;
const listeners = new Set<() => void>();

export function setCurrentPick(key: string | null) {
  if (key === current) return;
  current = key;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useCurrentPick(): string | null {
  return useSyncExternalStore(subscribe, () => current, () => null);
}
