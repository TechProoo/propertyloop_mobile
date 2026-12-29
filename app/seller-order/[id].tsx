// One order, as the seller needs it: what to pack, where it goes, who to call.
import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Appear, PressableScale, stagger } from "@/components/anim";
import { LIME, STAGE } from "@/components/deck/theme";
import { SubmitButton } from "@/components/form/SubmitButton";
import { OrderPill, Waiting, orderDate, orderState, orderValue, partRefund } from "@/components/seller/parts";
import { Stage, StageScroll, goBack } from "@/components/stage/Stage";
import { EmptyScene } from "@/components/ui/EmptyScene";
import marketplaceService from "@/api/services/marketplace";
import { useSeller } from "@/hooks/useSeller";
import { Alert } from "@/lib/dialog";
import { errText } from "@/lib/errText";
import { tapLight, tapSuccess } from "@/lib/haptics";
import { naira } from "@/lib/money";

const open = (url: string) => void Linking.openURL(url).catch(() => {});

export default function SellerOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { seller, failed, reload } = useSeller();
  const order = seller?.orders.find((o) => o.id === id);
  const [busy, setBusy] = useState(false);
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
              body="It isn’t in your store’s orders."
              action="See my orders"
              onAction={() => router.replace("/(seller-tabs)/orders" as Href)}
            />
          )}
        </View>
      </Stage>
    );
  }

  const state = orderState(order);
  const markDelivered = () =>
    Alert.alert("Has it arrived?", `We will tell ${order.buyerName} it was delivered. This can’t be undone.`, [
      { text: "Not yet", style: "cancel" },
      {
        text: "Yes, delivered",
        onPress: async () => {
          setBusy(true);
          try {
            await marketplaceService.markDelivered(order.id);
            await reload();
            tapSuccess();
          } catch (e) {
            Alert.alert("That didn’t save", errText(e));
            void reload();
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  const place = [order.address, order.city, order.state].filter(Boolean).join(", ");
  return (
    <Stage
      title="Order"
      big={`For *${order.buyerName.trim().split(/\s+/)[0]}*`}
      body={`Order ${order.orderNumber}\nPaid ${orderDate(order)}`}
      extra={<OrderPill order={order} />}
      onBack={back}
      bottom
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StageScroll contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
        <View style={{ gap: 32 }}>
          {state.stage === "stopped" && (
            <View className="flex-row gap-4 rounded-3xl p-4" style={{ backgroundColor: state.bg }}>
              <Ionicons name="hand-left" size={20} color={state.fg} />
              <View className="flex-1">
                <Text className="font-sans-bold text-row" style={{ color: state.fg }}>
                  {partRefund(order) ? "Check before you send" : order.delivered ? "Already delivered" : "Don’t send this"}
                </Text>
                <Text className="mt-1 text-body" style={{ color: state.fg }}>
                  {partRefund(order)
                    ? `${naira(order.refundedNaira!)} went back to the buyer. Ask our team what is still to be delivered.`
                    : order.status === "REFUNDED"
                    ? "The buyer has been given their money back."
                    : "The buyer reported a problem. Our team is looking into it and will tell you what happens next."}
                </Text>
              </View>
            </View>
          )}
          <Appear delay={stagger(0, 100)}>
            <Title>{state.stage === "todo" ? "What to pack" : "What they bought"}</Title>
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
              {order.yourShareNaira !== undefined && order.status !== "REFUNDED" && (
                <View className="flex-row items-start justify-between gap-4">
                  <View className="flex-1">
                    <Text className="font-sans-semibold text-row text-ink-2">Your share</Text>
                    <Text className="mt-1 text-body text-ink-3">
                      {order.yourDeliveryNaira
                        ? `After commission, with ${naira(order.yourDeliveryNaira)} for delivery`
                        : "After commission"}
                    </Text>
                  </View>
                  <Text className="font-sans-bold text-ask text-primary">{naira(order.yourShareNaira)}</Text>
                </View>
              )}
            </View>
          </Appear>

          <Appear delay={stagger(1, 100)}>
            <Title>{state.stage === "todo" ? "Where it goes" : "The buyer"}</Title>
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
          {state.stage === "todo" && (
            <SubmitButton label="Mark as delivered" busyLabel="Telling the buyer" ready busy={busy} onPress={markDelivered} />
          )}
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
