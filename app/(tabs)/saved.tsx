import { useCallback, useState } from "react";
import {
  Pressable,
  Text,
  View,
} from "react-native";
import { Alert } from "@/lib/dialog";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { router, useFocusEffect, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  FadeOut,
  LinearTransition,
  useSharedValue,
} from "react-native-reanimated";
import bookmarksService, {
  type PropertyBookmark,
} from "@/api/services/bookmarks";
import { toggleSaved, unsaveHome, useSavedHomes } from "@/lib/favourites";
import type { SavedHome } from "@/lib/guestSaves";
import { HomeTile } from "@/components/listings/HomeTile";
import { PhotoFan } from "@/components/deck/PhotoFan";
import { LIME, STAGE, STAGE_LINE, STAGE_SOFT, STAGE_TEXT_2 } from "@/components/deck/theme";
import { Appear, PressableScale, Reveal, RevealScrollView } from "@/components/anim";
import { useAuth } from "@/context/auth";

const PRIMARY = "#1f6f43";
const INK_2 = "#4d524f";

export default function SavedScreen() {
  const { status } = useAuth();
  const insets = useSafeAreaInsets();
  const offset = useSharedValue(0);
  const stage = useSharedValue(0);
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
    <View className="flex-1 bg-white">
      <StageStatusBar offset={offset} until={stage} />
      <RevealScrollView
        offset={offset}
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View
          onLayout={(e) => {
            stage.value = e.nativeEvent.layout.height;
          }}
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
              <View className="mt-1 flex-row items-center gap-3">
              <Text className="flex-1 text-[13px] font-sans-medium" style={{ color: STAGE_TEXT_2 }}>
                {count > 0
                  ? `${count} saved home${count === 1 ? "" : "s"}`
                  : "Swipe right on Home and they land here."}
              </Text>
              <Pressable
                onPress={() => router.push("/saved-searches" as Href)}
                className="flex-row items-center gap-1.5 rounded-full px-4 active:opacity-70"
                style={{ height: 42, backgroundColor: STAGE_SOFT, borderWidth: 1, borderColor: STAGE_LINE }}
                accessibilityRole="button"
                accessibilityLabel="Saved searches"
              >
                <Ionicons name="bookmarks-outline" size={15} color={LIME} />
                <Text className="text-[13px] font-sans-bold text-white">Searches</Text>
              </Pressable>
              </View>
            </View>
          </Appear>
        </View>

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
          <View style={GRID}>
            {items.map((b) => (
              <Animated.View
                key={b.id}
                exiting={FadeOut.duration(220)}
                layout={LinearTransition.springify().damping(20).stiffness(160)}
                style={HALF}
              >
                <Reveal>
                  <HomeTile
                    home={b.listing!}
                    gone={b.listing!.status !== "ACTIVE"}
                    onRemove={() => unsave(b)}
                  />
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
    <View>
      <View className="mx-4 mt-4 rounded-[26px] p-[18px]" style={{ backgroundColor: "#e3efe7" }}>
        <Text className="text-[16px] font-sans-bold text-ink">Keep these homes</Text>
        <Text className="mt-1 text-[12.5px] leading-[18px] text-ink-2">
          They’re saved on this phone only. Sign in and we’ll move them to your account.
        </Text>
        <View className="mt-3.5 flex-row gap-2.5">
          <PressableScale
            onPress={() => router.push("/login" as Href)}
            className="flex-1 items-center rounded-full py-3"
            style={{ backgroundColor: "#0b1d13" }}
            accessibilityRole="button"
          >
            <Text className="text-[13px] font-sans-bold text-white">
              Sign in
            </Text>
          </PressableScale>
          <PressableScale
            onPress={() => router.push("/intro" as Href)}
            className="flex-1 items-center rounded-full bg-white py-3"
            accessibilityRole="button"
          >
            <Text className="text-[13px] font-sans-bold text-ink">Create account</Text>
          </PressableScale>
        </View>
      </View>
      <View style={GRID}>
        {homes.map((h) => (
          <Animated.View
            key={h.id}
            exiting={FadeOut.duration(220)}
            layout={LinearTransition.springify().damping(20).stiffness(160)}
            style={HALF}
          >
            <HomeTile home={h} onRemove={() => unsaveHome(h.id)} />
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

const GRID = {
  flexDirection: "row",
  flexWrap: "wrap",
  justifyContent: "space-between",
  rowGap: 12,
  paddingHorizontal: 16,
  paddingTop: 16,
} as const;
const HALF = { width: "48.4%" } as const;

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
    <View className="px-8 pt-10 items-center">
      {icon === "heart-outline" ? (
        <View style={{ alignSelf: "stretch" }}>
          <PhotoFan />
        </View>
      ) : (
        <View className="w-16 h-16 rounded-full bg-cream-2 items-center justify-center">
          <Ionicons name={icon} size={28} color={INK_2} />
        </View>
      )}
      <Text className="text-[19px] font-sans-bold text-ink mt-4 text-center">
        {title}
      </Text>
      <Text className="text-[13px] text-ink-3 mt-1.5 text-center leading-5">
        {body}
      </Text>
      <PressableScale
        onPress={onAction}
        className="mt-5 px-6 py-3.5 rounded-full bg-stage"
      >
        <Text className="text-white text-[14px] font-sans-bold">{actionLabel}</Text>
      </PressableScale>
    </View>
    </Appear>
  );
}
