// The large listing card: photo fading into a light panel with the name,
// price, place and key facts. Used on Home and the full lists it opens.
import { memo } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import type { Listing } from "@/api/types";
import { PressableScale, SaveHeart } from "@/components/anim";
import { useDrift } from "@/components/anim/Glide";
import { Skeleton } from "@/components/brand/Skeleton";
import { HomePhoto } from "@/components/deck/HomePhoto";
import { tapLight } from "@/lib/haptics";

export const CARD_GAP = 14;
const PANEL = 132;
const OVERSCAN = 14;
const INK = "#1a2120";
const TYPE_LABEL: Record<Listing["type"], string> = {
  SALE: "For sale",
  RENT: "For rent",
  SHORTLET: "Shortlet",
};

/** Every card is the same size, so long lists can place them without measuring. */
export function useListingCardSize() {
  const { width } = useWindowDimensions();
  const w = Math.min(width - 32, 480);
  return { width: w, height: Math.round(w * 1.02) };
}

/** "/year" → "/yr", so the price stays short enough to sit beside the title. */
export function shortPeriod(period?: string | null) {
  if (!period) return "";
  return period
    .replace(/years?/i, "yr")
    .replace(/months?/i, "mo")
    .replace(/weeks?/i, "wk")
    .replace(/nights?/i, "nt");
}

export const ListingCard = memo(function ListingCard({ listing }: { listing: Listing }) {
  const size = useListingCardSize();
  const drift = useDrift();
  const photoStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (drift?.value ?? 0) * (OVERSCAN - 2) }],
  }));

  const facts = [
    listing.sqft ? `${listing.sqft} m²` : null,
    listing.beds > 0 ? `${listing.beds} Bed${listing.beds === 1 ? "" : "s"}` : null,
    listing.baths > 0 ? `${listing.baths} Bath${listing.baths === 1 ? "" : "s"}` : null,
    listing.propertyType,
  ]
    .filter(Boolean)
    .slice(0, 4);

  return (
    <PressableScale
      onPress={() => {
        tapLight();
        router.push(`/property/${listing.id}` as Href);
      }}
      activeScale={0.98}
      style={{
        ...size,
        alignSelf: "center",
        borderRadius: 30,
        overflow: "hidden",
        backgroundColor: "#efefec",
      }}
      accessibilityRole="button"
      accessibilityLabel={`${listing.title.trim()}, ${listing.location}, ${listing.priceLabel}${listing.period ?? ""}`}
      testID="listing-card"
    >
      <Animated.View
        style={[
          { position: "absolute", left: 0, right: 0, top: -OVERSCAN, bottom: -OVERSCAN },
          photoStyle,
        ]}
      >
        <HomePhoto
          source={listing.coverImage}
          inset={PANEL + OVERSCAN}
          top={OVERSCAN}
          style={{ flex: 1, backgroundColor: "#dfe3dd" }}
        />
      </Animated.View>
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(242,242,239,0)", "rgba(242,242,239,0.9)", "rgba(242,242,239,0.98)"]}
        locations={[0, 0.5, 1]}
        style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: PANEL + 70 }}
      />

      <View
        style={{ position: "absolute", top: 14, right: 14, flexDirection: "row", gap: 8 }}
      >
        <View style={{ ...ROUND, backgroundColor: "rgba(250,250,248,0.94)" }}>
          <SaveHeart id={listing.id} home={listing} size={20} color={INK} hitSlop={12} />
        </View>
        <View style={{ ...ROUND, backgroundColor: "#0b1d13" }}>
          <Ionicons
            name="arrow-forward"
            size={19}
            color="#ffffff"
            style={{ transform: [{ rotate: "-45deg" }] }}
          />
        </View>
      </View>

      <View style={{ position: "absolute", left: 16, right: 16, bottom: 16 }}>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Pill solid>
            <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: "#0b1d13" }} />
            <PillText>{TYPE_LABEL[listing.type]}</PillText>
          </Pill>
          {(listing.rating ?? 0) > 0 ? (
            <Pill solid>
              <Ionicons name="star" size={13} color="#f97316" />
              <PillText>{String(listing.rating)}</PillText>
            </Pill>
          ) : null}
          {listing.verified ? (
            <Pill solid>
              <Ionicons name="shield-checkmark" size={13} color="#1f6f43" />
              <PillText>Verified</PillText>
            </Pill>
          ) : null}
        </View>

        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10, marginTop: 9 }}>
          <Text
            className="flex-1 font-sans-medium text-ink"
            style={{ fontSize: 17.5, letterSpacing: -0.4 }}
            numberOfLines={1}
          >
            {listing.title.trim()}
          </Text>
          <Text
            className="font-sans-semibold text-ink"
            style={{ fontSize: 18, letterSpacing: -0.5 }}
            numberOfLines={1}
          >
            {listing.priceLabel}
            <Text className="font-sans-medium text-ink-2" style={{ fontSize: 12 }}>
              {shortPeriod(listing.period)}
            </Text>
          </Text>
        </View>
        <Text className="mt-0.5 text-[12.5px] font-sans-medium text-ink-2" numberOfLines={1}>
          {listing.address || listing.location}
        </Text>

        <View style={{ flexDirection: "row", gap: 6, marginTop: 10, overflow: "hidden" }}>
          {facts.map((f) => (
            <Pill key={f}>
              <PillText>{f}</PillText>
            </Pill>
          ))}
        </View>
      </View>
    </PressableScale>
  );
});

/** Fetch covers ahead of time, so cards arrive with their photo. */
export function preloadCovers(listings: Listing[]) {
  const urls = listings.map((l) => l.coverImage).filter(Boolean);
  if (urls.length) Image.prefetch(urls, "memory-disk").catch(() => {});
}

export function ListingCardSkeleton() {
  const size = useListingCardSize();
  return <Skeleton style={{ ...size, alignSelf: "center" }} radius={30} />;
}

const ROUND = {
  width: 42,
  height: 42,
  borderRadius: 21,
  alignItems: "center",
  justifyContent: "center",
} as const;

function Pill({ children, solid = false }: { children: React.ReactNode; solid?: boolean }) {
  return (
    <View
      style={{
        height: 27,
        paddingHorizontal: 11,
        borderRadius: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        backgroundColor: solid ? "rgba(250,250,248,0.92)" : "rgba(255,255,255,0.55)",
        borderWidth: solid ? 0 : 1,
        borderColor: "rgba(26,33,32,0.1)",
      }}
    >
      {children}
    </View>
  );
}

function PillText({ children }: { children: React.ReactNode }) {
  return (
    <Text className="text-[12px] font-sans-medium text-ink" numberOfLines={1}>
      {children}
    </Text>
  );
}
