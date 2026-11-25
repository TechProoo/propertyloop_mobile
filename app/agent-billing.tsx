import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { Redirect, router, useFocusEffect, type Href } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { SafeAreaView } from "react-native-safe-area-context";
import agentsService, { type AgentSubscription } from "@/api/services/agents";
import { useAuth } from "@/context/auth";
import { Alert } from "@/lib/dialog";

const RETURN_URL = "propertyloopmobile://agent-billing";
const INK = "#172b22";
const GREEN = "#204f39";
const features = [
  { icon: "business-outline", label: "Manage your property listings" },
  { icon: "chatbubbles-outline", label: "Follow up with leads and viewings" },
  { icon: "stats-chart-outline", label: "Track listing performance" },
] as const;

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
  const renewalOff = active && subscription?.status === "CANCELLED";
  const planStatus = !subscription
    ? error
      ? "Billing unavailable"
      : "Loading"
    : renewalOff
      ? "Renewal off"
      : active
        ? "Active"
        : subscription.pendingReference
          ? "Checkout started"
          : "Access required";
  const settings = () => router.push("/settings" as Href);

  return (
    <SafeAreaView className="flex-1 bg-[#f3f5ee]">
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 20,
          paddingBottom: 28,
        }}
      >
        <View className="mx-auto w-full max-w-[500px]">
          <View className="mb-6 flex-row items-center justify-between border-b border-[#dce5db] pb-3 pt-1">
            <Image
              source={require("../assets/images/logo.png")}
              accessibilityLabel="PropertyLoop"
              style={{ width: 114, height: 48 }}
              resizeMode="contain"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Account settings"
              disabled={busy}
              onPress={settings}
              className="h-11 w-11 items-center justify-center rounded-full border border-[#dce5db] bg-[#fcfdf9] active:bg-[#e6eee3]"
            >
              <Ionicons name="settings-outline" size={19} color={GREEN} />
            </Pressable>
          </View>

          <Text
            accessibilityRole="header"
            className="font-sans-bold text-[30px] leading-9 tracking-tight text-[#172b22]"
          >
            Agent subscription
          </Text>
          <Text className="mb-5 mt-1.5 font-sans text-[14px] leading-5 text-[#53645b]">
            One subscription gives you agent access on the app and website.
          </Text>

          <LinearGradient
            colors={["#285941", "#143b2d"]}
            start={{ x: 1, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{ borderRadius: 24, padding: 20 }}
          >
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <Text className="font-sans-semibold text-[15px] text-[#fffdf5]">
                Monthly plan
              </Text>
              <Text
                accessibilityLiveRegion="polite"
                className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1.5 font-sans-semibold text-[11px] text-[#e5f1df]"
              >
                {planStatus}
              </Text>
            </View>
            <Text className="mt-3 font-sans-bold text-[44px] tracking-tight text-[#fffdf5]">
              ₦{amount}
              <Text className="font-sans text-[15px] tracking-normal text-[#dceadd]">
                {" "}
                / month
              </Text>
            </Text>
            <Text className="mb-4 mt-1 font-sans text-[13px] leading-5 text-[#dceadd]">
              {active && subscription?.accessUntil
                ? `Access through ${new Date(subscription.accessUntil).toLocaleDateString("en-NG", { dateStyle: "medium" })}.`
                : "Renews monthly. Turn off automatic renewal anytime in Billing."}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: busy || !subscription, busy }}
              disabled={busy || !subscription}
              className="min-h-[50px] flex-row items-center justify-between gap-3 rounded-xl bg-[#ebf3d9] px-4 py-3 active:bg-[#f7faee] disabled:opacity-70"
              onPress={
                active
                  ? () => router.replace("/(agent-tabs)" as Href)
                  : checkout
              }
            >
              <Text className="flex-shrink font-sans-bold text-[14px] text-[#163d2e]">
                {active
                  ? "Go to dashboard"
                  : subscription?.pendingReference
                    ? "Resume checkout"
                    : "Subscribe with Paystack"}
              </Text>
              {busy || (!subscription && !error) ? (
                <ActivityIndicator size="small" color={GREEN} />
              ) : (
                <Ionicons name="arrow-forward" size={19} color={GREEN} />
              )}
            </Pressable>
            <View className="mt-3 flex-row items-center justify-center gap-1.5">
              <Ionicons name="lock-closed-outline" size={13} color="#dceadd" />
              <Text className="font-sans text-[11px] text-[#dceadd]">
                Payments are processed by Paystack
              </Text>
            </View>
          </LinearGradient>

          {error ? (
            <View className="mt-3 flex-row items-start gap-2 rounded-xl bg-[#fff0e9] p-3">
              <Ionicons name="alert-circle-outline" size={17} color="#922f20" />
              <Text
                accessibilityRole="alert"
                className="flex-1 font-sans text-[13px] leading-5 text-[#922f20]"
              >
                {error}
              </Text>
            </View>
          ) : null}

          <View className="mt-4 rounded-2xl border border-[#dce5db] bg-[#fcfdf9] px-4 py-3.5">
            <Text
              accessibilityRole="header"
              className="mb-1 font-sans-bold text-[15px] text-[#172b22]"
            >
              What’s included
            </Text>
            {features.map(({ icon, label }) => (
              <View key={icon} className="flex-row items-center gap-3 py-2">
                <View className="h-8 w-8 items-center justify-center rounded-lg bg-[#e9f0e4]">
                  <Ionicons name={icon} size={17} color={GREEN} />
                </View>
                <Text className="flex-1 font-sans-semibold text-[13px] text-[#273d31]">
                  {label}
                </Text>
              </View>
            ))}
          </View>

          <View className="mt-3">
            <BillingAction
              icon="refresh-outline"
              title="Refresh billing"
              disabled={busy}
              onPress={checkPayment}
            />
            {canCancel && (
              <BillingAction
                icon="calendar-outline"
                title="Turn off auto-renewal"
                disabled={busy}
                onPress={confirmCancel}
              />
            )}
            <BillingAction
              icon="log-out-outline"
              title="Sign out"
              disabled={busy}
              onPress={leave}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function BillingAction({
  icon,
  title,
  disabled,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      className="min-h-[44px] flex-row items-center gap-3 rounded-lg px-2 active:bg-[#e6eee3] disabled:opacity-60"
      onPress={onPress}
    >
      <Ionicons name={icon} size={18} color={GREEN} />
      <Text
        className="flex-1 font-sans-semibold text-[13px]"
        style={{ color: INK }}
      >
        {title}
      </Text>
      <Ionicons name="chevron-forward" size={15} color="#62796b" />
    </Pressable>
  );
}
