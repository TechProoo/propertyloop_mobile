// One card in the Home deck. The top card follows the finger and leaves to the
// right (save) or left (pass); the ones behind rise as it goes.
import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  interpolate,
  runOnJS,
  runOnUI,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import type { Listing, ListingType } from "@/api/types";
import { useTabSwipeRef } from "@/components/tabs/chrome";
import { HomePhoto } from "./HomePhoto";
import { LIME, LIME_INK, STAGE_LINE } from "./theme";

export type Direction = 1 | -1; // right saves, left passes

const TYPE_LABEL: Record<ListingType, string> = {
  SALE: "For sale",
  RENT: "For rent",
  SHORTLET: "Shortlet",
};

/** "3 bed · 2 bath · 500 m²", leaving out whatever the agent didn't give. */
export function homeFacts(l: Listing) {
  return [
    l.beds > 0 ? `${l.beds} bed` : l.propertyType,
    l.baths > 0 ? `${l.baths} bath` : null,
    l.sqft ? `${l.sqft} m²` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function SwipeCard({
  listing,
  depth,
  leaving,
  enterFrom,
  width,
  height,
  lift,
  onSwipe,
  onGone,
  onOpen,
}: {
  listing: Listing;
  /** 0 is the top card. */
  depth: number;
  /** Set once it is on its way out; `auto` when a button sent it. */
  leaving: { to: Direction; auto: boolean } | null;
  /** The side it returns from after an undo. */
  enterFrom: Direction | null;
  width: number;
  height: number;
  /** 0 to 1 as the top card is dragged away; raises the cards behind. */
  lift: SharedValue<number>;
  onSwipe: (to: Direction) => void;
  onGone: () => void;
  onOpen: () => void;
}) {
  const away = width * 1.6;
  const x = useSharedValue(enterFrom ? enterFrom * away : 0);
  const y = useSharedValue(0);
  const pose = useSharedValue(depth);
  const behind = useSharedValue(depth > 0 ? 1 : 0);
  const active = depth === 0 && !leaving;

  useEffect(() => {
    if (enterFrom) x.value = withSpring(0, { mass: 1, damping: 20, stiffness: 150 });
    // Only on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    runOnUI(() => {
      "worklet";
      // Carry on from where the drag had already raised it to.
      pose.value = Math.max(0, pose.value - (behind.value ? lift.value : 0));
      behind.value = depth > 0 ? 1 : 0;
      pose.value = withSpring(depth, { mass: 1, damping: 18, stiffness: 170 });
    })();
  }, [behind, depth, lift, pose]);

  const sentAway = leaving?.auto ? leaving.to : 0;
  useEffect(() => {
    if (!sentAway) return;
    x.value = withTiming(sentAway * away, { duration: 380 }, () => runOnJS(onGone)());
    // `onGone` is a fresh closure each render; restarting on it would stall the exit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sentAway]);

  const tabSwipe = useTabSwipeRef();
  let pan = Gesture.Pan()
    .enabled(active)
    // Sideways only, so the page still scrolls from the card.
    .activeOffsetX([-10, 10])
    .failOffsetY([-14, 14])
    .onUpdate((e) => {
      x.value = e.translationX;
      y.value = e.translationY * 0.35;
      lift.value = Math.min(Math.abs(e.translationX) / (width * 0.6), 1);
    })
    .onEnd((e, success) => {
      const flung = Math.abs(e.velocityX) > 650 && e.velocityX * e.translationX > 0;
      if (success && (Math.abs(e.translationX) > width * 0.3 || flung)) {
        const to: Direction = e.translationX > 0 ? 1 : -1;
        x.value = withTiming(to * away, { duration: 240 }, () => runOnJS(onGone)());
        runOnJS(onSwipe)(to);
      } else {
        x.value = withSpring(0, { mass: 1, damping: 17, stiffness: 190 });
        y.value = withSpring(0, { mass: 1, damping: 17, stiffness: 190 });
        lift.value = withSpring(0, { mass: 1, damping: 20, stiffness: 190 });
      }
    });
  if (tabSwipe) pan = pan.blocksExternalGesture(tabSwipe);

  const cardStyle = useAnimatedStyle(() => {
    const p = Math.max(0, pose.value - (behind.value ? lift.value : 0));
    return {
      opacity: interpolate(p, [0, 1, 1.6, 2], [1, 1, 0.5, 0], "clamp"),
      transform: [
        { translateX: x.value + interpolate(p, [0, 1, 2], [0, 10, 10]) },
        { translateY: y.value + interpolate(p, [0, 1, 2], [0, 6, 12]) },
        { rotate: `${interpolate(p, [0, 1, 2], [-2.5, 3.5, 3.5]) + (x.value / width) * 13}deg` },
        { scale: interpolate(p, [0, 1, 2], [1, 0.97, 0.93]) },
      ],
    };
  });
  const saveStamp = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [width * 0.06, width * 0.24], [0, 1], "clamp"),
  }));
  const passStamp = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [-width * 0.24, -width * 0.06], [1, 0], "clamp"),
  }));

  const photos = listing.images?.length ?? 0;

  return (
    <GestureDetector gesture={pan} touchAction="pan-y">
      <Animated.View
        pointerEvents={active ? "auto" : "none"}
        aria-hidden={!active}
        importantForAccessibility={active ? "auto" : "no-hide-descendants"}
        accessibilityElementsHidden={!active}
        testID={active ? "deck-card" : undefined}
        style={[
          {
            position: "absolute",
            width,
            height,
            zIndex: leaving ? 20 : 10 - depth,
            borderRadius: 30,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: STAGE_LINE,
            backgroundColor: "#16321f",
          },
          cardStyle,
        ]}
      >
        <Pressable
          onPress={onOpen}
          style={{ flex: 1 }}
          accessibilityRole="button"
          accessibilityLabel={`${listing.title}, ${listing.priceLabel}${listing.period ?? ""}, ${listing.location}`}
          accessibilityHint="Opens this home"
          accessibilityActions={[
            { name: "save", label: "Save this home" },
            { name: "pass", label: "Pass on this home" },
          ]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === "save") onSwipe(1);
            if (e.nativeEvent.actionName === "pass") onSwipe(-1);
          }}
        >
          <HomePhoto source={listing.coverImage} inset={PANEL + 14} style={{ flex: 1 }} />

          <View
            style={{
              position: "absolute",
              left: 14,
              right: 14,
              top: 14,
              flexDirection: "row",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            {photos > 1 ? <Chip icon="images-outline" text={String(photos)} /> : <View />}
            <Chip icon="location-outline" text={listing.location} />
          </View>

          <View
            style={{
              position: "absolute",
              left: 10,
              right: 10,
              bottom: 10,
              height: PANEL,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: STAGE_LINE,
              backgroundColor: "rgba(11,29,19,0.84)",
              paddingLeft: 16,
              paddingRight: 12,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            <View style={{ flex: 1 }}>
              <View className="flex-row items-center gap-1.5">
                <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: LIME }} />
                <Text className="text-[11.5px] font-sans-semibold text-white/75" numberOfLines={1}>
                  {TYPE_LABEL[listing.type]} · {homeFacts(listing)}
                </Text>
                {listing.verified ? (
                  <Ionicons name="shield-checkmark" size={13} color={LIME} />
                ) : null}
              </View>
              <Text
                className="font-sans-bold text-white mt-0.5"
                style={{ fontSize: 23, letterSpacing: -0.6 }}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {listing.priceLabel}
                <Text className="text-[13px] font-sans-medium text-white/70">
                  {listing.period ?? ""}
                </Text>
              </Text>
              <Text className="text-[12.5px] font-sans-medium text-white/80 mt-0.5" numberOfLines={1}>
                {listing.title.trim()}
              </Text>
            </View>
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                backgroundColor: LIME,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons
                name="arrow-forward"
                size={21}
                color={LIME_INK}
                style={{ transform: [{ rotate: "-45deg" }] }}
              />
            </View>
          </View>
        </Pressable>

        <Stamp side="left" text="SAVE" icon="heart" color={LIME} style={saveStamp} />
        <Stamp side="right" text="PASS" icon="close" color="#ffffff" style={passStamp} />
      </Animated.View>
    </GestureDetector>
  );
}

const PANEL = 98;

function Chip({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View
      className="flex-row items-center gap-1 rounded-full px-3 py-1.5"
      style={{ backgroundColor: "rgba(11,29,19,0.72)", flexShrink: 1 }}
    >
      <Ionicons name={icon} size={13} color="#ffffff" />
      <Text className="text-[12px] font-sans-semibold text-white" numberOfLines={1} style={{ flexShrink: 1 }}>
        {text}
      </Text>
    </View>
  );
}

function Stamp({
  side,
  text,
  icon,
  color,
  style,
}: {
  side: "left" | "right";
  text: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  style: ReturnType<typeof useAnimatedStyle>;
}) {
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          top: 62,
          [side]: 22,
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          paddingHorizontal: 14,
          paddingVertical: 8,
          borderRadius: 14,
          borderWidth: 3,
          borderColor: color,
          backgroundColor: "rgba(11,29,19,0.8)",
        },
        style,
      ]}
    >
      <Ionicons name={icon} size={24} color={color} />
      <Text className="font-sans-bold" style={{ color, fontSize: 23, letterSpacing: 1 }}>
        {text}
      </Text>
    </Animated.View>
  );
}
