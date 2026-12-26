// What the password still needs, ticking off as it is typed.
import { Text, View } from "react-native";
import Animated, {
  FadeInDown,
  FadeOut,
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  withSpring,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";

// Same rules as the server (signup.dto.ts).
const RULES: { label: string; test: (p: string) => boolean }[] = [
  { label: "8 characters", test: (p) => p.length >= 8 },
  { label: "Capital letter", test: (p) => /[A-Z]/.test(p) },
  { label: "Small letter", test: (p) => /[a-z]/.test(p) },
  { label: "Number", test: (p) => /\d/.test(p) },
];

export const passwordOk = (p: string) => RULES.every((r) => r.test(p));

export function PasswordRules({ password }: { password: string }) {
  return (
    <Animated.View
      entering={FadeInDown.springify().damping(18).stiffness(180)}
      exiting={FadeOut.duration(140)}
      style={{ marginTop: 10, flexDirection: "row", flexWrap: "wrap", gap: 8 }}
    >
      {RULES.map((r) => (
        <Rule key={r.label} label={r.label} met={r.test(password)} />
      ))}
    </Animated.View>
  );
}

function Rule({ label, met }: { label: string; met: boolean }) {
  const on = useDerivedValue(
    () => withSpring(met ? 1 : 0, { damping: 13, stiffness: 240, mass: 0.7 }),
    [met],
  );
  const pill = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], ["#f1f4ee", "#dcf5c4"]),
  }));
  const dot = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], ["#cdd4ca", "#1f6f43"]),
    transform: [{ scale: 0.55 + on.value * 0.45 }],
  }));
  return (
    <Animated.View
      accessibilityLabel={`${label}, ${met ? "done" : "needed"}`}
      style={[
        {
          height: 32,
          borderRadius: 16,
          paddingLeft: 7,
          paddingRight: 12,
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
        },
        pill,
      ]}
    >
      <Animated.View
        style={[
          { width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center" },
          dot,
        ]}
      >
        {met && <Ionicons name="checkmark" size={12} color="#ffffff" />}
      </Animated.View>
      <View>
        <Text className={`font-sans-semibold text-[12px] ${met ? "text-primary" : "text-ink-3"}`}>
          {label}
        </Text>
      </View>
    </Animated.View>
  );
}
