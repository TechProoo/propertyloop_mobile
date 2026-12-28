import { useEffect, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Alert } from "@/lib/dialog";
import { Stack, router, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import paymentsService, { type Bank } from "@/api/services/payments";
import OnboardingCta from "@/components/onboarding/OnboardingCta";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { Glass } from "@/components/ui/Glass";

const PRIMARY = "#1f6f43";
const INK_2 = "#4d524f";
const INK_3 = "#6b726b";

export default function VendorPayoutSetupScreen() {
  const insets = useSafeAreaInsets();
  const [banks, setBanks] = useState<Bank[]>([]);
  const [query, setQuery] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankCode, setBankCode] = useState("");
  const [acct, setAcct] = useState("");
  const [holder, setHolder] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    paymentsService.listBanks().then(setBanks).catch(() => {});
  }, []);

  const acctValid = /^[0-9]{10}$/.test(acct);
  const canContinue = !!bankCode && acctValid && holder.trim().length > 2;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? banks.filter((b) => b.name.toLowerCase().includes(q)) : banks;
    // Paystack's bank list can list the same code twice (e.g. separate channel
    // entries) — dedupe so list keys stay unique.
    const seen = new Set<string>();
    const deduped = list.filter((b) => {
      if (seen.has(b.code)) return false;
      seen.add(b.code);
      return true;
    });
    return deduped.slice(0, 40);
  }, [banks, query]);

  const onFinish = async () => {
    if (!canContinue || submitting) return;
    setSubmitting(true);
    try {
      await paymentsService.saveBankAccount({
        accountName: holder.trim(),
        accountNumber: acct,
        bankCode,
        bankName,
      });
      router.replace("/vendor-submitted" as Href);
    } catch (e: any) {
      Alert.alert("Couldn't save", e?.response?.data?.message ?? "Check the details and try again.");
      setSubmitting(false);
    }
  };

  return (
    <View className="flex-1 bg-cream">
      <Stack.Screen options={{ headerShown: false }} />
      <Stage
        title="Payout account"
        step={[4, 4]}
        big="Where should we *pay you*?"
        body="Escrow releases land here, usually within 24 hours of a confirmed job."
      >
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <StageScroll contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 136 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Label className="mt-8">Bank</Label>
            <View className="bg-tile rounded-2xl px-4 py-4 flex-row items-center gap-2 mt-2">
              <Ionicons name="search" size={16} color={INK_3} />
              <TextInput value={query} onChangeText={setQuery} placeholder="Search banks" placeholderTextColor={INK_3} className="flex-1 text-field text-ink" style={{ paddingVertical: 0 }} />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 8 }}>
              {filtered.map((b) => {
                const on = bankCode === b.code;
                return (
                  <Pressable
                    key={b.code}
                    onPress={() => { setBankName(b.name); setBankCode(b.code); }}
                    className="rounded-full"
                    style={{ paddingHorizontal: 16, paddingVertical: 8, backgroundColor: on ? "#0b1d13" : "#f1f4ee" }}
                  >
                    <Text className="text-body font-sans-semibold" style={{ color: on ? "#ffffff" : INK_2 }}>{b.name}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Label className="mt-8">Account number</Label>
            <TextInput
              value={acct}
              onChangeText={(t) => setAcct(t.replace(/[^0-9]/g, "").slice(0, 10))}
              keyboardType="number-pad"
              placeholder="10 digits"
              placeholderTextColor={INK_3}
              className="bg-tile rounded-2xl px-4 py-4 text-ink text-field font-sans-bold mt-2"
              style={{ letterSpacing: 2 }}
            />

            <Label className="mt-8">Account name</Label>
            <TextInput
              value={holder}
              onChangeText={setHolder}
              placeholder="As shown by your bank"
              placeholderTextColor={INK_3}
              autoCapitalize="words"
              className="bg-tile rounded-2xl px-4 py-4 text-ink text-field mt-2"
            />

            <View className="flex-row items-center justify-center gap-2 mt-6">
              <Ionicons name="shield-checkmark-outline" size={12} color={INK_3} />
              <Text className="text-note text-ink-3">
                Bank details secured by <Text className="font-sans-bold text-ink-2">Paystack</Text>
              </Text>
            </View>
          </StageScroll>

          <View className="absolute left-0 right-0 bottom-0" style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: Math.max(insets.bottom, 24) + 8 }}>
            <Glass bar />
            <OnboardingCta
              label={submitting ? "Submitting…" : "Finish & submit for review"}
              ready={canContinue && !submitting}
              onPress={onFinish}
              getMissing={() =>
                [
                  !bankCode && "your bank",
                  !acctValid && "a 10-digit account number",
                  holder.trim().length <= 2 && "the account name",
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
