// What a page shows when there is nothing on it yet: a small picture, what
// will turn up here, and the way to get started.
//
//   homes  three real homes, fanned out
//   shop   the same with things from the marketplace (pass `photos`)
//   cards  three blank cards waiting to be filled, with the page's icon
import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { Appear, PressableScale } from "@/components/anim";
import { PhotoFan } from "@/components/deck/PhotoFan";
import { LIME, LIME_INK, STAGE } from "@/components/deck/theme";
import { tapLight } from "@/lib/haptics";

type Icon = keyof typeof Ionicons.glyphMap;

export function EmptyScene({
  scene = "cards",
  photos,
  icon,
  title,
  body,
  action,
  onAction,
  second,
  onSecond,
}: {
  scene?: "homes" | "shop" | "cards";
  photos?: string[];
  icon: Icon;
  title: string;
  body?: string;
  action?: string;
  onAction?: () => void;
  second?: string;
  onSecond?: () => void;
}) {
  // Too few pictures to make a fan of: the blank cards look better than gaps.
  const blank = scene === "cards" || (scene === "shop" && (photos?.length ?? 0) < 3);
  return (
    <Appear from="fade" duration={420} style={{ alignSelf: "stretch" }}>
      <LinearGradient
        colors={["#dcecdf", "#f1f4ee"]}
        style={{ borderRadius: 32, paddingHorizontal: 24, paddingTop: 32, paddingBottom: 24, overflow: "hidden" }}
      >
        {blank ? <BlankCards icon={icon} /> : <PhotoFan icon={icon} photos={scene === "shop" ? photos : undefined} />}
        <Text accessibilityRole="header" className="mt-6 text-center font-serif text-title text-ink">
          {title}
        </Text>
        {body ? (
          <Text className="mt-2 self-center text-center text-body text-ink-2" style={{ maxWidth: 296 }}>
            {body}
          </Text>
        ) : null}
        {action && onAction ? (
          <PressableScale
            onPress={() => {
              tapLight();
              onAction();
            }}
            style={{
              marginTop: 24,
              height: 56,
              borderRadius: 28,
              backgroundColor: STAGE,
              flexDirection: "row",
              gap: 8,
              alignItems: "center",
              justifyContent: "center",
            }}
            accessibilityRole="button"
          >
            <Text className="font-sans-bold text-row text-white">{action}</Text>
            <Ionicons name="arrow-forward" size={18} color={LIME} />
          </PressableScale>
        ) : (
          <View style={{ height: 8 }} />
        )}
        {second && onSecond ? (
          <Pressable onPress={onSecond} className="mt-1 h-12 items-center justify-center active:opacity-60" accessibilityRole="button">
            <Text className="font-sans-bold text-body text-primary">{second}</Text>
          </Pressable>
        ) : null}
      </LinearGradient>
    </Appear>
  );
}

function BlankCards({ icon }: { icon: Icon }) {
  return (
    <View
      style={{ height: 144, alignItems: "center" }}
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Card at={1} turn={-7} x={-56} y={24} />
      <Card at={2} turn={7} x={56} y={24} />
      <Card at={0} turn={0} x={0} y={24} icon={icon} />
    </View>
  );
}

/** Slides out from the middle of the pile as the page opens. */
function Card({ at, turn, x, y, icon }: { at: number; turn: number; x: number; y: number; icon?: Icon }) {
  const out = useSharedValue(0);
  useEffect(() => {
    out.value = withDelay(80 + at * 90, withSpring(1, { damping: 13, stiffness: 130 }));
  }, [at, out]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, out.value * 2),
    transform: [
      { translateX: out.value * x },
      { translateY: y + (1 - out.value) * 24 },
      { rotate: `${out.value * turn}deg` },
    ],
  }));
  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          width: 184,
          height: 104,
          borderRadius: 24,
          padding: 16,
          backgroundColor: icon ? "#ffffff" : "#c9dfce",
          boxShadow: "0px 8px 24px rgba(19,74,45,0.12)",
        },
        style,
      ]}
    >
      {icon ? (
        <>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: LIME,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name={icon} size={20} color={LIME_INK} />
          </View>
          <View style={{ marginTop: 16, width: 112, height: 8, borderRadius: 4, backgroundColor: "#dcecdf" }} />
        </>
      ) : null}
    </Animated.View>
  );
}
