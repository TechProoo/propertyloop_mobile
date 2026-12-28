// What a finished action lands on: a lime tick that springs in, a headline and
// a line saying what happens next. Children go underneath.
import { useEffect, type ReactNode } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Appear } from "@/components/anim";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import { LIME, LIME_INK, STAGE, STAGE_TEXT_2 } from "@/components/deck/theme";
import { StageWords } from "./Stage";
import { AmbientLight, AmbientPhoto } from "@/components/ui/Ambient";

export function StageDone({
  icon = "checkmark",
  title,
  body,
  photo,
  children,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  /** The home it was about: shown large, and lighting the page. */
  photo?: string;
  children?: ReactNode;
}) {
  // Small phones need the room for the words and buttons.
  const frame = useWindowDimensions().height < 740 ? 144 : 208;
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
      {photo ? <AmbientPhoto source={photo} /> : <AmbientLight />}
      <StageStatusBar />
      <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1 }}>
        <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: 24 }}>
          <View style={{ alignItems: "center", marginBottom: 32 }}>
            {photo ? (
              <View style={{ width: frame, height: frame }}>
                {SPARKS.map((_, i) => (
                  <Spark key={i} at={i} go={ring} middle={frame / 2} />
                ))}
                <Animated.View style={[{ width: frame, height: frame }, badge]}>
                  <Image
                    source={photo}
                    style={{
                      flex: 1,
                      borderRadius: 40,
                      borderWidth: 2,
                      borderColor: LIME,
                      transform: [{ rotate: "-4deg" }],
                    }}
                    contentFit="cover"
                    transition={200}
                  />
                </Animated.View>
                <Animated.View
                  style={[
                    {
                      position: "absolute",
                      right: -16,
                      bottom: -8,
                      width: 64,
                      height: 64,
                      borderRadius: 32,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: LIME,
                    },
                    badge,
                  ]}
                >
                  <Ionicons name={icon} size={32} color={LIME_INK} />
                </Animated.View>
              </View>
            ) : (
              <>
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
              </>
            )}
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

const SPARKS = Array.from({ length: 14 });

/** One of the sparks thrown out from behind the photo. */
function Spark({ at, go, middle }: { at: number; go: SharedValue<number>; middle: number }) {
  const turn = (at / SPARKS.length) * Math.PI * 2;
  const far = at % 2 ? 176 : 144;
  const size = at % 3 ? 8 : 12;
  const style = useAnimatedStyle(() => ({
    opacity: go.value * (1 - go.value) * 4,
    transform: [
      { translateX: Math.cos(turn) * far * go.value },
      { translateY: Math.sin(turn) * far * go.value },
    ],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          left: middle - size / 2,
          top: middle - size / 2,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: at % 2 ? LIME : "#ffffff",
        },
        style,
      ]}
    />
  );
}
