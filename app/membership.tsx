// Where buyers and sellers pay for their month. On iPhone it only says whether
// the account is active and points to their email (see SELLS_MEMBERSHIP).
import { useCallback, useState } from "react";
import { ActivityIndicator, AppState, Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { Redirect, router, Stack, useFocusEffect, type Href } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import membershipService, { type MembershipInfo } from "@/api/services/membership";
import agentsService from "@/api/services/agents";
import { Stage, StageButton, StageScroll } from "@/components/stage/Stage";
import { EmptyScene } from "@/components/ui/EmptyScene";
import { SELLS_MEMBERSHIP } from "@/config/features";
import { roleHome, useAuth } from "@/context/auth";
import { syncSavedFromServer } from "@/lib/favourites";

const RETURN_URL = "propertyloopmobile://membership";
const GREEN = "#204f39";

type Icon = keyof typeof Ionicons.glyphMap;
const BUYER: { icon: Icon; label: string }[] = [
  { icon: "chatbubbles-outline", label: "Message agents" },
  { icon: "calendar-outline", label: "Book viewings and make offers" },
  { icon: "heart-outline", label: "Keep saved homes on every device" },
];
const SELLER: { icon: Icon; label: string }[] = [
  { icon: "storefront-outline", label: "Open your store and list products" },
  { icon: "receipt-outline", label: "Get orders and manage deliveries" },
  { icon: "wallet-outline", label: "See your sales and get paid" },
];

const day = (iso: string) => new Date(iso).toLocaleDateString("en-NG", { dateStyle: "medium" });

export default function MembershipScreen() {
  const { user, status, owesMembership, refreshUser, signOut } = useAuth();
  const [plan, setPlan] = useState<MembershipInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pays = !!user?.needsMembership;
  const [mailed, setMailed] = useState(false);

  const load = useCallback(async () => {
    const [info] = await Promise.all([membershipService.get(), refreshUser()]);
    setPlan(info);
  }, [refreshUser]);

  useFocusEffect(
    useCallback(() => {
      if (!pays) return;
      const refresh = () => {
        load().catch(() => setError("We couldn’t check your account. Check your connection and try again."));
      };
      refresh();
      const listener = AppState.addEventListener("change", (state) => {
        if (state === "active") refresh();
      });
      return () => listener.remove();
    }, [load, pays]),
  );

  if (status === "loading") return null;
  if (status === "guest" || !user) return <Redirect href={"/welcome" as Href} />;
  if (!pays) return <Redirect href={roleHome(user.role) as Href} />;

  const seller = user.role === "VENDOR";
  const active = !owesMembership;
  const pending = plan?.pendingReference;
  // A buyer goes back to whatever they were looking at.
  const home = () =>
    !seller && router.canGoBack() ? router.back() : router.replace(roleHome(user.role) as Href);

  /** True once Paystack has the money. Says so when it doesn't yet. */
  async function confirm(reference: string) {
    const payment = await membershipService.verify(reference);
    await load();
    if (payment.paymentStatus === "success") void syncSavedFromServer();
    else setError("We haven’t seen your transfer yet. If you just sent it, wait a few minutes and tap “Check my payment”.");
  }

  async function run(work: () => Promise<void>, failed: string) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch {
      setError(failed);
    } finally {
      setBusy(false);
    }
  }

  const pay = () =>
    run(async () => {
      const { paymentUrl, reference } = await membershipService.checkout();
      if (paymentUrl) await WebBrowser.openAuthSessionAsync(paymentUrl, RETURN_URL);
      await confirm(reference);
    }, "Something went wrong. Tap “Check my payment” before you pay again.");

  const check = () =>
    run(async () => {
      if (pending) await confirm(pending);
      else await load();
    }, "We couldn’t check your payment. Please try again.");

  const leave = () =>
    run(async () => {
      await signOut();
      router.replace("/welcome" as Href);
    }, "We couldn’t sign you out. Please try again.");

  const canPay = !active || !!plan?.canPayAhead;

  // No price, no checkout and no mention of paying: see SELLS_MEMBERSHIP.
  if (!SELLS_MEMBERSHIP) {
    const again = () =>
      run(async () => {
        const info = await membershipService.get();
        await refreshUser();
        if (Date.parse(info.accessUntil ?? "") > Date.now()) void syncSavedFromServer();
        else setError("Your account still isn’t active.");
      }, "We couldn’t check your account. Please try again.");
    const send = () => {
      // The server only writes to confirmed addresses, so that comes first.
      if (!user.emailVerifiedAt)
        return router.push({ pathname: "/verify-email-sent", params: { email: user.email, role: user.role } } as unknown as Href);
      return run(async () => {
        setMailed(false);
        const { sent } = await agentsService.resendAccessEmail();
        if (sent) setMailed(true);
        // Nothing to send: the account went active in the meantime.
        else await refreshUser();
      }, "We couldn’t send the email. Please wait a minute, then try again.");
    };
    return (
      <Stage
        title="Account access"
        noBack={seller && !active}
        bottom
        aside={
          <StageButton icon="settings-outline" label="Account settings" onPress={() => router.push("/settings" as Href)} />
        }
      >
        <Stack.Screen options={{ headerShown: false }} />
        <StageScroll contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 24, paddingBottom: 32 }}>
          <EmptyScene
            icon={active ? "shield-checkmark-outline" : "mail-unread-outline"}
            title={active ? "Your account is active" : "Check your mail"}
            body={
              active
                ? user.membershipUntil
                  ? `It’s active until ${day(user.membershipUntil)}.`
                  : undefined
                : `Your next step is in an email to ${user.email}, called “Finish setting up your account”. Can’t find it? We’ll send it now.`
            }
            action={busy ? "One moment…" : active ? (seller ? "Go to my store" : "Continue") : mailed ? "Check again" : "Send me the email"}
            onAction={() => (busy ? undefined : active ? home() : void (mailed ? again() : send()))}
            second={active ? undefined : mailed ? "Send the email again" : "Check again"}
            onSecond={() => (busy ? undefined : void (mailed ? send() : again()))}
          />
          {mailed && !active ? (
            <Text accessibilityLiveRegion="polite" className="mt-4 text-center font-sans-semibold text-body text-primary">
              Sent. Check your mail, and your spam folder.
            </Text>
          ) : null}
          {error ? (
            <Text accessibilityRole="alert" className="mt-4 text-center font-sans-semibold text-body text-[#922f20]">
              {error}
            </Text>
          ) : null}
          <View className="mt-6">
            {active ? null : seller ? (
              <Row
                icon="receipt-outline"
                title="Orders I still have to deliver"
                disabled={busy}
                onPress={() => router.push("/(seller-tabs)/orders" as Href)}
              />
            ) : (
              <Row icon="home-outline" title="Keep browsing" disabled={busy} onPress={home} />
            )}
            <Row icon="help-circle-outline" title="Get help" disabled={busy} onPress={() => router.push("/help" as Href)} />
            {active ? null : <Row icon="log-out-outline" title="Sign out" disabled={busy} onPress={leave} />}
          </View>
        </StageScroll>
      </Stage>
    );
  }

  return (
    <Stage
      title={seller ? "Seller plan" : "Monthly plan"}
      body={
        active
          ? "Your account is open on the app and the website."
          : seller
            ? "Pay to open your store on the app and the website."
            : "Pay to use your account on the app and the website."
      }
      noBack={seller && !active}
      bottom
      aside={
        <StageButton icon="settings-outline" label="Account settings" onPress={() => router.push("/settings" as Href)} />
      }
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StageScroll contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}>
        <View className="mx-auto w-full max-w-[500px]">
          <LinearGradient
            colors={["#285941", "#143b2d"]}
            start={{ x: 1, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{ borderRadius: 24, padding: 16 }}
          >
            <Text className="font-sans-semibold text-row text-[#fffdf5]">{active ? "Paid" : "Not paid yet"}</Text>
            <Text className="mt-4 font-sans-bold text-display text-[#fffdf5]">
              ₦{((plan?.amountKobo ?? 500_000) / 100).toLocaleString("en-NG")}
              <Text className="font-sans text-row text-[#dceadd]"> / month</Text>
            </Text>
            <Text className="mb-4 mt-1 font-sans text-body text-[#dceadd]">
              {active && user.membershipUntil
                ? `Paid until ${day(user.membershipUntil)}.${
                    plan?.canPayAhead ? " Pay now and you won’t lose any days." : ""
                  }`
                : "Pay by bank transfer, one month at a time. Nothing is taken automatically."}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: busy, busy }}
              disabled={busy}
              className="min-h-12 flex-row items-center justify-between gap-4 rounded-xl bg-[#a3e635] px-4 py-4 active:opacity-80 disabled:opacity-70"
              onPress={canPay ? pay : home}
            >
              <Text className="flex-shrink font-sans-bold text-body text-[#163d2e]">
                {!canPay
                  ? seller
                    ? "Go to my store"
                    : "Continue"
                  : pending
                    ? "Continue payment"
                    : active
                      ? "Pay for next month"
                      : "Pay with Paystack"}
              </Text>
              {busy ? (
                <ActivityIndicator size="small" color={GREEN} />
              ) : (
                <Ionicons name="arrow-forward" size={19} color={GREEN} />
              )}
            </Pressable>
          </LinearGradient>

          {error ? (
            <View className="mt-4 flex-row items-start gap-2 rounded-xl bg-[#fff0e9] p-4">
              <Ionicons name="alert-circle-outline" size={17} color="#922f20" />
              <Text accessibilityRole="alert" className="flex-1 font-sans text-body text-[#922f20]">
                {error}
              </Text>
            </View>
          ) : null}

          <View className="mt-4 rounded-2xl bg-tile px-4 py-4">
            <Text accessibilityRole="header" className="mb-1 font-sans-bold text-row text-[#172b22]">
              What you get
            </Text>
            {(seller ? SELLER : BUYER).map(({ icon, label }) => (
              <View key={icon} className="flex-row items-center gap-4 py-2">
                <View className="h-8 w-8 items-center justify-center rounded-lg bg-[#e9f0e4]">
                  <Ionicons name={icon} size={17} color={GREEN} />
                </View>
                <Text className="flex-1 font-sans-semibold text-body text-[#273d31]">{label}</Text>
              </View>
            ))}
          </View>

          <View className="mt-4">
            {pending || error ? <Row icon="refresh-outline" title="Check my payment" disabled={busy} onPress={check} /> : null}
            {active ? null : seller ? (
              <Row
                icon="receipt-outline"
                title="Orders I still have to deliver"
                disabled={busy}
                onPress={() => router.push("/(seller-tabs)/orders" as Href)}
              />
            ) : (
              <Row icon="home-outline" title="Keep browsing for free" disabled={busy} onPress={home} />
            )}
            <Row icon="help-circle-outline" title="Get help" disabled={busy} onPress={() => router.push("/help" as Href)} />
            {active ? null : <Row icon="log-out-outline" title="Sign out" disabled={busy} onPress={leave} />}
          </View>
        </View>
      </StageScroll>
    </Stage>
  );
}

function Row({
  icon,
  title,
  disabled,
  onPress,
}: {
  icon: Icon;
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
      <Text className="flex-1 font-sans-semibold text-body text-[#172b22]">{title}</Text>
      <Ionicons name="chevron-forward" size={15} color="#62796b" />
    </Pressable>
  );
}
