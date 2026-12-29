import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import { Stack, router, type Href } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { PressableScale } from "@/components/anim";
import {
  cart,
  useCart,
  useCartSubtotal,
  type CartLine,
} from "@/lib/storeCart";
import { tapLight } from "@/lib/haptics";
import { Alert } from "@/lib/dialog";
import { naira } from "@/lib/money";
import { errText } from "@/lib/errText";
import { useCartQuote } from "@/lib/useCartQuote";
import { Note, Problem } from "@/components/form/Controls";
import { LiveArea } from "@/components/form/LiveArea";
import { LiveField } from "@/components/form/LiveField";
import { useAuth } from "@/context/auth";
import marketplaceService from "@/api/services/marketplace";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { EmptyScene } from "@/components/ui/EmptyScene";

const EMAIL_RULE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export default function CartScreen() {
  // A few things from the shop, to dress an empty cart.
  const [shelf, setShelf] = useState<string[]>([]);
  useEffect(() => {
    let on = true;
    marketplaceService
      .listProducts({ limit: 12 })
      .then((r) => on && setShelf(r.items.map((p) => p.image ?? "").filter(Boolean)))
      .catch(() => {});
    return () => {
      on = false;
    };
  }, []);
  const lines = useCart();
  const subtotal = useCartSubtotal();
  const { user } = useAuth();

  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateField, setStateField] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [codeInput, setCodeInput] = useState("");
  const [code, setCode] = useState("");
  const { quote, error, retry } = useCartQuote(code);
  const codeWorks = !!code && !!quote?.discountNaira;
  const codeFails = !!code && !!quote && !quote.discountNaira;
  const applied = !!code && codeInput.trim() === code;
  const amount = (n?: number) => (n === undefined ? (error ? "–" : "…") : naira(n));

  function validate(): string | null {
    if (lines.length === 0) return "Your cart is empty.";
    if (!name.trim()) return "Please enter your name.";
    if (!EMAIL_RULE.test(email.trim()))
      return "Please enter a valid email.";
    if (!phone.trim()) return "Please enter a phone number.";
    if (!address.trim()) return "Please enter a delivery address.";
    if (!city.trim()) return "Please enter a city.";
    if (!stateField.trim()) return "Please enter a state.";
    return null;
  }

  async function checkout() {
    if (!quote) return;
    const err = validate();
    if (err) {
      Alert.alert("Almost there", err);
      return;
    }
    setSubmitting(true);
    try {
      const returnUrl = Linking.createURL("payment-callback");
      const { reference, paymentUrl } = await marketplaceService.createOrder({
        buyerName: name.trim(),
        buyerEmail: email.trim(),
        buyerPhone: phone.trim(),
        address: address.trim(),
        city: city.trim(),
        state: stateField.trim(),
        notes: notes.trim() || undefined,
        discountCode: codeWorks ? code : undefined,
        expectedTotal: quote.total,
        returnUrl,
        items: lines.map((l) => ({
          productId: l.productId,
          quantity: l.quantity,
          options: l.options,
        })),
      });

      // In-app browser that closes when Paystack redirects to returnUrl.
      await WebBrowser.openAuthSessionAsync(paymentUrl, returnUrl);

      // Confirm the charge regardless of how the browser closed.
      const order = await marketplaceService.verifyOrder(reference);
      if (order.status === "PAID" || order.status === "FULFILLED") {
        cart.clear();
        router.replace(`/marketplace/order/${reference}` as Href);
      } else {
        // Not paid — still take them to the order page, which polls/verifies
        // and shows the pending state.
        router.replace(`/marketplace/order/${reference}` as Href);
      }
    } catch (e: any) {
      Alert.alert("Checkout failed", errText(e));
      // A price or delivery fee may have changed, so show the new total.
      retry();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View className="flex-1 bg-cream">
      <Stack.Screen options={{ headerShown: false }} />
      <Stage
        title="Your cart"
        right={lines.length > 0 && (
            <Pressable
              onPress={() => {
                tapLight();
                Alert.alert("Clear cart?", "Remove everything from your cart?", [
                  { text: "Cancel", style: "cancel" },
                  { text: "Clear", style: "destructive", onPress: () => cart.clear() },
                ]);
              }}
              hitSlop={10}
            >
              <Text className="text-white/70 text-body font-sans-medium">Clear</Text>
            </Pressable>
          )}
      >

        {lines.length === 0 ? (
          <StageScroll contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 24, paddingBottom: 40 }}>
          <EmptyScene
            scene="shop"
            photos={shelf}
            icon="cart"
            title="Your cart is empty"
            body="Furniture, materials and décor from trusted stores, ready when you are."
            action="Browse marketplace"
            onAction={() => router.replace("/marketplace" as Href)}
          />
        </StageScroll>
        ) : (
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={{ flex: 1 }}
          >
            <StageScroll
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 176 }}
              keyboardShouldPersistTaps="handled"
            >
              {/* Lines */}
              <View className="px-4 gap-4">
                {lines.map((l) => (
                  <CartRow key={l.productId + JSON.stringify(l.options ?? {})} line={l} />
                ))}
              </View>

              {/* Delivery details */}
              <View className="px-4 mt-6">
                <Text className="text-ink text-ask font-sans-bold mb-4">
                  Delivery details
                </Text>
                <View className="gap-4">
                  <LiveField label="Full name" icon="person-outline" value={name} valid={!!name.trim()} onChangeText={setName} autoCapitalize="words" autoComplete="name" />
                  <LiveField
                    label="Email"
                    icon="mail-outline"
                    value={email}
                    valid={EMAIL_RULE.test(email.trim())}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                  />
                  <LiveField
                    label="Phone"
                    icon="call-outline"
                    value={phone}
                    valid={phone.replace(/\D/g, "").length >= 10}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    autoComplete="tel"
                  />
                  <LiveField label="Address" icon="location-outline" value={address} valid={!!address.trim()} onChangeText={setAddress} placeholder="12 Admiralty Way" autoCapitalize="words" />
                  <LiveField label="City" icon="business-outline" value={city} valid={!!city.trim()} onChangeText={setCity} placeholder="Lekki" autoCapitalize="words" />
                  <LiveField label="State" icon="map-outline" value={stateField} valid={!!stateField.trim()} onChangeText={setStateField} placeholder="Lagos" autoCapitalize="words" />
                  <LiveArea label="Notes (optional)" icon="create-outline" value={notes} onChangeText={setNotes} placeholder="A landmark, or a good time to come" />
                </View>
              </View>

              {/* Discount code */}
              <View className="mx-4 mt-8">
                <Text className="mb-4 text-ask font-sans-bold text-ink">Discount code</Text>
                <View className="flex-row items-center gap-2">
                  <View className="flex-1">
                    <LiveField
                      label="Enter code"
                      icon="pricetag-outline"
                      value={codeInput}
                      valid={applied && codeWorks}
                      onChangeText={(t) => setCodeInput(t.toUpperCase())}
                      autoCapitalize="characters"
                      autoCorrect={false}
                      maxLength={40}
                      returnKeyType="done"
                      onSubmitEditing={() => setCode(codeInput.trim())}
                    />
                  </View>
                  <PressableScale
                    disabled={!codeInput.trim()}
                    onPress={() => {
                      tapLight();
                      if (applied) setCodeInput("");
                      setCode(applied ? "" : codeInput.trim());
                    }}
                    accessibilityRole="button"
                    className="h-12 items-center justify-center rounded-full bg-stage px-6"
                    style={codeInput.trim() ? undefined : { opacity: 0.4 }}
                  >
                    <Text className="font-sans-bold text-body text-white">{applied ? "Remove" : "Apply"}</Text>
                  </PressableScale>
                </View>
                {codeFails ? (
                  <Note bad text="That code does not work for anything in your cart" />
                ) : (
                  <Note text={codeWorks && `You save ${naira(quote!.discountNaira)}`} />
                )}
              </View>

              {/* Summary */}
              <View className="mx-4 mt-8 rounded-2xl bg-tile p-4">
                <SummaryRow label="Subtotal" value={naira(quote?.subtotal ?? subtotal)} />
                {codeWorks && <SummaryRow label={`Discount (${code})`} value={`− ${naira(quote!.discountNaira)}`} />}
                {quote ? (
                  quote.stores.map((s) => (
                    <View key={s.storeSlug}>
                      <SummaryRow
                        label={quote.stores.length > 1 ? `Delivery by ${s.storeName}` : "Delivery"}
                        value={s.deliveryFee ? naira(s.deliveryFee) : "Free"}
                      />
                      {s.deliveryFee && s.freeDeliveryFrom ? (
                        <Text className="text-note font-sans-medium text-primary">
                          Free when you spend {naira(s.freeDeliveryFrom)} at this store
                        </Text>
                      ) : null}
                    </View>
                  ))
                ) : (
                  <SummaryRow label="Delivery" value={amount()} />
                )}
                <SummaryRow label="Service fee" value={amount(quote?.platformFee)} />
                <View className="h-px bg-line my-2" />
                <SummaryRow label="Total" value={amount(quote?.total)} bold />
                <Text className="text-ink-3 text-note mt-2">
                  Each store delivers its own items. If something goes wrong,
                  report it from your order page.
                </Text>
              </View>
              {error ? (
                <View className="mx-4 mt-4">
                  <Problem text={error} />
                  <Pressable onPress={retry} accessibilityRole="button" className="h-12 items-center justify-center">
                    <Text className="font-sans-bold text-body text-primary">Try again</Text>
                  </Pressable>
                </View>
              ) : null}
            </StageScroll>

            {/* Sticky checkout */}
            <SafeAreaView
              edges={["bottom"]}
              className="absolute bottom-0 left-0 right-0 bg-cream border-t border-line"
            >
              <View className="px-4 py-4">
                <PressableScale
                  onPress={checkout}
                  disabled={submitting || !quote}
                  className="rounded-full bg-primary py-4 flex-row items-center justify-center gap-2"
                  style={submitting || !quote ? { opacity: 0.6 } : undefined}
                >
                  <Ionicons name="lock-closed" size={16} color="#ffffff" />
                  <Text className="text-white font-sans-bold text-row">
                    {submitting ? "Starting payment…" : quote ? `Pay ${naira(quote.total)}` : error ? "We need your total first" : "Working out your total…"}
                  </Text>
                </PressableScale>
              </View>
            </SafeAreaView>
          </KeyboardAvoidingView>
        )}
      </Stage>
    </View>
  );
}

function CartRow({ line }: { line: CartLine }) {
  return (
    <View className="flex-row gap-4 rounded-2xl bg-tile p-4">
      <Image
        source={{ uri: line.image }}
        style={{ width: 72, height: 72, borderRadius: 12 }}
        contentFit="cover"
      />
      <View className="flex-1 min-w-0">
        <Text numberOfLines={2} className="text-ink text-body font-sans-semibold">
          {line.name}
        </Text>
        {line.options && Object.keys(line.options).length > 0 && (
          <Text className="text-ink-3 text-note mt-1">
            {Object.entries(line.options)
              .map(([k, v]) => `${k}: ${v}`)
              .join(" · ")}
          </Text>
        )}
        <View className="flex-row items-center justify-between mt-2">
          <Text className="text-primary-ink text-body font-sans-bold">
            {naira(line.priceNaira * line.quantity)}
          </Text>
          <View className="flex-row items-center gap-4 rounded-full bg-cream-2 px-2 py-1">
            <Pressable
              onPress={() =>
                cart.setQuantity(line.productId, line.options, line.quantity - 1)
              }
              hitSlop={8}
            >
              <Ionicons
                name={line.quantity <= 1 ? "trash-outline" : "remove"}
                size={16}
                color="#1a2120"
              />
            </Pressable>
            <Text className="text-ink text-row font-sans-semibold w-5 text-center">
              {line.quantity}
            </Text>
            <Pressable
              onPress={() =>
                cart.setQuantity(line.productId, line.options, line.quantity + 1)
              }
              hitSlop={8}
            >
              <Ionicons name="add" size={16} color="#1a2120" />
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

function SummaryRow({
  label,
  value,
  bold,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <View className="flex-row justify-between gap-4 py-1">
      <Text
        className={`flex-1 text-body ${bold ? "text-ink font-sans-bold" : "text-ink-2"}`}
      >
        {label}
      </Text>
      <Text
        className={`text-body ${
          bold ? "text-ink text-row font-sans-bold" : "text-ink font-sans-medium"
        }`}
      >
        {value}
      </Text>
    </View>
  );
}
