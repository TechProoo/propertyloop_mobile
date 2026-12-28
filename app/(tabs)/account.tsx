import { useCallback, useMemo, useState } from "react";
import { ARTISAN_CORNER } from '@/config/features';
import { Pressable, Text, View } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { PLAvatar } from "@/components/brand/PLAvatar";
import { useAuth } from "@/context/auth";
import bookmarksService from "@/api/services/bookmarks";
import viewingsService, { type Viewing } from "@/api/services/viewings";
import rentalsService, { type RentalApplication } from "@/api/services/rentals";
import shortletsService, { type StayBooking } from "@/api/services/shortlets";
import { isOver, stayRange } from "@/lib/stay";
import offersService, {
  type Offer,
  type PropertyPurchase,
} from "@/api/services/offers";
import vendorJobsService, { type VendorJob } from "@/api/services/vendorJobs";
import { FinishProfile } from "@/components/profile/FinishProfile";
import { GuestAccount } from "@/components/account/GuestAccount";
import { RevealScrollView } from "@/components/anim";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import {
  LIME,
  STAGE,
  STAGE_LINE,
  STAGE_SOFT,
  STAGE_TEXT_2,
} from "@/components/deck/theme";

type IonName = keyof typeof Ionicons.glyphMap;
type UpNextTone = "primary" | "accent" | "neutral";
type UpNextItem = {
  id: string;
  tone: UpNextTone;
  tag: string;
  title: string;
  detail: string;
  cta: string;
  icon: IonName;
  href: string;
};

const PRIMARY = "#1f6f43";
const PRIMARY_INK = "#134a2d";
const ACCENT_INK = "#6b4a16";
const INK_2 = "#4d524f";

const TONE_BG: Record<UpNextTone, string> = {
  primary: "#e3efe7",
  accent: "#f5ead4",
  neutral: "#eceee9",
};
const TONE_FG: Record<UpNextTone, string> = {
  primary: PRIMARY_INK,
  accent: ACCENT_INK,
  neutral: INK_2,
};

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function fmtWhen(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "soon";
  const hh = d.getHours().toString().padStart(2, "0");
  const mm = d.getMinutes().toString().padStart(2, "0");
  return `${WEEKDAY[d.getDay()]} ${d.getDate()} ${MONTH[d.getMonth()]} · ${hh}:${mm}`;
}
function initialsOf(name?: string | null) {
  if (!name) return "PL";
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "PL"
  );
}

function displayName(name?: string | null) {
  const first = name?.trim().split(/\s+/)[0] || "there";
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
}

export default function AccountScreen() {
  const { user, status } = useAuth();
  const [bookmarksCount, setBookmarksCount] = useState(0);
  const [viewings, setViewings] = useState<Viewing[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [purchases, setPurchases] = useState<PropertyPurchase[]>([]);
  const [stays, setStays] = useState<StayBooking[]>([]);
  const [rentals, setRentals] = useState<RentalApplication[]>([]);
  const [jobs, setJobs] = useState<VendorJob[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [bm, vw, of, pu, jb, st, rn] = await Promise.all([
        bookmarksService.listProperties().catch(() => []),
        viewingsService.listMine().catch(() => ({ items: [] as Viewing[] })),
        offersService.listMine().catch(() => ({ items: [] as Offer[] })),
        offersService.listPurchases().catch(() => [] as PropertyPurchase[]),
        vendorJobsService
          .listMine({ limit: 20 })
          .catch(() => ({ items: [] as VendorJob[] })),
        shortletsService.listMine().catch(() => ({ items: [] as StayBooking[] })),
        rentalsService.listMine().catch(() => ({ items: [] as RentalApplication[] })),
      ]);
      setBookmarksCount(bm.length);
      setViewings(vw.items);
      setOffers(of.items);
      setPurchases(pu);
      setJobs(jb.items);
      setStays(st.items);
      setRentals(rn.items);
    } finally {
      setLoading(false);
    }
  }, []);

  // The account dashboard is entirely account-based (bookmarks, viewings,
  // offers, purchases, jobs) — a guest has none of it, so skip the fetch.
  useFocusEffect(
    useCallback(() => {
      if (status === "authed") load();
      else setLoading(false);
    }, [load, status]),
  );

  const insets = useSafeAreaInsets();
  const offset = useSharedValue(0);
  const stage = useSharedValue(0);
  const firstName = displayName(user?.name);

  const upcomingViewings = useMemo(
    () =>
      viewings
        .filter(
          (v) =>
            (v.status === "PENDING" || v.status === "CONFIRMED") &&
            new Date(v.scheduledFor).getTime() > Date.now(),
        )
        .sort(
          (a, b) =>
            new Date(a.scheduledFor).getTime() -
            new Date(b.scheduledFor).getTime(),
        ),
    [viewings],
  );
  const activeOffers = useMemo(
    () =>
      offers.filter((o) => o.status === "PENDING" || o.status === "COUNTERED"),
    [offers],
  );
  const activePurchases = useMemo(
    () => purchases.filter((p) => p.status === "IN_PROGRESS"),
    [purchases],
  );

  const stats: { n: string; l: string; href: string | null }[] = [
    { n: String(bookmarksCount), l: "Saved", href: "/(tabs)/saved" },
    {
      n: String(upcomingViewings.length),
      l: "Viewings",
      // No dedicated buyer viewings list — open the nearest viewing's property,
      // where it can be seen/managed. Dead (dimmed) when there are none.
      href: upcomingViewings[0]
        ? `/property/${upcomingViewings[0].listingId}`
        : null,
    },
    { n: String(activeOffers.length), l: "Offers", href: "/offers" },
    {
      n: String(activePurchases.length),
      l: "Logbook",
      href: "/purchase-progress",
    },
  ];

  const upNext = useMemo<UpNextItem[]>(() => {
    const items: UpNextItem[] = [];
    const nextV = upcomingViewings[0];
    if (nextV) {
      items.push({
        id: `v-${nextV.id}`,
        tone: "primary",
        tag: `Viewing · ${fmtWhen(nextV.scheduledFor)}`,
        title: nextV.listing?.title ?? "Property viewing",
        detail:
          nextV.status === "CONFIRMED"
            ? `Confirmed${nextV.agent?.name ? ` with ${nextV.agent.name}` : ""}`
            : "Awaiting the agent's confirmation",
        cta: "Open",
        icon: "calendar-outline",
        href: `/property/${nextV.listingId}`,
      });
    }
    stays
      .filter((s) => (s.status === "PENDING" || s.status === "CONFIRMED") && !isOver(s))
      .sort((a, b) => a.checkIn.localeCompare(b.checkIn))
      .slice(0, 1)
      .forEach((s) =>
        items.push({
          id: `s-${s.id}`,
          tone: "primary",
          tag: `Stay · ${stayRange(s)}`,
          title: s.listing?.title ?? "Shortlet stay",
          detail:
            s.status === "CONFIRMED"
              ? "The host accepted"
              : "Waiting for the host to accept",
          cta: "Open",
          icon: "bed-outline",
          href: "/stays",
        }),
      );
    // An accepted one is the news, so it comes before one still waiting.
    const rental =
      rentals.find((r) => r.status === "ACTIVE") ?? rentals.find((r) => r.status === "PENDING");
    if (rental) {
      items.push({
        id: `r-${rental.id}`,
        tone: "primary",
        tag: "Rental application",
        title: rental.listing?.title ?? "Home to rent",
        detail: rental.status === "ACTIVE" ? "The agent accepted" : "Waiting for the agent",
        cta: "Open",
        icon: "key-outline",
        href: "/applications",
      });
    }
    offers
      .filter((o) => o.status === "COUNTERED" && o.lastActor === "AGENT")
      .slice(0, 2)
      .forEach((o) =>
        items.push({
          id: `o-${o.id}`,
          tone: "neutral",
          tag: "Counter offer",
          title: o.listing?.title ?? "Your offer",
          detail: `${o.currentAmountLabel} counter on your ${o.amountLabel}`,
          cta: "Review",
          icon: "swap-horizontal-outline",
          href: "/offers",
        }),
      );
    offers
      .filter((o) => o.status === "ACCEPTED")
      .slice(0, 1)
      .forEach((o) =>
        items.push({
          id: `oa-${o.id}`,
          tone: "primary",
          tag: "Offer accepted",
          title: o.listing?.title ?? "Your offer",
          detail: "The seller accepted — start the purchase",
          cta: "View",
          icon: "checkmark-circle-outline",
          href: "/offers",
        }),
      );
    const nextP = activePurchases[0];
    if (nextP) {
      items.push({
        id: `p-${nextP.id}`,
        tone: "accent",
        tag: "Purchase in progress",
        title: nextP.listing?.title ?? "Your purchase",
        detail: `${nextP.agreedAmountLabel} · under contract`,
        cta: "Track",
        icon: "document-text-outline",
        href: "/purchase-progress",
      });
    }
    return items.slice(0, 5);
  }, [upcomingViewings, stays, rentals, offers, activePurchases]);

  const openJobs = jobs.filter(
    (j) =>
      j.status !== "CONFIRMED" &&
      j.status !== "CANCELLED" &&
      j.status !== "DECLINED",
  );

  // Browsing without an account has nowhere else to land on this tab — show
  // a sign-in prompt instead of a dashboard with nothing in it.
  if (status !== "authed") {
    return <GuestAccount />;
  }

  return (
    <View className="flex-1 bg-white">
      <StageStatusBar offset={offset} until={stage} />
        <RevealScrollView
          offset={offset}
          contentContainerStyle={{ paddingBottom: 24 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero */}
          <View
            className="px-5"
            onLayout={(e) => {
              stage.value = e.nativeEvent.layout.height;
            }}
            style={{
              backgroundColor: STAGE,
              paddingTop: insets.top + 16,
              paddingBottom: 22,
              borderBottomLeftRadius: 34,
              borderBottomRightRadius: 34,
            }}
          >
            <View className="flex-row items-center gap-3.5">
              <PLAvatar
                initials={initialsOf(user?.name)}
                uri={user?.avatarUrl}
                size={56}
                tone="primary"
              />
              <View className="flex-1">
                <Text
                  className="text-[13px] font-sans-medium"
                  style={{ color: STAGE_TEXT_2 }}
                >
                  Hi, {firstName}
                </Text>
                <Text
                  className="font-serif mt-0.5"
                  style={{
                    fontSize: 28,
                    color: "#ffffff",
                    letterSpacing: -0.5,
                    lineHeight: 34,
                  }}
                >
                  Your{" "}
                  <Text className="font-serif-italic" style={{ color: LIME }}>
                    search
                  </Text>
                </Text>
              </View>
              <Pressable
                onPress={() => router.push("/settings" as Href)}
                className="h-11 w-11 items-center justify-center rounded-full active:opacity-70"
                style={{ backgroundColor: STAGE_SOFT, borderWidth: 1, borderColor: STAGE_LINE }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Open Settings"
              >
                <Ionicons name="settings-outline" size={19} color="#ffffff" />
              </Pressable>
            </View>

            {/* Stat strip */}
            <View className="mt-4 flex-row gap-2">
              {stats.map((s) => (
                <StatBox key={s.l} n={s.n} l={s.l} href={s.href} />
              ))}
            </View>
          </View>

          <FinishProfile />

          {loading ? (
            <View className="py-10 items-center">
              <BouncyLoader color={PRIMARY} />
            </View>
          ) : upNext.length === 0 && (!ARTISAN_CORNER || openJobs.length === 0) ? (
            /* A new buyer has nothing in either section. Two headed sections,
               each with a paragraph AND a card repeating that same paragraph,
               made the page read as broken rather than new — so it collapses
               to one card offering the two ways in. */
            <>
              <SectionLabel className="px-5 pt-9">Get started</SectionLabel>
              <View
                className="mx-4 mt-2.5 rounded-2xl bg-tile overflow-hidden"
              >
                <StartRow
                  icon="compass-outline"
                  tint="#e3efe7"
                  fg={PRIMARY}
                  title="Browse properties"
                  detail="Homes to buy, rent or shortlet"
                  onPress={() => router.push("/(tabs)/explore" as Href)}
                  divider
                />
                {ARTISAN_CORNER && (
                <StartRow
                  icon="construct-outline"
                  tint="#f5ead4"
                  fg={ACCENT_INK}
                  title="Find a service provider"
                  detail="Vetted pros, paid through escrow"
                  onPress={() => router.push("/services" as Href)}
                />
                )}
              </View>
            </>
          ) : (
            <>
              <SectionLabel className="px-5 pt-9">Up next</SectionLabel>
              {upNext.length > 0 ? (
                <View className="px-4 pt-2.5 gap-2">
                  {upNext.map((u) => (
                    <UpNextRow key={u.id} item={u} />
                  ))}
                </View>
              ) : (
                <EmptyActionCard
                  icon="compass-outline"
                  title="Ready when you are"
                  detail="Viewings and offers will show up here."
                  onPress={() => router.push("/(tabs)/explore" as Href)}
                />
              )}

              {ARTISAN_CORNER && (
              <>
              <SectionLabel className="px-5 pt-9">
                Service Loop · open jobs
              </SectionLabel>
              {openJobs.length > 0 ? (
                <View className="px-4 pt-2.5 gap-2">
                  {openJobs.map((j) => (
                    <ServiceJobRow key={j.id} job={j} />
                  ))}
                </View>
              ) : (
                <EmptyActionCard
                  icon="construct-outline"
                  title="Find help for your home"
                  detail="Book a trusted professional for your next task."
                  onPress={() => router.push("/services" as Href)}
                  tone="accent"
                />
              )}
              </>
              )}
            </>
          )}

        </RevealScrollView>
    </View>
  );
}

// ─── Subcomponents ───────────────────────────────────────────

function StatBox({
  n,
  l,
  href,
}: {
  n: string;
  l: string;
  href: string | null;
}) {
  // A zero is muted rather than dimmed. Fading the whole tile to 55% made
  // three of four tiles read as broken on a new account; greying just the
  // number keeps the row intact while still ranking what the user has.
  const empty = n === "0";
  const body = (
    <View className="items-center justify-center">
      <Text
        className="font-sans-bold"
        style={{
          fontSize: 26,
          letterSpacing: -0.4,
          color: empty ? "rgba(255,255,255,0.45)" : LIME,
        }}
      >
        {n}
      </Text>
      <Text
        className="font-sans-medium mt-1"
        numberOfLines={1}
        style={{ fontSize: 11.5, color: STAGE_TEXT_2 }}
      >
        {l}
      </Text>
    </View>
  );
  const boxClass = "flex-1 rounded-[20px]";
  const boxStyle = {
    backgroundColor: STAGE_SOFT,
    paddingHorizontal: 4,
    paddingVertical: 12,
  } as const;

  if (!href) {
    return (
      <View className={boxClass} style={boxStyle}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      onPress={() => router.push(href as Href)}
      className={`${boxClass} active:opacity-80`}
      style={boxStyle}
    >
      {body}
    </Pressable>
  );
}

function SectionLabel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Text
      className={`text-section font-serif text-ink ${className ??""}`}
    >
      {children}
    </Text>
  );
}

function EmptyActionCard({
  icon,
  title,
  detail,
  onPress,
  tone = "primary",
}: {
  icon: IonName;
  title: string;
  detail: string;
  onPress: () => void;
  tone?: "primary" | "accent";
}) {
  const accent = tone === "primary" ? PRIMARY : ACCENT_INK;
  const tint = tone === "primary" ? "#e3efe7" : "#f5ead4";
  return (
    <Pressable
      onPress={onPress}
      className="mx-4 mt-2.5 rounded-2xl bg-tile p-3.5 flex-row items-center gap-3 active:opacity-80"
    >
      <View
        className="w-10 h-10 rounded-xl items-center justify-center"
        style={{ backgroundColor: tint }}
      >
        <Ionicons name={icon} size={19} color={accent} />
      </View>
      <View className="flex-1">
        <Text className="text-[15px] font-sans-semibold text-ink">{title}</Text>
        <Text className="text-[12px] text-ink-3 leading-4 mt-0.5">{detail}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color="#6b726b" />
    </Pressable>
  );
}

/** One way in on the combined empty state. Same anatomy as EmptyActionCard,
 *  but grouped inside a single card rather than standing alone. */
function StartRow({
  icon,
  tint,
  fg,
  title,
  detail,
  onPress,
  divider,
}: {
  icon: IonName;
  tint: string;
  fg: string;
  title: string;
  detail: string;
  onPress: () => void;
  divider?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3 px-3.5 py-3.5 active:opacity-70"
      style={divider ? { borderBottomWidth: 0.5, borderColor: "#e3e7df" } : undefined}
    >
      <View
        className="w-10 h-10 rounded-xl items-center justify-center"
        style={{ backgroundColor: tint }}
      >
        <Ionicons name={icon} size={19} color={fg} />
      </View>
      <View className="flex-1">
        <Text className="text-[15px] font-sans-semibold text-ink">{title}</Text>
        <Text className="text-[12px] text-ink-3 leading-4 mt-0.5">{detail}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color="#6b726b" />
    </Pressable>
  );
}

function UpNextRow({ item }: { item: UpNextItem }) {
  return (
    <Pressable
      onPress={() => router.push(item.href as Href)}
      className="bg-tile rounded-2xl px-3.5 py-3 flex-row items-center gap-3 active:opacity-90"
    >
      <View
        className="w-[38px] h-[38px] rounded-[10px] items-center justify-center"
        style={{ backgroundColor: TONE_BG[item.tone] }}
      >
        <Ionicons name={item.icon} size={18} color={TONE_FG[item.tone]} />
      </View>
      <View className="flex-1">
        <Text
          className="text-[11px] font-sans-semibold"
          style={{ color: TONE_FG[item.tone] }}
        >
          {item.tag}
        </Text>
        <Text
          className="text-[15px] font-sans-semibold text-ink mt-0.5"
          numberOfLines={1}
        >
          {item.title}
        </Text>
        <Text className="text-[12px] text-ink-3 mt-0.5" numberOfLines={1}>
          {item.detail}
        </Text>
      </View>
      <Text className="text-[13px] font-sans-semibold text-primary">
        {item.cta}
      </Text>
    </Pressable>
  );
}

const JOB_STATUS: Record<string, { label: string; dot: string }> = {
  PENDING: { label: "Requested", dot: "#b9842c" },
  ACCEPTED: { label: "Scheduled", dot: "#1f6f43" },
  IN_PROGRESS: { label: "In progress", dot: "#1f6f43" },
  COMPLETED: { label: "Confirm to release", dot: "#b9842c" },
  CONFIRMED: { label: "Paid", dot: "#6b726b" },
  DISPUTED: { label: "Disputed", dot: "#b3261e" },
};

function ServiceJobRow({ job }: { job: VendorJob }) {
  const meta = JOB_STATUS[job.status] ?? { label: job.status, dot: "#6b726b" };
  const initials = (job.vendor?.name ?? "Vendor")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <Pressable
      onPress={() => router.push(`/service-job/${job.id}` as Href)}
      className="bg-tile rounded-2xl px-3 py-3 flex-row items-center gap-3 active:opacity-90"
    >
      <PLAvatar initials={initials || "SV"} size={36} tone="primary" />
      <View className="flex-1">
        <Text
          className="text-[15px] font-sans-semibold text-ink"
          numberOfLines={1}
        >
          {job.vendor?.name ?? "Vendor"}
        </Text>
        <Text className="text-[12px] text-ink-3" numberOfLines={1}>
          {job.title}
        </Text>
        <View className="flex-row items-center gap-1.5 mt-1">
          <View
            style={{
              width: 6,
              height: 6,
              borderRadius: 6,
              backgroundColor: meta.dot,
            }}
          />
          <Text className="text-[11px] font-sans-semibold text-ink-2">
            {meta.label}
          </Text>
        </View>
      </View>
      <View className="items-end">
        <Text
          className="font-sans-bold text-ink"
          style={{ fontSize: 17, letterSpacing: -0.3 }}
        >
          ₦{Math.round(job.vendorFee).toLocaleString("en-NG")}
        </Text>
        {job.status === "COMPLETED" && (
          <View className="mt-1 bg-primary rounded-full px-2.5 py-1">
            <Text className="text-[11px] font-sans-semibold text-white">
              Release
            </Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}
