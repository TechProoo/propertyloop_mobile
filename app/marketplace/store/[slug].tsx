import { DeliveryPrice } from "@/components/marketplace/DeliveryPrice";
import { StoreLogo } from "@/components/marketplace/StoreLogo";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Appear, stagger } from "@/components/anim";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { useCartCount } from "@/lib/storeCart";
import marketplaceService, {
  type Storefront,
  type ProductWithStore,
} from "@/api/services/marketplace";
import { CartButton, GlassButton } from "@/components/marketplace/CartButton";

const PRIMARY = "#1f6f43";
const ACCENT = "#b9842c";

const POLICY_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  shield: "shield-checkmark-outline",
  truck: "car-outline",
  clock: "time-outline",
  tag: "pricetag-outline",
};

export default function StorefrontScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const cartCount = useCartCount();
  const [store, setStore] = useState<Storefront | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!slug) return;
    marketplaceService
      .getStore(slug)
      .then((s) => alive && setStore(s))
      .catch(() => alive && setFailed(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <View className="flex-1 bg-cream items-center justify-center">
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator color={PRIMARY} />
      </View>
    );
  }

  if (failed || !store) {
    return (
      <View className="flex-1 bg-cream items-center justify-center px-8">
        <Stack.Screen options={{ headerShown: false }} />
        <Ionicons name="storefront-outline" size={32} color="#c7ccc8" />
        <Text className="text-ink-2 text-center mt-4">
          We couldn’t open this store.
        </Text>
        <Pressable onPress={() => router.back()} className="mt-4">
          <Text className="text-primary font-sans-bold">Go back</Text>
        </Pressable>
      </View>
    );
  }

  const asProduct = (p: Storefront["products"][number]): ProductWithStore => ({
    ...p,
    storeSlug: store.slug,
    storeName: store.name,
    storeAccent: store.accent,
  });

  return (
    <View className="flex-1 bg-cream">
      <Stack.Screen options={{ headerShown: false }} />

      {/* Floating header controls over the banner */}
      <SafeAreaView edges={["top"]} className="absolute left-0 right-0 z-10">
        <View className="flex-row items-center justify-between px-4 pt-2">
          <GlassButton icon="chevron-back" label="Back" onPress={() => router.back()} />
          <CartButton count={cartCount} glass />
        </View>
      </SafeAreaView>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* Banner */}
        <View style={{ height: 184, backgroundColor: store.accent }}>
          {store.banner ? (
            <Image
              source={{ uri: store.banner }}
              style={{ width: "100%", height: "100%" }}
              contentFit="cover"
            />
          ) : null}
        </View>

        {/* Store identity */}
        <View className="px-4 -mt-10">
          <View className="h-20 w-20 rounded-2xl overflow-hidden border-4 border-cream bg-white">
            <StoreLogo logo={store.logo} name={store.name} size={26} />
          </View>
          <View className="flex-row items-center gap-2 mt-4">
            <Text className="font-serif text-ink text-title">{store.name}</Text>
            {store.verified && (
              <Ionicons name="checkmark-circle" size={18} color={PRIMARY} />
            )}
          </View>
          <Text className="text-ink-2 text-body mt-1">
            {store.tagline}
          </Text>

          <View className="flex-row flex-wrap items-center gap-x-4 gap-y-1 mt-2">
            <View className="flex-row items-center gap-1">
              <Ionicons name="star" size={13} color={ACCENT} />
              <Text className="text-ink-2 text-body font-sans-medium">
                {store.reviews > 0 ? `${store.rating.toFixed(1)} (${store.reviews})` : "New"}
              </Text>
            </View>
            <View className="flex-row items-center gap-1">
              <Ionicons name="cube-outline" size={13} color="#6b726b" />
              <Text className="text-ink-2 text-body">
                {store.ordersFulfilled} delivered
              </Text>
            </View>
            <View className="flex-row items-center gap-1">
              <Ionicons name="location-outline" size={13} color="#6b726b" />
              <Text className="text-ink-2 text-body">{store.location}</Text>
            </View>
            <DeliveryPrice store={store} />
          </View>

          {store.bio ? (
            <Text className="text-ink-2 text-body mt-4">
              {store.bio}
            </Text>
          ) : null}
        </View>

        {/* Promo */}
        {!!store.promo?.percentOff && (
          <View className="mx-4 mt-4 rounded-2xl bg-accent-soft p-4 flex-row items-center gap-4">
            <Ionicons name="pricetag" size={20} color={ACCENT} />
            <View className="flex-1">
              <Text className="text-ink text-row font-sans-semibold">
                {store.promo.title}
              </Text>
              <Text className="text-ink-2 text-note mt-1">
                {store.promo.percentOff}% off with code {store.promo.code}
                {store.promo.subtitle ? ` · ${store.promo.subtitle}` : ""}
              </Text>
            </View>
          </View>
        )}

        {/* Policies */}
        {store.policies?.length > 0 && (
          <View className="flex-row flex-wrap gap-2 px-4 mt-4">
            {store.policies.map((p) => (
              <View
                key={p.label}
                className="flex-row items-center gap-2 rounded-full bg-tile px-4 py-2"
              >
                <Ionicons
                  name={POLICY_ICON[p.icon] ?? "ellipse-outline"}
                  size={13}
                  color={PRIMARY}
                />
                <Text className="text-ink-2 text-note font-sans-medium">
                  {p.label}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Products */}
        <View className="px-4 mt-6">
          <Text className="text-section font-serif text-ink mb-4">
            {store.products.length} product
            {store.products.length === 1 ? "" : "s"}
          </Text>
          {store.products.length === 0 ? (
            <Text className="text-ink-3 text-body py-6 text-center">
              This store hasn’t listed anything yet.
            </Text>
          ) : (
            <View className="flex-row flex-wrap justify-between">
              {store.products.map((p, i) => (
                <Appear
                  key={p.id}
                  delay={stagger(i, 40)}
                  style={{ width: "48.5%", marginBottom: 16 }}
                >
                  <ProductCard product={asProduct(p)} />
                </Appear>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
