// White clock and battery icons while a dark stage is under them, and back to
// normal once the page has scrolled past it or another screen is on top.
import { useState } from "react";
import { StatusBar } from "expo-status-bar";
import { useIsFocused } from "@react-navigation/native";
import {
  runOnJS,
  useAnimatedReaction,
  type SharedValue,
} from "react-native-reanimated";

export function StageStatusBar({
  offset,
  until,
}: {
  /** Leave both out when the stage never scrolls away. */
  offset?: SharedValue<number>;
  /** Scroll position at which the stage has left the top of the screen. */
  until?: SharedValue<number>;
}) {
  const focused = useIsFocused();
  const [dark, setDark] = useState(true);
  useAnimatedReaction(
    () => !until?.value || (offset?.value ?? 0) < until.value - 20,
    (now, before) => {
      if (now !== before) runOnJS(setDark)(now);
    },
  );
  return focused && dark ? <StatusBar style="light" /> : null;
}
