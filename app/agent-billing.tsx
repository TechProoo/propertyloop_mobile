import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Redirect, router, useFocusEffect, type Href } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { SafeAreaView } from "react-native-safe-area-context";
import agentsService, { type AgentSubscription } from "@/api/services/agents";
import { useAuth } from "@/context/auth";
import { Alert } from "@/lib/dialog";

const RETURN_URL = "propertyloopmobile://agent-billing";

export default function AgentBillingScreen() {
  const { user, status, refreshUser, signOut } = useAuth();
  const [subscription, setSubscription] = useState<AgentSubscription | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const info = await agentsService.getSubscription();
    setSubscription(info);
    return info;
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (user?.role !== "AGENT") return;
      const refresh = () => {
        Promise.all([load(), refreshUser()]).catch(() =>
          setError(
            "We couldn’t load your billing details. Tap Refresh billing to try again.",
          ),
        );
      };
      refresh();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") refresh();
      });
      return () => listener.remove();
    }, [load, refreshUser, user?.role]),
  );

  if (status === "loading") return null;
  if (status === "guest") return <Redirect href={"/welcome" as Href} />;
  if (user?.role !== "AGENT") return <Redirect href={"/(tabs)" as Href} />;

  const active = Date.parse(subscription?.accessUntil ?? "") > Date.now();
  const canCancel =
    subscription?.paystackSubscriptionCode &&
    subscription.status !== "CANCELLED";

  async function checkPayment() {
    setBusy(true);
    setError("");
    try {
      if (subscription?.pendingReference) {
        await agentsService.verifySubscription(subscription.pendingReference);
      }
      await load();
      await refreshUser();
    } catch {
      setError(
        "We couldn’t confirm your subscription yet. Please try again shortly.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function checkout() {
    setBusy(true);
    setError("");
    try {
      const { paymentUrl, reference } = await agentsService.initCheckout();
      const result = paymentUrl
        ? await WebBrowser.openAuthSessionAsync(paymentUrl, RETURN_URL)
        : null;
      const payment = await agentsService.verifySubscription(reference);
      await load();
      await refreshUser();
      if (result?.type === "success" && payment.paymentStatus !== "success") {
        setError(
          "Payment is still being confirmed. Tap Refresh billing in a moment.",
        );
      }
    } catch {
      setError(
        "We couldn’t confirm checkout. Refresh billing before trying again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    setBusy(true);
    setError("");
    try {
      await agentsService.cancelSubscription();
      await Promise.all([load(), refreshUser()]);
    } catch {
      setError("We couldn’t turn off automatic renewal. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function confirmCancel() {
    Alert.alert(
      "Turn off auto-renewal?",
      "You’ll keep access until your paid period ends.",
      [
        { text: "Keep subscription", style: "cancel" },
        { text: "Turn off renewal", onPress: () => void cancel() },
      ],
    );
  }

  async function leave() {
    await signOut();
    router.replace("/welcome" as Href);
  }

  const amount = ((subscription?.amountKobo ?? 5_000_000) / 100).toLocaleString(
    "en-NG",
  );

  return (
    <SafeAreaView className="flex-1 bg-cream">
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          padding: 24,
        }}
      >
        <Text className="font-serif text-[32px] text-ink">
          Agent subscription
        </Text>
        <View className="mt-5 gap-4 rounded-3xl border border-black/10 bg-white p-5">
          <Text className="font-sans-bold text-[25px] text-ink">
            ₦{amount} / month
          </Text>
          <Text className="font-sans text-[15px] leading-6 text-ink-2">
            {active && subscription?.accessUntil
              ? `Agent access is active until ${new Date(subscription.accessUntil).toLocaleDateString("en-NG")}.`
              : "An active subscription is required to use your agent account on the app and website."}
          </Text>
          <Text className="font-sans text-[14px] text-ink-2">
            {subscription?.status === "CANCELLED" && active
              ? "Automatic renewal is off."
              : "The plan renews monthly through Paystack. You can turn off renewal in Billing."}
          </Text>
          {busy && <ActivityIndicator color="#1f6f43" />}
          {(active || subscription) && (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              className="items-center rounded-full bg-[#1f6f43] px-5 py-3.5 disabled:opacity-50"
              onPress={
                active
                  ? () => router.replace("/(agent-tabs)" as Href)
                  : checkout
              }
            >
              <Text className="font-sans-bold text-white">
                {active
                  ? "Go to dashboard"
                  : subscription?.pendingReference
                    ? "Resume checkout"
                    : "Subscribe with Paystack"}
              </Text>
            </Pressable>
          )}
          {canCancel && (
            <BillingAction
              title="Turn off auto-renewal"
              disabled={busy}
              onPress={confirmCancel}
            />
          )}
          <BillingAction
            title="Refresh billing"
            disabled={busy}
            onPress={checkPayment}
          />
          <BillingAction
            title="Account settings"
            disabled={busy}
            onPress={() => router.push("/settings" as Href)}
          />
          <BillingAction title="Sign out" disabled={busy} onPress={leave} />
          {error ? (
            <Text accessibilityRole="alert" className="text-sm text-red-700">
              {error}
            </Text>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function BillingAction({
  title,
  disabled,
  onPress,
}: {
  title: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      className="items-center py-2"
      onPress={onPress}
    >
      <Text className="font-sans-semibold text-[#1f6f43]">{title}</Text>
    </Pressable>
  );
}
