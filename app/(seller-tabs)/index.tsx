import { useCallback, useState } from "react";
import { Pressable, RefreshControl, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, type Href } from "expo-router";
import notificationsService from "@/api/services/notifications";
import { Appear, CountUp, PressableScale, Reveal, stagger } from "@/components/anim";
import { NotificationBell } from "@/components/brand/NotificationBell";
import { PLAvatar } from "@/components/brand/PLAvatar";
import { LIME, STAGE, STAGE_SOFT, STAGE_TEXT_2 } from "@/components/deck/theme";
import { BankNudge, LinkRow, OpenStore, OrderRow, StorePreview, Waiting } from "@/components/seller/parts";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { useAuth } from "@/context/auth";
import { useSeller } from "@/hooks/useSeller";
import { tapLight } from "@/lib/haptics";
import { naira } from "@/lib/money";
import { shareStore } from "@/lib/seller";

export default function SellerHome() {
  const { user } = useAuth();
  const { seller, failed, reload } = useSeller();
  const [unread, setUnread] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let on = true;
      notificationsService
        .unreadCount()
        .then((r) => on && setUnread(r.unread))
        .catch(() => {});
      return () => {
        on = false;
      };
    }, []),
  );

  const store = seller?.store;
  const first = user?.name?.trim().split(/\s+/)[0] || "there";

  return (
    <Stage
      title={store?.name ?? "Your store"}
      big={`Hello, *${first}*`}
      noBack
      right={
        <View className="flex-row items-center gap-2">
          <NotificationBell
            count={unread}
            size={40}
            onPress={() => router.push("/notifications" as Href)}
            badgeBorderColor={STAGE}
          />
          <Pressable
            onPress={() => {
              tapLight();
              router.push("/settings" as Href);
            }}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel="Your account and settings"
          >
            <PLAvatar initials={first[0].toUpperCase()} uri={user?.avatarUrl} size={40} />
          </Pressable>
        </View>
      }
      extra={
        store && seller ? (
          <PressableScale
            activeScale={0.98}
            onPress={() => {
              tapLight();
              router.push("/(seller-tabs)/earnings" as Href);
            }}
            accessibilityRole="button"
            accessibilityLabel={`You have earned ${naira(seller.earnings.netNaira)}. See earnings`}
            className="flex-row items-center rounded-3xl p-4"
            style={{ backgroundColor: STAGE_SOFT }}
          >
            <View className="flex-1">
              <Text className="font-sans-medium text-body" style={{ color: STAGE_TEXT_2 }}>
                You’ve earned
              </Text>
              <CountUp
                value={seller.earnings.netNaira}
                format={naira}
                className="mt-1 font-sans-bold text-title text-white"
              />
              <Text className="mt-1 font-sans-medium text-body" style={{ color: STAGE_TEXT_2 }}>
                {seller.earnings.orders === 1 ? "1 order" : `${seller.earnings.orders} orders`} so far
              </Text>
            </View>
            <Ionicons name="arrow-forward" size={20} color={LIME} />
          </PressableScale>
        ) : null
      }
    >
      <StageScroll
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await reload();
              setRefreshing(false);
            }}
            tintColor={LIME}
            colors={["#1f6f43"]}
          />
        }
      >
        {!seller ? (
          <Waiting failed={failed} onRetry={reload} />
        ) : !store ? (
          <OpenStore />
        ) : (
          <View style={{ gap: 32, paddingTop: 8 }}>
            <Appear delay={stagger(0, 100)}>
              <StorePreview draft={store}>
                <View className="flex-row gap-2 p-2">
                  <Small icon="create-outline" label="Edit" onPress={() => router.push("/store-setup" as Href)} />
                  <Small
                    icon="eye-outline"
                    label="View"
                    onPress={() => router.push(`/marketplace/store/${store.slug}` as Href)}
                  />
                  <Small icon="share-outline" label="Share" onPress={() => shareStore(store)} />
                </View>
              </StorePreview>
            </Appear>

            {(seller.bank === null || seller.products.length === 0) && (
              <Appear delay={stagger(1, 100)}>
                <Text accessibilityRole="header" className="mb-4 font-serif text-section text-ink">
                  Next for you
                </Text>
                <View style={{ gap: 8 }}>
                  {seller.products.length === 0 && (
                    <LinkRow
                      loud
                      icon="cube-outline"
                      title="Add your first product"
                      detail="Your store has nothing to buy yet"
                      href="/product-form"
                    />
                  )}
                  {seller.bank === null && <BankNudge />}
                </View>
              </Appear>
            )}

            <Appear delay={stagger(2, 100)}>
              <View className="mb-4 flex-row items-center justify-between">
                <Text accessibilityRole="header" className="font-serif text-section text-ink">
                  Latest orders
                </Text>
                {seller.orders.length > 3 && (
                  <Pressable hitSlop={12} onPress={() => router.push("/(seller-tabs)/orders" as Href)} accessibilityRole="button">
                    <Text className="font-sans-bold text-body text-primary">See all</Text>
                  </Pressable>
                )}
              </View>
              {seller.orders.length === 0 ? (
                <Text className="text-body text-ink-2">
                  Nothing yet. Share your store so people can find it, and orders will show here.
                </Text>
              ) : (
                <View style={{ gap: 8 }}>
                  {seller.orders.slice(0, 3).map((o) => (
                    <Reveal key={o.id}>
                      <OrderRow order={o} />
                    </Reveal>
                  ))}
                </View>
              )}
            </Appear>

            <View>
              <Text accessibilityRole="header" className="mb-4 font-serif text-section text-ink">
                Look around
              </Text>
              <View style={{ gap: 8 }}>
                <LinkRow icon="bag-handle-outline" title="The marketplace" detail="See what other stores sell" href="/marketplace" />
                <LinkRow icon="home-outline" title="Homes" detail="Buy, rent or book a stay" href="/(tabs)" />
              </View>
            </View>
          </View>
        )}
      </StageScroll>
    </Stage>
  );
}

function Small({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <PressableScale
      style={{ flex: 1 }}
      activeScale={0.94}
      onPress={() => {
        tapLight();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${label} my store`}
      className="h-12 flex-row items-center justify-center gap-2 rounded-full bg-tile"
    >
      <Ionicons name={icon} size={16} color="#1f6f43" />
      <Text className="font-sans-semibold text-body text-ink">{label}</Text>
    </PressableScale>
  );
}
