// The All / Buy / Rent / Shortlet switch, on the dark stage. The lime pill
// glides to the chosen one.
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { LIME, LIME_INK, STAGE_SOFT, STAGE_TEXT_2 } from "./theme";

const PAD = 4;

export function StageSegments({
  labels,
  at,
  onSelect,
}: {
  labels: string[];
  at: number;
  onSelect: (index: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const step = width ? (width - PAD * 2) / labels.length : 0;
  const x = useSharedValue(at);
  useEffect(() => {
    x.value = withSpring(at, { damping: 22, stiffness: 240, mass: 1 });
  }, [at, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * step }] }));

  return (
    <View
      className="mx-4 flex-row rounded-full"
      style={{ height: 48, padding: PAD, backgroundColor: STAGE_SOFT }}
      accessibilityRole="tablist"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <Animated.View
        style={[
          {
            position: "absolute",
            left: PAD,
            top: PAD,
            bottom: PAD,
            width: step || `${100 / labels.length}%`,
            borderRadius: 22,
            backgroundColor: LIME,
            opacity: step ? 1 : 0,
          },
          pill,
        ]}
      />
      {labels.map((label, i) => {
        const on = i === at;
        return (
          <Pressable
            key={label}
            onPress={() => {
              if (!on) onSelect(i);
            }}
            className="flex-1 items-center justify-center rounded-full"
            accessibilityRole="tab"
            aria-selected={on}
          >
            <Text
              numberOfLines={1}
              className="text-[13px] font-sans-bold"
              style={{ color: on ? LIME_INK : STAGE_TEXT_2 }}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
