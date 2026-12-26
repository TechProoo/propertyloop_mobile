import { Fragment, useEffect, useRef, useState } from "react";
import { ARTISAN_CORNER, PRODUCT_MARKETPLACE } from "@/config/features";
import {
  Linking,
  Pressable,
  Share,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import { PLAvatar } from "@/components/brand/PLAvatar";
import {
  Appear,
  PressableScale,
  SaveHeart,
  Reveal,
  RevealScrollView,
} from "@/components/anim";
import { tapLight, tapSelection } from "@/lib/haptics";
import { MODES, type Mode } from "@/mocks/home";
import listingsService from "@/api/services/listings";
import agentsService, { type PublicAgent } from "@/api/services/agents";
import type { Listing } from "@/api/types";
import { useAuth } from "@/context/auth";
import { useSelectedLocation } from "@/lib/location";
import { useRecentlyViewed } from "@/lib/recentlyViewed";
import { needsSearchPreferences } from "@/lib/profileGaps";
import { AdRail, AdSlot } from "@/components/AdSlot";
import { ProductCard } from "@/components/marketplace/ProductCard";
import marketplaceService, {
  type ProductWithStore,
} from "@/api/services/marketplace";
import Animated, {
  runOnUI,
  scrollTo,
  useAnimatedRef,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SwipeArea } from "@/components/tabs/SwipeArea";
import { Glide } from "@/components/anim/Glide";
import { HOME_KINDS, kindForMode, type HomeKind } from "@/components/listings/kinds";
import {
  CARD_GAP,
  ListingCard,
  ListingCardSkeleton,
  preloadCovers,
  shortPeriod,
} from "@/components/listings/ListingCard";
import { SideScrollView } from "@/components/tabs/chrome";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import { HomeDeck } from "@/components/deck/HomeDeck";

// The minimal shape the horizontal rail cards render — satisfied by both a full
// Listing and a stored RecentListing.
type RailListing = {
  id: string;
  title: string;
  location: string;
  priceLabel: string;
  period?: string | null;
  coverImage: string;
};

function initialsOf(name?: string | null) {
  if (!name) return "PL";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

type IonName = keyof typeof Ionicons.glyphMap;

const PRIMARY = "#1f6f43"; // brand green — accent (was blue in the reference)
const ACCENT = "#b9842c"; // gold — rating stars only
const INK_2 = "#4d524f";
const INK_3 = "#7f857f";

// Rentals at/under this yearly price power the "Affordable rentals" rail.
const AFFORDABLE_MAX = 5_000_000;
// An agent needs at least this many listings to count as a "Top agent".
const TOP_AGENT_MIN_LISTINGS = 5;

// Homes shown per tab before "View more" opens the full list.
const PREVIEW_COUNT = 5;
// Homes opened before asking a new buyer what they are looking for.
const ASK_AFTER_VIEWS = 3;

// ─────────────────────────────────────────────────────────────────
// Buyer home — swipe deck, shop and ads, then a few homes of each kind.
// ─────────────────────────────────────────────────────────────────
export default function HomeScreen() {
  const [mode, setMode] = useState<Mode>("Rent");
  // First few homes of each tab, kept so going back to a tab is instant.
  const [pages, setPages] = useState<Record<string, { items: Listing[]; total: number }>>({});
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const location = useSelectedLocation();

  // Curated rails (independent of the active mode).
  const [recent, setRecent] = useState<Listing[]>([]);
  const [affordable, setAffordable] = useState<Listing[]>([]);
  const [topAgents, setTopAgents] = useState<PublicAgent[]>([]);
  // Personal "continue where you left off" — updates the instant a listing opens.
  const recentlyViewed = useRecentlyViewed();
  const { user } = useAuth();

  const kind = kindForMode(mode);
  const pageKey = `${kind.slug}|${location ?? ""}`;
  const page = pages[pageKey];
  const loadedKeys = useRef(new Set<string>());
  useEffect(() => {
    loadedKeys.current = new Set(Object.keys(pages));
  }, [pages]);
  const listTop = useSharedValue(0);
  const scroller = useAnimatedRef<Animated.ScrollView>();
  const scrollY = useSharedValue(0);
  const stage = useSharedValue(0);
  const insets = useSafeAreaInsets();

  // Tabs hold different numbers of homes, so start the new one from its top
  // rather than wherever the last one was scrolled to.
  const showMode = (next: Mode) => {
    setMode(next);
    const above = insets.top + 100; // the heading and the tabs
    runOnUI(() => {
      "worklet";
      const top = listTop.value - above;
      if (scrollY.value > top) scrollTo(scroller, 0, Math.max(top, 0), true);
    })();
  };

  // The tab on show first, then the others, so swiping to them has no wait.
  useEffect(() => {
    let active = true;
    setError(false);
    const load = async (k: HomeKind) => {
      const res = await listingsService.list({
        ...k.params,
        sort: "newest",
        limit: PREVIEW_COUNT,
        ...(location ? { location } : {}),
      });
      if (!active) return;
      const items = res.items.slice(0, PREVIEW_COUNT);
      preloadCovers(items);
      setPages((all) => ({
        ...all,
        [`${k.slug}|${location ?? ""}`]: { items, total: res.total },
      }));
    };
    load(kind)
      .then(() => {
        for (const k of HOME_KINDS) {
          if (active && k !== kind && !loadedKeys.current.has(`${k.slug}|${location ?? ""}`)) {
            load(k).catch(() => {});
          }
        }
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [kind, reloadKey, location]);

  // Rails load once per location change — not on every mode tap.
  useEffect(() => {
    let on = true;
    const loc = location ? { location } : {};
    const empty = { items: [] as Listing[] };
    Promise.all([
      listingsService
        .list({ sort: "newest", limit: 10, ...loc })
        .catch(() => empty),
      listingsService
        .list({
          type: "RENT",
          maxPrice: AFFORDABLE_MAX,
          sort: "price_asc",
          limit: 10,
          ...loc,
        })
        .catch(() => empty),
      agentsService
        .list({ sort: "most_listings", limit: 12 })
        .catch(() => ({ items: [] as PublicAgent[] })),
    ]).then(([r, a, ag]) => {
      if (!on) return;
      setRecent(r.items ?? []);
      setAffordable(a.items ?? []);
      setTopAgents(
        (ag.items ?? [])
          .filter((x) => (x.listingsCount ?? 0) >= TOP_AGENT_MIN_LISTINGS)
          .slice(0, 10),
      );
    });
    return () => {
      on = false;
    };
  }, [location, reloadKey]);

  return (
    <View className="flex-1 bg-white">
      <StageStatusBar offset={scrollY} until={stage} />
      <RevealScrollView
        scroller={scroller}
        offset={scrollY}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="on-drag"
      >
        {/* Swipe to save. Fills the first screen; the feed starts below. */}
        <View
          onLayout={(e) => {
            stage.value = e.nativeEvent.layout.height;
          }}
        >
          <HomeDeck />
        </View>
        <QuickActions />

        {/* Put the shopping experience in the first home-feed section so it is
            visible before the long property listing grid. */}
        <Reveal>
          <MarketplaceSection />
        </Reveal>

        {/* Paid brand rail — every live HOME_BANNER campaign, scrollable.
            Was a single banner that picked one at random and dropped the
            rest; renders nothing (header included) when none are live. */}
        <Reveal>
          <AdRail placement="HOME_BANNER" />
        </Reveal>

        {/* Jump back in — recently viewed (returning users only) */}
        {recentlyViewed.length > 0 && (
          <Reveal>
            <SectionHeader title="Jump back in" />
            <ListingRail items={recentlyViewed} />
          </Reveal>
        )}

        {/* Asked once they have looked around, not at signup. */}
        {recentlyViewed.length >= ASK_AFTER_VIEWS && needsSearchPreferences(user) && (
          <Reveal>
            <SearchPreferencesCard />
          </Reveal>
        )}

        {/* The Rent/Buy/Shortlet chips sit directly on the grid they switch. They
            used to sit at the top of the screen, above the sponsored rail and
            "Jump back in", so a tap changed a grid the viewer couldn't see and
            read as if nothing had happened. */}
        <Text className="px-5 pt-6 text-[16px] font-sans-bold text-ink tracking-tight">
          {kind.title}
        </Text>
        <ModeChips active={mode} onSelect={showMode} />
        {mode === "PL stock" && <PLStockNote />}

        <View
          style={{ paddingTop: 14 }}
          onLayout={(e) => {
            listTop.value = e.nativeEvent.layout.y + 14;
          }}
        >
          <SwipeArea
            index={HOME_KINDS.indexOf(kind)}
            count={HOME_KINDS.length}
            onChange={(i) => showMode(HOME_KINDS[i].mode)}
            style={{ gap: CARD_GAP, minHeight: 320 }}
          >
          {!page ? (
            error ? (
              <ErrorState onRetry={() => setReloadKey((k) => k + 1)} />
            ) : (
              <>
                <ListingCardSkeleton />
                <ListingCardSkeleton />
              </>
            )
          ) : page.items.length === 0 ? (
            <EmptyState mode={mode} />
          ) : (
            page.items.map((h, i) => (
              <Fragment key={h.id}>
                {/* Sponsored strip before the last home. AdSlot renders null
                    with no live campaign. */}
                {i === PREVIEW_COUNT - 1 && (
                  <AdSlot placement="HOME_FEED" style={{ marginHorizontal: 16 }} />
                )}
                <Glide within={listTop}>
                  <ListingCard listing={h} />
                </Glide>
              </Fragment>
            ))
          )}
          {page && page.total > page.items.length ? (
            <PressableScale
              onPress={() => {
                tapLight();
                router.push(`/homes/${kind.slug}` as Href);
              }}
              style={{
                marginHorizontal: 16,
                height: 54,
                borderRadius: 27,
                backgroundColor: "#0b1d13",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
              }}
              accessibilityRole="button"
              accessibilityLabel={`View more, ${kind.count(page.total)}`}
            >
              <Text className="text-[14.5px] font-sans-bold text-white">View more</Text>
              <Text className="text-[13px] font-sans-medium text-white/65">
                {kind.count(page.total)}
              </Text>
              <Ionicons name="arrow-forward" size={16} color="#ffffff" />
            </PressableScale>
          ) : null}
          </SwipeArea>
        </View>

        {/* Curated rails — only render when there's something to show. */}
        {recent.length > 0 && (
          <Reveal>
            <SectionHeader title="Recently added" />
            <ListingRail items={recent} />
          </Reveal>
        )}
        {affordable.length > 0 && (
          <Reveal>
            <SectionHeader title="Affordable rentals" />
            <ListingRail items={affordable} />
          </Reveal>
        )}
        {topAgents.length > 0 && (
          <Reveal>
            <SectionHeader
              title="Top agents"
              actionLabel="View more"
              onAction={() => {
                tapLight();
                router.push("/top-agents" as Href);
              }}
            />
            <AgentRail items={topAgents} />
          </Reveal>
        )}
      </RevealScrollView>
    </View>
  );
}

function SearchPreferencesCard() {
  return (
    <PressableScale
      onPress={() => {
        tapLight();
        router.push("/buyer-preferences" as Href);
      }}
      activeScale={0.98}
      accessibilityRole="button"
      className="mx-4 mt-6 flex-row items-center gap-3 rounded-3xl bg-stage px-4 py-4"
    >
      <View className="flex-1">
        <Text className="font-sans-bold text-[16px] text-white">What are you looking for?</Text>
        <Text className="mt-1 text-[13px] leading-[18px] text-white/65">
          Tell us your areas and budget and we’ll start your feed there.
        </Text>
      </View>
      <View
        className="h-11 w-11 items-center justify-center rounded-full"
        style={{ backgroundColor: "#a3e635" }}
      >
        <Ionicons name="arrow-forward" size={18} color="#0b1d13" />
      </View>
    </PressableScale>
  );
}

function ModeChips({
  active,
  onSelect,
}: {
  active: Mode;
  onSelect: (c: Mode) => void;
}) {
  return (
    <SideScrollView
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="px-5 pt-4 gap-2.5"
    >
      {MODES.map((c) => {
        const isOn = active === c;
        return (
          <Pressable
            key={c}
            onPress={() => {
              tapSelection();
              onSelect(c);
            }}
            className={`px-[18px] rounded-full items-center justify-center ${
              isOn ? "bg-stage" : "bg-cream-2"
            }`}
            style={{ height: 40 }}
            accessibilityRole="button"
            accessibilityState={{ selected: isOn }}
            accessibilityLabel={c}
          >
            <Text
              className={`text-[13.5px] font-sans-bold ${
                isOn ? "text-white" : "text-ink-3"
              }`}
            >
              {c}
            </Text>
          </Pressable>
        );
      })}
    </SideScrollView>
  );
}

// ─────────────────────────────────────────────────────────────────
// Quick actions — the five non-property entry points
// ─────────────────────────────────────────────────────────────────
//
// These were five stacked full-width cards, each with its own filled CTA
// button, sitting between the greeting and the search field — roughly 700px
// of promo before a buyer could search for a home. They are one horizontal
// rail now: same five destinations, ~110px of height, and search moved above
// them where it belongs.
//
// The button inside each old card was redundant anyway — the whole card was
// already pressable.

// wa.me rather than the whatsapp:// scheme deliberately: the scheme would
// need LSApplicationQueriesSchemes in Info.plist to be checkable on iOS, and
// falls flat when WhatsApp isn't installed. wa.me opens the app when it's
// there and the web client when it isn't.
const SELL_WHATSAPP = "2347053053040";
const SELL_MESSAGE =
  "Hi, I'm a registered buyer on PropertyLoop and I'd like to list a property. Can we discuss?";

interface QuickAction {
  id: string;
  icon: IonName;
  tint: string;
  title: string;
  caption: string;
  a11y: string;
  /** Buyers only — agents and vendors share these tabs. */
  buyerOnly?: boolean;
  onPress: () => void;
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    id: "services",
    icon: "construct",
    tint: PRIMARY,
    title: "Services",
    caption: "Hire artisans",
    a11y: "Service Loop — hire verified artisans, paid safely via escrow",
    onPress: () => router.push("/services" as Href),
  },
  {
    id: "sell",
    icon: "logo-whatsapp",
    tint: "#25D366",
    title: "Sell",
    caption: "List with us",
    a11y: "Have a property to sell? Chat with us on WhatsApp to get it listed",
    buyerOnly: true,
    onPress: () => {
      Linking.openURL(
        `https://wa.me/${SELL_WHATSAPP}?text=${encodeURIComponent(SELL_MESSAGE)}`,
      ).catch(() => {});
    },
  },
  {
    id: "community",
    icon: "chatbubbles",
    tint: "#245a82",
    title: "Community",
    caption: "Market feed",
    a11y: "Community feed — updates, insights and projects from agents",
    onPress: () => router.push("/feed" as Href),
  },
  {
    id: "facility",
    icon: "business",
    tint: "#1f6f43",
    title: "Facilities",
    caption: "Whole buildings",
    a11y: "Facility management — HVAC, plumbing, fire and electrical for whole buildings",
    onPress: () => router.push("/facility-management" as Href),
  },
  {
    id: "advertise",
    // Info-only in-app: /advertise-info hides pricing and the external payment
    // link, keeping it App Store 3.1.1-safe on iOS.
    icon: "megaphone",
    tint: "#6b4a16",
    title: "Advertise",
    caption: "For brands",
    a11y: "Advertise with PropertyLoop — put your brand in front of home movers",
    onPress: () => router.push("/advertise-info" as Href),
  },
];

function QuickActions() {
  const { user } = useAuth();
  const actions = QUICK_ACTIONS.filter(
    (a) =>
      (!a.buyerOnly || user?.role === "BUYER") &&
      (ARTISAN_CORNER || a.id !== "services"),
  );

  return (
    <Appear delay={60} style={{ paddingTop: 18 }}>
      <SideScrollView
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 10 }}
      >
        {actions.map((a) => (
          <QuickTile key={a.id} action={a} />
        ))}
      </SideScrollView>
    </Appear>
  );
}

function QuickTile({ action }: { action: QuickAction }) {
  return (
    <PressableScale
      onPress={() => {
        tapLight();
        action.onPress();
      }}
      activeScale={0.96}
      className="rounded-2xl px-3 py-3"
      style={{
        width: 118,
        backgroundColor: "#ffffff",
        borderWidth: 1,
        borderColor: "#e3e7df",
      }}
      accessibilityRole="button"
      accessibilityLabel={action.a11y}
    >
      <View
        className="w-9 h-9 rounded-xl items-center justify-center"
        // 14% tint of the action's colour — enough to read as a chip without
        // five saturated blocks competing down the rail.
        style={{ backgroundColor: `${action.tint}24` }}
      >
        <Ionicons name={action.icon} size={18} color={action.tint} />
      </View>
      <Text
        className="text-[13px] font-sans-bold text-ink tracking-tight mt-2.5"
        numberOfLines={1}
      >
        {action.title}
      </Text>
      <Text className="text-[11px] text-ink-3 mt-0.5" numberOfLines={1}>
        {action.caption}
      </Text>
    </PressableScale>
  );
}

// ─────────────────────────────────────────────────────────────────
// Curated rails — section header + horizontal scrollers
// ─────────────────────────────────────────────────────────────────
function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View className="px-5 pt-6 flex-row items-baseline justify-between">
      <Text className="text-[16px] font-sans-bold text-ink tracking-tight">
        {title}
      </Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text className="text-xs font-sans-bold text-primary">
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function ListingRail({ items }: { items: RailListing[] }) {
  return (
    <SideScrollView
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, gap: 12 }}
    >
      {items.map((l) => (
        <ListingRailCard key={l.id} listing={l} />
      ))}
    </SideScrollView>
  );
}

function ListingRailCard({ listing }: { listing: RailListing }) {
  return (
    <PressableScale
      onPress={() => {
        tapLight();
        router.push(`/property/${listing.id}` as Href);
      }}
      activeScale={0.96}
      style={{ width: 178 }}
    >
      <View
        style={{ height: 120 }}
        className="relative rounded-2xl overflow-hidden"
      >
        <Image
          source={listing.coverImage}
          style={{ width: "100%", height: "100%" }}
          contentFit="cover"
          transition={200}
        />
        <View
          className="absolute top-2 right-2 px-2 py-0.5 rounded-full"
          style={{ backgroundColor: "rgba(26,33,32,0.8)", maxWidth: 122 }}
        >
          <Text
            numberOfLines={1}
            className="text-[11.5px] font-sans-bold text-white"
          >
            {listing.priceLabel}
            {shortPeriod(listing.period)}
          </Text>
        </View>
        <View
          className="absolute top-2 left-2 w-7 h-7 rounded-full items-center justify-center"
          style={{
            backgroundColor: "rgba(26,33,32,0.72)",
            shadowColor: "#000",
            shadowOpacity: 0.25,
            shadowRadius: 4,
            shadowOffset: { width: 0, height: 1 },
            elevation: 3,
          }}
        >
          <SaveHeart id={listing.id} size={15} />
        </View>
      </View>
      <Text
        className="text-[13px] font-sans-bold text-ink mt-1.5"
        numberOfLines={1}
      >
        {listing.title}
      </Text>
      <View className="flex-row items-center gap-1 mt-0.5">
        <Ionicons name="location" size={10} color={INK_3} />
        <Text className="text-[11px] text-ink-3 flex-1" numberOfLines={1}>
          {listing.location}
        </Text>
      </View>
    </PressableScale>
  );
}

function AgentRail({ items }: { items: PublicAgent[] }) {
  return (
    <SideScrollView
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, gap: 12 }}
    >
      {items.map((a) => (
        <AgentRailCard key={a.id} agent={a} />
      ))}
    </SideScrollView>
  );
}

function AgentRailCard({ agent }: { agent: PublicAgent }) {
  const hasRating = (agent.rating ?? 0) > 0;
  return (
    <PressableScale
      onPress={() => {
        tapLight();
        router.push(`/agent-profile/${agent.id}` as Href);
      }}
      activeScale={0.96}
      className="rounded-2xl bg-cream-2 items-center px-3 py-4"
      style={{ width: 150 }}
    >
      <PLAvatar
        initials={initialsOf(agent.name)}
        uri={agent.avatarUrl ?? undefined}
        size={56}
        tone="primary"
      />
      <Text
        className="text-[13px] font-sans-bold text-ink mt-2 text-center"
        numberOfLines={1}
      >
        {agent.name}
      </Text>
      <View className="flex-row items-center gap-1 mt-1">
        {hasRating && (
          <Reveal>
            <Ionicons name="star" size={11} color={ACCENT} />
            <Text className="text-[11px] font-sans-bold text-ink">
              {agent.rating}
            </Text>
            <Text className="text-[11px] text-ink-3">·</Text>
          </Reveal>
        )}
        <Text className="text-[11px] font-sans-semibold text-ink-3">
          {agent.listingsCount} listings
        </Text>
      </View>
    </PressableScale>
  );
}

// ─────────────────────────────────────────────────────────────────
// Loading + empty states
// ─────────────────────────────────────────────────────────────────
const PARTNER_URL = "https://propertyloop.ng/realtors/partners";

/**
 * Share the partner programme with an agent. Anybody on the home screen might
 * know one — a buyer's cousin, a vendor's client — and an agent can sell
 * PropertyLoop stock without listing anything of their own.
 */
function shareWithAgent() {
  void Share.share({
    message:
      "PropertyLoop lets agents sell its own property listings and earn " +
      `commission — free to join:\n\n${PARTNER_URL}`,
  }).catch(() => {
    // Dismissed the share sheet. Nothing to report.
  });
}

/** Sits above the PL stock grid: what these listings are, and who can sell them. */
function PLStockNote() {
  return (
    <PressableScale
      onPress={() => {
        tapLight();
        shareWithAgent();
      }}
      className="mx-5 mt-3 rounded-2xl px-4 py-3 flex-row items-center gap-3"
      style={{ backgroundColor: "#e3efe7" }}
    >
      <Ionicons name="business-outline" size={18} color={PRIMARY} />
      <View className="flex-1">
        <Text className="text-[12.5px] font-sans-bold" style={{ color: "#134a2d" }}>
          Listed by PropertyLoop
        </Text>
        <Text className="text-[11.5px] mt-0.5" style={{ color: INK_2, lineHeight: 16 }}>
          Know an agent? They can sell these and earn commission. Tap to share.
        </Text>
      </View>
      <Ionicons name="share-social-outline" size={17} color={PRIMARY} />
    </PressableScale>
  );
}

function EmptyState({ mode }: { mode: Mode }) {
  if (mode === "PL stock") {
    return (
      <View className="items-center px-6 py-10">
        <View
          className="w-16 h-16 rounded-full items-center justify-center"
          style={{ backgroundColor: "#e3efe7" }}
        >
          <Ionicons name="business-outline" size={28} color={PRIMARY} />
        </View>
        <Text className="text-[16px] font-sans-bold text-ink mt-4 text-center">
          No PropertyLoop stock yet
        </Text>
        <Text className="text-[13px] text-ink-3 mt-1.5 text-center leading-5">
          PropertyLoop&apos;s own properties land here first. Know an agent? They
          can sell them and earn commission.
        </Text>
        <Pressable
          onPress={() => {
            tapLight();
            shareWithAgent();
          }}
          className="mt-4 px-5 py-2.5 rounded-full bg-stage active:opacity-80 flex-row items-center gap-2"
        >
          <Ionicons name="share-social-outline" size={15} color="#ffffff" />
          <Text className="text-white text-[13px] font-sans-bold">Share with an agent</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View className="items-center px-6 py-10">
      <View className="w-16 h-16 rounded-full bg-cream-2 items-center justify-center">
        <Ionicons name="home-outline" size={28} color={INK_2} />
      </View>
      <Text className="text-[16px] font-sans-bold text-ink mt-4 text-center">
        {mode === "Buy"
          ? "No homes for sale yet"
          : mode === "Shortlet"
            ? "No shortlets yet"
            : "No rentals here yet"}
      </Text>
      <Text className="text-[13px] text-ink-3 mt-1.5 text-center leading-5">
        {"New verified homes land here every week — check back soon."}
      </Text>
    </View>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <View className="items-center px-6 py-10">
      <View className="w-16 h-16 rounded-full bg-cream-2 items-center justify-center">
        <Ionicons name="cloud-offline-outline" size={28} color={INK_2} />
      </View>
      <Text className="text-[16px] font-sans-bold text-ink mt-4 text-center">
        Couldn’t load homes
      </Text>
      <Text className="text-[13px] text-ink-3 mt-1.5 text-center leading-5">
        Check your connection and try again.
      </Text>
      <Pressable
        onPress={onRetry}
        className="mt-4 px-5 py-2.5 rounded-full bg-stage active:opacity-80"
      >
        <Text className="text-white text-[13px] font-sans-bold">Try again</Text>
      </Pressable>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────
// MarketplaceSection — the shopping half of the home: shop-by-category
// tiles plus a rail of fresh products, linking into the full catalogue.
// ─────────────────────────────────────────────────────────────────
const SHOP_CATEGORIES: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  tint: string;
}[] = [
  { label: "Furniture", icon: "bed-outline", tint: "#e3efe7" },
  { label: "Lighting & Decor", icon: "bulb-outline", tint: "#f5ead4" },
  { label: "Building Materials", icon: "construct-outline", tint: "#e7eef5" },
  { label: "Smart Home", icon: "home-outline", tint: "#efe7f5" },
  { label: "Tools & Hardware", icon: "hammer-outline", tint: "#f5e7e7" },
  { label: "Landscaping", icon: "leaf-outline", tint: "#e7f5ea" },
];

function MarketplaceSection() {
  const [products, setProducts] = useState<ProductWithStore[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!PRODUCT_MARKETPLACE) {
      setLoaded(true);
      return;
    }
    let on = true;
    marketplaceService
      .listProducts({ limit: 10, sort: "newest" })
      .then((res) => on && setProducts(res.items))
      .catch(() => {})
      .finally(() => on && setLoaded(true));
    return () => {
      on = false;
    };
  }, []);

  if (!PRODUCT_MARKETPLACE) return null;

  const featured = products[0];

  return (
    <View className="mt-7 bg-[#f6f4ee] pb-5 pt-6">
      <View className="px-5">
        <View className="flex-row items-center gap-2">
          <View className="h-7 w-7 items-center justify-center rounded-full bg-[#e2eddc]">
            <Ionicons name="storefront-outline" size={15} color="#1f6f43" />
          </View>
          <Text className="text-[11px] font-sans-bold text-[#57705c]">
            PropertyLoop Marketplace
          </Text>
        </View>
        <View className="mt-2.5 flex-row items-end justify-between gap-3">
          <Text className="flex-1 font-serif text-[27px] leading-[31px] text-[#17251b]">
            Make yourself{"\n"}
            <Text className="font-serif-italic text-[#38764b]">at home.</Text>
          </Text>
          <Pressable
            onPress={() => {
              tapLight();
              router.push("/marketplace" as Href);
            }}
            accessibilityRole="button"
            accessibilityLabel="Shop the marketplace"
            className="mb-1 flex-row items-center gap-1.5 rounded-full bg-[#1f6f43] px-3.5 py-2.5"
          >
            <Text className="text-[11px] font-sans-bold text-white">Shop all</Text>
            <Ionicons name="arrow-forward" size={14} color="#ffffff" />
          </Pressable>
        </View>
        <Text className="mt-1.5 text-[12px] leading-[18px] text-[#69736a]">
          Furniture, finishes and little details for every room.
        </Text>
      </View>

      <Pressable
        onPress={() => {
          tapLight();
          router.push("/marketplace" as Href);
        }}
        accessibilityRole="button"
        accessibilityLabel={
          featured ? `Shop ${featured.name}` : "Explore home and living products"
        }
        className="mx-5 mt-4 h-[184px] overflow-hidden rounded-[26px] bg-[#163a24]"
      >
        {featured ? (
          <Image
            source={{ uri: featured.image }}
            style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: "59%" }}
            contentFit="cover"
            transition={250}
          />
        ) : (
          <View className="absolute -right-3 -top-4 h-[208px] w-[208px] items-center justify-center rounded-full border border-white/10 bg-[#244c32]">
            <View className="absolute right-7 top-9 h-[108px] w-[108px] items-center justify-center rounded-[28px] bg-[#e3e8d6] shadow-lg">
              <Ionicons name="bed-outline" size={47} color="#315c3e" />
            </View>
            <View className="absolute bottom-7 left-1 h-[68px] w-[68px] items-center justify-center rounded-[21px] border border-white/15 bg-[#c3e890]">
              <Ionicons name="bulb-outline" size={30} color="#315c3e" />
            </View>
            <View className="absolute bottom-9 right-3 h-11 w-11 items-center justify-center rounded-2xl bg-[#e8c980]">
              <Ionicons name="leaf-outline" size={21} color="#315c3e" />
            </View>
          </View>
        )}
        <LinearGradient
          colors={["#163a24", "#163a24", "rgba(22,58,36,0.08)"]}
          locations={[0, 0.48, 1]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
        />
        <View className="h-full w-[60%] justify-center px-4 py-4">
          <View className="self-start rounded-full bg-white/15 px-2.5 py-1">
            <Text className="text-[11px] font-sans-bold text-[#d6e9bd]">
              The home edit
            </Text>
          </View>
          <Text className="mt-2.5 font-serif text-[21px] leading-[25px] text-white">
            Good spaces{"\n"}start with details.
          </Text>
          <View className="mt-3 flex-row items-center gap-1.5">
            <Text className="text-[11px] font-sans-semibold text-[#c3e890]">
              {featured ? "Shop featured find" : "Explore the collection"}
            </Text>
            <Ionicons name="arrow-forward" size={13} color="#c3e890" />
          </View>
        </View>
      </Pressable>

      <View className="mt-5 flex-row items-center justify-between px-5">
        <Text className="font-sans-bold text-[14px] text-[#202b23]">Shop by category</Text>
        <Pressable
          onPress={() => router.push("/marketplace" as Href)}
          accessibilityRole="button"
          className="flex-row items-center gap-1"
        >
          <Text className="text-[11px] font-sans-semibold text-[#38764b]">View all</Text>
          <Ionicons name="chevron-forward" size={13} color="#38764b" />
        </Pressable>
      </View>

      <SideScrollView
        showsHorizontalScrollIndicator={false}
        contentContainerClassName="gap-2.5 px-5 pt-3"
      >
        {SHOP_CATEGORIES.map((c) => (
          <Pressable
            key={c.label}
            onPress={() => {
              tapLight();
              router.push({ pathname: "/marketplace", params: { category: c.label } } as Href);
            }}
            className="w-[86px] items-center rounded-[20px] border border-[#e9e6dc] bg-white px-2 pb-2.5 pt-2"
            accessibilityRole="button"
            accessibilityLabel={`Shop ${c.label}`}
          >
            <View
              className="h-[48px] w-[48px] items-center justify-center rounded-[16px]"
              style={{ backgroundColor: c.tint }}
            >
              <Ionicons name={c.icon} size={22} color="#315c3e" />
            </View>
            <Text
              numberOfLines={2}
              className="mt-2 h-[28px] text-center text-[10px] font-sans-semibold leading-[13px] text-[#475249]"
            >
              {c.label}
            </Text>
          </Pressable>
        ))}
      </SideScrollView>

      {products.length > 0 && (
        <>
          <View className="mt-5 flex-row items-center justify-between px-5">
            <Text className="font-sans-bold text-[14px] text-[#202b23]">Fresh finds</Text>
            <Pressable
              onPress={() => router.push("/marketplace" as Href)}
              className="flex-row items-center gap-1"
              accessibilityRole="button"
            >
              <Text className="text-[11px] font-sans-semibold text-[#38764b]">Shop all</Text>
              <Ionicons name="chevron-forward" size={13} color="#38764b" />
            </Pressable>
          </View>
          <SideScrollView
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-3 px-5 pt-3"
          >
            {products.slice(0, 6).map((p) => (
              <ProductCard key={p.id} product={p} width={164} />
            ))}
          </SideScrollView>
        </>
      )}
      {loaded && products.length === 0 && (
        <Pressable
          onPress={() => router.push("/marketplace" as Href)}
          className="mx-5 mt-4 flex-row items-center justify-between rounded-2xl border border-[#e6e2d7] bg-white px-4 py-3"
          accessibilityRole="button"
          accessibilityLabel="Browse all marketplace categories"
        >
          <Text className="flex-1 text-[12px] leading-[18px] text-[#69736a]">
            Find trusted local stores and products for your home.
          </Text>
          <Ionicons name="arrow-forward" size={16} color="#38764b" />
        </Pressable>
      )}
    </View>
  );
}
