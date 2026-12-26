// A handful of hearts that float up and scatter when a home is saved. Mount it
// with a new `key` each time; it plays once and stays invisible after.
import { useEffect } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { LIME } from "./theme";

// Fixed paths rather than random ones, so every burst is well spread.
const HEARTS = [
  { x: -96, y: -120, size: 15, color: LIME, turn: -28 },
  { x: -62, y: -184, size: 22, color: "#ffffff", turn: 14 },
  { x: -30, y: -138, size: 13, color: "#e9bf74", turn: -10 },
  { x: -8, y: -224, size: 18, color: LIME, turn: 20 },
  { x: 22, y: -160, size: 26, color: "#ffffff", turn: -16 },
  { x: 48, y: -212, size: 14, color: "#e9bf74", turn: 24 },
  { x: 74, y: -134, size: 20, color: LIME, turn: -22 },
  { x: 104, y: -176, size: 13, color: "#ffffff", turn: 12 },
];

export function HeartBurst() {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) });
  }, [t]);

  return (
    <View pointerEvents="none" style={{ width: 0, height: 0 }}>
      {HEARTS.map((h, i) => (
        <Heart key={i} t={t} {...h} />
      ))}
    </View>
  );
}

function Heart({
  t,
  x,
  y,
  size,
  color,
  turn,
}: (typeof HEARTS)[number] & { t: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [0, 0.12, 0.6, 1], [0, 1, 1, 0]),
    transform: [
      { translateX: x * t.value },
      { translateY: y * t.value },
      { rotate: `${turn * t.value}deg` },
      { scale: interpolate(t.value, [0, 0.3, 1], [0.3, 1.1, 0.8]) },
    ],
  }));
  return (
    <Animated.View style={[{ position: "absolute", left: -size / 2, top: -size / 2 }, style]}>
      <Ionicons name="heart" size={size} color={color} />
    </Animated.View>
  );
}
