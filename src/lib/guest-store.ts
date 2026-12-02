"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { GuestFlower } from "@/lib/guestbook";

/*
 * The visitors' flowers, shared by the garden at the top of the home page and the planting
 * slip further down: plant one below and it grows in the garden above.
 */

export type GuestState = {
  flowers: GuestFlower[];
  loaded: boolean;
  /** id of the flower this visitor just planted */
  planted: string | null;
};

let state: GuestState = { flowers: [], loaded: false, planted: null };
let started = false;
const listeners = new Set<() => void>();
const SERVER: GuestState = { flowers: [], loaded: false, planted: null };

function emit(next: GuestState) {
  state = next;
  for (const l of listeners) l();
}

export const guestStore = {
  get: () => state,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  load() {
    if (started) return;
    started = true;
    fetch("/api/guestbook")
      .then((r) => (r.ok ? r.json() : { flowers: [] }))
      .then((d: { flowers?: GuestFlower[] }) =>
        emit({ ...state, flowers: Array.isArray(d.flowers) ? d.flowers : [], loaded: true }),
      )
      .catch(() => emit({ ...state, loaded: true }));
  },
  plant(f: GuestFlower) {
    emit({ ...state, flowers: [f, ...state.flowers], planted: f.id });
  },
};

export function useGuestFlowers() {
  useEffect(() => guestStore.load(), []);
  return useSyncExternalStore(guestStore.subscribe, guestStore.get, () => SERVER);
}
