// The home someone opened last, lit by its own photo, with the ones before it
// a tap away underneath.
import { useState } from "react";
import { Text, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import Animated, { FadeIn } from "react-native-reanimated";
import { PressableScale } from "@/components/anim";
import { LIME, LIME_INK, STAGE, STAGE_TEXT_2 } from "@/components/deck/theme";
import { shortPeriod } from "@/components/listings/ListingCard";
import { SideScrollView } from "@/components/tabs/chrome";
import { AmbientPhoto } from "@/components/ui/Ambient";
import { tapLight, tapSelection } from "@/lib/haptics";
import type { RecentListing } from "@/lib/recentlyViewed";

export function JumpBackIn({ homes }: { homes: RecentListing[] }) {
  const [picked, setPicked] = useState<string | null>(null);
  const home = homes.find((h) => h.id === picked) ?? homes[0];
  if (!home) return null;

  return (
    <View className="mx-4 mt-8 overflow-hidden rounded-3xl" style={{ backgroundColor: STAGE }}>
      <AmbientPhoto source={home.coverImage} />
      <PressableScale
        onPress={() => {
          tapLight();
          router.push(`/property/${home.id}` as Href);
        }}
        activeScale={0.98}
        style={{ flexDirection: "row", gap: 16, padding: 16 }}
        accessibilityRole="button"
        accessibilityLabel={`Open ${home.title.trim()} again`}
      >
        <Image
          source={home.coverImage}
          style={{ width: 120, height: 152, borderRadius: 20, backgroundColor: "#16321f" }}
          contentFit="cover"
          contentPosition="top"
          transition={240}
          cachePolicy="memory-disk"
        />
        <View className="flex-1">
          <Text className="text-section font-serif text-white">
            Jump <Text className="font-serif-italic" style={{ color: LIME }}>back in</Text>
          </Text>
          <Animated.View key={home.id} entering={FadeIn.duration(280)} style={{ flex: 1, justifyContent: "flex-end" }}>
            <Text className="text-row font-sans-bold text-white" numberOfLines={1} adjustsFontSizeToFit>
              {home.priceLabel}
              <Text className="text-note font-sans-medium">{shortPeriod(home.period)}</Text>
            </Text>
            <Text className="mt-1 text-body font-sans-medium text-white" numberOfLines={2}>
              {home.title.trim()}
            </Text>
            <Text className="mt-1 text-note font-sans-medium" style={{ color: STAGE_TEXT_2 }} numberOfLines={1}>
              {home.location}
            </Text>
          </Animated.View>
        </View>
        <View
          style={{
            position: "absolute",
            right: 16,
            top: 16,
            width: 32,
            height: 32,
            borderRadius: 16,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: LIME,
          }}
        >
          <Ionicons name="arrow-forward" size={16} color={LIME_INK} style={{ transform: [{ rotate: "-45deg" }] }} />
        </View>
      </PressableScale>

      {homes.length > 1 ? (
        <SideScrollView
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16, gap: 8 }}
        >
          {homes.map((h) => {
            const on = h.id === home.id;
            return (
              <PressableScale
                key={h.id}
                onPress={() => {
                  tapSelection();
                  setPicked(h.id);
                }}
                activeScale={0.92}
                style={{ borderRadius: 16, borderWidth: 2, padding: 2, borderColor: on ? LIME : "transparent" }}
                accessibilityRole="button"
                accessibilityLabel={`Show ${h.title.trim()}`}
                accessibilityState={{ selected: on }}
              >
                <Image
                  source={h.coverImage}
                  style={{ width: 48, height: 48, borderRadius: 12, opacity: on ? 1 : 0.72, backgroundColor: "#16321f" }}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                />
              </PressableScale>
            );
          })}
        </SideScrollView>
      ) : null}
    </View>
  );
}
