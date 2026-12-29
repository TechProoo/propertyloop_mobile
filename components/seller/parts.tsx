// What the seller screens are built from: the photo tiles of the store form,
// the live store and product cards, and the page shown before there is a store.
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import Animated, { FadeIn, FadeInLeft, ZoomIn } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, router, type Href } from "expo-router";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { CountUp, PressableScale } from "@/components/anim";
import { LIME, STAGE } from "@/components/deck/theme";
import { Shake, Tag } from "@/components/form/Controls";
import { StoreLogo } from "@/components/marketplace/StoreLogo";
import { EmptyScene } from "@/components/ui/EmptyScene";
import { useAuth } from "@/context/auth";
import type { MarketplaceOrder, ProductWithStore } from "@/api/services/marketplace";
import { tapLight } from "@/lib/haptics";
import { naira } from "@/lib/money";

const PRIMARY = "#1f6f43";
const RED = "#d64545";
type Icon = keyof typeof Ionicons.glyphMap;

export const BADGES = { new: "New", bestseller: "Bestseller", sale: "Sale" } as const;

/** One photo that is always there: tap to add it, tap again to change it. */
export function PhotoTile({
  label,
  hint,
  uri,
  nudge,
  wrong,
  round = false,
  onPress,
}: {
  label: string;
  hint: string;
  uri: string;
  nudge: number;
  wrong: boolean;
  /** The small square one, for a logo. */
  round?: boolean;
  onPress: () => void;
}) {
  return (
    <Shake nudge={nudge}>
      <PressableScale
        activeScale={0.97}
        onPress={() => {
          tapLight();
          onPress();
        }}
        accessibilityRole="button"
        accessibilityLabel={uri ? `Change the ${label.toLowerCase()}` : `Add a ${label.toLowerCase()}`}
      >
        <View
          style={{
            height: round ? 96 : 176,
            borderRadius: 24,
            borderWidth: uri ? 0 : 1.5,
            borderStyle: "dashed",
            borderColor: wrong ? RED : "#c3cebf",
            backgroundColor: "#f1f4ee",
            overflow: "hidden",
            flexDirection: round ? "row" : "column",
            alignItems: "center",
            justifyContent: round ? "flex-start" : "center",
            gap: round ? 16 : 8,
            paddingHorizontal: 16,
          }}
        >
          {uri && !round ? (
            <Animated.View key={uri} entering={FadeIn.duration(260)} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
              <Image source={{ uri }} contentFit="cover" style={{ width: "100%", height: "100%" }} />
              <View style={{ position: "absolute", right: 16, bottom: 16 }}>
                <Tag text={`Change ${label.toLowerCase()}`} />
              </View>
            </Animated.View>
          ) : (
            <>
              {uri ? (
                <Animated.View
                  key={uri}
                  entering={ZoomIn.springify().damping(14).stiffness(180)}
                  style={{ width: 64, height: 64, borderRadius: 20, overflow: "hidden" }}
                >
                  <Image source={{ uri }} contentFit="cover" style={{ width: "100%", height: "100%" }} />
                </Animated.View>
              ) : (
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 24,
                    backgroundColor: STAGE,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name={round ? "storefront-outline" : "image-outline"} size={20} color={LIME} />
                </View>
              )}
              <View style={round ? { flex: 1 } : { alignItems: "center" }}>
                <Text className="font-sans-semibold text-row text-primary">
                  {uri ? `Change ${label.toLowerCase()}` : `Add a ${label.toLowerCase()}`}
                </Text>
                <Text className="mt-1 text-body text-ink-2">{hint}</Text>
              </View>
            </>
          )}
        </View>
      </PressableScale>
    </Shake>
  );
}

export type StoreDraft = {
  name: string;
  tagline: string;
  category: string;
  logo: string;
  banner: string;
  accent: string;
};

/** The store as buyers see it in the marketplace, filling in as it is described. */
export function StorePreview({ draft, children }: { draft: StoreDraft; children?: ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: "#ffffff",
        borderRadius: 32,
        padding: 8,
        shadowColor: STAGE,
        shadowOpacity: 0.13,
        shadowRadius: 22,
        shadowOffset: { width: 0, height: 10 },
        elevation: 5,
      }}
    >
      <View style={{ height: 112, borderRadius: 24, overflow: "hidden", backgroundColor: draft.accent }}>
        {draft.banner ? (
          <Animated.View key={draft.banner} entering={FadeIn.duration(320)} style={{ flex: 1 }}>
            <Image source={{ uri: draft.banner }} contentFit="cover" style={{ flex: 1 }} />
          </Animated.View>
        ) : null}
        {draft.category ? (
          <View style={{ position: "absolute", right: 8, top: 8 }}>
            <Tag text={draft.category} />
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", gap: 16, paddingHorizontal: 8, paddingBottom: 8 }}>
        <View
          style={{
            width: 72,
            height: 72,
            marginTop: -24,
            borderRadius: 24,
            borderWidth: 4,
            borderColor: "#ffffff",
            overflow: "hidden",
            backgroundColor: "#ffffff",
          }}
        >
          <StoreLogo logo={draft.logo} name={draft.name || "Your Store"} size={20} />
        </View>
        <View style={{ flex: 1, paddingTop: 8 }}>
          <Line text={draft.name} blank="70%" strong />
          <Line text={draft.tagline} blank="90%" />
        </View>
      </View>
      {children}
    </View>
  );
}

export type ProductDraft = {
  photo?: string;
  name: string;
  category: string;
  price: number;
  oldPrice: number;
  badge?: string;
  inStock: boolean;
};

/** The product card, filling in as the form is. */
export function ProductPreview({ draft }: { draft: ProductDraft }) {
  const off =
    draft.price > 0 && draft.oldPrice > draft.price
      ? Math.round((1 - draft.price / draft.oldPrice) * 100)
      : 0;
  return (
    <View
      accessibilityLabel="Preview of your product"
      style={{
        backgroundColor: "#ffffff",
        borderRadius: 26,
        padding: 8,
        flexDirection: "row",
        shadowColor: STAGE,
        shadowOpacity: 0.13,
        shadowRadius: 22,
        shadowOffset: { width: 0, height: 10 },
        elevation: 5,
      }}
    >
      <View
        style={{
          width: 104,
          height: 104,
          borderRadius: 20,
          overflow: "hidden",
          backgroundColor: "#e4ecdf",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name="cube-outline" size={32} color="#8fb39f" />
        {draft.photo ? (
          <Animated.View
            key={draft.photo}
            entering={ZoomIn.springify().damping(16).stiffness(150)}
            style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, opacity: draft.inStock ? 1 : 0.45 }}
          >
            <Image source={{ uri: draft.photo }} contentFit="cover" style={{ width: "100%", height: "100%" }} />
          </Animated.View>
        ) : null}
      </View>
      <View style={{ flex: 1, marginLeft: 16, justifyContent: "center" }}>
        <CountUp
          value={draft.price}
          duration={500}
          format={naira}
          className="font-sans-bold"
          style={{ fontSize: 18, color: draft.price ? PRIMARY : "#b9c2b8" }}
        />
        <Line text={draft.name} blank="80%" strong />
        <Line text={draft.category} blank="50%" />
        <Text className="mt-1 font-sans-semibold text-note text-accent">
          {[!draft.inStock && "Sold out", draft.badge, off > 0 && `${off}% off`].filter(Boolean).join(" · ")}
        </Text>
      </View>
    </View>
  );
}

function Line({ text, blank, strong = false }: { text: string; blank: `${number}%`; strong?: boolean }) {
  if (!text.trim()) {
    return <View style={{ height: 12, width: blank, borderRadius: 6, backgroundColor: "#eef1eb", marginTop: 8 }} />;
  }
  return (
    <Animated.View entering={FadeInLeft.springify().damping(18)} style={{ marginTop: 4 }}>
      <Text
        numberOfLines={strong ? 1 : 2}
        className={strong ? "font-sans-semibold text-row text-ink" : "text-body text-ink-2"}
      >
        {text}
      </Text>
    </Animated.View>
  );
}

/** The seller's row for one of their products. Opens it for changes. */
export function MyProduct({ product }: { product: ProductWithStore }) {
  const facts = [
    product.category,
    product.stockQty !== undefined && `${product.stockQty} left`,
    product.tag && BADGES[product.tag],
  ].filter(Boolean);
  return (
    <PressableScale
      activeScale={0.98}
      onPress={() => {
        tapLight();
        router.push(`/product-form?id=${product.id}` as Href);
      }}
      accessibilityRole="button"
      accessibilityLabel={`Edit ${product.name}`}
      className="flex-row items-center gap-4 rounded-3xl bg-tile p-2"
    >
      <Image
        source={{ uri: product.image }}
        style={{ width: 88, height: 88, borderRadius: 20, opacity: product.inStock ? 1 : 0.45 }}
        contentFit="cover"
        transition={200}
      />
      <View className="flex-1">
        <Text numberOfLines={1} className="font-sans-semibold text-row text-ink">
          {product.name}
        </Text>
        <Text className="mt-1 font-sans-bold text-row text-primary">{naira(product.priceNaira)}</Text>
        <Text numberOfLines={1} className="mt-1 font-sans-medium text-note text-ink-3">
          {product.inStock ? facts.join(" · ") : `Sold out · ${product.category}`}
        </Text>
      </View>
      <View className="mr-2 h-10 w-10 items-center justify-center rounded-full bg-white">
        <Ionicons name="create-outline" size={18} color={PRIMARY} />
      </View>
    </PressableScale>
  );
}

/** What this seller's part of an order came to. One order can span stores. */
export const orderValue = (o: MarketplaceOrder) => o.items.reduce((sum, i) => sum + i.lineTotal, 0);

export const orderDate = (o: MarketplaceOrder) =>
  new Date(o.paidAt ?? o.placedAt).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });

export type OrderStage = "todo" | "done" | "stopped";

/** The buyer got only some of their money back, so may still be owed the goods. */
export const partRefund = (o: MarketplaceOrder) => !!o.refundedNaira && o.refundedNaira < o.total;

/** Where this seller's part of an order stands. */
export function orderState(o: MarketplaceOrder): { stage: OrderStage; label: string; bg: string; fg: string } {
  if (o.status === "REFUNDED") {
    const label = partRefund(o) ? "Partly refunded" : "Refunded";
    return { stage: "stopped", label, bg: "#fdecec", fg: "#8f2626" };
  }
  if (o.status === "DISPUTED") return { stage: "stopped", label: "Problem reported", bg: "#f5ead4", fg: "#6b4a16" };
  if (o.delivered) return { stage: "done", label: "Delivered", bg: "#dcf5c4", fg: "#134a2d" };
  return { stage: "todo", label: "To deliver", bg: "#0b1d13", fg: "#ffffff" };
}

export function OrderPill({ order }: { order: MarketplaceOrder }) {
  const s = orderState(order);
  return (
    <View className="self-start rounded-full px-2 py-1" style={{ backgroundColor: s.bg }}>
      <Text className="font-sans-semibold text-note" style={{ color: s.fg }}>
        {s.label}
      </Text>
    </View>
  );
}

export function OrderRow({ order }: { order: MarketplaceOrder }) {
  const [first, ...rest] = order.items;
  return (
    <PressableScale
      activeScale={0.98}
      onPress={() => {
        tapLight();
        router.push(`/seller-order/${order.id}` as Href);
      }}
      accessibilityRole="button"
      accessibilityLabel={`Order from ${order.buyerName}`}
      className="flex-row items-center gap-4 rounded-3xl bg-tile p-2"
    >
      <View>
        <Image source={{ uri: first?.image }} style={{ width: 88, height: 88, borderRadius: 20 }} contentFit="cover" />
        {rest.length > 0 && (
          <View
            className="absolute h-6 items-center justify-center rounded-full bg-stage px-2"
            style={{ right: -8, top: -4 }}
          >
            <Text className="font-sans-bold text-note text-white">+{rest.length}</Text>
          </View>
        )}
      </View>
      <View className="mr-2 flex-1">
        <Text numberOfLines={1} className="font-sans-semibold text-row text-ink">
          {first?.name}
        </Text>
        <Text numberOfLines={1} className="mt-1 text-body text-ink-2">
          {order.buyerName} · {orderDate(order)}
        </Text>
        <View className="mt-1 flex-row items-center justify-between">
          <Text className="font-sans-bold text-row text-primary">{naira(orderValue(order))}</Text>
          <OrderPill order={order} />
        </View>
      </View>
    </PressableScale>
  );
}

/** On every seller tab until there is a store. */
export function OpenStore() {
  return (
    <EmptyScene
      icon="storefront-outline"
      title="Open your store"
      body="Add your logo, say what you sell and where you deliver. It takes a few minutes."
      action="Open my store"
      onAction={() => router.push("/store-setup" as Href)}
      second="Look around the marketplace"
      onSecond={() => router.push("/marketplace" as Href)}
    />
  );
}

/** Stands in for a seller page that is loading, or could not. */
export function Waiting({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  const { status, user } = useAuth();
  // The tabs know where everyone else belongs.
  if (status === "guest" || (user && user.role !== "VENDOR")) {
    return <Redirect href={"/(seller-tabs)" as Href} />;
  }
  if (!failed) {
    return (
      <View className="items-center py-16">
        <BouncyLoader color={PRIMARY} />
      </View>
    );
  }
  return (
    <EmptyScene
      icon="cloud-offline-outline"
      title="We couldn’t load this"
      body="Check your internet and try again."
      action="Try again"
      onAction={onRetry}
    />
  );
}

/** Nothing saved to pay out to, so the money has nowhere to go. */
export function BankNudge() {
  return (
    <LinkRow
      icon="card-outline"
      title="Add your payout bank"
      detail="So we can pay you when you sell"
      href="/payout-bank"
      loud
    />
  );
}

export function LinkRow({
  icon,
  title,
  detail,
  href,
  onPress,
  loud = false,
}: {
  icon: Icon;
  title: string;
  detail?: string;
  href?: string;
  onPress?: () => void;
  loud?: boolean;
}) {
  return (
    <Pressable
      onPress={() => {
        tapLight();
        if (onPress) onPress();
        else router.push(href as Href);
      }}
      accessibilityRole="button"
      className={`flex-row items-center gap-4 rounded-3xl p-4 active:opacity-80 ${loud ? "bg-accent-soft" : "bg-tile"}`}
    >
      <View
        className="h-10 w-10 items-center justify-center rounded-full"
        style={{ backgroundColor: loud ? "#b9842c" : "#ffffff" }}
      >
        <Ionicons name={icon} size={18} color={loud ? "#ffffff" : PRIMARY} />
      </View>
      <View className="flex-1">
        <Text className="font-sans-semibold text-row text-ink">{title}</Text>
        {detail ? <Text className="mt-1 text-body text-ink-2">{detail}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={16} color="#6b726b" />
    </Pressable>
  );
}

/** The two buttons under a "done" page: the next thing, and the way out. */
export function DoneButtons({
  main,
  onMain,
  other,
  onOther,
}: {
  main: string;
  onMain: () => void;
  other?: string;
  onOther?: () => void;
}) {
  return (
    <View style={{ marginTop: 32 }}>
      <PressableScale onPress={onMain} accessibilityRole="button">
        <View style={{ height: 56, borderRadius: 28, backgroundColor: LIME, alignItems: "center", justifyContent: "center" }}>
          <Text className="font-sans-bold text-row" style={{ color: "#12301c" }}>
            {main}
          </Text>
        </View>
      </PressableScale>
      {other ? (
        <Pressable onPress={onOther} accessibilityRole="button" className="mt-2 h-12 items-center justify-center active:opacity-60">
          <Text className="font-sans-bold text-row text-white">{other}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
