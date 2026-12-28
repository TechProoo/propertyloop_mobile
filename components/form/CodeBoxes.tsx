// Six boxes for an emailed code. One real field sits on top, so typing, pasting
// and the keyboard's own suggestion all work.
import { forwardRef, useEffect, useState } from "react";
import { TextInput, View } from "react-native";
import Animated, {
  FadeOut,
  ZoomIn,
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
import { LIME, LIME_INK } from "@/components/deck/theme";
import { Shake } from "./Controls";

const SIZE = 6;

export const CodeBoxes = forwardRef<
  TextInput,
  {
    value: string;
    onChange: (code: string) => void;
    /** The server said yes. */
    good: boolean;
    bad: boolean;
    nudge: number;
    locked: boolean;
  }
>(function CodeBoxes({ value, onChange, good, bad, nudge, locked }, ref) {
  const [focused, setFocused] = useState(false);
  return (
    <Shake nudge={nudge}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {Array.from({ length: SIZE }, (_, i) => (
          <Box
            key={i}
            at={i}
            digit={value[i]}
            here={focused && !locked && i === Math.min(value.length, SIZE - 1) && value.length < SIZE}
            good={good}
            bad={bad}
          />
        ))}
        <TextInput
          ref={ref}
          value={value}
          onChangeText={(t) => onChange(t.replace(/\D/g, "").slice(0, SIZE))}
          editable={!locked}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel="6-digit code"
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          caretHidden
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            opacity: 0.02,
            fontSize: 16,
            color: "transparent",
          }}
        />
      </View>
    </Shake>
  );
});

function Box({
  at,
  digit,
  here,
  good,
  bad,
}: {
  at: number;
  digit?: string;
  here: boolean;
  good: boolean;
  bad: boolean;
}) {
  const active = useDerivedValue(() => withTiming(here ? 1 : 0, { duration: 160 }), [here]);
  const wrong = useDerivedValue(() => withTiming(bad ? 1 : 0, { duration: 160 }), [bad]);
  // Goes lime one box after another.
  const won = useDerivedValue(
    () => (good ? withDelay(at * 55, withSpring(1, { damping: 11, stiffness: 220 })) : withTiming(0)),
    [good, at],
  );
  const face = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      won.value,
      [0, 1],
      [interpolateColor(active.value, [0, 1], ["#f1f4ee", "#ffffff"]), LIME],
    ),
    borderColor: interpolateColor(
      wrong.value,
      [0, 1],
      [interpolateColor(active.value, [0, 1], ["rgba(31,111,67,0)", "#1f6f43"]), "#d64545"],
    ),
    transform: [
      { translateY: -3 * active.value },
      { scale: 1 + Math.sin(Math.min(1, won.value) * Math.PI) * 0.1 },
    ],
  }));
  return (
    <Animated.View
      style={[
        { flex: 1, height: 64, borderRadius: 19, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
        face,
      ]}
    >
      {digit ? (
        <Animated.Text
          key={digit}
          entering={ZoomIn.springify().damping(12).stiffness(260)}
          exiting={FadeOut.duration(90)}
          style={{ fontSize: 25, fontFamily: "Inter_700Bold", color: good ? LIME_INK : "#1a2120" }}
        >
          {digit}
        </Animated.Text>
      ) : here ? (
        <Caret />
      ) : null}
    </Animated.View>
  );
}

function Caret() {
  const on = useSharedValue(1);
  useEffect(() => {
    on.value = withRepeat(
      withSequence(withDelay(350, withTiming(0, { duration: 120 })), withDelay(300, withTiming(1, { duration: 120 }))),
      -1,
    );
  }, [on]);
  const style = useAnimatedStyle(() => ({ opacity: on.value }));
  return <Animated.View style={[{ width: 2.5, height: 26, borderRadius: 2, backgroundColor: "#1f6f43" }, style]} />;
}
