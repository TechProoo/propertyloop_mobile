import { useCallback, useState } from "react";
import {
  Pressable,
  Share,
  Text,
  View,
} from "react-native";
import { Alert } from "@/lib/dialog";
import { Image } from "expo-image";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { router, useFocusEffect, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  FadeOut,
  LinearTransition,
} from "react-native-reanimated";
import bookmarksService, {
  type PropertyBookmark,
} from "@/api/services/bookmarks";
import { toggleSaved, unsaveHome, useSavedHomes } from "@/lib/favourites";
import type { SavedHome } from "@/lib/guestSaves";
import { LIME, LIME_INK, STAGE, STAGE_TEXT_2 } from "@/components/deck/theme";
import { Appear, PressableScale, Reveal, RevealScrollView } from "@/components/anim";
import { useAuth } from "@/context/auth";

const PRIMARY = "#1f6f43";
const ACCENT = "#b9842c";
const INK_2 = "#4d524f";
const LINE = "#e1dcd3";

function listedWhen(iso: string) {
  const days = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));
  return days === 0 ? "Listed today" : days === 1 ? "Listed yesterday" : `Listed ${days} days ago`;
}


export default function SavedScreen() {
  const { status } = useAuth();
  const insets = useSafeAreaInsets();
  const onDevice = useSavedHomes();
  const [items, setItems] = useState<PropertyBookmark[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setError(false);
    try {
      const res = await bookmarksService.listProperties();
      setItems(res.filter((b) => b.listing));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  // Refetch whenever the tab regains focus so newly-saved homes appear.
  // Skip entirely for a guest — shortlisting is account-based, so there's
  // nothing to fetch and no point hitting the API just to 401.
  useFocusEffect(
    useCallback(() => {
      if (status === "authed") load();
      else setLoading(false);
    }, [load, status]),
  );

  const count = status === "authed" ? items.length : onDevice.length;

  const unsave = (b: PropertyBookmark) => {
    Alert.alert("Remove from shortlist?", b.listing?.title ?? "", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => {
          toggleSaved(b.listingId); // optimistic + server
          setItems((arr) => arr.filter((x) => x.id !== b.id));
        },
      },
    ]);
  };

  return (
    <View className="flex-1 bg-cream">
      <RevealScrollView
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View
          style={{
            paddingTop: insets.top + 14,
            paddingBottom: 24,
            backgroundColor: STAGE,
            borderBottomLeftRadius: 30,
            borderBottomRightRadius: 30,
          }}
        >
          <Appear>
            <View className="px-5">
              <Text
                className="font-serif text-white"
                style={{ fontSize: 32, lineHeight: 38, letterSpacing: -0.7 }}
              >
                Homes you{" "}
                <Text className="font-serif-italic" style={{ color: LIME }}>
                  love
                </Text>
              </Text>
              <Text className="mt-1.5 text-[13px] font-sans-medium" style={{ color: STAGE_TEXT_2 }}>
                {count > 0
                  ? `${count} saved home${count === 1 ? "" : "s"}`
                  : "Swipe right on Home and they land here."}
              </Text>
            </View>
          </Appear>
        </View>

        <Pressable onPress={() => router.push('/saved-searches' as Href)} accessibilityRole="button" className="mx-5 mb-3 mt-5 flex-row items-center justify-between rounded-2xl border border-line bg-white px-4 py-4">
          <View className="flex-row items-center gap-3"><Ionicons name="bookmark-outline" size={19} color={PRIMARY} /><Text className="text-[14px] font-sans-bold text-ink">Saved searches</Text></View>
          <Ionicons name="chevron-forward" size={16} color={PRIMARY} />
        </Pressable>
        {status !== "authed" && onDevice.length > 0 ? (
          <GuestShortlist homes={onDevice} />
        ) : status !== "authed" ? (
          <EmptyBlock
            icon="heart-outline"
            title="No saved homes yet"
            body="Swipe right on a home to save it on this phone. With a free account you can see your list on any device."
            actionLabel="Start swiping"
            onAction={() => router.push("/(tabs)" as Href)}
          />
        ) : loading ? (
          <View className="py-20 items-center">
            <BouncyLoader color={PRIMARY} />
          </View>
        ) : error ? (
          <EmptyBlock
            icon="cloud-offline-outline"
            title="Couldn’t load your shortlist"
            body="Check your connection and try again."
            actionLabel="Try again"
            onAction={() => {
              setLoading(true);
              load();
            }}
          />
        ) : items.length === 0 ? (
          <EmptyBlock
            icon="heart-outline"
            title="No saved homes yet"
            body="Swipe right on a home, or tap its heart, to add it to your shortlist."
            actionLabel="Browse homes"
            onAction={() => router.push("/(tabs)" as Href)}
          />
        ) : (
          <View className="px-5 pt-5 gap-3.5">
            {items.map((b) => (
              <Animated.View
                key={b.id}
                exiting={FadeOut.duration(220)}
                layout={LinearTransition.springify().damping(20).stiffness(160)}
              >
                <Reveal>
                  <SavedCard bookmark={b} onUnsave={() => unsave(b)} />
                </Reveal>
              </Animated.View>
            ))}
          </View>
        )}
      </RevealScrollView>
    </View>
  );
}

/** What a guest has saved on this phone, and the way to keep it. */
function GuestShortlist({ homes }: { homes: SavedHome[] }) {
  return (
    <View className="px-5 pt-1">
      <View className="rounded-[22px] p-4" style={{ backgroundColor: STAGE }}>
        <Text className="text-[15px] font-sans-bold text-white">Keep these homes</Text>
        <Text className="mt-1 text-[12.5px] leading-[18px]" style={{ color: STAGE_TEXT_2 }}>
          They’re saved on this phone only. Sign in and we’ll move them to your account.
        </Text>
        <View className="mt-3.5 flex-row gap-2.5">
          <PressableScale
            onPress={() => router.push("/login" as Href)}
            className="flex-1 items-center rounded-full py-3"
            style={{ backgroundColor: LIME }}
            accessibilityRole="button"
          >
            <Text className="text-[13px] font-sans-bold" style={{ color: LIME_INK }}>
              Sign in
            </Text>
          </PressableScale>
          <PressableScale
            onPress={() => router.push("/intro" as Href)}
            className="flex-1 items-center rounded-full border border-white/25 py-3"
            accessibilityRole="button"
          >
            <Text className="text-[13px] font-sans-bold text-white">Create account</Text>
          </PressableScale>
        </View>
      </View>
      <View className="mt-4 flex-row flex-wrap" style={{ gap: 12 }}>
        {homes.map((h) => (
          <PressableScale
            key={h.id}
            onPress={() => router.push(`/property/${h.id}` as Href)}
            className="overflow-hidden rounded-[20px]"
            style={{ width: "48%", height: 210 }}
            accessibilityRole="button"
            accessibilityLabel={`${h.title}, ${h.priceLabel}, ${h.location}`}
          >
            <Image source={h.coverImage} style={{ flex: 1 }} contentFit="cover" transition={160} />
            <View className="absolute bottom-0 left-0 right-0 px-3 py-2.5" style={{ backgroundColor: "rgba(11,29,19,0.84)" }}>
              <Text className="text-[14px] font-sans-bold text-white" numberOfLines={1}>
                {h.priceLabel}
              </Text>
              <Text className="text-[11.5px] text-white/75" numberOfLines={1}>
                {h.location}
              </Text>
            </View>
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                unsaveHome(h.id);
              }}
              hitSlop={8}
              className="absolute right-2.5 top-2.5 h-9 w-9 items-center justify-center rounded-full"
              style={{ backgroundColor: "rgba(11,29,19,0.72)" }}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${h.title} from saved`}
            >
              <Ionicons name="heart" size={17} color={LIME} />
            </Pressable>
          </PressableScale>
        ))}
      </View>
    </View>
  );
}

function SavedCard({
  bookmark,
  onUnsave,
}: {
  bookmark: PropertyBookmark;
  onUnsave: () => void;
}) {
  const l = bookmark.listing!;
  const agentName = l.agent?.name?.trim();
  const share = async () => {
    await Share.share({ title: l.title, message: `Take a look at ${l.title} on PropertyLoop.` });
  };
  return (
    <PressableScale
      onPress={() => router.push(`/property/${l.id}` as Href)}
      activeScale={0.975}
      className="bg-white rounded-[18px] overflow-hidden"
      style={{ borderWidth: 0.5, borderColor: LINE }}
    >
      <View className="flex-row gap-3 p-3">
        <Image
          source={l.coverImage}
          style={{ width: 112, height: 136, borderRadius: 14 }}
          contentFit="cover"
          transition={160}
        />
        <View className="flex-1">
          <View className="flex-row items-start justify-between gap-2">
            <View className="flex-1">
              <Text
                className="text-[14.5px] font-sans-bold text-ink"
                numberOfLines={2}
                style={{ letterSpacing: -0.1, lineHeight: 19 }}
              >
                {l.title}
              </Text>
              {(l.verified || l.status === "ACTIVE") && (
                <View className="self-start mt-1 rounded-full px-2 py-0.5" style={{ backgroundColor: "#e3efe7" }}>
                  <Text className="text-[9px] font-sans-bold text-primary">
                    {l.verified ? "Verified listing" : "Available"}
                  </Text>
                </View>
              )}
              <Text className="text-xs text-ink-3 mt-0.5" numberOfLines={1}>
                {l.location}
              </Text>
            </View>
            <Pressable
              hitSlop={6}
              className="w-7 h-7 items-center justify-center"
              onPress={(e) => {
                e.stopPropagation();
                onUnsave();
              }}
            >
              <Ionicons name="heart" size={19} color={PRIMARY} />
            </Pressable>
          </View>

          <View className="flex-row items-baseline mt-2">
            <Text
              className="font-serif text-ink"
              style={{ fontSize: 19, letterSpacing: -0.4 }}
            >
              {l.priceLabel}
            </Text>
            {!!l.period && (
              <Text className="text-[11px] font-sans-semibold text-ink-3 ml-1">
                {l.period}
              </Text>
            )}
            {(l.rating ?? 0) > 0 && (
              <View className="ml-auto flex-row items-center gap-1">
                <Ionicons name="star" size={12} color={ACCENT} />
                <Text className="text-[11px] font-sans-bold text-ink-2">
                  {l.rating}
                </Text>
              </View>
            )}
          </View>

          <View className="flex-row gap-2.5 mt-2">
            {l.beds > 0 && <Stat icon="bed-outline" value={`${l.beds} bed`} />}
            {l.baths > 0 && <Stat icon="water-outline" value={`${l.baths} bath`} />}
            {!!l.sqft && <Stat icon="resize-outline" value={`${l.sqft} m²`} />}
          </View>
          <Text className="text-[10.5px] text-ink-3 mt-2" numberOfLines={1}>
            {[agentName ? `By ${agentName}` : null, listedWhen(l.createdAt)].filter(Boolean).join(" · ")}
          </Text>
          <View className="flex-row items-center gap-2 mt-2.5">
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                router.push(`/property/${l.id}` as Href);
              }}
              className="flex-1 rounded-full py-1.5 items-center"
              style={{ backgroundColor: "#e3efe7" }}
            >
              <Text className="text-[10.5px] font-sans-bold text-primary">View listing</Text>
            </Pressable>
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                void share();
              }}
              className="w-8 h-8 rounded-full items-center justify-center"
              style={{ backgroundColor: "#f0f0f0" }}
              accessibilityRole="button"
              accessibilityLabel={`Share ${l.title}`}
            >
              <Ionicons name="share-outline" size={15} color={INK_2} />
            </Pressable>
          </View>
        </View>
      </View>
    </PressableScale>
  );
}

function Stat({
  icon,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  value: string;
}) {
  return (
    <View className="flex-row items-center gap-1">
      <Ionicons name={icon} size={13} color={INK_2} />
      <Text className="text-[11.5px] font-sans-semibold text-ink-2">{value}</Text>
    </View>
  );
}

function EmptyBlock({
  icon,
  title,
  body,
  actionLabel,
  onAction,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <Appear from="fade" duration={500}>
    <View className="px-5 pt-16 items-center">
      <View className="w-16 h-16 rounded-full bg-cream-2 items-center justify-center">
        <Ionicons name={icon} size={28} color={INK_2} />
      </View>
      <Text className="text-[16px] font-sans-bold text-ink mt-4 text-center">
        {title}
      </Text>
      <Text className="text-[13px] text-ink-3 mt-1.5 text-center leading-5">
        {body}
      </Text>
      <PressableScale
        onPress={onAction}
        className="mt-5 px-5 py-2.5 rounded-full bg-ink"
      >
        <Text className="text-white text-[13px] font-sans-bold">{actionLabel}</Text>
      </PressableScale>
    </View>
    </Appear>
  );
}
