// Swipe between the tabs *inside* a screen (Rent / Buy / Shortlet, Active /
// Accepted / Closed...). Wrap what the tabs switch and pass which one is on.
//
// The content follows the finger, leaves the way it was pushed, and the next
// tab's content slides in after it. Tapping a tab slides the same way. Past the
// first or last tab the swipe isn't taken, so inside the main tabs it carries
// on to the next screen.
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { useWindowDimensions, type ViewStyle } from "react-native";
import { Gesture, GestureDetector, type GestureType } from "react-native-gesture-handler";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { tapSelection } from "@/lib/haptics";
import { SwipeAreaContext, useSwipeParents } from "./chrome";

const FAR = 100000;
const SETTLE = { damping: 30, stiffness: 260, mass: 1, overshootClamping: true } as const;
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function SwipeArea({
  index,
  count,
  onChange,
  enabled = true,
  still = false,
  style,
  children,
}: {
  index: number;
  count: number;
  /** May decline (e.g. ask to sign in); the content then settles back. */
  onChange: (index: number) => void;
  enabled?: boolean;
  /** Take the swipe without moving the content, e.g. on the tab strip itself. */
  still?: boolean;
  style?: ViewStyle;
  children: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const moves = !still && !reduced;
  const x = useSharedValue(0);
  const parents = useSwipeParents();
  const pan = useRef<GestureType | undefined>(undefined);
  const areas = useMemo(() => [pan, ...parents], [parents]);

  const latest = useRef({ index, onChange });
  useEffect(() => {
    latest.current = { index, onChange };
  });

  // Whatever changed the tab, bring the new content in from its side.
  const shown = useRef(index);
  useIsomorphicLayoutEffect(() => {
    const from = shown.current;
    if (from === index) return;
    shown.current = index;
    if (!moves) return;
    x.value = (index > from ? 1 : -1) * width * 0.32;
    x.value = withTiming(0, { duration: 300, easing: Easing.out(Easing.cubic) });
  }, [index, moves, width, x]);

  const waiting = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (waiting.current) clearTimeout(waiting.current);
  }, []);

  const gesture = useMemo(() => {
    const change = (step: number) => {
      const { index: at, onChange: change } = latest.current;
      tapSelection();
      change(at + step);
      // Declined: nothing re-rendered with a new index, so come back.
      waiting.current = setTimeout(() => {
        if (latest.current.index === at) x.value = withSpring(0, SETTLE);
      }, 250);
    };
    const first = index <= 0;
    const last = index >= count - 1;
    const g = Gesture.Pan()
      .withRef(pan)
      .enabled(enabled && count > 1)
      .maxPointers(1)
      // Leave the screen's edge to the system's back swipe.
      .hitSlop({ left: -22 })
      .activeOffsetX([last ? -FAR : -16, first ? FAR : 16])
      .failOffsetX([last ? -12 : -FAR, first ? 12 : FAR])
      .failOffsetY([-12, 12])
      .onUpdate((e) => {
        if (!moves) return;
        const wrongWay = (first && e.translationX > 0) || (last && e.translationX < 0);
        x.value = e.translationX * (wrongWay ? 0.2 : 0.85);
      })
      .onEnd((e, success) => {
        const reach = e.translationX + e.velocityX * 0.2;
        const step = success && Math.abs(reach) > width * 0.28 ? -Math.sign(reach) : 0;
        if (!step || (step < 0 && first) || (step > 0 && last)) {
          x.value = withSpring(0, SETTLE);
          return;
        }
        if (!moves) {
          runOnJS(change)(step);
          return;
        }
        x.value = withTiming(
          -step * width,
          { duration: 150, easing: Easing.out(Easing.quad) },
          (done) => {
            if (done) runOnJS(change)(step);
          },
        );
      });
    return parents.length ? g.blocksExternalGesture(...parents) : g;
  }, [count, enabled, index, moves, parents, width, x]);

  const motion = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(Math.abs(x.value) / width, 1) * 0.85,
    transform: [{ translateX: x.value }],
  }));

  return (
    <SwipeAreaContext.Provider value={areas}>
      <GestureDetector gesture={gesture} touchAction="pan-y">
        <Animated.View style={[style, motion]} collapsable={false}>
          {children}
        </Animated.View>
      </GestureDetector>
    </SwipeAreaContext.Provider>
  );
}
