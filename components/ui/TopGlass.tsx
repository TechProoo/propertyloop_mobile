// A strip of glass that drops in behind the clock once the photo or dark top
// has scrolled away, so the page never runs through it. With children it is a
// slim bar with the way back.
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import Animated, {
  runOnJS,
  SlideInUp,
  SlideOutUp,
  useAnimatedReaction,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Glass } from "@/components/ui/Glass";

export function TopGlass({
  offset,
  until,
  children,
}: {
  /** How far the page has scrolled. */
  offset: SharedValue<number>;
  /** Height of what has to leave the screen first. */
  until: SharedValue<number>;
  children?: ReactNode;
}) {
  const { top } = useSafeAreaInsets();
  const bar = children ? 56 : 0;
  const [on, setOn] = useState(false);
  useAnimatedReaction(
    () => until.value > 0 && offset.value > until.value - top - bar,
    (now, before) => {
      if (now !== before) runOnJS(setOn)(now);
    },
    [top, bar],
  );
  if (!on || top + bar === 0) return null;
  return (
    <Animated.View
      entering={SlideInUp.duration(240)}
      exiting={SlideOutUp.duration(180)}
      pointerEvents={children ? "auto" : "none"}
      style={{ position: "absolute", left: 0, right: 0, top: 0, height: top + bar, paddingTop: top, zIndex: 10, overflow: "hidden" }}
    >
      <Glass />
      {children ? (
        <View style={{ height: bar, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16 }}>
          {children}
        </View>
      ) : null}
    </Animated.View>
  );
}
