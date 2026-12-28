// The top of a property page: photos on a blurred copy of themselves, the name
// and price, the key numbers, and pass / save / message.
import { useState } from "react";
import {
  FlatList,
  Pressable,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
import { useAuth } from "@/context/auth";
import { saveHome, unsaveHome, useIsSaved } from "@/lib/favourites";
import { tapLight } from "@/lib/haptics";
import { passHome } from "@/lib/passedHomes";

type IonName = keyof typeof Ionicons.glyphMap;

export function PropertyStage({
  listing,
  gallery,
  own,
  messaging,
  onOpenPhoto,
  onReport,
  onShare,
  onMessage,
}: {
  listing: Listing;
  gallery: string[];
  /** The agent looking at their own listing. */
  own: boolean;
  messaging: boolean;
  onOpenPhoto: (index: number) => void;
  onReport: () => void;
  onShare: () => void;
  onMessage: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { requireAuth, isAuthed } = useAuth();
  const saved = useIsSaved(listing.id);
  const [photo, setPhoto] = useState(0);
  const [burst, setBurst] = useState(0);

  const frame = Math.min(width - 56, 460);
  const frameH = Math.min(frame * 1.02, height * (height < 700 ? 0.33 : 0.42));

  const stats = [
    listing.beds > 0 ? { n: String(listing.beds), l: listing.beds === 1 ? "Bed" : "Beds" } : null,
    listing.baths > 0 ? { n: String(listing.baths), l: listing.baths === 1 ? "Bath" : "Baths" } : null,
    listing.sqft ? { n: String(listing.sqft), l: "m²" } : null,
    listing.yearBuilt ? { n: String(listing.yearBuilt), l: "Built" } : null,
    { n: listing.viewsCount.toLocaleString("en-NG"), l: listing.viewsCount === 1 ? "View" : "Views" },
  ]
    .filter((s): s is { n: string; l: string } => !!s)
    .slice(0, 4);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / frame);
    if (i !== photo) setPhoto(i);
  };

  const toggle = () => {
    if (saved) {
      unsaveHome(listing.id);
      return;
    }
    if (saveHome(listing, isAuthed)) setBurst((n) => n + 1);
    else requireAuth("keep saving homes");
  };

  return (
    <View style={{ backgroundColor: STAGE, paddingBottom: 46 }}>
      {/* Glow from the photo on show */}
      <View style={{ position: "absolute", left: 0, right: 0, top: 0, height: frameH + insets.top + 90 }}>
        <Image
          source={gallery[photo] ?? listing.coverImage}
          style={{ flex: 1, opacity: 0.55 }}
          contentFit="cover"
          blurRadius={40}
          transition={300}
        />
        <LinearGradient
          colors={["rgba(11,29,19,0.35)", STAGE]}
          style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
        />
      </View>

      <View
        className="flex-row items-center justify-between px-5"
        style={{ paddingTop: insets.top + 8, height: insets.top + 60 }}
      >
        <TopButton icon="chevron-back" label="Go back" onPress={() => router.back()} />
        <View className="flex-row gap-2.5">
          <TopButton icon="flag-outline" label="Report this listing" onPress={onReport} />
          <TopButton icon="share-outline" label="Share this home" onPress={onShare} />
        </View>
      </View>

      {/* Photos, whole: covers are often flyers with the terms printed on them */}
      <Appear from="fade">
        <View
          style={{
            width: frame + 8,
            height: frameH + 8,
            marginTop: 8,
            alignSelf: "center",
            borderRadius: 34,
            borderWidth: 2,
            borderColor: LIME,
            padding: 2,
            backgroundColor: STAGE,
            shadowColor: LIME,
            shadowOpacity: 0.4,
            shadowRadius: 26,
            shadowOffset: { width: 0, height: 0 },
            elevation: 14,
          }}
        >
          <View style={{ flex: 1, borderRadius: 30, overflow: "hidden" }}>
            <FlatList
              data={gallery}
              keyExtractor={(uri, i) => `${i}-${uri}`}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onScroll={onScroll}
              scrollEventThrottle={16}
              scrollEnabled={gallery.length > 1}
              getItemLayout={(_, index) => ({ length: frame, offset: frame * index, index })}
              renderItem={({ item, index }) => (
                <Pressable
                  onPress={() => onOpenPhoto(index)}
                  accessibilityRole="imagebutton"
                  accessibilityLabel={`Photo ${index + 1} of ${gallery.length}, opens full screen`}
                >
                  <FramePhoto source={item} width={frame} height={frameH} />
                </Pressable>
              )}
            />
            {gallery.length > 1 ? (
              <View
                pointerEvents="none"
                className="absolute bottom-3 right-3 flex-row items-center gap-1 rounded-full px-2.5 py-1"
                style={{ backgroundColor: "rgba(11,29,19,0.75)" }}
              >
                <Ionicons name="images-outline" size={12} color="#ffffff" />
                <Text className="text-[11px] font-sans-semibold text-white">
                  {photo + 1} / {gallery.length}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </Appear>

      {/* Price, name, place */}
      <Appear delay={60}>
        <View className="items-center px-6" style={{ marginTop: 20 }}>
          <Text
            className="font-sans-bold text-white"
            style={{ fontSize: 36, lineHeight: 44, letterSpacing: -1.4 }}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {listing.priceLabel}
            <Text className="font-sans-medium" style={{ fontSize: 15, letterSpacing: 0, color: STAGE_TEXT_2 }}>
              {listing.period ?? ""}
            </Text>
          </Text>
          <Text
            className="mt-1.5 text-center font-sans-semibold text-white"
            style={{ fontSize: 17, lineHeight: 23, letterSpacing: -0.3 }}
          >
            {listing.title.trim()}
            {listing.verified ? (
              <>
                {" "}
                <Ionicons name="shield-checkmark" size={18} color={LIME} />
              </>
            ) : null}
          </Text>
          <View className="mt-1.5 flex-row items-center gap-1">
            <Ionicons name="location-outline" size={14} color={LIME} />
            <Text
              className="text-center text-[13px] font-sans-medium"
              style={{ color: STAGE_TEXT_2, flexShrink: 1 }}
            >
              {listing.address || listing.location}
            </Text>
          </View>
        </View>
      </Appear>

      <View className="flex-row gap-2.5 px-5" style={{ marginTop: 18 }}>
        {stats.map((s, i) => (
          <Appear key={s.l} delay={120 + i * 60} style={{ flex: 1 }}>
            <View
              className="items-center rounded-2xl"
              style={{ paddingVertical: 12, backgroundColor: STAGE_SOFT }}
            >
              <Text
                className="text-[17px] font-sans-bold"
                style={{ color: "#ffffff", letterSpacing: -0.3 }}
                numberOfLines={1}
              >
                {s.n}
              </Text>
              <Text className="mt-0.5 text-[11px] font-sans-medium" style={{ color: STAGE_TEXT_2 }}>
                {s.l}
              </Text>
            </View>
          </Appear>
        ))}
      </View>

      {own ? null : (
        <View className="flex-row items-center justify-center gap-6" style={{ marginTop: 22 }}>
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
                width: 68,
                height: 68,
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
            <View pointerEvents="none" style={{ position: "absolute", left: 34, top: 22 }}>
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
  );
}

function FramePhoto({ source, width, height }: { source: string; width: number; height: number }) {
  const [wide, setWide] = useState(false);
  return (
    <View style={{ width, height, backgroundColor: "#16321f" }}>
      <Image
        source={source}
        style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, opacity: 0.6 }}
        contentFit="cover"
        blurRadius={30}
      />
      <Image
        source={source}
        style={{ width, height }}
        contentFit={wide ? "cover" : "contain"}
        transition={160}
        onLoad={(e) => setWide(e.source.width > e.source.height * 1.08)}
      />
    </View>
  );
}

function TopButton({ icon, label, onPress }: { icon: IonName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      className="h-11 w-11 items-center justify-center rounded-full active:opacity-70"
      style={{ backgroundColor: "rgba(11,29,19,0.55)", borderWidth: 1, borderColor: STAGE_LINE }}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={19} color="#ffffff" />
    </Pressable>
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
        width: 54,
        height: 54,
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
