// Every home of each kind (rent, buy, shortlet, PropertyLoop stock), opened by
// "View more" on Home. Swipe or tap between kinds; each list loads more as you
// scroll and keeps its place while you look at another.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, RefreshControl, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useLocalSearchParams, type Href } from "expo-router";
import Animated, {
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useListings } from "@/api/hooks/useListings";
import type { ListListingsParams } from "@/api/services/listings";
import type { Listing } from "@/api/types";
import { RevealFlatList } from "@/components/anim";
import { Glide } from "@/components/anim/Glide";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import { LIME, LIME_INK, STAGE, STAGE_LINE, STAGE_SOFT } from "@/components/deck/theme";
import { HOME_KINDS, type HomeKind } from "@/components/listings/kinds";
import {
  CARD_GAP,
  ListingCard,
  ListingCardSkeleton,
  preloadCovers,
  useListingCardSize,
} from "@/components/listings/ListingCard";
import { SideScrollView } from "@/components/tabs/chrome";
import { SwipeArea } from "@/components/tabs/SwipeArea";
import { tapLight, tapSelection } from "@/lib/haptics";
import { labelForLocation, useSelectedLocation } from "@/lib/location";
import { patchSearchFilters } from "@/lib/searchFilters";

const PRIMARY = "#1f6f43";
const PAGE = 12;
const BAR = 56;
const STRIP = 52;
const HEAD = 96;
const CURVE = 26;

const SORTS: { label: string; value: NonNullable<ListListingsParams["sort"]> }[] = [
  { label: "Newest", value: "newest" },
  { label: "Lowest price", value: "price_asc" },
  { label: "Highest price", value: "price_desc" },
];

export default function HomesScreen() {
  const { kind: slug } = useLocalSearchParams<{ kind: string }>();
  const insets = useSafeAreaInsets();
  const [at, setAt] = useState(() =>
    Math.max(HOME_KINDS.findIndex((k) => k.slug === slug), 0),
  );
  // A list is created the first time it's shown, then kept.
  const [opened, setOpened] = useState([at]);
  const kind = HOME_KINDS[at];
  const top = insets.top + BAR + STRIP + CURVE;
  // Scroll position of the list on show.
  const offset = useSharedValue(0);

  const show = (i: number) => {
    setAt(i);
    setOpened((all) => (all.includes(i) ? all : [...all, i]));
  };

  const smallTitle = useAnimatedStyle(() => ({
    opacity: interpolate(offset.value, [26, 54], [0, 1], "clamp"),
    transform: [{ translateY: interpolate(offset.value, [26, 54], [10, 0], "clamp") }],
  }));

  return (
    <View className="flex-1 bg-white">
      <Stack.Screen options={{ headerShown: false }} />
      <StageStatusBar />
      <SwipeArea index={at} count={HOME_KINDS.length} onChange={show} style={{ flex: 1 }}>
        {opened.map((i) => (
          <View
            key={HOME_KINDS[i].slug}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              bottom: 0,
              opacity: i === at ? 1 : 0,
              zIndex: i === at ? 1 : 0,
            }}
            pointerEvents={i === at ? "auto" : "none"}
            aria-hidden={i !== at}
            accessibilityElementsHidden={i !== at}
            importantForAccessibility={i === at ? "auto" : "no-hide-descendants"}
          >
            <KindList kind={HOME_KINDS[i]} listTop={top} active={i === at} offset={offset} />
          </View>
        ))}
      </SwipeArea>

      {/* Stays put while the lists slide underneath */}
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: top,
          paddingTop: insets.top,
          backgroundColor: STAGE,
          borderBottomLeftRadius: 26,
          borderBottomRightRadius: 26,
        }}
      >
        <View className="flex-row items-center px-4" style={{ height: BAR }}>
          <BarButton icon="chevron-back" label="Go back" onPress={() => router.back()} />
          <Animated.View
            pointerEvents="none"
            style={[{ flex: 1, alignItems: "center", paddingHorizontal: 8 }, smallTitle]}
          >
            <Text className="text-[15.5px] font-sans-bold text-white" numberOfLines={1}>
              {kind.title}
            </Text>
          </Animated.View>
          {kind.params.type ? (
            <BarButton
              icon="options-outline"
              label="Filter these homes"
              onPress={() => {
                tapLight();
                patchSearchFilters({ type: kind.params.type });
                router.push("/filters" as Href);
              }}
            />
          ) : (
            <View style={{ width: 42 }} />
          )}
        </View>
        <SideScrollView
          at={at / (HOME_KINDS.length - 1)}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 8, height: STRIP, alignItems: "center" }}
        >
          {HOME_KINDS.map((k, i) => {
            const on = i === at;
            return (
              <Pressable
                key={k.slug}
                onPress={() => {
                  if (on) return;
                  tapSelection();
                  show(i);
                }}
                className={`h-10 items-center justify-center rounded-full px-[18px] `}
                style={{ backgroundColor: on ? LIME : STAGE_SOFT }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={k.title}
              >
                <Text className="text-[13.5px] font-sans-bold" style={{ color: on ? LIME_INK : "#ffffff" }}>
                  {k.mode}
                </Text>
              </Pressable>
            );
          })}
        </SideScrollView>
      </View>
    </View>
  );
}

function KindList({
  kind,
  listTop,
  active,
  offset,
}: {
  kind: HomeKind;
  listTop: number;
  active: boolean;
  offset: SharedValue<number>;
}) {
  const insets = useSafeAreaInsets();
  const location = useSelectedLocation();
  const [sortAt, setSortAt] = useState(0);
  const sort = SORTS[sortAt].value;
  const [refreshing, setRefreshing] = useState(false);
  const scrollY = useSharedValue(0);
  useAnimatedReaction(
    () => (active ? scrollY.value : null),
    (y) => {
      if (y !== null) offset.value = y;
    },
    [active],
  );

  const query = useMemo(
    () => ({ ...kind.params, location: location || undefined, sort, limit: PAGE }),
    [kind, location, sort],
  );
  const { items, stale, total, loading, loadingMore, error, hasMore, loadMore, reload } =
    useListings(query);

  // Only the newest page; the earlier ones are already in the cache.
  useEffect(() => {
    if (!stale) preloadCovers(items.slice(-PAGE));
  }, [items, stale]);

  const card = useListingCardSize();
  const step = card.height + CARD_GAP;
  const firstCard = listTop + HEAD;
  const ready = !stale && items.length > 0;

  const renderItem = useCallback(
    ({ item, index }: { item: Listing; index: number }) => (
      <Glide top={firstCard + index * step} style={{ height: card.height, marginBottom: CARD_GAP }}>
        <ListingCard listing={item} />
      </Glide>
    ),
    [card.height, firstCard, step],
  );
  // Fixed sizes: the list never has to measure a card while scrolling.
  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({ length: step, offset: firstCard + index * step, index }),
    [firstCard, step],
  );

  const bigTitle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [6, 46], [1, 0], "clamp"),
    transform: [{ scale: interpolate(scrollY.value, [-80, 0, 64], [1.06, 1, 0.94], "clamp") }],
  }));

  const place = location ? labelForLocation(location) : null;

  return (
    <RevealFlatList
      data={stale ? [] : items}
      keyExtractor={(l) => l.id}
      renderItem={renderItem}
      getItemLayout={getItemLayout}
      offset={scrollY}
      contentContainerStyle={{ paddingTop: listTop, paddingBottom: insets.bottom + 24 }}
      showsVerticalScrollIndicator={false}
      // Fetch well before the end, so scrolling doesn't run into a wait.
      onEndReached={error ? undefined : loadMore}
      onEndReachedThreshold={1.5}
      initialNumToRender={3}
      maxToRenderPerBatch={2}
        updateCellsBatchingPeriod={30}
      windowSize={5}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            reload().finally(() => setRefreshing(false));
          }}
          tintColor={PRIMARY}
          colors={[PRIMARY]}
          progressViewOffset={listTop}
        />
      }
      ListHeaderComponent={
        <View style={{ height: HEAD }}>
          <Animated.View style={[{ paddingHorizontal: 20, transformOrigin: "left" }, bigTitle]}>
            <Text
              className="font-serif text-ink"
              style={{ fontSize: 32, lineHeight: 40, letterSpacing: -0.8 }}
              numberOfLines={1}
            >
              {kind.title}
            </Text>
          </Animated.View>
          <View className="flex-row items-center px-5" style={{ height: 44 }}>
            <Text className="flex-1 text-[13px] font-sans-medium text-ink-3" numberOfLines={1}>
              {stale
                ? error
                  ? " "
                  : "Finding homes…"
                : [kind.count(total), place].filter(Boolean).join(" · ")}
            </Text>
            <Pressable
              onPress={() => {
                tapSelection();
                setSortAt((n) => (n + 1) % SORTS.length);
              }}
              hitSlop={8}
              className="flex-row items-center gap-1.5 active:opacity-70"
              accessibilityRole="button"
              accessibilityLabel={`Sorted by ${SORTS[sortAt].label.toLowerCase()}. Tap to change`}
            >
              <Ionicons name="swap-vertical" size={14} color="#1a2120" />
              <Text className="text-[13px] font-sans-bold text-ink">{SORTS[sortAt].label}</Text>
            </Pressable>
          </View>
        </View>
      }
      ListEmptyComponent={
        error ? (
          <Message
            icon="cloud-offline-outline"
            title="Couldn’t load homes"
            body="Check your connection and try again."
            action="Try again"
            onAction={reload}
          />
        ) : stale || loading ? (
          <View style={{ gap: CARD_GAP }}>
            <ListingCardSkeleton />
            <ListingCardSkeleton />
          </View>
        ) : (
          <Message
            icon="home-outline"
            title={place ? `Nothing in ${place} yet` : "Nothing here yet"}
            body="New homes are added often, so check back soon."
          />
        )
      }
      ListFooterComponent={
        !ready ? null : loadingMore ? (
          <BouncyLoader color={PRIMARY} style={{ alignSelf: "center", marginVertical: 14 }} />
        ) : error ? (
          <Pressable
            onPress={loadMore}
            className="my-3 self-center rounded-full bg-cream-2 px-5 py-3"
            accessibilityRole="button"
          >
            <Text className="text-[13px] font-sans-bold text-ink">
              Couldn’t load more. Try again
            </Text>
          </Pressable>
        ) : !hasMore ? (
          <Text className="py-4 text-center text-[12.5px] font-sans-semibold text-ink-3">
            You’ve seen all {kind.count(total)}
          </Text>
        ) : null
      }
    />
  );
}

function BarButton({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className="h-[42px] w-[42px] items-center justify-center rounded-full active:opacity-70"
      style={{ backgroundColor: STAGE_SOFT, borderWidth: 1, borderColor: STAGE_LINE }}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={19} color="#ffffff" />
    </Pressable>
  );
}

function Message({
  icon,
  title,
  body,
  action,
  onAction,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View className="items-center px-8 py-16">
      <Ionicons name={icon} size={32} color="#7f857f" />
      <Text className="mt-3 text-center text-[16px] font-sans-bold text-ink">{title}</Text>
      <Text className="mt-1.5 text-center text-[13px] leading-5 text-ink-3">{body}</Text>
      {action ? (
        <Pressable
          onPress={onAction}
          className="mt-4 rounded-full bg-stage px-5 py-3 active:opacity-80"
          accessibilityRole="button"
        >
          <Text className="text-[13px] font-sans-bold text-white">{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
