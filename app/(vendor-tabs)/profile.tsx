import { useCallback, useState } from "react";
import {
  Pressable,
  Text,
  View,
} from "react-native";
import { Alert } from "@/lib/dialog";
import { router, useFocusEffect, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { PLAvatar } from "@/components/brand/PLAvatar";
import VendorDashboard from "@/components/vendor/VendorDashboard";
import { useAuth } from "@/context/auth";
import vendorsService, { type VendorStats } from "@/api/services/vendors";
import usersService from "@/api/services/users";
import { confirmAccountDeletion } from "@/lib/accountSecurity";
import { TabScrollView } from "@/components/tabs/chrome";
import { SwipeArea } from "@/components/tabs/SwipeArea";
import { StageSegments } from "@/components/deck/StageSegments";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import { STAGE } from "@/components/deck/theme";

const PRIMARY = "#1f6f43";
const PRIMARY_INK = "#134a2d";
const INK_2 = "#4d524f";
const INK_3 = "#6b726b";
const DESTRUCTIVE = "#b3261e";

const ROW_TINTS: Record<string, { bg: string; fg: string }> = {
  menu: { bg: "#e3efe7", fg: PRIMARY },
  avail: { bg: "#e4ecfb", fg: "#3b5bdb" },
  reviews: { bg: "#fbeacd", fg: "#b9842c" },
  cats: { bg: "#dcf0ef", fg: "#0e7c7b" },
  bank: { bg: "#e3efe7", fg: PRIMARY },
  earnings: { bg: "#fbeacd", fg: "#b9842c" },
  edit: { bg: "#e3efe7", fg: PRIMARY },
  public: { bg: "#e4ecfb", fg: "#3b5bdb" },
  notif: { bg: "#fbeacd", fg: "#b9842c" },
  help: { bg: "#e4ecfb", fg: "#3b5bdb" },
  logbook: { bg: "#dcf0ef", fg: "#0e7c7b" },
  escrow: { bg: "#e3efe7", fg: PRIMARY },
  terms: { bg: "#ebe6fb", fg: "#6741d9" },
  privacy: { bg: "#e4ecfb", fg: "#3b5bdb" },
  out: { bg: "#fde6e4", fg: DESTRUCTIVE },
  deactivate: { bg: "#fbeacd", fg: "#b9842c" },
  delete: { bg: "#fde6e4", fg: DESTRUCTIVE },
};

type ToggleTab = "profile" | "settings";
const TOGGLE_OPTIONS = [
  { id: "profile" as const, label: "Profile" },
  { id: "settings" as const, label: "Settings" },
];

function initialsOf(name?: string | null) {
  if (!name) return "PL";
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

type IonName = keyof typeof Ionicons.glyphMap;

type LinkRow = {
  id: string;
  icon: IonName;
  title: string;
  detail?: string;
  href?: string;
  badge?: boolean;
  destructive?: boolean;
};

const GROUPS: { label: string; rows: LinkRow[] }[] = [
  {
    label: "Business",
    rows: [
      { id: "menu",     icon: "list-outline",       title: "Service menu",        href: "/vendor-menu" },
      { id: "avail",    icon: "calendar-outline",   title: "Availability",         href: "/vendor-availability" },
      { id: "reviews",  icon: "star-outline",       title: "Reputation & reviews", href: "/vendor-reviews" },
      { id: "cats",     icon: "grid-outline",       title: "Service categories",   href: "/vendor-categories?mode=manage" },
      { id: "feed",     icon: "chatbubbles-outline", title: "Community feed",      detail: "Show your completed work", href: "/feed" },
    ],
  },
  {
    label: "Money",
    rows: [
      { id: "bank",     icon: "wallet-outline",  title: "Payout account",          href: "/payout-bank" },
      { id: "earnings", icon: "receipt-outline", title: "Earnings & statements",   href: "/(vendor-tabs)/earnings" },
    ],
  },
  {
    label: "Account",
    rows: [
      { id: "edit",     icon: "create-outline",            title: "Edit business profile",      href: "/vendor-edit-profile" },
      { id: "public",   icon: "eye-outline",               title: "Preview public profile" },
    ],
  },
  {
    label: "Preferences",
    rows: [
      { id: "notif",    icon: "notifications-outline",     title: "Notifications", detail: "Messages, email, SMS", href: "/notification-settings" },
    ],
  },
  {
    label: "Support",
    rows: [
      { id: "help",     icon: "help-circle-outline",       title: "Help centre",                 href: "/help" },
      { id: "logbook",  icon: "document-text-outline",     title: "About the logbook",           href: "/logbook-info" },
      { id: "escrow",   icon: "lock-closed-outline",       title: "How escrow works",            href: "/escrow-info" },
    ],
  },
  {
    label: "Legal",
    rows: [
      { id: "terms",    icon: "reader-outline",            title: "Terms of service",           href: "/terms" },
      { id: "privacy",  icon: "eye-outline",               title: "Privacy policy",             href: "/privacy" },
      { id: "out",      icon: "log-out-outline",           title: "Sign out", destructive: true },
    ],
  },
  {
    label: "Danger zone",
    rows: [
      { id: "deactivate", icon: "pause-circle-outline", title: "Deactivate account", detail: "Sign back in anytime to reactivate", destructive: true },
      { id: "delete",     icon: "trash-outline",        title: "Delete account",     detail: "Permanently close your account", destructive: true },
    ],
  },
];

export default function VendorProfileScreen() {
  const { user, signOut } = useAuth();
  const [tab, setTab] = useState<ToggleTab>("profile");
  const [me, setMe] = useState<any>(null);
  const [stats, setStats] = useState<VendorStats | null>(null);

  useFocusEffect(
    useCallback(() => {
      vendorsService.getMe().then(setMe).catch(() => {});
      vendorsService.getStats().then(setStats).catch(() => {});
    }, []),
  );

  const category = me?.category ?? me?.serviceCategory ?? "Service Loop vendor";
  const completed = stats?.jobs.completed ?? 0;
  const totalJobs = stats?.jobs.total ?? 0;
  const completeRate = totalJobs ? `${Math.round((completed / totalJobs) * 100)}%` : "—";

  const doDeactivate = async () => {
    try {
      await usersService.deactivateAccount();
      await signOut();
      router.replace("/welcome" as Href);
      Alert.alert(
        "Account deactivated",
        "Your account is hidden until you sign back in. Log in anytime to reactivate it.",
      );
    } catch (e: any) {
      const msg = e?.response?.data?.message ?? "Please try again in a moment.";
      Alert.alert("Couldn't deactivate", Array.isArray(msg) ? msg.join(", ") : msg);
    }
  };

  const doDelete = async () => {
    try {
      if (!(await confirmAccountDeletion())) return;
      await usersService.deleteAccount();
      await signOut();
      router.replace("/welcome" as Href);
      Alert.alert("Account deleted", "Your account has been closed. We're sorry to see you go.");
    } catch (e: any) {
      const msg = e?.response?.data?.message ?? "Please try again in a moment.";
      Alert.alert("Couldn't delete account", Array.isArray(msg) ? msg.join(", ") : msg);
    }
  };

  const onLink = (l: LinkRow) => {
    if (l.id === "out") {
      Alert.alert("Sign out?", "You'll need your email and password to come back.", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign out",
          style: "destructive",
          onPress: async () => {
            await signOut();
            router.replace("/welcome" as Href);
          },
        },
      ]);
      return;
    }
    if (l.id === "deactivate") {
      Alert.alert(
        "Deactivate your account?",
        "Your public profile will be hidden and you'll be signed out everywhere. Any pending payouts are unaffected. Sign back in anytime with your email and password to reactivate — nothing is deleted.",
        [
          { text: "Cancel", style: "cancel" },
          { text: "Deactivate", style: "destructive", onPress: doDeactivate },
        ],
      );
      return;
    }
    if (l.id === "delete") {
      Alert.alert(
        "Delete your account?",
        "This permanently closes your PropertyLoop account and signs you out everywhere. Your profile, jobs and earnings history will no longer be accessible. This can't be undone.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete account",
            style: "destructive",
            onPress: () =>
              Alert.alert(
                "Are you absolutely sure?",
                `${user?.email ?? "Your account"} will be closed. This is your last chance to keep it.`,
                [
                  { text: "Keep my account", style: "cancel" },
                  { text: "Yes, delete", style: "destructive", onPress: doDelete },
                ],
              ),
          },
        ],
      );
      return;
    }
    if (l.id === "public") {
      if (user?.id) router.push(`/vendor/${user.id}` as Href);
      return;
    }
    if (l.href) {
      router.push(l.href as Href);
      return;
    }
    Alert.alert(l.title, "Coming soon.");
  };

  return (
    <View className="flex-1 bg-cream">
      {/* Flips between the dashboard ("Profile") and Settings */}
      <StageStatusBar />
      <SafeAreaView
        edges={["top"]}
        style={{
          backgroundColor: STAGE,
          paddingTop: 10,
          paddingBottom: tab === "profile" ? 8 : 20,
          borderBottomLeftRadius: tab === "profile" ? 0 : 26,
          borderBottomRightRadius: tab === "profile" ? 0 : 26,
        }}
      >
        <StageSegments
          labels={TOGGLE_OPTIONS.map((o) => o.label)}
          at={TOGGLE_OPTIONS.findIndex((o) => o.id === tab)}
          onSelect={(i) => setTab(TOGGLE_OPTIONS[i].id)}
        />
      </SafeAreaView>

      <SwipeArea
        index={TOGGLE_OPTIONS.findIndex((o) => o.id === tab)}
        count={TOGGLE_OPTIONS.length}
        onChange={(i) => setTab(TOGGLE_OPTIONS[i].id)}
        style={{ flex: 1 }}
      >
      {tab === "profile" ? (
        <VendorDashboard embedded />
      ) : (
        <TabScrollView
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 104 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Profile card */}
          <View
            className="bg-tile rounded-2xl px-4 py-4 mt-1"
          >
            <View className="flex-row items-center gap-3">
              <PLAvatar initials={initialsOf(user?.name)} uri={user?.avatarUrl} size={60} tone="primary" />
              <View className="flex-1">
                <View className="flex-row items-center gap-1.5">
                  <Text className="text-[16px] font-sans-semibold text-ink">{user?.name ?? "Vendor"}</Text>
                  {stats?.profile.verified && (
                    <Ionicons name="shield-checkmark" size={14} color={PRIMARY} />
                  )}
                </View>
                <Text className="text-[12px] text-ink-3 mt-0.5">
                  {category} · Service Loop vendor
                </Text>
                {!!me?.id && (
                  <Pressable onPress={() => router.push(`/vendor/${me.id}` as Href)} hitSlop={6}>
                    <Text className="text-[12px] font-sans-semibold text-primary mt-1">
                      View public profile →
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>

            {/* Stat strip */}
            <View
              className="mt-4 rounded-2xl overflow-hidden bg-tile flex-row"
            >
              {[
                // Show "New" / "—" instead of a bare 0 until the vendor has
                // earned a rating or completed jobs.
                (stats?.profile.rating ?? 0) > 0
                  ? { n: `${stats?.profile.rating}`, l: "Rating", star: true }
                  : { n: "New", l: "Rating", star: false },
                { n: (stats?.profile.jobsCount ?? 0) > 0 ? `${stats?.profile.jobsCount}` : "—", l: "Jobs", star: false },
                { n: completeRate, l: "Complete", star: false },
              ].map((s, i) => (
                <View
                  key={s.l}
                  className="flex-1 items-center py-3"
                  style={{
                    borderLeftWidth: i > 0 ? 0.5 : 0,
                    borderLeftColor: "#e3e7df",
                  }}
                >
                  <View className="flex-row items-center gap-1">
                    {s.star && <Ionicons name="star" size={12} color="#b9842c" />}
                    <Text className="font-sans-bold text-ink" style={{ fontSize: 17 }}>
                      {s.n}
                    </Text>
                  </View>
                  <Text className="text-[11px] font-sans-medium text-ink-3 mt-0.5">
                    {s.l}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {/* Groups */}
          {GROUPS.map((g) => (
            <View key={g.label} className="mt-5">
              <Text className="text-ask font-sans-bold text-ink mb-2.5 px-1">
                {g.label}
              </Text>
              <View
                className="bg-tile rounded-2xl overflow-hidden"
              >
                {g.rows.map((r, i) => (
                  <Pressable
                    key={r.id}
                    onPress={() => onLink(r)}
                    className="flex-row items-center gap-3 px-3.5 py-3.5 active:opacity-90"
                    style={{
                      borderBottomWidth: i === g.rows.length - 1 ? 0 : 0.5,
                      borderBottomColor: "#e3e7df",
                    }}
                  >
                    <View
                      className="w-9 h-9 rounded-xl items-center justify-center"
                      style={{ backgroundColor: ROW_TINTS[r.id]?.bg ?? "#eceee9" }}
                    >
                      <Ionicons
                        name={r.icon}
                        size={17}
                        color={ROW_TINTS[r.id]?.fg ?? INK_2}
                      />
                    </View>
                    <View className="flex-1">
                      <Text
                        className="text-[15px] font-sans-semibold"
                        style={{ color: r.destructive ? (ROW_TINTS[r.id]?.fg ?? DESTRUCTIVE) : "#1a2120" }}
                      >
                        {r.title}
                      </Text>
                      {!!r.detail && !r.badge && (
                        <Text className="text-[12px] text-ink-3 mt-0.5 leading-4">
                          {r.detail}
                        </Text>
                      )}
                    </View>
                    {r.badge ? (
                      <View
                        className="flex-row items-center gap-1 px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: "#e3efe7" }}
                      >
                        <Ionicons name="shield-checkmark" size={10} color={PRIMARY_INK} />
                        <Text
                          className="text-[11px] font-sans-semibold"
                          style={{ color: PRIMARY_INK }}
                        >
                          {r.detail}
                        </Text>
                      </View>
                    ) : null}
                    {!r.destructive && !r.badge && (
                      <Ionicons name="chevron-forward" size={14} color={INK_3} />
                    )}
                  </Pressable>
                ))}
              </View>
            </View>
          ))}

          <Text className="text-center text-[11px] text-ink-3 mt-6">
            propertyloop for vendors · v0.1.0
          </Text>
        </TabScrollView>
      )}
      </SwipeArea>
    </View>
  );
}
