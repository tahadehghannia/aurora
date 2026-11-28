"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * The user's Entertainment Identity as the navigation shows it: a name for the
 * Profile row, and whether there's something new to see there.
 *
 * It arrives from a streamed server component, so navigation renders
 * immediately with a neutral label and picks the identity up when it's ready.
 */
export interface NavIdentity {
  /** The archetype name, e.g. "Cinematic Explorer". Null while it's still taking shape. */
  name: string | null;
  /**
   * Identifies the current set of newly emerging traits. Empty when nothing
   * is emerging, in which case there's never an update to flag.
   */
  updateKey: string;
}

const SEEN_KEY = "aurora.identity.seen";

let identity: NavIdentity | null = null;
let seen: string | null = null;
let loadedSeen = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readSeen(): string | null {
  if (!loadedSeen) {
    loadedSeen = true;
    try {
      seen = window.localStorage.getItem(SEEN_KEY);
    } catch {
      seen = null;
    }
  }
  return seen;
}

export function setNavIdentity(next: NavIdentity) {
  identity = next;
  emit();
}

/** Called when the user opens Profile: whatever was new is now seen. */
export function markIdentitySeen() {
  if (!identity?.updateKey || seen === identity.updateKey) return;
  seen = identity.updateKey;
  try {
    window.localStorage.setItem(SEEN_KEY, seen);
  } catch {
    /* storage unavailable: the dot simply returns next visit */
  }
  emit();
}

export function useNavIdentity(): { name: string | null; hasUpdate: boolean } {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => `${identity?.name ?? ""}\u0000${identity?.updateKey ?? ""}\u0000${readSeen() ?? ""}`,
    () => "\u0000\u0000"
  );
  const [name, updateKey, seenKey] = snapshot.split("\u0000");
  return { name: name || null, hasUpdate: updateKey !== "" && updateKey !== seenKey };
}

/** Rendered by the server once the identity is known; hands it to the store. */
export function IdentityBridge({ name, updateKey }: NavIdentity) {
  useEffect(() => {
    setNavIdentity({ name, updateKey });
  }, [name, updateKey]);
  return null;
}
