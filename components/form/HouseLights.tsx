// A photo of a home with a row of lights under it, one for each part of the form
// that is done. It hops when the last one comes on.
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
import { LIME, STAGE_LINE } from "@/components/deck/theme";

const HOME = require("@/assets/images/hero-1.jpg");

export function HouseLights({ lit }: { lit: boolean[] }) {
  const done = lit.every(Boolean);
  const hop = useSharedValue(0);
  const arrive = useSharedValue(0);
  useEffect(() => {
    arrive.value = withDelay(180, withSpring(1, { damping: 12, stiffness: 150, mass: 0.9 }));
  }, [arrive]);
  useEffect(() => {
    if (!done) return;
    hop.value = withSequence(
      withTiming(-12, { duration: 170 }),
      withSpring(0, { damping: 7, stiffness: 220 }),
    );
  }, [done, hop]);
  const house = useAnimatedStyle(() => ({
    opacity: Math.min(1, arrive.value),
    transform: [{ translateY: (1 - arrive.value) * 26 + hop.value }],
  }));

  return (
    <View
      accessible
      accessibilityLabel={`${lit.filter(Boolean).length} of ${lit.length} parts done`}
      style={{ width: 104, alignItems: "center" }}
    >
      <Animated.View style={[{ alignItems: "center", gap: 9 }, house]}>
        <Image
          source={HOME}
          contentFit="cover"
          contentPosition={{ left: "60%", top: "50%" }}
          accessible={false}
          style={{
            width: 104,
            height: 92,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: STAGE_LINE,
          }}
        />
        <View style={{ flexDirection: "row", gap: 6 }}>
          {lit.map((on, i) => (
            <Light key={i} on={on} />
          ))}
        </View>
      </Animated.View>
    </View>
  );
}

function Light({ on }: { on: boolean }) {
  const light = useDerivedValue(
    () => withSpring(on ? 1 : 0, { damping: 10, stiffness: 200, mass: 0.7 }),
    [on],
  );
  const style = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(light.value, [0, 1], ["#2b4a39", LIME]),
    shadowOpacity: light.value * 0.9,
    transform: [{ scale: 1 + Math.sin(Math.min(1, light.value) * Math.PI) * 0.25 }],
  }));
  return (
    <Animated.View
      style={[
        {
          width: 14,
          height: 5,
          borderRadius: 3,
          shadowColor: LIME,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 0 },
        },
        style,
      ]}
    />
  );
}
