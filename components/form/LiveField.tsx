// A text field that reacts: the label lifts out of the way, the icon lights up
// while you type and turns into a tick once the answer is good, and the whole
// field shakes when it is what stopped the form.
import { forwardRef, useEffect, useState, type ComponentProps } from "react";
import { Pressable, TextInput, View } from "react-native";
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { SPRING } from "@/components/anim";
import { LIME, STAGE } from "@/components/deck/theme";

const PRIMARY = "#1f6f43";
const TILE = "#f1f4ee";
const RED = "#d64545";

type Props = Omit<ComponentProps<typeof TextInput>, "style"> & {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
  valid: boolean;
  /** Go up by one each time this field blocks the form. */
  nudge?: number;
  secure?: boolean;
};

export const LiveField = forwardRef<TextInput, Props>(function LiveField(
  { label, icon, value, valid, nudge = 0, secure = false, placeholder, onFocus, onBlur, ...rest },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);

  const focus = useDerivedValue(() => withTiming(focused ? 1 : 0, { duration: 220 }), [focused]);
  const lifted = focused || value.length > 0;
  const lift = useDerivedValue(() => withSpring(lifted ? 1 : 0, SPRING), [lifted]);
  const good = useDerivedValue(
    () => withSpring(valid ? 1 : 0, { damping: 12, stiffness: 210, mass: 0.8 }),
    [valid],
  );
  const wrong = useSharedValue(0);
  const shake = useSharedValue(0);

  useEffect(() => {
    if (!nudge) return;
    wrong.value = withTiming(1, { duration: 120 });
    shake.value = withSequence(
      withTiming(-9, { duration: 55 }),
      withTiming(8, { duration: 70 }),
      withTiming(-5, { duration: 65 }),
      withSpring(0, { damping: 9, stiffness: 300 }),
    );
  }, [nudge, shake, wrong]);
  useEffect(() => {
    wrong.value = withTiming(0, { duration: 200 });
  }, [value, wrong]);

  const box = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(focus.value, [0, 1], [TILE, "#ffffff"]),
    borderColor: interpolateColor(
      wrong.value,
      [0, 1],
      [interpolateColor(focus.value, [0, 1], ["rgba(31,111,67,0)", PRIMARY]), RED],
    ),
    shadowOpacity: focus.value * 0.16,
    transform: [{ translateX: shake.value }],
  }));
  const badge = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      good.value,
      [0, 1],
      [interpolateColor(focus.value, [0, 1], ["#ffffff", STAGE]), PRIMARY],
    ),
    transform: [{ scale: 1 + focus.value * 0.06 }],
  }));
  const iconRest = useAnimatedStyle(() => ({
    opacity: (1 - focus.value) * interpolate(good.value, [0, 0.5], [1, 0], "clamp"),
  }));
  const iconLit = useAnimatedStyle(() => ({
    opacity: focus.value * interpolate(good.value, [0, 0.5], [1, 0], "clamp"),
  }));
  const tick = useAnimatedStyle(() => ({
    opacity: interpolate(good.value, [0.2, 0.6], [0, 1], "clamp"),
    transform: [{ scale: good.value }, { rotate: `${(1 - good.value) * -70}deg` }],
  }));
  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(focus.value, [0, 1], ["#6b726c", PRIMARY]),
    transform: [
      { translateY: interpolate(lift.value, [0, 1], [0, -11]) },
      { scale: interpolate(lift.value, [0, 1], [1, 0.78]) },
    ],
  }));

  return (
    <Animated.View
      style={[
        {
          height: 72,
          borderRadius: 24,
          borderWidth: 1.5,
          flexDirection: "row",
          alignItems: "center",
          paddingLeft: 16,
          paddingRight: 16,
          shadowColor: PRIMARY,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 8 },
        },
        box,
      ]}
    >
      <Animated.View
        style={[
          { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
          badge,
        ]}
      >
        <Animated.View style={[{ position: "absolute" }, iconRest]}>
          <Ionicons name={icon} size={18} color={PRIMARY} />
        </Animated.View>
        <Animated.View style={[{ position: "absolute" }, iconLit]}>
          <Ionicons name={icon} size={18} color={LIME} />
        </Animated.View>
        <Animated.View style={[{ position: "absolute" }, tick]}>
          <Ionicons name="checkmark" size={21} color="#ffffff" />
        </Animated.View>
      </Animated.View>

      <View style={{ flex: 1, height: "100%", marginLeft: 16, justifyContent: "center" }}>
        <Animated.Text
          pointerEvents="none"
          numberOfLines={1}
          style={[
            {
              position: "absolute",
              left: 0,
              fontSize: 15.5,
              fontFamily: "Inter_600SemiBold",
              transformOrigin: "left center",
            },
            labelStyle,
          ]}
        >
          {label}
        </Animated.Text>
        <TextInput
          ref={ref}
          {...rest}
          value={value}
          placeholder={focused ? placeholder : undefined}
          placeholderTextColor="#a3aaa3"
          accessibilityLabel={label}
          secureTextEntry={secure && hidden}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          className="font-sans-medium text-ink"
          style={{ flex: 1, paddingTop: 24, paddingBottom: 0, fontSize: 16, outline: "none" } as object}
        />
      </View>

      {secure && value.length > 0 && (
        <Pressable
          onPress={() => setHidden((v) => !v)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={hidden ? "Show password" : "Hide password"}
        >
          <Ionicons name={hidden ? "eye-outline" : "eye-off-outline"} size={20} color="#6b726b" />
        </Pressable>
      )}
    </Animated.View>
  );
});
