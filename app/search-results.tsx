import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useListings } from "@/api/hooks/useListings";
import type { ListListingsParams } from "@/api/services/listings";
import {
  clearSearchFilters,
  describeFilters,
  patchSearchFilters,
  removeFilter,
  useSearchFilters,
} from "@/lib/searchFilters";
import {
  labelForLocation,
  setSelectedLocation,
  useSelectedLocation,
} from "@/lib/location";
import type { ListingType } from "@/api/types";
import { Reveal, RevealFlatList } from "@/components/anim";
import { AdSlot } from "@/components/AdSlot";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import { StageSegments } from "@/components/deck/StageSegments";
import {
  LIME,
  LIME_INK,
  STAGE,
  STAGE_LINE,
  STAGE_SOFT,
  STAGE_TEXT_2,
} from "@/components/deck/theme";
import { ListingCard, ListingCardSkeleton } from "@/components/listings/ListingCard";
import { SwipeArea } from "@/components/tabs/SwipeArea";
import { LocationSheet } from "@/components/LocationSheet";
import { tapLight, tapSelection } from "@/lib/haptics";
import { SaveSearchButton } from "@/components/SaveSearchButton";
import { AmbientLight } from "@/components/ui/Ambient";

const PRIMARY = "#1f6f43";
const PRIMARY_INK = "#134a2d";
const PRIMARY_SOFT = "#e3efe7";
const INK = "#1a2120";
const INK_2 = "#4d524f";
const INK_3 = "#6b726b";
const LINE = "#e3e7df";

// Same order and words as Explore, so the two screens teach one vocabulary.
const TYPE_CHIPS: { label: string; value?: ListingType }[] = [
  { label: "All" },
  { label: "Buy", value: "SALE" },
  { label: "Rent", value: "RENT" },
  { label: "Shortlet", value: "SHORTLET" },
];

type Sort = NonNullable<ListListingsParams["sort"]>;

const SORTS: {
  label: string;
  short: string;
  value: Sort;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { label: "Newest", short: "Newest", value: "newest", icon: "sparkles-outline" },
  { label: "Price: low to high", short: "Price ↑", value: "price_asc", icon: "arrow-up-outline" },
  { label: "Price: high to low", short: "Price ↓", value: "price_desc", icon: "arrow-down-outline" },
  { label: "Top rated", short: "Top rated", value: "top_rated", icon: "star-outline" },
];

/**
 * Search and filter results — and nothing else.
 *
 * Every filter in force is on screen: the listing type as an always-visible
 * row, everything else as a chip that removes itself on tap, the area as a
 * chip that reopens the picker. People used to apply a filter from Home and see
 * the list below the sponsored rail barely move, so they couldn't tell whether
 * it had taken. Here there's nothing between the filters and their results.
 */
export default function SearchResultsScreen() {
  const params = useLocalSearchParams<{ q?: string; focus?: string; savedSearchId?: string; sort?: Sort }>();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState(params.q ?? "");
  // What's actually queried: follows typing after a pause (as Explore does) and
  // jumps straight away on the keyboard's search key.
  const [search, setSearch] = useState((params.q ?? "").trim());
  const [sort, setSort] = useState<Sort>("newest");
  const [sortOpen, setSortOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);

  useEffect(() => {
    if (!params.savedSearchId) return;
    setQuery(params.q ?? '');
    setSearch((params.q ?? '').trim());
    setSort(SORTS.some(option => option.value === params.sort) ? params.sort! : 'newest');
  }, [params.savedSearchId, params.q, params.sort]);

  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 400);
    return () => clearTimeout(t);
  }, [query]);

  // Shared stores — the Filters modal and the area picker write, this screen
  // subscribes and refetches. (Route params went stale on a second apply.)
  const filters = useSearchFilters();
  const location = useSelectedLocation();
  const applied = describeFilters(filters);
  // Type has its own always-visible row, so the chip row carries the rest.
  const chips = applied.filter((c) => c.key !== "type");
  const hasFilters = applied.length > 0;
  const narrowed = hasFilters || !!search || !!location;

  const {
    items,
    total,
    loading,
    loadingMore,
    error,
    hasMore,
    loadMore,
    reload,
  } = useListings({
    search: search || undefined,
    type: filters.type,
    propertyType: filters.propertyType,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
    minBeds: filters.minBeds,
    minBaths: filters.minBaths,
    // Was missing: results ignored the area chosen on Home, so picking Lekki
    // quietly returned homes from everywhere.
    location: location || undefined,
    sort,
    limit: 20,
  });

  const typeAt = Math.max(TYPE_CHIPS.findIndex((c) => c.value === filters.type), 0);
  const sortOption = SORTS.find((o) => o.value === sort) ?? SORTS[0];

  const clearSearch = () => {
    setQuery("");
    setSearch("");
  };

  const clearAll = () => {
    tapLight();
    clearSearchFilters();
    clearSearch();
  };

  const context = [
    location ? `in ${labelForLocation(location)}` : null,
    search ? `“${search}”` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const emptyScope = [
    ...applied.map((c) => c.label),
    location ? labelForLocation(location) : null,
    search ? `“${search}”` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <View className="flex-1 bg-white">
      <Stack.Screen options={{ headerShown: false }} />
      <StageStatusBar />

      {/* Tap-away layer for the sort menu: above the list, below the menu. */}
      {sortOpen && (
        <Pressable
          onPress={() => setSortOpen(false)}
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 10 }}
          accessibilityLabel="Close sort menu"
        />
      )}

      <View
        style={{
          backgroundColor: STAGE,
          paddingTop: insets.top + 8,
          paddingBottom: 16,
          borderBottomLeftRadius: 30,
          borderBottomRightRadius: 30,
        }}
      >
        <AmbientLight radius={30} />
      {/* Search header */}
      <View className="px-4 pb-4">
        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={() => router.back()}
            className="w-12 h-12 rounded-full items-center justify-center active:opacity-70"
            style={{ backgroundColor: STAGE_SOFT }}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Ionicons name="chevron-back" size={19} color="#ffffff" />
          </Pressable>
          <View
            className="flex-1 bg-white rounded-full px-4 flex-row items-center gap-2"
            style={{ height: 48 }}
          >
            <Ionicons name="search" size={16} color={INK_2} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => setSearch(query.trim())}
              autoFocus={params.focus === "1"}
              placeholder="Area or estate"
              placeholderTextColor={INK_3}
              returnKeyType="search"
              autoCapitalize="none"
              autoCorrect={false}
              className="flex-1 text-field font-sans-semibold text-ink"
              style={{ paddingVertical: 0 }}
              accessibilityLabel="Search properties"
            />
            {query.length > 0 && (
              <Pressable
                onPress={clearSearch}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
              >
                <Ionicons name="close-circle" size={17} color={INK_3} />
              </Pressable>
            )}
          </View>
          <Pressable
            onPress={() => {
              tapLight();
              router.push(
                `/filters?from=results&q=${encodeURIComponent(search)}` as Href,
              );
            }}
            className="w-12 h-12 rounded-full items-center justify-center active:opacity-70"
            style={{ backgroundColor: LIME }}
            accessibilityRole="button"
            accessibilityLabel={`Filters${hasFilters ? `, ${applied.length} applied` : ""}`}
          >
            <Ionicons name="options-outline" size={19} color={LIME_INK} />
            {hasFilters && (
              <View
                style={{
                  position: "absolute",
                  top: -3,
                  right: -3,
                  minWidth: 17,
                  height: 17,
                  borderRadius: 9,
                  backgroundColor: PRIMARY,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingHorizontal: 4,
                  borderWidth: 1.5,
                  borderColor: STAGE,
                }}
              >
                <Text className="text-micro text-white font-sans-bold">
                  {applied.length}
                </Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>

      <StageSegments
        labels={TYPE_CHIPS.map((c) => c.label)}
        at={typeAt}
        onSelect={(i) => {
          tapSelection();
          patchSearchFilters({ type: TYPE_CHIPS[i].value });
        }}
      />

      {/* Everything else in force: area, then each filter as a removable chip. */}
      <ScrollView
        horizontal
        style={{ flexGrow: 0 }}
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{
          gap: 8,
          paddingHorizontal: 16,
          paddingTop: 16,
          alignItems: "center",
        }}
      >
        <Pressable
          onPress={() => {
            tapLight();
            setLocationOpen(true);
          }}
          className="h-10 pl-4 pr-4 rounded-full flex-row items-center gap-2"
          style={{ backgroundColor: STAGE_SOFT, borderWidth: 1, borderColor: location ? LIME : STAGE_LINE }}
          accessibilityRole="button"
          accessibilityLabel={`Area: ${labelForLocation(location)}. Change area`}
        >
          <Ionicons name="location" size={13} color={LIME} />
          <Text
            className="text-note font-sans-semibold"
            style={{ color: "#ffffff" }}
            numberOfLines={1}
          >
            {labelForLocation(location)}
          </Text>
          <Ionicons name="chevron-down" size={11} color={STAGE_TEXT_2} />
        </Pressable>

        {chips.map((c) => (
          <Pressable
            key={c.key}
            onPress={() => {
              tapLight();
              removeFilter(c.key);
            }}
            className="h-10 pl-4 pr-2 rounded-full flex-row items-center gap-1"
            style={{ backgroundColor: PRIMARY_SOFT }}
            accessibilityRole="button"
            accessibilityLabel={`Remove filter: ${c.label}`}
          >
            <Text className="text-note font-sans-semibold" style={{ color: PRIMARY_INK }}>
              {c.label}
            </Text>
            <Ionicons name="close" size={13} color={PRIMARY} />
          </Pressable>
        ))}

        {hasFilters && (
          <Pressable
            onPress={clearAll}
            hitSlop={6}
            className="h-8 px-2 justify-center"
            accessibilityRole="button"
            accessibilityLabel="Clear all filters"
          >
            <Text className="text-note font-sans-semibold" style={{ color: LIME }}>Clear all</Text>
          </Pressable>
        )}
      </ScrollView>
      </View>

      {/* Result summary + sort. zIndex lifts the sort menu over the list. */}
      <View
        className="px-4 pt-4 pb-1 flex-row items-center gap-2"
        style={{ zIndex: 20 }}
      >
        <View className="flex-1">
          <Text className="text-row font-sans-semibold text-ink" numberOfLines={1}>
            {loading ? "Searching…" : `${total.toLocaleString()} ${total === 1 ? "home" : "homes"}`}
          </Text>
          {!!context && (
            <Text className="text-note font-sans-medium text-ink-3 mt-1" numberOfLines={1}>
              {context}
            </Text>
          )}
        </View>

        <SaveSearchButton
          filters={{ ...filters, location: location || undefined, search: query.trim() || undefined, sort }}
        />
        <View style={{ position: "relative" }}>
          <Pressable
            onPress={() => {
              tapLight();
              setSortOpen((open) => !open);
            }}
            className="h-10 px-4 rounded-full flex-row items-center gap-2 bg-cream-2"
            accessibilityRole="button"
            accessibilityLabel={`Sort, currently ${sortOption.label}`}
            accessibilityState={{ expanded: sortOpen }}
          >
            <Text className="text-note font-sans-semibold text-ink-2">{sortOption.short}</Text>
            <Ionicons name={sortOpen ? "chevron-up" : "chevron-down"} size={12} color={INK_2} />
          </Pressable>

          {sortOpen && (
            <View
              className="absolute right-0 bg-white rounded-2xl overflow-hidden"
              style={{
                top: 42,
                width: 208,
                borderWidth: 0.5,
                borderColor: LINE,
                shadowColor: "#000000",
                shadowOpacity: 0.14,
                shadowRadius: 18,
                shadowOffset: { width: 0, height: 8 },
                elevation: 12,
              }}
            >
              {SORTS.map((o, i) => {
                const active = o.value === sort;
                return (
                  <Pressable
                    key={o.value}
                    onPress={() => {
                      tapSelection();
                      setSort(o.value);
                      setSortOpen(false);
                    }}
                    className="px-4 py-4 flex-row items-center gap-2 active:bg-cream-2"
                    style={{ borderTopWidth: i ? 0.5 : 0, borderTopColor: LINE }}
                    accessibilityRole="menuitem"
                    accessibilityState={{ selected: active }}
                  >
                    <Ionicons name={o.icon} size={16} color={active ? PRIMARY : INK_2} />
                    <Text
                      className="flex-1 text-body font-sans-semibold"
                      style={{ color: active ? PRIMARY : INK }}
                    >
                      {o.label}
                    </Text>
                    {active ? <Ionicons name="checkmark" size={16} color={PRIMARY} /> : null}
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </View>

      {/* Results */}
      <SwipeArea
        index={typeAt}
        count={TYPE_CHIPS.length}
        onChange={(i) => patchSearchFilters({ type: TYPE_CHIPS[i].value })}
        style={{ flex: 1 }}
      >
      {loading ? (
        <View style={{ padding: 16, gap: 16 }}>
          <ListingCardSkeleton />
          <ListingCardSkeleton />
        </View>
      ) : error ? (
        <Empty
          icon="cloud-offline-outline"
          title="Couldn’t load results"
          body="Check your connection and try again."
          actionLabel="Try again"
          onAction={reload}
        />
      ) : items.length === 0 ? (
        narrowed ? (
          <Empty
            icon="funnel-outline"
            title="No homes match"
            body={`Nothing fits ${emptyScope}. Loosen a filter to see more.`}
            actionLabel={
              hasFilters ? "Clear filters" : location ? "Search all areas" : "Clear search"
            }
            onAction={
              hasFilters
                ? clearAll
                : location
                  ? () => setSelectedLocation(null)
                  : clearSearch
            }
          />
        ) : (
          <Empty
            icon="home-outline"
            title="No homes listed yet"
            body="New verified homes land every week — check back soon."
          />
        )
      ) : (
        <RevealFlatList
          data={items}
          keyExtractor={(l) => l.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32, gap: 16 }}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="on-drag"
          onEndReached={loadMore}
          onEndReachedThreshold={1.2}
          renderItem={({ item, index }) => (
            <Reveal>
              {/* Sponsored card after the 3rd result — renders nothing when
                  no campaign is live for this slot. */}
              {index === 3 && <AdSlot placement="SEARCH_INLINE" style={{ marginBottom: 16 }} />}
              <ListingCard listing={item} />
            </Reveal>
          )}
          ListFooterComponent={
            loadingMore ? (
              <BouncyLoader color={PRIMARY} style={{ marginTop: 4 }} />
            ) : !hasMore ? (
              <Text className="text-center text-note text-ink-3 font-sans-medium pt-1">
                That’s all {total} home{total === 1 ? "" : "s"}
              </Text>
            ) : null
          }
        />
      )}

      </SwipeArea>

      <LocationSheet
        visible={locationOpen}
        selected={location}
        onClose={() => setLocationOpen(false)}
      />
    </View>
  );
}

function Empty({
  icon,
  title,
  body,
  actionLabel,
  onAction,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View className="flex-1 items-center justify-center px-8">
      <View className="w-16 h-16 rounded-full bg-cream-2 items-center justify-center">
        <Ionicons name={icon} size={28} color={INK_2} />
      </View>
      <Text className="text-section font-serif text-ink mt-4 text-center">
        {title}
      </Text>
      <Text className="text-note text-ink-3 mt-2 text-center">
        {body}
      </Text>
      {actionLabel && onAction && (
        <Pressable
          onPress={onAction}
          className="mt-4 px-4 py-2 rounded-full bg-stage active:opacity-80"
        >
          <Text className="text-white text-body font-sans-bold">
            {actionLabel}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
