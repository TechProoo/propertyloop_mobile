// A saved home as a photo tile, two to a row.
import { Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import { PressableScale } from "@/components/anim";
import { LIME } from "@/components/deck/theme";
import { tapLight } from "@/lib/haptics";
import type { SavedHome } from "@/lib/guestSaves";
import { shortPeriod } from "./ListingCard";

export function HomeTile({
  home,
  gone = false,
  onRemove,
}: {
  home: SavedHome;
  /** Sold, rented or taken down since it was saved. */
  gone?: boolean;
  onRemove: () => void;
}) {
  return (
    <PressableScale
      onPress={() => {
        tapLight();
        router.push(`/property/${home.id}` as Href);
      }}
      style={{ height: 236, borderRadius: 26, overflow: "hidden", backgroundColor: "#16321f" }}
      accessibilityRole="button"
      accessibilityLabel={`${home.title.trim()}, ${home.priceLabel}, ${home.location}${gone ? ", no longer available" : ""}`}
      testID="home-tile"
    >
      <Image
        source={home.coverImage}
        style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, opacity: gone ? 0.45 : 1 }}
        contentFit="cover"
        transition={180}
      />
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(11,29,19,0)", "rgba(11,29,19,0.82)", "rgba(11,29,19,0.96)"]}
        locations={[0, 0.55, 1]}
        style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 150 }}
      />
      {gone ? (
        <View
          style={{ position: "absolute", left: 12, top: 15, borderRadius: 12, backgroundColor: "rgba(11,29,19,0.8)", paddingHorizontal: 9, paddingVertical: 4 }}
        >
          <Text className="text-[11px] font-sans-bold text-white">Unavailable</Text>
        </View>
      ) : null}
      <Pressable
        onPress={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        hitSlop={8}
        className="active:opacity-70"
        style={{ position: "absolute", right: 10, top: 10, width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(11,29,19,0.78)" }}
        accessibilityRole="button"
        accessibilityLabel={`Remove ${home.title.trim()} from saved`}
      >
        <Ionicons name="heart" size={18} color={LIME} />
      </Pressable>
      <View style={{ position: "absolute", left: 14, right: 12, bottom: 14 }}>
        <Text className="font-sans-bold text-white" style={{ fontSize: 16.5, letterSpacing: -0.4 }} numberOfLines={1}>
          {home.priceLabel}
          <Text className="text-[11px] font-sans-medium text-white/70">{shortPeriod(home.period)}</Text>
        </Text>
        <Text className="mt-0.5 text-[12.5px] font-sans-medium text-white" numberOfLines={1}>
          {home.title.trim()}
        </Text>
        <Text className="mt-0.5 text-[11.5px] font-sans-medium text-white/65" numberOfLines={1}>
          {home.location}
        </Text>
      </View>
    </PressableScale>
  );
}
