// A front door that follows the sign-in form: the porch lamp comes on, the door
// opens a crack, then swings wide once you are in. A wrong password rattles it.
import { useEffect } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { LIME } from "@/components/deck/theme";

const ROOM = require("@/assets/images/intro-agent.jpg");
const LEAF = "#1f5a3b";
const PANEL = "#17462e";

export type Door = "shut" | "ajar" | "open";
const TURN: Record<Door, number> = { shut: 0, ajar: 46, open: 80 };

export function Doorway({
  door,
  lamp,
  rattle = 0,
  size = 104,
}: {
  door: Door;
  lamp: boolean;
  /** Go up by one to rattle the door. */
  rattle?: number;
  size?: number;
}) {
  const w = size;
  const h = size * 1.42;
  const arrive = useSharedValue(0);
  const jolt = useSharedValue(0);
  const turn = useDerivedValue(
    () =>
      withSpring(TURN[door], door === "open" ? { damping: 15, stiffness: 95 } : { damping: 9, stiffness: 120 }),
    [door],
  );
  const lit = useDerivedValue(() => withSpring(lamp ? 1 : 0, { damping: 10, stiffness: 180 }), [lamp]);

  useEffect(() => {
    arrive.value = withDelay(160, withSpring(1, { damping: 13, stiffness: 150 }));
  }, [arrive]);
  useEffect(() => {
    if (!rattle) return;
    jolt.value = withSequence(
      withTiming(-5, { duration: 45 }),
      withTiming(5, { duration: 55 }),
      withTiming(-4, { duration: 55 }),
      withTiming(3, { duration: 50 }),
      withSpring(0, { damping: 8, stiffness: 320 }),
    );
  }, [rattle, jolt]);

  const whole = useAnimatedStyle(() => ({
    opacity: Math.min(1, arrive.value),
    transform: [{ translateY: (1 - arrive.value) * 28 }],
  }));
  const leaf = useAnimatedStyle(() => ({
    transform: [{ perspective: 700 }, { translateX: jolt.value }, { rotateY: `${-turn.value}deg` }],
  }));
  // The room is dim until the door lets you see it.
  const shade = useAnimatedStyle(() => ({ opacity: 0.45 * (1 - Math.min(1, turn.value / 70)) }));
  const bulb = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(lit.value, [0, 1], ["#2b4a39", LIME]),
    shadowOpacity: lit.value,
    transform: [{ scale: 0.85 + lit.value * 0.25 }],
  }));
  const pool = useAnimatedStyle(() => ({ opacity: Math.max(0, lit.value) * 0.075 }));

  return (
    <Animated.View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      pointerEvents="none"
      style={[{ width: w + 24, alignItems: "center" }, whole]}
    >
      {/* Rings that fade outwards, behind the arch, so the glow has no hard edge. */}
      {[1.06, 1.12, 1.18, 1.24, 1.3].map((r) => (
        <Animated.View
          key={r}
          style={[
            {
              position: "absolute",
              top: 8 + (w * (1 - r)) / 2,
              width: w * r,
              height: w * r,
              borderRadius: w,
              backgroundColor: LIME,
            },
            pool,
          ]}
        />
      ))}
      <Animated.View
        style={[
          {
            width: 16,
            height: 9,
            borderBottomLeftRadius: 8,
            borderBottomRightRadius: 8,
            borderTopLeftRadius: 3,
            borderTopRightRadius: 3,
            marginBottom: 7,
            shadowColor: LIME,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 3 },
          },
          bulb,
        ]}
      />
      <View
        style={{
          width: w,
          height: h,
          padding: 5,
          paddingBottom: 0,
          borderTopLeftRadius: w / 2,
          borderTopRightRadius: w / 2,
          backgroundColor: "#dfe9d8",
        }}
      >
        <View
          style={{
            flex: 1,
            borderTopLeftRadius: w / 2 - 5,
            borderTopRightRadius: w / 2 - 5,
            overflow: "hidden",
          }}
        >
          <Image source={ROOM} contentFit="cover" style={{ width: "100%", height: "100%" }} />
          <Animated.View
            style={[{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "#0b1d13" }, shade]}
          />
        </View>
        <Animated.View
          style={[
            {
              position: "absolute",
              left: 5,
              right: 5,
              top: 5,
              bottom: 0,
              borderTopLeftRadius: w / 2 - 5,
              borderTopRightRadius: w / 2 - 5,
              backgroundColor: LEAF,
              transformOrigin: "left center",
              padding: w * 0.13,
              paddingTop: w * 0.2,
              gap: w * 0.09,
            },
            leaf,
          ]}
        >
          <View
            style={{
              flex: 1.15,
              borderTopLeftRadius: w * 0.3,
              borderTopRightRadius: w * 0.3,
              borderBottomLeftRadius: 5,
              borderBottomRightRadius: 5,
              backgroundColor: PANEL,
            }}
          />
          <View style={{ flex: 1, borderRadius: 5, backgroundColor: PANEL }} />
          <View
            style={{
              position: "absolute",
              right: w * 0.045,
              top: "56%",
              width: w * 0.075,
              height: w * 0.075,
              borderRadius: w,
              backgroundColor: LIME,
            }}
          />
        </Animated.View>
      </View>
      <View style={{ width: w + 24, height: 6, borderRadius: 3, backgroundColor: "#dfe9d8" }} />
    </Animated.View>
  );
}
