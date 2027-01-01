import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Pressable,
  Text,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { Redirect, router, useFocusEffect, type Href } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import agentsService, { type AgentSubscription } from "@/api/services/agents";
import { useAuth } from "@/context/auth";
import { Alert } from "@/lib/dialog";
import { Stage, StageButton, StageScroll } from "@/components/stage/Stage";
import { EmptyScene } from "@/components/ui/EmptyScene";
import { SELLS_AGENT_PLAN } from "@/config/features";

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
  const [mailed, setMailed] = useState(false);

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
            SELLS_AGENT_PLAN
              ? "We couldn’t load your billing details. Tap Refresh billing to try again."
              : "We couldn’t check your account. Please try again.",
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
      const info = await load();
      await refreshUser();
      if (!SELLS_AGENT_PLAN && !(Date.parse(info.accessUntil ?? "") > Date.now()))
        setError("Your account still isn’t active.");
    } catch {
      setError(
        SELLS_AGENT_PLAN
          ? "We couldn’t confirm your subscription yet. Please try again shortly."
          : "We couldn’t check your account. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function sendEmail() {
    setBusy(true);
    setError("");
    setMailed(false);
    try {
      const { sent } = await agentsService.resendAccessEmail();
      if (sent) setMailed(true);
      // Nothing to send: their account went active in the meantime.
      else await Promise.all([load(), refreshUser()]);
    } catch (e) {
      setError(
        (e as { response?: { status?: number } })?.response?.status === 429
          ? "Please wait a minute, then try again."
          : "We couldn’t send the email. Please try again.",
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
        { text: SELLS_AGENT_PLAN ? "Keep subscription" : "Keep it on", style: "cancel" },
        { text: "Turn off renewal", onPress: () => void cancel() },
      ],
    );
  }

  async function leave() {
    await signOut();
    router.replace("/welcome" as Href);
  }

  const amount = ((subscription?.amountKobo ?? 500_000) / 100).toLocaleString(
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

  // No price, no checkout and no mention of paying: see SELLS_AGENT_PLAN.
  if (!SELLS_AGENT_PLAN) {
    const until = active
      ? new Date(subscription!.accessUntil!).toLocaleDateString("en-NG", { dateStyle: "medium" })
      : "";
    return (
      <Stage
        title="Agent access"
        noBack
        bottom
        aside={
          <StageButton icon="settings-outline" label="Account settings" onPress={() => (busy ? undefined : settings())} />
        }
      >
        <StageScroll contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 24, paddingBottom: 32 }}>
          {!subscription && !error ? (
            <ActivityIndicator size="small" color={GREEN} style={{ marginTop: 64 }} />
          ) : (
            <EmptyScene
              icon={active ? "shield-checkmark-outline" : "mail-unread-outline"}
              title={active ? "Your account is active" : "Check your mail"}
              body={
                active
                  ? `You have agent access until ${until}.`
                  : `We sent your next step to ${user.email}. Open the email called “Finish setting up your agent account”. If you can’t see it, look in spam.`
              }
              action={active ? "Go to dashboard" : busy ? "Checking…" : "Check again"}
              onAction={active ? () => router.replace("/(agent-tabs)" as Href) : () => (busy ? undefined : void checkPayment())}
              second={active ? undefined : "Send the email again"}
              onSecond={() => (busy ? undefined : void sendEmail())}
            />
          )}
          {mailed ? (
            <Text accessibilityLiveRegion="polite" className="mt-4 text-center font-sans-semibold text-body text-primary">
              Sent. Check your mail.
            </Text>
          ) : null}
          {error ? (
            <Text accessibilityRole="alert" className="mt-4 text-center font-sans-semibold text-body text-[#922f20]">
              {error}
            </Text>
          ) : null}
          <View className="mt-6">
            {active && canCancel ? (
              <BillingAction icon="calendar-outline" title="Turn off auto-renewal" disabled={busy} onPress={confirmCancel} />
            ) : null}
            <BillingAction icon="help-circle-outline" title="Get help" disabled={busy} onPress={() => router.push("/help" as Href)} />
            <BillingAction icon="log-out-outline" title="Sign out" disabled={busy} onPress={leave} />
          </View>
        </StageScroll>
      </Stage>
    );
  }

  return (
    <Stage
      title="Agent subscription"
      body="One subscription gives you agent access on the app and website."
      noBack
      bottom
      aside={
        <StageButton icon="settings-outline" label="Account settings" onPress={() => (busy ? undefined : settings())} />
      }
    >
      <StageScroll contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}>
        <View className="mx-auto w-full max-w-[500px]">
          <LinearGradient
            colors={["#285941", "#143b2d"]}
            start={{ x: 1, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{ borderRadius: 24, padding: 16 }}
          >
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <Text className="font-sans-semibold text-row text-[#fffdf5]">
                Monthly plan
              </Text>
              <Text
                accessibilityLiveRegion="polite"
                className="rounded-full border border-white/20 bg-white/10 px-2 py-2 font-sans-semibold text-note text-[#e5f1df]"
              >
                {planStatus}
              </Text>
            </View>
            <Text className="mt-4 font-sans-bold text-display text-[#fffdf5]">
              ₦{amount}
              <Text className="font-sans text-row text-[#dceadd]">
                {" "}
                / month
              </Text>
            </Text>
            <Text className="mb-4 mt-1 font-sans text-body text-[#dceadd]">
              {active && subscription?.accessUntil
                ? `Access through ${new Date(subscription.accessUntil).toLocaleDateString("en-NG", { dateStyle: "medium" })}.`
                : "Cards renew monthly until you turn renewal off. With other methods, you pay again each month."}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: busy || !subscription, busy }}
              disabled={busy || !subscription}
              className="min-h-12 flex-row items-center justify-between gap-4 rounded-xl bg-[#a3e635] px-4 py-4 active:opacity-80 disabled:opacity-70"
              onPress={
                active
                  ? () => router.replace("/(agent-tabs)" as Href)
                  : checkout
              }
            >
              <Text className="flex-shrink font-sans-bold text-body text-[#163d2e]">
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
            <View className="mt-4 flex-row items-center justify-center gap-2">
              <Ionicons name="lock-closed-outline" size={13} color="#dceadd" />
              <Text className="font-sans text-note text-[#dceadd]">
                Payments are processed by Paystack
              </Text>
            </View>
          </LinearGradient>

          {error ? (
            <View className="mt-4 flex-row items-start gap-2 rounded-xl bg-[#fff0e9] p-4">
              <Ionicons name="alert-circle-outline" size={17} color="#922f20" />
              <Text
                accessibilityRole="alert"
                className="flex-1 font-sans text-body text-[#922f20]"
              >
                {error}
              </Text>
            </View>
          ) : null}

          <View className="mt-4 rounded-2xl bg-tile px-4 py-4">
            <Text
              accessibilityRole="header"
              className="mb-1 font-sans-bold text-row text-[#172b22]"
            >
              What’s included
            </Text>
            {features.map(({ icon, label }) => (
              <View key={icon} className="flex-row items-center gap-4 py-2">
                <View className="h-8 w-8 items-center justify-center rounded-lg bg-[#e9f0e4]">
                  <Ionicons name={icon} size={17} color={GREEN} />
                </View>
                <Text className="flex-1 font-sans-semibold text-body text-[#273d31]">
                  {label}
                </Text>
              </View>
            ))}
          </View>

          <View className="mt-4">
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
      </StageScroll>
    </Stage>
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
      className="min-h-12 flex-row items-center gap-4 rounded-lg px-2 active:bg-[#e6eee3] disabled:opacity-60"
      onPress={onPress}
    >
      <Ionicons name={icon} size={18} color={GREEN} />
      <Text
        className="flex-1 font-sans-semibold text-body"
        style={{ color: INK }}
      >
        {title}
      </Text>
      <Ionicons name="chevron-forward" size={15} color="#62796b" />
    </Pressable>
  );
}
