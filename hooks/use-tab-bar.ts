import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/** Height of the floating bar, and the diameter of the circle it shrinks to. */
export const TAB_BAR_HEIGHT = 62;

// Standard Android 3-button navigation bar height (dp) — the safe fallback.
const ANDROID_NAV_FALLBACK = 48;

/**
 * Where the floating tab bar sits, shared by the buyer, agent and vendor tabs.
 *
 * The app runs edge-to-edge on Android, so it paints behind the system
 * navigation bar and the tab bar has to float above `insets.bottom`. Android
 * reporting 0 under edge-to-edge means the inset hasn't resolved, so we assume
 * the tallest common system bar rather than let its buttons cover the tabs.
 * iPhones only have the thin home indicator there, so the bar can sit lower.
 */
export function useTabBarMetrics(): { bottom: number; space: number } {
  const insets = useSafeAreaInsets();
  const bottom =
    Platform.OS === "android"
      ? (insets.bottom || ANDROID_NAV_FALLBACK) + 8
      : Math.max(insets.bottom - 10, 12);

  // `space` is what a screen must keep clear so its last item isn't covered.
  return { bottom, space: bottom + TAB_BAR_HEIGHT + 14 };
}
