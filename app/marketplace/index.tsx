import { StoreLogo } from "@/components/marketplace/StoreLogo";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Appear, PressableScale, Reveal, stagger } from "@/components/anim";
import { SideScrollView } from "@/components/tabs/chrome";
import { SwipeArea } from "@/components/tabs/SwipeArea";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { useCartCount } from "@/lib/storeCart";
import { tapLight } from "@/lib/haptics";
import marketplaceService, {
  type ProductWithStore,
  type StoreTeaser,
} from "@/api/services/marketplace";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { CartButton } from "@/components/marketplace/CartButton";
import { EmptyScene } from "@/components/ui/EmptyScene";

const PRIMARY = "#1f6f43";

const CATEGORIES = [
  { label: "All", icon: "grid-outline" as const },
  { label: "Furniture", icon: "bed-outline" as const },
  { label: "Lighting & Decor", icon: "bulb-outline" as const },
  { label: "Building Materials", icon: "construct-outline" as const },
  { label: "Smart Home", icon: "home-outline" as const },
  { label: "Tools & Hardware", icon: "hammer-outline" as const },
  { label: "Landscaping", icon: "leaf-outline" as const },
];

export default function MarketplaceHubScreen() {
  const params = useLocalSearchParams<{ category?: string }>();
  const cartCount = useCartCount();
  const [stores, setStores] = useState<StoreTeaser[]>([]);
  const [products, setProducts] = useState<ProductWithStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  // Open straight into a category when one is deep-linked from the home screen.
  const [category, setCategory] = useState(
    params.category && CATEGORIES.some((c) => c.label === params.category)
      ? params.category
      : "All",
  );
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    try {
      const [s, p] = await Promise.all([
        marketplaceService.listStores().catch(() => [] as StoreTeaser[]),
        marketplaceService
          .listProducts({
            category: category === "All" ? undefined : category,
            search: query.trim() || undefined,
            limit: 24,
          })
          .catch(() => ({ items: [] as ProductWithStore[] })),
      ]);
      setStores(s);
      setProducts(p.items);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [category, query]);

  useEffect(() => {
    load();
  }, [load]);

  function submitSearch() {
    setLoading(true);
    load();
  }

  return (
    <Stage
      title="Marketplace"
      big="Make it *home*"
      body="Furniture, materials and décor from trusted stores."
      right={<CartButton count={cartCount} />}
      extra={
        <View className="flex-row items-center gap-2 rounded-full bg-white px-4" style={{ height: 48 }}>
          <Ionicons name="search" size={18} color="#4d524f" />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={submitSearch}
            returnKeyType="search"
            placeholder="Stores, categories or products"
            placeholderTextColor="#6b726b"
            className="flex-1 text-field font-sans-medium text-ink"
            style={{ paddingVertical: 0 }}
          />
          {query.length > 0 && (
            <Pressable
              onPress={() => {
                setQuery("");
                setLoading(true);
                load();
              }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color="#6b726b" />
            </Pressable>
          )}
        </View>
      }
    >
      <Stack.Screen options={{ headerShown: false }} />
        <StageScroll
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 40 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
              tintColor={PRIMARY}
            />
          }
        >
          {/* Category chips */}
          <SideScrollView
            at={CATEGORIES.findIndex((c) => c.label === category) / (CATEGORIES.length - 1)}
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-2 px-4 py-4"
          >
            {CATEGORIES.map((c) => {
              const active = category === c.label;
              return (
                <Pressable
                  key={c.label}
                  onPress={() => {
                    tapLight();
                    setCategory(c.label);
                    setLoading(true);
                  }}
                  className={`flex-row items-center gap-2 rounded-full border px-4 py-2 ${
                    active
                      ? "bg-primary border-primary"
                      : "bg-tile border-transparent"
                  }`}
                >
                  <Ionicons
                    name={c.icon}
                    size={14}
                    color={active ? "#ffffff" : "#4d524f"}
                  />
                  <Text
                    className={`text-body font-sans-medium ${
                      active ? "text-white" : "text-ink-2"
                    }`}
                  >
                    {c.label}
                  </Text>
                </Pressable>
              );
            })}
          </SideScrollView>

          {/* Featured stores */}
          {stores.length > 0 && (
            <View className="mb-2">
              <Text className="px-4 text-section font-serif text-ink">
                Featured stores
              </Text>
              <SideScrollView
                showsHorizontalScrollIndicator={false}
                contentContainerClassName="gap-4 px-4 py-4"
              >
                {stores.map((s, i) => (
                  <Appear key={s.slug} delay={stagger(i, 60)}>
                    <StoreChip store={s} />
                  </Appear>
                ))}
              </SideScrollView>
            </View>
          )}

          <SwipeArea
            index={CATEGORIES.findIndex((c) => c.label === category)}
            count={CATEGORIES.length}
            onChange={(i) => {
              setCategory(CATEGORIES[i].label);
              setLoading(true);
            }}
            style={{ minHeight: 424 }}
          >
          {/* Products */}
          <View className="px-4 pt-2">
            <Text className="text-section font-serif text-ink mb-4">
              {category === "All" ? "All products" : category}
            </Text>

            {loading ? (
              <View className="py-16 items-center">
                <ActivityIndicator color={PRIMARY} />
              </View>
            ) : products.length === 0 ? (
              <EmptyScene
                icon="bag-outline"
                title="Nothing here yet"
                body={
                  query.trim()
                    ? `No products match “${query.trim()}”.`
                    : category === "All"
                      ? "Stores are still stocking up. Check back soon."
                      : `Nothing in ${category} right now.`
                }
                action={category === "All" ? undefined : "See all products"}
                onAction={() => setCategory("All")}
              />
            ) : (
              <View className="flex-row flex-wrap justify-between">
                {products.map((p) => (
                  <Reveal
                    key={p.id}
                    style={{ width: "48.5%", marginBottom: 16 }}
                  >
                    <ProductCard product={p} />
                  </Reveal>
                ))}
              </View>
            )}
          </View>
          </SwipeArea>
        </StageScroll>
    </Stage>
  );
}

function StoreChip({ store }: { store: StoreTeaser }) {
  return (
    <PressableScale
      onPress={() => {
        tapLight();
        router.push(`/marketplace/store/${store.slug}` as Href);
      }}
      className="w-44 rounded-3xl overflow-hidden bg-tile"
    >
      <View style={{ height: 88, backgroundColor: store.accent }}>
        {store.banner ? (
          <Image
            source={{ uri: store.banner }}
            style={{ width: "100%", height: "100%" }}
            contentFit="cover"
          />
        ) : null}
      </View>
      <View className="p-4 -mt-6">
        <View className="h-10 w-10 rounded-xl overflow-hidden border-2 border-white bg-white">
          <StoreLogo logo={store.logo} name={store.name} size={14} />
        </View>
        <View className="flex-row items-center gap-1 mt-2">
          <Text numberOfLines={1} className="flex-1 text-ink text-body font-sans-semibold">
            {store.name}
          </Text>
          {store.verified && (
            <Ionicons name="checkmark-circle" size={13} color={PRIMARY} />
          )}
        </View>
        <Text numberOfLines={1} className="text-ink-3 text-note mt-1">
          {store.productsCount} products · {store.category}
        </Text>
      </View>
    </PressableScale>
  );
}
