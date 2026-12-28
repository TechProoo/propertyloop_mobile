// The page for asking for a home: an offer, a rental application, a stay. The
// home fills the top, the questions come up on a sheet over it, and the button
// stays within reach.
import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Text, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { Stack } from "expo-router";
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Listing } from "@/api/types";
import { Appear, RevealScrollView } from "@/components/anim";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import { LIME, STAGE } from "@/components/deck/theme";
import { goBack, StageButton, StageWords } from "@/components/stage/Stage";
import { Glass } from "@/components/ui/Glass";

const BAR = 56;
const SHEET = 24;

export function AskStage({
  title,
  big,
  listing,
  failed = false,
  price,
  foot,
  action,
  children,
}: {
  /** Shown in the slim bar once the photo has scrolled away. */
  title: string;
  big: string;
  listing: Listing | null;
  failed?: boolean;
  /** Leave out where the page itself is about the price. */
  price?: string;
  /** The button, and the small line under it. */
  action: ReactNode;
  foot: string;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const still = useReducedMotion();
  const offset = useSharedValue(0);
  const [upright, setUpright] = useState(false);
  const [footH, setFootH] = useState(136);
  const height = Math.min(Math.max(Math.round((winH * 0.6 - 128) / 8) * 8, 256), 440);
  const gone = height - SHEET - insets.top - BAR;

  const drift = useAnimatedStyle(() => {
    const y = offset.value;
    if (y < 0) return { transform: [{ translateY: y / 2 }, { scale: 1 - y / height }] };
    return { transform: [{ translateY: still ? 0 : Math.min(y, height) * 0.35 }, { scale: 1 }] };
  });
  const bar = useAnimatedStyle(() => ({
    opacity: interpolate(offset.value, [gone - 48, gone], [0, 1], "clamp"),
  }));

  return (
    <View style={{ flex: 1, backgroundColor: "#ffffff" }}>
      <Stack.Screen options={{ headerShown: false }} />
      <StageStatusBar />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <RevealScrollView
          offset={offset}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: footH + 24 }}
        >
          <View style={{ height, backgroundColor: STAGE }}>
            <Animated.View style={[{ height, overflow: "hidden" }, drift]}>
              <Image
                source={listing?.coverImage}
                style={{ flex: 1, backgroundColor: "#16321f" }}
                contentFit="cover"
                contentPosition={upright ? { top: "20%", left: "50%" } : "center"}
                transition={260}
                cachePolicy="memory-disk"
                onLoad={(e) => setUpright(e.source.width <= e.source.height * 1.08)}
                accessibilityLabel={listing ? `Photo of ${listing.title}` : undefined}
              />
            </Animated.View>
            <LinearGradient
              pointerEvents="none"
              colors={["rgba(11,29,19,0.6)", "rgba(11,29,19,0)"]}
              style={{ position: "absolute", left: 0, right: 0, top: 0, height: insets.top + 80 }}
            />
            <LinearGradient
              pointerEvents="none"
              colors={["rgba(11,29,19,0)", "rgba(11,29,19,0.78)", STAGE]}
              locations={[0, 0.5, 1]}
              style={{ position: "absolute", left: 0, right: 0, bottom: -1, height: 240 }}
            />
            <View style={{ position: "absolute", left: 16, right: 16, bottom: SHEET + 24 }}>
              <Appear delay={60}>
                <Text accessibilityRole="header" className="font-serif text-hero text-white">
                  <StageWords>{big}</StageWords>
                </Text>
                <Text className="mt-2 font-sans-semibold text-row text-white" numberOfLines={1}>
                  {listing?.title ?? (failed ? "Couldn’t load this home" : "Loading…")}
                </Text>
                {listing ? (
                  <View className="mt-1 flex-row items-center gap-1">
                    <Ionicons name="location-outline" size={14} color={LIME} />
                    <Text
                      className="shrink font-sans-medium text-body"
                      style={{ color: "rgba(255,255,255,0.82)" }}
                      numberOfLines={1}
                    >
                      {listing.location}
                    </Text>
                    {price ? (
                      <Text className="font-sans-bold text-body" style={{ color: LIME }}>
                        {"  "}
                        {price}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </Appear>
            </View>
          </View>
          <View
            style={{
              marginTop: -SHEET,
              borderTopLeftRadius: SHEET,
              borderTopRightRadius: SHEET,
              backgroundColor: "#ffffff",
              paddingHorizontal: 16,
              paddingTop: 24,
            }}
          >
            {children}
          </View>
        </RevealScrollView>

        <View
          onLayout={(e) => setFootH(e.nativeEvent.layout.height)}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            paddingHorizontal: 16,
            paddingTop: 16,
            paddingBottom: Math.max(insets.bottom, 16) + 8,
          }}
        >
          <Glass bar />
          {action}
          <Text className="mt-2 text-center text-note text-ink-3">{foot}</Text>
        </View>
      </KeyboardAvoidingView>

      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: insets.top + BAR,
          paddingTop: insets.top,
          paddingHorizontal: 16,
          justifyContent: "center",
        }}
      >
        <Animated.View
          pointerEvents="none"
          aria-hidden
          importantForAccessibility="no-hide-descendants"
          style={[
            {
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              bottom: 0,
              paddingTop: insets.top,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: STAGE,
              borderBottomLeftRadius: SHEET,
              borderBottomRightRadius: SHEET,
            },
            bar,
          ]}
        >
          <Text className="font-sans-bold text-row text-white">{title}</Text>
        </Animated.View>
        <View style={{ alignSelf: "flex-start", borderRadius: 20, backgroundColor: "rgba(11,29,19,0.45)" }}>
          <StageButton icon="close" label="Close" onPress={() => goBack()} />
        </View>
      </View>
    </View>
  );
}
