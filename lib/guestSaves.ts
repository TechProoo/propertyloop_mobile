// Homes a guest saved before having an account. They live on the device and
// move into the account on sign-in (see syncSavedFromServer in lib/favourites).
// One SecureStore key per home keeps every value well under its ~2KB budget.
import * as SecureStore from "expo-secure-store";

/** The little a saved home needs to be shown again without a fetch. */
export interface SavedHome {
  id: string;
  title: string;
  location: string;
  priceLabel: string;
  period?: string | null;
  coverImage: string;
}

const INDEX = "pl_guest_saves_v1";
const ITEM = "pl_guest_save_";
export const GUEST_SAVE_LIMIT = 20;

export function toSavedHome(l: SavedHome): SavedHome {
  return {
    id: l.id,
    title: l.title,
    location: l.location,
    priceLabel: l.priceLabel,
    period: l.period,
    coverImage: l.coverImage,
  };
}

export async function readGuestSaves(): Promise<SavedHome[]> {
  try {
    const raw = await SecureStore.getItemAsync(INDEX);
    if (!raw) return [];
    const items = await Promise.all(
      (JSON.parse(raw) as string[]).map((id) => SecureStore.getItemAsync(ITEM + id)),
    );
    return items.filter((x): x is string => !!x).map((x) => JSON.parse(x) as SavedHome);
  } catch {
    return [];
  }
}

export function writeGuestSaves(homes: SavedHome[], removed?: string) {
  SecureStore.setItemAsync(INDEX, JSON.stringify(homes.map((h) => h.id))).catch(() => {});
  if (removed) SecureStore.deleteItemAsync(ITEM + removed).catch(() => {});
}

export function writeGuestSave(home: SavedHome) {
  SecureStore.setItemAsync(ITEM + home.id, JSON.stringify(home)).catch(() => {});
}
