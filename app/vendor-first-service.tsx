import { useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Alert } from "@/lib/dialog";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { VENDOR_DURATIONS } from "@/mocks/vendor";
import vendorServicesService from "@/api/services/vendorServices";
import OnboardingCta from "@/components/onboarding/OnboardingCta";
import { Stage, StageScroll } from "@/components/stage/Stage";

const PRIMARY = "#1f6f43";
const PRIMARY_INK = "#134a2d";
const INK_2 = "#4d524f";
const INK_3 = "#6b726b";

const FEE_RATE = 0.1;

export default function VendorFirstServiceScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ mode?: string; id?: string }>();
  // Modes: onboarding (default first-time, advances to payout) | add | edit
  const mode: "onboarding" | "add" | "edit" =
    params.id ? "edit" : params.mode === "add" ? "add" : "onboarding";

  const [name, setName]           = useState("");
  const [included, setIncluded]   = useState("");
  const [priceMode, setPriceMode] = useState<"fixed" | "from">("fixed");
  const [price, setPrice]         = useState("");
  const [duration, setDuration]   = useState(VENDOR_DURATIONS[1]);
  const [submitting, setSubmitting] = useState(false);

  // Editing: load the real service and prefill.
  useEffect(() => {
    if (!params.id) return;
    let on = true;
    vendorServicesService
      .list()
      .then((all) => {
        const s = all.find((x) => x.id === params.id);
        if (!on || !s) return;
        setName(s.name);
        setIncluded(s.description);
        setPriceMode(s.priceMode === "FROM" ? "from" : "fixed");
        setPrice(String(s.priceNaira));
        if (s.duration) setDuration(s.duration);
      })
      .catch(() => {});
    return () => {
      on = false;
    };
  }, [params.id]);

  const priceNum = Number(price) || 0;
  const net = useMemo(() => Math.round(priceNum * (1 - FEE_RATE)), [priceNum]);
  const canContinue = name.trim().length > 2 && included.trim().length > 10 && priceNum > 0;

  const onContinue = async () => {
    if (!canContinue || submitting) {
      if (!canContinue) {
        Alert.alert("Almost there", "Service name, what's included, and a price are required.");
      }
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        description: included.trim(),
        priceNaira: priceNum,
        priceMode: (priceMode === "from" ? "FROM" : "FIXED") as "FROM" | "FIXED",
        duration,
      };
      if (params.id) {
        await vendorServicesService.update(params.id, payload);
      } else {
        await vendorServicesService.create(payload);
      }
      if (mode === "onboarding") {
        router.push("/vendor-payout-setup" as Href);
      } else {
        Alert.alert(
          mode === "edit" ? "Changes saved" : "Service added",
          mode === "edit" ? `"${name.trim()}" updated.` : `"${name.trim()}" is now in your menu.`,
          [{ text: "OK", onPress: () => router.back() }],
        );
      }
    } catch (e: any) {
      const msg = e?.response?.data?.message ?? "Couldn't save. Please try again.";
      Alert.alert("Save failed", Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    mode === "edit" ? "Edit service" : mode === "add" ? "Add service" : "Add a service";
  const ctaLabel =
    mode === "edit" ? "Save changes" : mode === "add" ? "Save service" : "Save service & continue";

  return (
    <View className="flex-1 bg-cream">
      <Stack.Screen options={{ headerShown: false }} />
      <Stage
        title="Your service"
        big={mode === "edit" ? "Edit *service*" : mode === "add" ? "New *service*" : "Your first *service*"}
        step={mode === "onboarding" ? [3, 4] : undefined}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <StageScroll
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 130 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text className="text-[13px] text-ink-2 mt-1.5 leading-5">
              {mode === "onboarding"
                ? "List one thing you offer. You can build out the full menu after you're live."
                : "Customers see this on your menu and can book it directly."}
            </Text>

            <Label className="mt-8">Service name</Label>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Standard home clean"
              placeholderTextColor={INK_3}
              autoCapitalize="words"
              className="bg-tile rounded-2xl px-4 py-3.5 text-ink text-[15px] mt-1.5"
            />

            <Label className="mt-4">What's included</Label>
            <TextInput
              value={included}
              onChangeText={setIncluded}
              multiline
              textAlignVertical="top"
              placeholder="What does the customer get for this price?"
              placeholderTextColor={INK_3}
              className="bg-tile rounded-2xl px-4 py-3 text-ink-2 text-[14px] mt-1.5"
              style={{ minHeight: 90, fontFamily: "PlayfairDisplay_400Regular_Italic" }}
            />

            {/* Pricing */}
            <Label className="mt-8">Pricing</Label>
            <View className="flex-row gap-2 mt-2">
              {(["fixed", "from"] as const).map((m) => {
                const on = priceMode === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setPriceMode(m)}
                    className="flex-1 rounded-xl items-center py-2.5"
                    style={{
                      backgroundColor: on ? "#0b1d13" : "#eceee9",
                      borderWidth: 0,
                    }}
                  >
                    <Text className="text-[13px] font-sans-bold" style={{ color: on ? "#ffffff" : INK_2 }}>
                      {m === "fixed" ? "Fixed price" : "From (varies)"}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View
              className="mt-2.5 bg-tile rounded-2xl px-4 py-3.5 flex-row items-center gap-1.5"
            >
              <Text className="text-[18px] font-sans-medium text-ink-3">₦</Text>
              <TextInput
                value={price}
                onChangeText={(t) => setPrice(t.replace(/[^0-9]/g, ""))}
                keyboardType="number-pad"
                placeholder="0"
                placeholderTextColor={INK_3}
                className="flex-1 font-sans-bold text-ink"
                style={{ flex: 1, minWidth: 0, fontSize: 26, padding: 0, letterSpacing: -0.4 }}
              />
              <Text className="text-[11px] font-sans-medium text-ink-3">
                You keep ₦{net.toLocaleString()} after 10% fee
              </Text>
            </View>

            {/* Duration */}
            <Label className="mt-8">Typical duration</Label>
            <View className="flex-row gap-2 mt-2">
              {VENDOR_DURATIONS.map((d) => {
                const on = duration === d;
                return (
                  <Pressable
                    key={d}
                    onPress={() => setDuration(d)}
                    className="flex-1 rounded-full items-center"
                    style={{
                      paddingVertical: 11,
                      backgroundColor: on ? PRIMARY : "#f1f4ee",
                    }}
                  >
                    <Text className="text-[12px] font-sans-semibold" style={{ color: on ? "#ffffff" : INK_2 }}>
                      {d}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Fee explainer */}
            <View
              className="mt-5 rounded-2xl px-3.5 py-3 flex-row gap-2.5 items-start"
              style={{ backgroundColor: "#e3efe7" }}
            >
              <Ionicons name="shield-checkmark" size={16} color={PRIMARY_INK} style={{ marginTop: 1 }} />
              <View className="flex-1">
                <Text className="text-[13px] font-sans-semibold" style={{ color: PRIMARY_INK }}>
                  How you get paid
                </Text>
                <Text className="text-[12px] mt-1 leading-4" style={{ color: PRIMARY_INK, opacity: 0.78 }}>
                  Customers pay your listed price into escrow. After they confirm the job's done,
                  PropertyLoop releases your share (minus a 10% platform fee) to your bank.
                </Text>
              </View>
            </View>
          </StageScroll>

          <View
            className="absolute left-0 right-0 bottom-0 bg-cream border-line"
            style={{ borderTopWidth: 0.5, paddingHorizontal: 16, paddingTop: 14, paddingBottom: Math.max(insets.bottom, 20) + 10 }}
          >
            <OnboardingCta
              label={submitting ? "Saving…" : ctaLabel}
              ready={canContinue && !submitting}
              onPress={onContinue}
              getMissing={() =>
                [
                  name.trim().length <= 2 && "a service name",
                  included.trim().length <= 10 &&
                    "a short description of what's included",
                  priceNum <= 0 && "a price",
                ].filter(Boolean) as string[]
              }
            />
          </View>
        </KeyboardAvoidingView>
      </Stage>
    </View>
  );
}

function Label({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <Text className={`text-ask font-sans-bold text-ink ${className ??""}`}>
      {children}
    </Text>
  );
}
