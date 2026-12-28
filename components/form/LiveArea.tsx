// The long-answer version of LiveField: same badge, same light-up, more room.
import { useState, type ComponentProps } from "react";
import { Text, TextInput, View } from "react-native";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  withTiming,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { LIME, STAGE } from "@/components/deck/theme";

const PRIMARY = "#1f6f43";
const TILE = "#f1f4ee";

export function LiveArea({
  label,
  icon,
  value,
  onFocus,
  onBlur,
  ...rest
}: Omit<ComponentProps<typeof TextInput>, "style" | "multiline"> & {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
}) {
  const [focused, setFocused] = useState(false);
  const focus = useDerivedValue(() => withTiming(focused ? 1 : 0, { duration: 220 }), [focused]);
  const box = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(focus.value, [0, 1], [TILE, "#ffffff"]),
    borderColor: interpolateColor(focus.value, [0, 1], ["rgba(31,111,67,0)", PRIMARY]),
  }));
  const badge = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(focus.value, [0, 1], ["#ffffff", STAGE]),
  }));
  return (
    <Animated.View style={[{ borderRadius: 24, borderWidth: 1.5, padding: 16 }, box]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
        <Animated.View
          style={[
            { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
            badge,
          ]}
        >
          <Ionicons name={icon} size={18} color={focused ? LIME : PRIMARY} />
        </Animated.View>
        <Text className="flex-1 font-sans-semibold text-row text-ink-2">{label}</Text>
      </View>
      <TextInput
        {...rest}
        value={value}
        multiline
        textAlignVertical="top"
        placeholderTextColor="#6b726b"
        accessibilityLabel={label}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        className="text-field font-sans-medium text-ink"
        style={{ minHeight: 88, marginTop: 8, padding: 0, outline: "none" } as object}
      />
    </Animated.View>
  );
}
