// Shared "saved listings" store. Backed by a module-level Set + React's
// useSyncExternalStore, so a heart tapped on the Home card, the listing
// detail, and the Saved tab all stay in lockstep without a Context wrapper.
//
// Backed by the /bookmarks API: hydrated from the server on sign-in
// (syncSavedFromServer), and toggles are optimistic with a server round-trip
// that reverts on failure.
import { useSyncExternalStore } from "react";
import { tapLight } from "./haptics";
import bookmarksService from "@/api/services/bookmarks";
import {
  GUEST_SAVE_LIMIT,
  readGuestSaves,
  toSavedHome,
  writeGuestSave,
  writeGuestSaves,
  type SavedHome,
} from "./guestSaves";

const saved = new Set<string>();
const listeners = new Set<() => void>();

// What we know about saved homes, for showing them without a fetch, and the
// homes a guest saved on this device before signing in (newest first).
const known = new Map<string, SavedHome>();
let guest: SavedHome[] = [];

// Cached, referentially-stable snapshot for list consumers — only rebuilt
// on a real change so useSyncExternalStore doesn't loop.
let idsSnapshot: string[] = [];
let homesSnapshot: SavedHome[] = [];

function rebuild() {
  idsSnapshot = Array.from(saved);
  homesSnapshot = [
    ...guest,
    ...idsSnapshot
      .map((id) => known.get(id))
      .filter((h): h is SavedHome => !!h && !guest.some((g) => g.id === h.id))
      .reverse(),
  ];
}

function emit() {
  rebuild();
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

readGuestSaves().then((homes) => {
  if (!homes.length) return;
  guest = [...guest, ...homes.filter((h) => !guest.some((g) => g.id === h.id))];
  emit();
});

/**
 * Save a home from the deck or its page. Guests save to the device; returns
 * false only when a guest has reached the limit and needs an account.
 */
export function saveHome(listing: SavedHome, authed: boolean): boolean {
  const home = toSavedHome(listing);
  known.set(home.id, home);
  if (authed) {
    if (!saved.has(home.id)) toggleSaved(home.id);
    return true;
  }
  if (guest.some((g) => g.id === home.id)) return true;
  if (guest.length >= GUEST_SAVE_LIMIT) return false;
  guest = [home, ...guest];
  tapLight();
  emit();
  writeGuestSave(home);
  writeGuestSaves(guest);
  return true;
}

export function unsaveHome(id: string) {
  if (guest.some((g) => g.id === id)) {
    guest = guest.filter((g) => g.id !== id);
    tapLight();
    emit();
    writeGuestSaves(guest, id);
  }
  if (saved.has(id)) toggleSaved(id);
}

/** Move what a guest saved into the account they just signed in to. */
let moving = false;
async function moveGuestSaves() {
  if (moving) return;
  moving = true;
  for (const home of guest) {
    try {
      if (!saved.has(home.id)) {
        let res = await bookmarksService.toggleProperty(home.id);
        // It was already saved from another device and we just undid that.
        if (!res.bookmarked) res = await bookmarksService.toggleProperty(home.id);
        saved.add(home.id);
        known.set(home.id, home);
      }
    } catch (e: any) {
      // Only let go of it when the listing itself is gone; otherwise try again
      // next time.
      if (![400, 404].includes(e?.response?.status)) continue;
    }
    guest = guest.filter((g) => g.id !== home.id);
    writeGuestSaves(guest, home.id);
  }
  moving = false;
  emit();
}

// The last request in flight for each home. Save then undo sends two, and they
// must land in order.
const inFlight = new Map<string, Promise<unknown>>();

/** Toggle a listing's saved state. Optimistic + server sync. Returns new state. */
export function toggleSaved(id: string): boolean {
  const willSave = !saved.has(id);
  if (willSave) saved.add(id);
  else saved.delete(id);
  tapLight();
  emit();
  // Persist, then reconcile with the server's authoritative state — the local
  // set can be stale (the launch sync swallows errors, or the listing was saved
  // on another device), so trust the server's `bookmarked` over our guess.
  const before = inFlight.get(id) ?? Promise.resolve();
  const request = before.then(() => bookmarksService.toggleProperty(id));
  const settled = request.catch(() => {});
  inFlight.set(id, settled);
  const newest = () => inFlight.get(id) === settled;
  request
    .then((res) => {
      if (!newest()) return; // a later tap decides
      const serverSaved = res?.bookmarked;
      if (typeof serverSaved === "boolean" && serverSaved !== saved.has(id)) {
        if (serverSaved) saved.add(id);
        else saved.delete(id);
        emit();
      }
    })
    .catch(() => {
      if (!newest()) return;
      // Network/server failure — revert the optimistic change.
      if (willSave) saved.delete(id);
      else saved.add(id);
      emit();
    })
    .finally(() => {
      if (newest()) inFlight.delete(id);
    });
  return willSave;
}

/** Replace the saved set (e.g. hydrated from the server). */
export function hydrateSaved(ids: string[]) {
  saved.clear();
  ids.forEach((id) => saved.add(id));
  emit();
}

/** Hydrate a single listing's saved state from the server (authoritative). */
export function hydrateOne(id: string, isSaved: boolean) {
  if (isSaved === saved.has(id)) return; // no change → skip needless emit
  if (isSaved) saved.add(id);
  else saved.delete(id);
  emit();
}

/** Clear all saved state (on sign-out). */
export function clearSaved() {
  saved.clear();
  emit();
}

/** Pull the user's saved properties from the server into the store. */
export async function syncSavedFromServer() {
  try {
    const items = await bookmarksService.listProperties();
    items.forEach((b) => b.listing && known.set(b.listingId, toSavedHome(b.listing)));
    // Oldest first, so the newest save leads once reversed for display.
    hydrateSaved(
      [...items]
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((b) => b.listingId),
    );
    await moveGuestSaves();
  } catch {
    /* offline / unauthenticated — leave as-is */
  }
}

function isSaved(id: string) {
  return saved.has(id) || guest.some((g) => g.id === id);
}

/** Subscribe a component to a single listing's saved state. */
export function useIsSaved(id: string): boolean {
  return useSyncExternalStore(
    subscribe,
    () => isSaved(id),
    () => isSaved(id),
  );
}

/** Subscribe to the full list of saved ids (Saved tab). */
export function useSavedIds(): string[] {
  return useSyncExternalStore(
    subscribe,
    () => idsSnapshot,
    () => idsSnapshot,
  );
}

/** Subscribe to just the count (e.g. a tab badge). */
export function useSavedCount(): number {
  return useSyncExternalStore(
    subscribe,
    () => idsSnapshot.length,
    () => idsSnapshot.length,
  );
}

/** Saved homes with enough detail to show, newest first (guest saves included). */
export function useSavedHomes(): SavedHome[] {
  return useSyncExternalStore(
    subscribe,
    () => homesSnapshot,
    () => homesSnapshot,
  );
}
