// What a finished action lands on: a lime tick that springs in, a headline and
// a line saying what happens next. Children go underneath.
import { useEffect, type ReactNode } from "react";
import { Text, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Appear } from "@/components/anim";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import { LIME, LIME_INK, STAGE, STAGE_TEXT_2 } from "@/components/deck/theme";
import { StageWords } from "./Stage";
import { AmbientLight } from "@/components/ui/Ambient";

export function StageDone({
  icon = "checkmark",
  title,
  body,
  children,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  children?: ReactNode;
}) {
  const pop = useSharedValue(0);
  const ring = useSharedValue(0);
  useEffect(() => {
    pop.value = withDelay(120, withSpring(1, { damping: 13, stiffness: 190, mass: 1 }));
    ring.value = withDelay(260, withTiming(1, { duration: 900 }));
  }, [pop, ring]);
  const badge = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const wave = useAnimatedStyle(() => ({
    opacity: 0.45 * (1 - ring.value),
    transform: [{ scale: 1 + ring.value * 1.1 }],
  }));

  return (
    <View style={{ flex: 1, backgroundColor: STAGE }}>
      <AmbientLight />
      <StageStatusBar />
      <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1 }}>
        <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: 24 }}>
          <View style={{ alignItems: "center", marginBottom: 32 }}>
            <Animated.View
              style={[
                { position: "absolute", width: 96, height: 96, borderRadius: 48, borderWidth: 2, borderColor: LIME },
                wave,
              ]}
            />
            <Animated.View
              style={[
                {
                  width: 96,
                  height: 96,
                  borderRadius: 48,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: LIME,
                },
                badge,
              ]}
            >
              <Ionicons name={icon} size={44} color={LIME_INK} />
            </Animated.View>
          </View>
          <Appear delay={180}>
            <Text
              accessibilityRole="header"
              className="text-hero text-center font-serif text-white"
            >
              <StageWords>{title}</StageWords>
            </Text>
            <Text
              className="mt-4 text-center text-row font-sans-medium"
              style={{ color: STAGE_TEXT_2, lineHeight: 22 }}
            >
              {body}
            </Text>
          </Appear>
          {children ? <Appear delay={280}>{children}</Appear> : null}
        </View>
      </SafeAreaView>
    </View>
  );
}
