import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { PressableScale } from "@/components/anim";
import { tapLight } from "@/lib/haptics";
import { Alert } from "@/lib/dialog";
import { naira } from "@/lib/money";
import { RateItem } from "@/components/marketplace/RateItem";
import marketplaceService, {
  type MarketplaceOrder,
} from "@/api/services/marketplace";
import { Stage, StageScroll, goBack } from "@/components/stage/Stage";

const PRIMARY = "#1f6f43";

const DISPUTE_REASONS = [
  "Item not delivered",
  "Item damaged or faulty",
  "Wrong item received",
  "Item not as described",
  "Other",
];

export default function OrderConfirmationScreen() {
  // From a notification only the order number is known (/order/number?number=…).
  const { reference, number } = useLocalSearchParams<{ reference: string; number?: string }>();
  const [order, setOrder] = useState<MarketplaceOrder | null>(null);
  const [phase, setPhase] = useState<"loading" | "ok" | "error">("loading");
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputed, setDisputed] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!reference) {
      setPhase("error");
      return;
    }
    (number ? marketplaceService.myOrder(number) : marketplaceService.verifyOrder(reference))
      .then((o) => {
        if (!alive) return;
        setOrder(o);
        setPhase("ok");
      })
      .catch(() => alive && setPhase("error"));
    return () => {
      alive = false;
    };
  }, [reference, number]);

  if (phase === "loading") {
    return (
      <View className="flex-1 bg-cream items-center justify-center">
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator color={PRIMARY} />
        <Text className="text-ink-2 text-body mt-4">Confirming your order…</Text>
      </View>
    );
  }

  if (phase === "error" || !order) {
    return (
      <View className="flex-1 bg-cream items-center justify-center px-8">
        <Stack.Screen options={{ headerShown: false }} />
        <Ionicons name="alert-circle-outline" size={34} color="#c0392b" />
        <Text className="text-ink text-center mt-4 font-sans-bold">
          We couldn’t load this order
        </Text>
        <PressableScale
          onPress={() => router.replace("/marketplace" as Href)}
          className="mt-6 rounded-full bg-primary px-6 py-4"
        >
          <Text className="text-white font-sans-bold">Back to marketplace</Text>
        </PressableScale>
      </View>
    );
  }

  const delivered = order.items.every((it) => it.deliveredAt);
  const head = headFor(order, delivered);
  const canDispute =
    (order.status === "PAID" || order.status === "FULFILLED") && !disputed;

  return (
    <View className="flex-1 bg-cream">
      <Stack.Screen options={{ headerShown: false }} />
      <Stage
        title="Your order"
        big={head.big}
        body={`${head.body}\nOrder ${order.orderNumber}`}
        onBack={() => goBack("/marketplace")}
      >
        <StageScroll contentContainerStyle={{ paddingBottom: 40 }}>
          {/* Items */}
          <View className="px-4 mt-2">
            <Text className="text-ink text-row font-sans-semibold mb-2">
              {order.items.length} item{order.items.length === 1 ? "" : "s"}
            </Text>
            <View className="rounded-2xl bg-tile overflow-hidden">
              {order.items.map((it, i) => (
                <View
                  key={it.productId + i}
                  className={`p-4 ${i > 0 ? "border-t border-line" : ""}`}
                >
                  <View className="flex-row gap-4">
                  <Image
                    source={{ uri: it.image }}
                    style={{ width: 56, height: 56, borderRadius: 10 }}
                    contentFit="cover"
                  />
                  <View className="flex-1 min-w-0">
                    <Text numberOfLines={2} className="text-ink text-body font-sans-semibold">
                      {it.name}
                    </Text>
                    <Text className="text-ink-3 text-note mt-1">
                      {it.storeName} · Qty {it.quantity}
                    </Text>
                    {it.deliveredAt ? (
                      <Text className="mt-1 font-sans-semibold text-note text-primary">Delivered</Text>
                    ) : null}
                  </View>
                  <Text className="text-ink text-body font-sans-semibold">
                    {naira(it.lineTotal)}
                  </Text>
                  </View>
                  {it.deliveredAt ? (
                    <RateItem
                      orderNumber={order.orderNumber}
                      productId={it.productId}
                      name={it.name}
                      given={it.yourRating}
                    />
                  ) : null}
                </View>
              ))}
            </View>
          </View>

          {/* Totals */}
          <View className="mx-4 mt-4 rounded-2xl bg-tile p-4">
            <Row label="Subtotal" value={naira(order.subtotal)} />
            {order.discountNaira ? (
              <Row label={`Discount (${order.discountCode})`} value={`− ${naira(order.discountNaira)}`} />
            ) : null}
            <Row
              label="Delivery"
              value={order.deliveryFee === 0 ? "Free" : naira(order.deliveryFee)}
            />
            <Row label="Service fee" value={naira(order.platformFee)} />
            <View className="h-px bg-line my-2" />
            <Row label={head.paid ? "Total paid" : "Total"} value={naira(order.total)} bold />
            {order.refundedNaira ? <Row label="Refunded" value={naira(order.refundedNaira)} bold /> : null}
          </View>

          {/* Delivery address */}
          <View className="mx-4 mt-4 rounded-2xl bg-tile p-4">
            <View className="flex-row items-center gap-2 mb-2">
              <Ionicons name="location-outline" size={15} color={PRIMARY} />
              <Text className="text-ink text-body font-sans-semibold">Deliver to</Text>
            </View>
            <Text className="text-ink-2 text-body">
              {order.buyerName}
              {"\n"}
              {order.address}, {order.city}, {order.state}
              {"\n"}
              {order.buyerPhone}
            </Text>
          </View>

          {/* Dispute */}
          <View className="px-4 mt-6 items-center">
            {disputed || order.status === "DISPUTED" ? (
              <View className="flex-row items-center gap-2">
                <Ionicons name="alert-circle" size={15} color="#b9842c" />
                <Text className="text-body font-sans-medium text-accent">
                  Our team is reviewing your report.
                </Text>
              </View>
            ) : order.status === "REFUNDED" ? (
              <Text className="text-note text-ink-3">
                This order has been refunded.
              </Text>
            ) : canDispute ? (
              <Pressable
                onPress={() => {
                  tapLight();
                  setDisputeOpen(true);
                }}
                className="flex-row items-center gap-2"
              >
                <Ionicons name="alert-circle-outline" size={15} color="#6b726b" />
                <Text className="text-body font-sans-semibold text-ink-2 underline">
                  Something wrong? Report a problem
                </Text>
              </Pressable>
            ) : null}
          </View>

          {/* Actions */}
          <View className="px-4 mt-6 gap-2">
            <PressableScale
              onPress={() => router.replace("/marketplace" as Href)}
              className="rounded-full bg-primary py-4 items-center"
            >
              <Text className="text-white font-sans-bold text-row">
                Continue shopping
              </Text>
            </PressableScale>
            <Pressable
              onPress={() => router.replace("/(tabs)" as Href)}
              className="py-4 items-center"
            >
              <Text className="text-ink-2 font-sans-semibold text-body">
                Back to home
              </Text>
            </Pressable>
          </View>
        </StageScroll>
      </Stage>

      <DisputeModal
        visible={disputeOpen}
        orderNumber={order.orderNumber}
        onClose={() => setDisputeOpen(false)}
        onDone={() => {
          setDisputeOpen(false);
          setDisputed(true);
        }}
      />
    </View>
  );
}

function headFor(order: MarketplaceOrder, delivered: boolean): { big: string; body: string; paid: boolean } {
  switch (order.status) {
    case "REFUNDED":
      return { big: "Order *refunded*", body: `${naira(order.refundedNaira ?? order.total)} is on its way back to you.`, paid: true };
    case "DISPUTED":
      return { big: "We’re *looking* into it", body: "Our team is reviewing what you reported.", paid: true };
    case "PAID":
    case "FULFILLED":
      return delivered
        ? { big: "Order *delivered*", body: "Tell other buyers how it was. If something is wrong, report it below.", paid: true }
        : {
            big: "Order *confirmed*",
            body: "Thank you. The store has been notified and will prepare your items for delivery.",
            paid: true,
          };
    case "CANCELLED":
      return { big: "Order *cancelled*", body: "This order was not paid for.", paid: false };
    default:
      return {
        big: "Payment *pending*",
        body: "We haven't confirmed your payment yet. If you were charged, it will update shortly.",
        paid: false,
      };
  }
}

function Row({
  label,
  value,
  bold,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <View className="flex-row justify-between py-1">
      <Text className={`text-body ${bold ? "text-ink font-sans-bold" : "text-ink-2"}`}>
        {label}
      </Text>
      <Text
        className={`${bold ? "text-ink text-row font-sans-bold" : "text-ink text-body font-sans-medium"}`}
      >
        {value}
      </Text>
    </View>
  );
}

function DisputeModal({
  visible,
  orderNumber,
  onClose,
  onDone,
}: {
  visible: boolean;
  orderNumber: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState(DISPUTE_REASONS[0]);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (details.trim().length < 10) {
      Alert.alert("A little more detail", "Please describe the problem so we can look into it.");
      return;
    }
    setBusy(true);
    try {
      await marketplaceService.raiseDispute(orderNumber, {
        reason,
        details: details.trim(),
      });
      onDone();
      setDetails("");
    } catch {
      Alert.alert("Couldn't submit", "Please try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/40">
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View className="bg-cream rounded-t-3xl px-4 pt-6 pb-8">
            <View className="flex-row items-start justify-between">
              <View className="flex-1 pr-4">
                <Text className="font-serif text-ink text-section">
                  Report a problem
                </Text>
                <Text className="text-ink-2 text-body mt-1">
                  Order {orderNumber}. Our team reviews every report and refunds
                  you if it’s warranted.
                </Text>
              </View>
              <Pressable onPress={onClose} hitSlop={10}>
                <Ionicons name="close" size={24} color="#6b726b" />
              </Pressable>
            </View>

            <Text className="text-ask font-sans-bold text-ink mt-6 mb-2">
              What went wrong?
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {DISPUTE_REASONS.map((r) => {
                const active = reason === r;
                return (
                  <Pressable
                    key={r}
                    onPress={() => setReason(r)}
                    className={`rounded-full border px-4 py-2 ${
                      active ? "bg-primary border-primary" : "bg-tile border-transparent"
                    }`}
                  >
                    <Text
                      className={`text-note font-sans-medium ${
                        active ? "text-white" : "text-ink-2"
                      }`}
                    >
                      {r}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text className="text-ask font-sans-bold text-ink mt-6 mb-2">
              Tell us more
            </Text>
            <TextInput
              value={details}
              onChangeText={setDetails}
              multiline
              placeholder="Describe what happened."
              placeholderTextColor="#6b726b"
              className="rounded-xl bg-tile px-4 py-4 text-field text-ink"
              style={{ minHeight: 96, textAlignVertical: "top" }}
            />

            <PressableScale
              onPress={submit}
              disabled={busy}
              className="mt-6 rounded-full bg-primary py-4 items-center"
              style={busy ? { opacity: 0.7 } : undefined}
            >
              <Text className="text-white font-sans-bold text-row">
                {busy ? "Submitting…" : "Submit report"}
              </Text>
            </PressableScale>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
