// One order, as the seller needs it: what to pack, where it goes, who to call.
import { Linking, Text, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Appear, PressableScale, stagger } from "@/components/anim";
import { LIME, STAGE } from "@/components/deck/theme";
import { Waiting, orderDate, orderValue } from "@/components/seller/parts";
import { Stage, StageScroll, goBack } from "@/components/stage/Stage";
import { EmptyScene } from "@/components/ui/EmptyScene";
import { useSeller } from "@/hooks/useSeller";
import { tapLight } from "@/lib/haptics";
import { naira } from "@/lib/money";

const open = (url: string) => void Linking.openURL(url).catch(() => {});

export default function SellerOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { seller, failed, reload } = useSeller();
  const order = seller?.orders.find((o) => o.id === id);
  const back = () => goBack("/(seller-tabs)/orders" as Href);

  if (!order) {
    return (
      <Stage title="Order" onBack={back}>
        <Stack.Screen options={{ headerShown: false }} />
        <View className="p-4">
          {!seller ? (
            <Waiting failed={failed} onRetry={reload} />
          ) : (
            <EmptyScene
              icon="receipt-outline"
              title="We can’t show this order"
              body="It may have been refunded, or the buyer has reported a problem with it."
              action="See my orders"
              onAction={() => router.replace("/(seller-tabs)/orders" as Href)}
            />
          )}
        </View>
      </Stage>
    );
  }

  const place = [order.address, order.city, order.state].filter(Boolean).join(", ");
  return (
    <Stage
      title="Order"
      big={`For *${order.buyerName.trim().split(/\s+/)[0]}*`}
      body={`Order ${order.orderNumber}\nPaid ${orderDate(order)}`}
      onBack={back}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StageScroll contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
        <View style={{ gap: 32 }}>
          <Appear delay={stagger(0, 100)}>
            <Title>What to pack</Title>
            <View className="rounded-3xl bg-tile p-4" style={{ gap: 16 }}>
              {order.items.map((it, i) => (
                <View key={it.productId + i} className="flex-row items-center gap-4">
                  <Image source={{ uri: it.image }} style={{ width: 64, height: 64, borderRadius: 16 }} contentFit="cover" />
                  <View className="flex-1">
                    <Text className="font-sans-semibold text-row text-ink">{it.name}</Text>
                    <Text className="mt-1 text-body text-ink-2">
                      {[`${it.quantity} × ${naira(it.unitPrice)}`, ...Object.values(it.options ?? {})].join(" · ")}
                    </Text>
                    {it.recommendedBy ? (
                      <Text className="mt-1 font-sans-medium text-note text-ink-3">Sent by agent {it.recommendedBy}</Text>
                    ) : null}
                  </View>
                </View>
              ))}
              <View className="h-px bg-line" />
              <View className="flex-row items-center justify-between">
                <Text className="font-sans-semibold text-row text-ink-2">Items total</Text>
                <Text className="font-sans-bold text-ask text-ink">{naira(orderValue(order))}</Text>
              </View>
            </View>
          </Appear>

          <Appear delay={stagger(1, 100)}>
            <Title>Where it goes</Title>
            <View className="rounded-3xl bg-tile p-4">
              <Text className="font-sans-semibold text-row text-ink">{order.buyerName}</Text>
              <Text selectable className="mt-1 text-row leading-6 text-ink-2">
                {place}
              </Text>
              <Text selectable className="mt-1 text-row leading-6 text-ink-2">
                {order.buyerPhone}
              </Text>
              {order.notes ? (
                <Text className="mt-4 rounded-2xl bg-white p-4 text-body text-ink">{order.notes}</Text>
              ) : null}
              <View className="mt-4 flex-row gap-2">
                <Action icon="call" label="Call" onPress={() => open(`tel:${order.buyerPhone.replace(/[^\d+]/g, "")}`)} />
                <Action
                  icon="navigate"
                  label="Map"
                  onPress={() => open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`)}
                />
                <Action icon="mail" label="Email" onPress={() => open(`mailto:${order.buyerEmail}`)} />
              </View>
            </View>
          </Appear>
        </View>
      </StageScroll>
    </Stage>
  );
}

function Title({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" className="mb-4 font-serif text-section text-ink">
      {children}
    </Text>
  );
}

function Action({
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
      activeScale={0.94}
      onPress={() => {
        tapLight();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${label} the buyer`}
      style={{
        flex: 1,
        height: 48,
        borderRadius: 24,
        backgroundColor: STAGE,
        flexDirection: "row",
        gap: 8,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={icon} size={16} color={LIME} />
      <Text className="font-sans-semibold text-body text-white">{label}</Text>
    </PressableScale>
  );
}
