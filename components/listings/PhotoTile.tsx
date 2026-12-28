// Small homes for the sideways rows and grids.
//
// PhotoTile: a tall photo with the price and name on it. The shape suits the
// flyers many agents upload as covers, so little of them is cut off.
// PriceTile: a wide photo led by its price, for rows about cost.
import { Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import { PressableScale, SaveHeart } from "@/components/anim";
import { LIME, STAGE } from "@/components/deck/theme";
import { shortPeriod } from "@/components/listings/ListingCard";
import { Glass } from "@/components/ui/Glass";
import { tapLight } from "@/lib/haptics";
import type { SavedHome } from "@/lib/guestSaves";

const open = (home: SavedHome) => {
  tapLight();
  router.push(`/property/${home.id}` as Href);
};
const spoken = (home: SavedHome) =>
  `${home.title.trim()}, ${home.location}, ${home.priceLabel}${home.period ?? ""}`;

function Heart({ home }: { home: SavedHome }) {
  return (
    <View
      style={{
        position: "absolute",
        right: 8,
        top: 8,
        width: 40,
        height: 40,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Glass tone="dark" radius={20} small />
      <SaveHeart id={home.id} home={home} size={18} />
    </View>
  );
}

export function PhotoTile({
  home,
  width = 208,
  note,
}: {
  home: SavedHome;
  width?: number;
  /** A few words at the top left, such as "Added today". */
  note?: string;
}) {
  return (
    <PressableScale
      onPress={() => open(home)}
      activeScale={0.97}
      style={{
        width,
        height: Math.round(width * 1.32),
        borderRadius: 28,
        overflow: "hidden",
        backgroundColor: "#16321f",
      }}
      accessibilityRole="button"
      accessibilityLabel={spoken(home)}
    >
      <Image
        source={home.coverImage}
        style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
        contentFit="cover"
        contentPosition="top"
        transition={200}
        cachePolicy="memory-disk"
      />
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(11,29,19,0)", "rgba(11,29,19,0.82)", "rgba(11,29,19,0.96)"]}
        locations={[0, 0.56, 1]}
        style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "60%" }}
      />
      {note ? (
        <View style={{ position: "absolute", left: 8, top: 8, height: 24, paddingHorizontal: 8, justifyContent: "center" }}>
          <Glass tone="dark" radius={12} small />
          <Text className="text-note font-sans-semibold text-white">{note}</Text>
        </View>
      ) : null}
      <Heart home={home} />
      <View style={{ position: "absolute", left: 16, right: 16, bottom: 16 }}>
        <Text className="text-ask font-sans-bold text-white" numberOfLines={1} adjustsFontSizeToFit>
          {home.priceLabel}
          <Text className="text-note font-sans-medium" style={{ color: "rgba(255,255,255,0.76)", letterSpacing: 0 }}>
            {shortPeriod(home.period)}
          </Text>
        </Text>
        <Text className="mt-1 text-body font-sans-semibold text-white" numberOfLines={1}>
          {home.title.trim()}
        </Text>
        <View className="mt-1 flex-row items-center gap-1">
          <Ionicons name="location" size={12} color={LIME} />
          <Text
            className="flex-1 text-note font-sans-medium"
            style={{ color: "rgba(255,255,255,0.76)" }}
            numberOfLines={1}
          >
            {home.location}
          </Text>
        </View>
      </View>
    </PressableScale>
  );
}

export function PriceTile({ home }: { home: SavedHome }) {
  return (
    <PressableScale
      onPress={() => open(home)}
      activeScale={0.97}
      style={{ width: 256 }}
      accessibilityRole="button"
      accessibilityLabel={spoken(home)}
    >
      <View style={{ height: 176, borderRadius: 28, overflow: "hidden", backgroundColor: "#dfe3dd" }}>
        <Image
          source={home.coverImage}
          style={{ flex: 1 }}
          contentFit="cover"
          transition={200}
          cachePolicy="memory-disk"
        />
        <Heart home={home} />
        {/* The price sits in a tab cut out of the photo's corner. */}
        <View
          style={{
            position: "absolute",
            left: 0,
            bottom: 0,
            maxWidth: "88%",
            paddingTop: 8,
            paddingRight: 16,
            backgroundColor: "#ffffff",
            borderTopRightRadius: 24,
          }}
        >
          <View style={{ height: 40, borderRadius: 20, paddingHorizontal: 16, justifyContent: "center", backgroundColor: STAGE }}>
            <Text className="text-row font-sans-bold" style={{ color: LIME }} numberOfLines={1}>
              {home.priceLabel}
              <Text className="text-note font-sans-medium text-white">{shortPeriod(home.period)}</Text>
            </Text>
          </View>
        </View>
      </View>
      <Text className="mt-2 text-row font-sans-semibold text-ink" numberOfLines={1}>
        {home.title.trim()}
      </Text>
      <Text className="mt-1 text-note font-sans-medium text-ink-3" numberOfLines={1}>
        {home.location}
      </Text>
    </PressableScale>
  );
}
