// Scroll-linked motion for big cards: each one eases up to full size as it
// comes in from the bottom and settles back slightly as it leaves the top.
//
// Positions come from layout, never from measuring on scroll, so the motion is
// a pure function of the scroll offset and can't lag behind the finger. That
// needs to know where the card sits in the scrolled content: pass `top` when
// it's known (fixed-height lists), or `within`, the position of the direct
// child of the scroll view that holds the card.
import { createContext, useContext, type ReactNode } from "react";
import { useWindowDimensions, View, type ViewStyle } from "react-native";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { ScrollCtx } from "./Reveal";

const DriftCtx = createContext<SharedValue<number> | null>(null);

/** -1 (card at the bottom of the screen) to 1 (at the top), for parallax. */
export function useDrift() {
  return useContext(DriftCtx);
}

export function Glide({
  children,
  top = 0,
  within,
  style,
}: {
  children: ReactNode;
  top?: number;
  within?: SharedValue<number>;
  style?: ViewStyle;
}) {
  const scrollY = useContext(ScrollCtx);
  const reduced = useReducedMotion();
  const { height: winH } = useWindowDimensions();
  const own = useSharedValue(0);
  const height = useSharedValue(0);

  const y = useDerivedValue(
    () => top + (within ? within.value + own.value : 0) - (scrollY?.value ?? 0),
  );
  const drift = useDerivedValue(() =>
    reduced || !height.value
      ? 0
      : interpolate(y.value, [-height.value, winH], [1, -1], "clamp"),
  );

  const motion = useAnimatedStyle(() => {
    const h = height.value;
    // Before layout, or with reduced motion on, just show it.
    if (!h || reduced) return { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] };
    const enter = interpolate(y.value, [winH - h * 0.65, winH], [1, 0], "clamp");
    const leave = interpolate(y.value, [-h, 0], [1, 0], "clamp");
    const eased = 1 - (1 - enter) * (1 - enter);
    return {
      opacity: 0.35 + 0.65 * eased - 0.35 * leave,
      transform: [
        { translateY: (1 - eased) * 34 + leave * h * 0.08 },
        { scale: 0.92 + 0.08 * eased - 0.05 * leave },
      ],
    };
  });

  return (
    <View
      style={style}
      onLayout={(e) => {
        own.value = e.nativeEvent.layout.y;
        height.value = e.nativeEvent.layout.height;
      }}
    >
      <DriftCtx.Provider value={drift}>
        <Animated.View style={motion}>{children}</Animated.View>
      </DriftCtx.Provider>
    </View>
  );
}
