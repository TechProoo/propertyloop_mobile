// The form's button. Quiet until everything is filled in, then it lights up and
// its arrow rolls in. While it works, three dots take over from the words.
import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { PressableScale } from "@/components/anim";
import { LIME, LIME_INK } from "@/components/deck/theme";
import { tapMedium } from "@/lib/haptics";

export function SubmitButton({
  label,
  busyLabel,
  ready,
  busy,
  onPress,
}: {
  label: string;
  busyLabel: string;
  ready: boolean;
  busy: boolean;
  onPress: () => void;
}) {
  const on = useDerivedValue(
    () => withSpring(ready ? 1 : 0, { damping: 15, stiffness: 160, mass: 0.9 }),
    [ready],
  );
  const face = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], ["#8fb39f", "#1f6f43"]),
    shadowOpacity: on.value * 0.3,
  }));
  const words = useAnimatedStyle(() => ({ transform: [{ translateX: on.value * -14 }] }));
  const arrow = useAnimatedStyle(() => ({
    opacity: Math.min(1, on.value),
    transform: [
      { translateX: (1 - on.value) * 34 },
      { rotate: `${(1 - on.value) * 120}deg` },
      { scale: on.value },
    ],
  }));
  return (
    <PressableScale
      disabled={busy}
      onPress={() => {
        tapMedium();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={busy ? busyLabel : label}
      accessibilityState={{ busy }}
    >
      <Animated.View
        style={[
          {
            height: 56,
            borderRadius: 28,
            alignItems: "center",
            justifyContent: "center",
            shadowColor: "#1f6f43",
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 10 },
          },
          face,
        ]}
      >
        {busy ? (
          <Animated.View
            key="busy"
            entering={FadeIn.duration(180)}
            exiting={FadeOut.duration(120)}
            style={{ flexDirection: "row", gap: 8 }}
          >
            {[0, 1, 2].map((i) => (
              <Dot key={i} at={i} />
            ))}
          </Animated.View>
        ) : (
          <>
            <Animated.Text
              style={[{ color: "#ffffff", fontSize: 16.5, fontFamily: "Inter_700Bold" }, words]}
            >
              {label}
            </Animated.Text>
            <View style={{ position: "absolute", right: 8 }}>
              <Animated.View
                style={[
                  {
                    width: 48,
                    height: 48,
                    borderRadius: 24,
                    backgroundColor: LIME,
                    alignItems: "center",
                    justifyContent: "center",
                  },
                  arrow,
                ]}
              >
                <Ionicons name="arrow-forward" size={20} color={LIME_INK} />
              </Animated.View>
            </View>
          </>
        )}
      </Animated.View>
    </PressableScale>
  );
}

function Dot({ at }: { at: number }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withDelay(
      at * 120,
      withRepeat(
        withSequence(withTiming(-8, { duration: 260 }), withTiming(0, { duration: 300 })),
        -1,
      ),
    );
  }, [at, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Animated.View
      style={[{ width: 9, height: 9, borderRadius: 5, backgroundColor: LIME }, style]}
    />
  );
}
