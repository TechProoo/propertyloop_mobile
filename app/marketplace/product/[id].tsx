import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Appear, PressableScale } from "@/components/anim";
import { DeliveryPrice } from "@/components/marketplace/DeliveryPrice";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { cart, useCartCount } from "@/lib/storeCart";
import { tapLight, tapSuccess } from "@/lib/haptics";
import { Alert } from "@/lib/dialog";
import { naira } from "@/lib/money";
import marketplaceService, {
  type ProductDetail,
} from "@/api/services/marketplace";
import { CartButton, GlassButton } from "@/components/marketplace/CartButton";
import { LIME, STAGE } from "@/components/deck/theme";

const PRIMARY = "#1f6f43";
const ACCENT = "#b9842c";

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const cartCount = useCartCount();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const [activeImage, setActiveImage] = useState(0);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(1);

  useEffect(() => {
    let alive = true;
    if (!id) return;
    marketplaceService
      .getProduct(id)
      .then((p) => {
        if (!alive) return;
        setProduct(p);
        // Default each option to its first value.
        const defaults: Record<string, string> = {};
        (p.options ?? []).forEach((o) => {
          if (o.values[0]) defaults[o.label] = o.values[0];
        });
        setSelected(defaults);
      })
      .catch(() => alive && setFailed(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [id]);

  const gallery = useMemo(() => {
    if (!product) return [] as string[];
    const g = [product.image, ...(product.gallery ?? [])];
    return [...new Set(g.filter(Boolean))];
  }, [product]);

  if (loading) {
    return (
      <View className="flex-1 bg-cream items-center justify-center">
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator color={PRIMARY} />
      </View>
    );
  }
  if (failed || !product) {
    return (
      <View className="flex-1 bg-cream items-center justify-center px-8">
        <Stack.Screen options={{ headerShown: false }} />
        <Ionicons name="cube-outline" size={32} color="#c7ccc8" />
        <Text className="text-ink-2 text-center mt-4">
          We couldn’t open this product.
        </Text>
        <Pressable onPress={() => router.back()} className="mt-4">
          <Text className="text-primary font-sans-bold">Go back</Text>
        </Pressable>
      </View>
    );
  }

  const onSale =
    product.compareAtNaira && product.compareAtNaira > product.priceNaira;

  function addToCart() {
    if (!product) return;
    cart.add(
      {
        productId: product.id,
        name: product.name,
        image: product.image,
        priceNaira: product.priceNaira,
        storeSlug: product.storeSlug,
        storeName: product.storeName,
        options: Object.keys(selected).length ? selected : undefined,
      },
      qty,
    );
    tapSuccess();
    Alert.alert("Added to cart", `${product.name} × ${qty}`, [
      { text: "Keep shopping", style: "cancel" },
      {
        text: "View cart",
        onPress: () => router.push("/marketplace/cart" as Href),
      },
    ]);
  }

  return (
    <View className="flex-1 bg-cream">
      <Stack.Screen options={{ headerShown: false }} />

      {/* Floating controls */}
      <SafeAreaView edges={["top"]} className="absolute left-0 right-0 z-10">
        <View className="flex-row items-center justify-between px-4 pt-2">
          <GlassButton icon="chevron-back" label="Back" onPress={() => router.back()} />
          <CartButton count={cartCount} glass />
        </View>
      </SafeAreaView>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        {/* Gallery */}
        <View>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) =>
              setActiveImage(Math.round(e.nativeEvent.contentOffset.x / width))
            }
          >
            {gallery.map((uri) => (
              <Image
                key={uri}
                source={{ uri }}
                style={{ width, height: width }}
                contentFit="cover"
                transition={200}
              />
            ))}
          </ScrollView>
          {gallery.length > 1 && (
            <View className="flex-row justify-center gap-2 mt-4">
              {gallery.map((_, i) => (
                <View
                  key={i}
                  className="rounded-full"
                  style={{
                    width: i === activeImage ? 18 : 6,
                    height: 6,
                    backgroundColor: i === activeImage ? LIME : "rgba(255,255,255,0.3)",
                  }}
                />
              ))}
            </View>
          )}
        </View>

        <View className="px-4 pt-4">
          {/* Store link */}
          <Pressable
            onPress={() =>
              router.push(`/marketplace/store/${product.storeSlug}` as Href)
            }
            className="flex-row items-center gap-2 self-start"
          >
            <Text className="text-primary text-body font-sans-semibold">
              {product.storeName}
            </Text>
            {product.store.verified && (
              <Ionicons name="checkmark-circle" size={13} color={PRIMARY} />
            )}
            <Ionicons name="chevron-forward" size={12} color={PRIMARY} />
          </Pressable>

          <Text className="font-serif text-ink text-title mt-2">
            {product.name}
          </Text>

          <View className="flex-row items-center gap-2 mt-2">
            <Text className="text-primary-ink text-section font-sans-bold">
              {naira(product.priceNaira)}
            </Text>
            {onSale && (
              <Text className="text-ink-3 text-row line-through">
                {naira(product.compareAtNaira!)}
              </Text>
            )}
          </View>

          {product.rating > 0 && (
            <View className="flex-row items-center gap-1 mt-2">
              <Ionicons name="star" size={14} color={ACCENT} />
              <Text className="text-ink-2 text-body font-sans-medium">
                {product.rating.toFixed(1)} · {product.reviews} reviews
              </Text>
            </View>
          )}

          <View className="mt-2">
            <DeliveryPrice store={product.store} />
          </View>

          {/* Options */}
          {(product.options ?? []).map((opt) => (
            <View key={opt.label} className="mt-6">
              <Text className="text-ask font-sans-bold text-ink mb-2">
                {opt.label}
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {opt.values.map((v) => {
                  const active = selected[opt.label] === v;
                  return (
                    <Pressable
                      key={v}
                      onPress={() => {
                        tapLight();
                        setSelected((s) => ({ ...s, [opt.label]: v }));
                      }}
                      className={`rounded-full border px-4 py-2 ${
                        active ? "bg-primary border-primary" : "bg-tile border-transparent"
                      }`}
                    >
                      <Text
                        className={`text-body font-sans-medium ${
                          active ? "text-white" : "text-ink-2"
                        }`}
                      >
                        {v}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}

          {/* Quantity */}
          <View className="mt-6 flex-row items-center justify-between">
            <Text className="text-ask font-sans-bold text-ink">Quantity</Text>
            <View className="flex-row items-center gap-4 rounded-full bg-tile px-4 py-2">
              <Pressable onPress={() => setQty((q) => Math.max(1, q - 1))} hitSlop={8}>
                <Ionicons name="remove" size={18} color="#1a2120" />
              </Pressable>
              <Text className="text-ink text-row font-sans-semibold w-6 text-center">
                {qty}
              </Text>
              <Pressable onPress={() => setQty((q) => Math.min(99, q + 1))} hitSlop={8}>
                <Ionicons name="add" size={18} color="#1a2120" />
              </Pressable>
            </View>
          </View>

          {/* Description */}
          {product.description ? (
            <View className="mt-8">
              <Text className="text-section font-serif text-ink mb-2">
                Description
              </Text>
              <Text className="text-ink-2 text-body">
                {product.description}
              </Text>
            </View>
          ) : null}

          {/* Specs */}
          {product.specs && product.specs.length > 0 && (
            <View className="mt-8">
              <Text className="text-section font-serif text-ink mb-4">
                Details
              </Text>
              <View className="rounded-2xl bg-tile overflow-hidden">
                {product.specs.map((s, i) => (
                  <View
                    key={s.label}
                    className={`flex-row justify-between px-4 py-4 ${
                      i > 0 ? "border-t border-line" : ""
                    }`}
                  >
                    <Text className="text-ink-3 text-note">{s.label}</Text>
                    <Text className="text-ink text-body font-sans-medium">
                      {s.value}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Related */}
          {product.related.length > 0 && (
            <View className="mt-8">
              <Text className="text-section font-serif text-ink mb-4">
                More from {product.storeName}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerClassName="gap-4 pr-4"
              >
                {product.related.map((r, i) => (
                  <Appear key={r.id} delay={i * 50}>
                    <ProductCard product={r} width={150} />
                  </Appear>
                ))}
              </ScrollView>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Sticky add-to-cart bar */}
      <SafeAreaView edges={["bottom"]} className="absolute bottom-0 left-0 right-0 bg-cream border-t border-line">
        <View className="px-4 py-4">
          {product.inStock ? (
            <PressableScale
              onPress={addToCart}
              className="rounded-full bg-primary py-4 flex-row items-center justify-center gap-2"
            >
              <Ionicons name="cart" size={18} color="#ffffff" />
              <Text className="text-white font-sans-bold text-row">
                Add to cart · {naira(product.priceNaira * qty)}
              </Text>
            </PressableScale>
          ) : (
            <View className="rounded-full bg-cream-2 py-4 items-center">
              <Text className="text-ink-3 font-sans-medium text-row">
                Sold out
              </Text>
            </View>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}
