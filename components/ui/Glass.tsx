// The app's glass: a sheet laid behind whatever sits on top of the page. It is
// built from layers, back to front: the blurred page, a tint that keeps words
// readable, light falling from the top, and a bright hairline edge.
//
//   <View style={{ borderRadius: 24, boxShadow: GLASS_SHADOW }}>
//     <Glass tone="dark" radius={24} />
//     …
//   </View>
//
// Don't fade a parent of it in: iPhones stop blurring inside a see-through view.
import { useSyncExternalStore } from "react";
import { AccessibilityInfo, Platform, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";

export const GLASS_SHADOW = "0px 8px 24px rgba(11, 29, 19, 0.18)";

const TONES = {
  light: {
    tint: "rgba(255,255,255,0.56)",
    plain: "rgba(255,255,255,0.94)",
    solid: "#ffffff",
    sheen: ["rgba(255,255,255,0.6)", "rgba(255,255,255,0)"],
    edge: "rgba(255,255,255,0.8)",
  },
  dark: {
    tint: "rgba(11,29,19,0.54)",
    plain: "rgba(11,29,19,0.8)",
    solid: "#0b1d13",
    sheen: ["rgba(255,255,255,0.16)", "rgba(255,255,255,0)"],
    edge: "rgba(255,255,255,0.24)",
  },
} as const;

// Before Android 12 the blur is drawn in software, which can't read the
// photos expo-image keeps in graphics memory. Those phones get the tint alone.
const ANDROID = Platform.OS === "android";
const CAN_BLUR = !ANDROID || Number(Platform.Version) >= 31;

// "Reduce transparency" in the phone's settings.
let reduced = false;
let watching = false;
const listeners = new Set<() => void>();
function setReduced(on: boolean) {
  if (on === reduced) return;
  reduced = on;
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  if (!watching && Platform.OS === "ios") {
    watching = true;
    AccessibilityInfo.isReduceTransparencyEnabled().then(setReduced).catch(() => {});
    AccessibilityInfo.addEventListener("reduceTransparencyChanged", setReduced);
  }
  return () => {
    listeners.delete(l);
  };
}

export function Glass({
  tone = "light",
  radius = 0,
  small = false,
  bar = false,
}: {
  tone?: keyof typeof TONES;
  radius?: number;
  /** Buttons, chips and anything repeated: Android skips the blur, to stay smooth. */
  small?: boolean;
  /** A bar across the bottom of the screen: only its top edge shows. */
  bar?: boolean;
}) {
  const solid = useSyncExternalStore(subscribe, () => reduced, () => false);
  const t = TONES[tone];
  const blur = !solid && CAN_BLUR && !(small && ANDROID);
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: "hidden" }]}
    >
      {blur ? (
        <BlurView
          tint={tone}
          intensity={tone === "light" ? 56 : 40}
          experimentalBlurMethod="dimezisBlurView"
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: solid ? t.solid : blur ? t.tint : t.plain },
        ]}
      />
      <LinearGradient
        colors={t.sheen}
        style={{ position: "absolute", left: 0, right: 0, top: 0, height: "60%" }}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          bar
            ? { borderTopWidth: 1, borderColor: "rgba(11,29,19,0.08)" }
            : { borderRadius: radius, borderWidth: 1, borderColor: t.edge },
        ]}
      />
    </View>
  );
}
