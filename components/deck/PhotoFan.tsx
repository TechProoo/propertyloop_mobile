// Three homes fanned out like cards: ones they've saved or looked at first.
import { useEffect, useState } from "react";
import { View, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import listingsService from "@/api/services/listings";
import { Appear } from "@/components/anim";
import { useSavedHomes } from "@/lib/favourites";
import { useRecentlyViewed } from "@/lib/recentlyViewed";
import { LIME, LIME_INK, STAGE, STAGE_LINE } from "./theme";

type Icon = keyof typeof Ionicons.glyphMap;

export function PhotoFan({
  icon = "heart",
  photos: given,
}: {
  icon?: Icon;
  /** Other pictures to fan out instead of homes. */
  photos?: string[];
} = {}) {
  const saved = useSavedHomes();
  const recent = useRecentlyViewed();

  // Homes they know first, topped up with the newest ones.
  const [newest, setNewest] = useState<string[]>([]);
  const own = !given;
  useEffect(() => {
    if (!own) return;
    let on = true;
    listingsService
      .list({ sort: "newest", limit: 6 })
      .then((r) => on && setNewest(r.items.map((l) => l.coverImage)))
      .catch(() => {});
    return () => {
      on = false;
    };
  }, [own]);
  const photos = [
    ...new Set(given ?? [
      ...saved.map((h) => h.coverImage),
      ...recent.map((h) => h.coverImage),
      ...newest,
    ]),
  ]
    .filter(Boolean)
    .slice(0, 3);

  return (
    <View style={{ height: 196, alignItems: "center" }}>
      <PhotoCard photo={photos[1]} delay={60} style={{ left: "50%", marginLeft: -142, top: 24, transform: [{ rotate: "-11deg" }] }} />
      <PhotoCard photo={photos[2]} delay={120} style={{ left: "50%", marginLeft: 22, top: 24, transform: [{ rotate: "11deg" }] }} />
      <PhotoCard photo={photos[0]} delay={0} front icon={icon} style={{ left: "50%", marginLeft: -68, top: 4 }} />
    </View>
  );
}

/** Decoration: the homes themselves are a tap away elsewhere. */
function PhotoCard({
  photo,
  delay,
  front = false,
  icon = "heart",
  style,
}: {
  photo?: string;
  delay: number;
  front?: boolean;
  icon?: Icon;
  style: ViewStyle;
}) {
  const w = front ? 136 : 120;
  const h = front ? 180 : 154;
  return (
    <View
      style={[{ position: "absolute", width: w, height: h }, style]}
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Appear delay={delay} style={{ flex: 1 }}>
        <View
          style={{
            flex: 1,
            borderRadius: 26,
            overflow: "hidden",
            backgroundColor: "#1c3a28",
            borderWidth: front ? 2 : 1,
            borderColor: front ? LIME : STAGE_LINE,
          }}
        >
          {photo ? (
            <Image source={photo} style={{ flex: 1 }} contentFit="cover" transition={260} />
          ) : null}
          {front ? null : (
            <View
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 0,
                bottom: 0,
                backgroundColor: "rgba(11,29,19,0.38)",
              }}
            />
          )}
        </View>
      </Appear>
      {front ? (
        <View
          style={{
            width: 46,
            height: 46,
            borderRadius: 23,
            alignItems: "center",
            justifyContent: "center",
            position: "absolute",
            right: -16,
            bottom: 16,
            backgroundColor: LIME,
            borderWidth: 4,
            borderColor: STAGE,
          }}
        >
          <Ionicons name={icon} size={19} color={LIME_INK} />
        </View>
      ) : null}
    </View>
  );
}
