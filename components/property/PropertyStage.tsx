// The top of a property page: the photos edge to edge with the price and name
// on them, the key numbers, and pass / save / message.
import { useState } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import type { SharedValue } from "react-native-reanimated";
import type { Listing } from "@/api/types";
import { Appear, PressableScale } from "@/components/anim";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { HeartBurst } from "@/components/deck/HeartBurst";
import {
  LIME,
  LIME_INK,
  STAGE,
  STAGE_LINE,
  STAGE_SOFT,
  STAGE_TEXT_2,
} from "@/components/deck/theme";
import { PhotoHero } from "@/components/property/PhotoHero";
import { useAuth } from "@/context/auth";
import { saveHome, unsaveHome, useIsSaved } from "@/lib/favourites";
import { tapLight } from "@/lib/haptics";
import { passHome } from "@/lib/passedHomes";
import { AmbientPhoto } from "@/components/ui/Ambient";

type IonName = keyof typeof Ionicons.glyphMap;

export function PropertyStage({
  listing,
  gallery,
  offset,
  own,
  messaging,
  onOpenPhoto,
  onReport,
  onShare,
  onMessage,
}: {
  listing: Listing;
  gallery: string[];
  /** How far the page has scrolled. */
  offset: SharedValue<number>;
  /** The agent looking at their own listing. */
  own: boolean;
  messaging: boolean;
  onOpenPhoto: (index: number) => void;
  onReport: () => void;
  onShare: () => void;
  onMessage: () => void;
}) {
  const { requireAuth, isAuthed } = useAuth();
  const saved = useIsSaved(listing.id);
  const [photo, setPhoto] = useState(0);
  const [burst, setBurst] = useState(0);

  const stats = [
    listing.beds > 0 ? { n: String(listing.beds), l: listing.beds === 1 ? "Bed" : "Beds" } : null,
    listing.baths > 0 ? { n: String(listing.baths), l: listing.baths === 1 ? "Bath" : "Baths" } : null,
    listing.sqft ? { n: String(listing.sqft), l: "m²" } : null,
    listing.yearBuilt ? { n: String(listing.yearBuilt), l: "Built" } : null,
    { n: listing.viewsCount.toLocaleString("en-NG"), l: listing.viewsCount === 1 ? "View" : "Views" },
  ]
    .filter((s): s is { n: string; l: string } => !!s)
    .slice(0, 4);

  const toggle = () => {
    if (saved) {
      unsaveHome(listing.id);
      return;
    }
    if (saveHome(listing, isAuthed)) setBurst((n) => n + 1);
    else requireAuth("keep saving homes");
  };

  return (
    <View style={{ backgroundColor: STAGE }}>
      <PhotoHero
        gallery={gallery}
        offset={offset}
        onOpenPhoto={onOpenPhoto}
        onPhoto={setPhoto}
        actions={[
          { icon: "flag-outline", label: "Report this listing", onPress: onReport },
          { icon: "share-outline", label: "Share this home", onPress: onShare },
        ]}
      >
        <Appear delay={60}>
          <Text
            className="text-hero font-sans-bold text-white"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {listing.priceLabel}
            <Text className="text-row font-sans-medium" style={{ letterSpacing: 0, color: "rgba(255,255,255,0.82)" }}>
              {listing.period ?? ""}
            </Text>
          </Text>
          <Text className="mt-1 text-ask font-sans-semibold text-white" numberOfLines={2}>
            {listing.title.trim()}
          </Text>
          <View className="mt-1 flex-row items-center gap-1">
            <Ionicons
              name={listing.verified ? "shield-checkmark" : "location-outline"}
              size={14}
              color={LIME}
            />
            <Text
              className="text-body font-sans-medium"
              style={{ color: "rgba(255,255,255,0.82)", flexShrink: 1 }}
              numberOfLines={1}
            >
              {listing.verified ? "Verified · " : ""}
              {listing.address || listing.location}
            </Text>
          </View>
        </Appear>
      </PhotoHero>

      {/* On its own background, so the drifting photo slides under it. */}
      <View style={{ backgroundColor: STAGE, paddingTop: 8, paddingBottom: 48 }}>
      <AmbientPhoto source={gallery[photo] ?? listing.coverImage} under />
      <View className="flex-row gap-2 px-4">
        {stats.map((s, i) => (
          <Appear key={s.l} delay={120 + i * 60} style={{ flex: 1 }}>
            <View
              className="items-center rounded-2xl"
              style={{ paddingVertical: 16, backgroundColor: STAGE_SOFT }}
            >
              <Text
                className="text-ask font-sans-bold"
                style={{ color: "#ffffff", letterSpacing: -0.3 }}
                numberOfLines={1}
              >
                {s.n}
              </Text>
              <Text className="mt-1 text-note font-sans-medium" style={{ color: STAGE_TEXT_2 }}>
                {s.l}
              </Text>
            </View>
          </Appear>
        ))}
      </View>

      {own ? null : (
        <View className="flex-row items-center justify-center gap-6" style={{ marginTop: 24 }}>
          <StageButton
            icon="close"
            label="Pass on this home"
            // Passing a saved home would quietly drop it from the shortlist.
            disabled={saved}
            onPress={() => {
              tapLight();
              passHome(listing.id);
              router.back();
            }}
          />
          <View>
            <PressableScale
              onPress={toggle}
              style={{
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 999,
                width: 72,
                height: 72,
                backgroundColor: saved ? LIME : "transparent",
                borderWidth: 2,
                borderColor: LIME,
                shadowColor: LIME,
                shadowOpacity: saved ? 0.5 : 0,
                shadowRadius: 18,
                shadowOffset: { width: 0, height: 0 },
              }}
              accessibilityRole="button"
              accessibilityLabel={saved ? "Remove from saved" : "Save this home"}
              accessibilityState={{ selected: saved }}
            >
              <Ionicons
                name={saved ? "heart" : "heart-outline"}
                size={31}
                color={saved ? LIME_INK : LIME}
              />
            </PressableScale>
            <View pointerEvents="none" style={{ position: "absolute", left: 34, top: 24 }}>
              {burst > 0 ? <HeartBurst key={burst} /> : null}
            </View>
          </View>
          <StageButton
            icon="chatbubble-ellipses-outline"
            label="Message the agent"
            disabled={!listing.agent}
            busy={messaging}
            onPress={onMessage}
          />
        </View>
      )}
      </View>
    </View>
  );
}

function StageButton({
  icon,
  label,
  disabled = false,
  busy = false,
  onPress,
}: {
  icon: IonName;
  label: string;
  disabled?: boolean;
  busy?: boolean;
  onPress: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || busy}
      style={{
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 999,
        width: 56,
        height: 56,
        backgroundColor: STAGE_SOFT,
        borderWidth: 1,
        borderColor: STAGE_LINE,
        opacity: disabled ? 0.35 : 1,
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy }}
    >
      {busy ? (
        <BouncyLoader size="small" color={LIME} />
      ) : (
        <Ionicons name={icon} size={23} color="#ffffff" />
      )}
    </PressableScale>
  );
}
