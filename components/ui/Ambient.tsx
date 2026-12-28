// Ambient light for the dark parts of the app.
//
// AmbientLight: two soft lamps, green and lime, that come on as a screen opens,
// drift for a few seconds and then rest. They don't loop: anything moving under
// glass makes the phone blur it again on every frame.
//
// AmbientPhoto: the colours of a photo thrown onto what is around it. It fades
// from one photo to the next.
//
// Both go first inside a dark block, behind everything else.
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { STAGE } from "@/components/deck/theme";

const CLEAR = "rgba(11,29,19,0)";

export function AmbientLight({
  radius = 0,
  seam = false,
}: {
  /** The block's bottom corners. */
  radius?: number;
  /** Something plain dark sits right above, so start from nothing at the top. */
  seam?: boolean;
}) {
  const still = useReducedMotion();
  const on = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) on.value = withTiming(1, { duration: 5200, easing: Easing.out(Easing.cubic) });
  }, [on, still]);

  const green = useAnimatedStyle(() => ({
    opacity: Math.min(1, on.value * 1.6) * 0.5,
    transform: [{ translateX: (1 - on.value) * -72 }, { translateY: (1 - on.value) * 40 }],
  }));
  const lime = useAnimatedStyle(() => ({
    opacity: Math.min(1, on.value * 1.4) * 0.26,
    transform: [{ translateX: (1 - on.value) * 96 }, { scale: 0.8 + on.value * 0.2 }],
  }));

  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { overflow: "hidden", borderBottomLeftRadius: radius, borderBottomRightRadius: radius },
      ]}
    >
      <Animated.View style={[{ position: "absolute", left: -168, top: -120, width: 440, height: 440 }, green]}>
        <Image source={require("@/assets/images/glow-green.png")} style={{ flex: 1 }} contentFit="fill" />
      </Animated.View>
      <Animated.View style={[{ position: "absolute", right: -144, bottom: -168, width: 400, height: 400 }, lime]}>
        <Image source={require("@/assets/images/glow-lime.png")} style={{ flex: 1 }} contentFit="fill" />
      </Animated.View>
      {seam ? (
        <LinearGradient
          colors={[STAGE, "rgba(11,29,19,0.8)", "rgba(11,29,19,0.3)", CLEAR]}
          style={{ position: "absolute", left: 0, right: 0, top: 0, height: 96 }}
        />
      ) : null}
    </View>
  );
}

export function AmbientPhoto({
  source,
  under = false,
}: {
  source?: string;
  /** Sits right under the photo, which fades to dark at its edge: rise out of
   *  that dark and sink back into it, so no line shows. */
  under?: boolean;
}) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>
      <Image
        source={source}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        blurRadius={48}
        transition={700}
        cachePolicy="memory-disk"
      />
      <LinearGradient
        colors={
          under
            ? [STAGE, "rgba(11,29,19,0.8)", "rgba(11,29,19,0.66)", STAGE]
            : ["rgba(11,29,19,0.88)", "rgba(11,29,19,0.8)", "rgba(11,29,19,0.52)", "rgba(11,29,19,0.86)"]
        }
        locations={under ? [0, 0.3, 0.64, 1] : [0, 0.3, 0.62, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}
