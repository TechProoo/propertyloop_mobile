import { useEffect, useState } from "react";
import {
  Pressable,
  Share,
  Text,
  View,
} from "react-native";
import { Alert } from "@/lib/dialog";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Reveal,
  RevealScrollView,
  PressableScale,
} from "@/components/anim";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import { useSharedValue } from "react-native-reanimated";
import { PropertyStage } from "@/components/property/PropertyStage";
import { PhotoViewer } from "@/components/PhotoViewer";
import { AboutHome } from "@/components/property/AboutHome";
import { HomeBar } from "@/components/property/HomeBar";
import { HomeFeatures } from "@/components/property/HomeFeatures";
import { HomePlace } from "@/components/property/HomePlace";
import { HomeVideos } from "@/components/property/HomeVideos";
import { AgentCard } from "@/components/agent/AgentCard";
import { LIME, LIME_INK } from "@/components/deck/theme";
import { tapLight, tapMedium } from "@/lib/haptics";
import listingsService from "@/api/services/listings";
import messagesService, { type ConversationRole } from "@/api/services/messages";
import bookmarksService from "@/api/services/bookmarks";
import { hydrateOne } from "@/lib/favourites";
import { recordListingView } from "@/lib/recentlyViewed";
import { useAuth } from "@/context/auth";
import { reportContent } from "@/lib/moderation";
import type { Listing } from "@/api/types";
import { Glass } from "@/components/ui/Glass";

const PRIMARY = "#1f6f43";
const INK_3 = "#6b726b";

function daysAgo(iso: string) {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return Math.max(0, d);
}

function listedAgo(days: number) {
  if (days < 1) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  return `${Math.floor(days / 30)} months ago`;
}

function formatNaira(amount: number) {
  return `₦${Math.round(amount).toLocaleString("en-NG")}`;
}

export default function ListingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { status } = useAuth();
  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError(false);
    listingsService
      .getById(id)
      .then((l) => {
        if (!active) return;
        setListing(l);
        // Remember it for the Home "Jump back in" rail.
        recordListingView({
          id: l.id,
          title: l.title,
          location: l.location,
          priceLabel: l.priceLabel,
          period: l.period,
          coverImage: l.coverImage,
          verified: l.verified,
        });
      })
      .catch(() => active && setError(true))
      .finally(() => active && setLoading(false));
    // Sync this listing's saved state with the server so the heart reflects
    // the truth even if the global launch-sync was skipped or failed. Guests
    // have no saved state, so skip rather than fire a doomed authed request.
    if (status === "authed") {
      bookmarksService
        .checkProperty(id)
        .then((res) => active && hydrateOne(id, !!res?.bookmarked))
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [id, status]);

  if (loading) {
    return (
      <View className="flex-1 bg-cream items-center justify-center">
        <Stack.Screen options={{ headerShown: false }} />
        <BouncyLoader color={PRIMARY} />
      </View>
    );
  }

  if (error || !listing) {
    return (
      <View className="flex-1 bg-cream items-center justify-center px-8">
        <Stack.Screen options={{ headerShown: false }} />
        <Ionicons name="home-outline" size={36} color={INK_3} />
        <Text className="text-section font-serif text-ink mt-4 text-center">
          This listing isn’t available
        </Text>
        <Text className="text-note text-ink-3 mt-2 text-center">
          It may have been removed or is no longer active.
        </Text>
        <Pressable
          onPress={() => router.back()}
          className="mt-6 px-4 py-2 rounded-full bg-stage active:opacity-80"
        >
          <Text className="text-white text-body font-sans-bold">Go back</Text>
        </Pressable>
      </View>
    );
  }

  return <ListingDetail listing={listing} listingId={id!} />;
}

function ListingDetail({
  listing,
  listingId,
}: {
  listing: Listing;
  listingId: string;
}) {
  const { user, requireAuth } = useAuth();
  const insets = useSafeAreaInsets();
  const offset = useSharedValue(0);
  const stage = useSharedValue(0);
  const [startingChat, setStartingChat] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const listedDays = daysAgo(listing.createdAt);
  const fees = listing.type === "RENT" ? Math.round(listing.priceNaira * 0.1) : 0;

  // `images` already includes the cover as its first element; fall back to the
  // cover alone when the array is missing. Dedupe so a duplicated cover doesn't
  // create a phantom slide.
  const gallery = Array.from(
    new Set(
      (listing.images?.length ? listing.images : [listing.coverImage]).filter(
        Boolean,
      ),
    ),
  );

  // Videos attached to the listing. `videoUrls` is the source of truth;
  // `videoUrl` is the legacy single-video field. Dedupe and drop empties.
  const videos = Array.from(
    new Set(
      (listing.videoUrls?.length
        ? listing.videoUrls
        : listing.videoUrl
          ? [listing.videoUrl]
          : []
      ).filter(Boolean),
    ),
  );

  const messageAgent = async () => {
    if (!listing.agent || startingChat) return;
    if (!requireAuth("message this agent")) return;
    if (!user) return;
    setStartingChat(true);
    try {
      const conv = await messagesService.createOrFind({
        recipientId: listing.agent.id,
        recipientRole: "AGENT",
        senderRole: user.role as ConversationRole,
        listingId: listing.id,
      });
      router.push(`/conversation/${conv.conversationId}` as Href);
    } catch (e: any) {
      Alert.alert(
        "Couldn't start chat",
        e?.response?.data?.message ?? "Please try again.",
      );
    } finally {
      setStartingChat(false);
    }
  };

  const handleShare = () => {
    tapLight();
    Share.share({
      title: listing.title,
      message: `${listing.title} — ${listing.priceLabel} · ${listing.location}`,
    }).catch(() => {});
  };

  const primaryCta =
    listing.type === "SALE"
      ? { label: "Make an offer", pathname: "/make-offer" }
      : listing.type === "SHORTLET"
        ? { label: "Book stay", pathname: "/shortlet-request" }
        : { label: "Apply to rent", pathname: "/rental-application" };

  // An agent viewing their own listing can't book a viewing or make an
  // offer/apply on it — those are buyer actions. Public profile ids equal the
  // owner's user id (same convention as the vendor profile screen), so a direct
  // id match identifies the owner. Show a manage shortcut instead of the CTAs.
  const isOwnListing = !!user && !!listing.agent && user.id === listing.agent.id;

  return (
    <View className="flex-1 bg-cream">
      <Stack.Screen options={{ headerShown: false }} />
      <StageStatusBar offset={offset} until={stage} />
      <RevealScrollView
        offset={offset}
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        <View
          onLayout={(e) => {
            stage.value = e.nativeEvent.layout.height;
          }}
        >
        <PropertyStage
          listing={listing}
          gallery={gallery}
          offset={offset}
          own={isOwnListing}
          messaging={startingChat}
          onOpenPhoto={(index) => {
            setViewerIndex(index);
            setViewerOpen(true);
          }}
          onReport={() => reportContent("LISTING", listing.id, listing.title)}
          onShare={handleShare}
          onMessage={messageAgent}
        />
        </View>

        {/* ── Body ─────────────────────────────────────────────────── */}
        <View
          className="bg-cream px-4 pt-6"
          style={{
            marginTop: -24,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
          }}
        >
          <View className="flex-row">
            <Fact label="Home type" value={listing.propertyType} />
            <Fact
              label="Listed"
              value={listedAgo(listedDays)}
              line
            />
            {/* A bare "★ 0" reads as a bad score, not "not yet rated". */}
            {(listing.rating ?? 0) > 0 ? (
              <Fact label="Rating" value={`★ ${listing.rating}`} line />
            ) : (
              <Fact label="Listing ID" value={listing.id.slice(-8).toUpperCase()} line />
            )}
          </View>

          {listing.type === "SALE" && (
            <PressableScale
              onPress={() => {
                tapLight();
                router.push(`/comps?id=${listingId}` as Href);
              }}
              activeScale={0.98}
              className="mt-6 flex-row items-center gap-4 rounded-3xl p-4"
              style={{ backgroundColor: LIME }}
              accessibilityRole="button"
              accessibilityLabel="Open to offers. Compare with similar homes"
            >
              <View className="flex-1">
                <Text className="text-ask font-sans-bold" style={{ color: LIME_INK }}>
                  Open to offers
                </Text>
                <Text className="mt-1 text-body font-sans-medium" style={{ color: LIME_INK }}>
                  See what similar homes are asking first
                </Text>
              </View>
              <View className="h-12 w-12 items-center justify-center rounded-full bg-stage">
                <Ionicons name="arrow-forward" size={18} color={LIME} />
              </View>
            </PressableScale>
          )}

          {listing.type === "RENT" && (
            <View className="mt-6 rounded-3xl p-4" style={{ backgroundColor: "#e3efe7" }}>
              <Text className="text-body font-sans-semibold text-primary-ink">Estimated to move in</Text>
              <Text className="mt-1 text-title font-sans-bold text-ink" numberOfLines={1} adjustsFontSizeToFit>
                {formatNaira(listing.priceNaira + fees * 3)}
              </Text>
              <View className="mt-4 flex-row gap-1" style={{ height: 8 }}>
                <View style={{ flex: 10, borderRadius: 4, backgroundColor: PRIMARY }} />
                {[0.8, 0.6, 0.4].map((o) => (
                  <View key={o} style={{ flex: 1, borderRadius: 4, backgroundColor: PRIMARY, opacity: o }} />
                ))}
              </View>
              <View className="mt-2">
                <CostRow label="First year’s rent" value={formatNaira(listing.priceNaira)} />
                <CostRow label="Agency fee, 10%" value={formatNaira(fees)} />
                <CostRow label="Legal fee, 10%" value={formatNaira(fees)} />
                <CostRow label="Caution fee, 10%" value={formatNaira(fees)} />
              </View>
            </View>
          )}

          {!!listing.description && (
            <Reveal>
              <AboutHome html={listing.description} />
            </Reveal>
          )}
          {listing.features?.length > 0 && (
            <Reveal>
              <HomeFeatures features={listing.features} />
            </Reveal>
          )}
          {videos.length > 0 && (
            <Reveal>
              <HomeVideos videos={videos} />
            </Reveal>
          )}
          <Reveal>
            <HomePlace address={listing.address} area={listing.location} />
          </Reveal>
          {listing.agent && (
            <Reveal>
              <Text className="mb-4 mt-8 text-section font-serif text-ink">Listed by</Text>
              <AgentCard
                agent={listing.agent}
                busy={startingChat}
                onMessage={isOwnListing ? undefined : messageAgent}
              />
            </Reveal>
          )}
        </View>
      </RevealScrollView>
      <HomeBar home={listing} offset={offset} until={stage} />

      {/* ── Sticky dual CTA ─────────────────────────────────────────── */}
      <View
        className="absolute left-0 right-0 bottom-0"
        style={{
          paddingTop: 16,
          paddingBottom: Math.max(insets.bottom, 24) + 8,
          paddingHorizontal: 16,
        }}
      >
        <Glass bar />
        {isOwnListing ? (
          <PressableScale
            onPress={() => {
              tapLight();
              router.push(`/agent-listing/${listing.id}` as Href);
            }}
            style={{ paddingVertical: 16 }}
            className="bg-stage rounded-full flex-row items-center justify-center gap-2"
            accessibilityRole="button"
            accessibilityLabel="Manage your listing"
          >
            <Ionicons name="create-outline" size={16} color="#ffffff" />
            <Text className="text-body font-sans-bold text-white">
              Manage your listing
            </Text>
          </PressableScale>
        ) : (
          <View className="flex-row gap-2">
            <PressableScale
              onPress={() => {
                tapLight();
                if (!requireAuth("book a viewing")) return;
                router.push({
                  pathname: "/book-viewing",
                  params: { listingId: listing.id },
                } as Href);
              }}
              style={{ flex: 1, paddingVertical: 16 }}
              className="bg-cream-2 rounded-full items-center"
              accessibilityRole="button"
              accessibilityLabel="Book a viewing"
            >
              <Text className="text-row font-sans-semibold text-ink">
                Book a viewing
              </Text>
            </PressableScale>
            <PressableScale
              onPress={() => {
                tapMedium();
                if (!requireAuth(primaryCta.label.toLowerCase())) return;
                router.push({
                  pathname: primaryCta.pathname,
                  params: { listingId: listing.id },
                } as Href);
              }}
              style={{ flex: 1, paddingVertical: 16 }}
              className="bg-primary rounded-full flex-row items-center justify-center gap-2"
              accessibilityRole="button"
              accessibilityLabel={primaryCta.label}
            >
              <Text className="text-body font-sans-bold text-white">
                {primaryCta.label}
              </Text>
              <Ionicons name="arrow-forward" size={15} color="#ffffff" />
            </PressableScale>
          </View>
        )}
      </View>

      {/* Full-screen photo viewer */}
      <PhotoViewer
        visible={viewerOpen}
        images={gallery}
        initialIndex={viewerIndex}
        onClose={() => setViewerOpen(false)}
      />
    </View>
  );
}

function Fact({ label, value, line = false }: { label: string; value: string; line?: boolean }) {
  return (
    <View
      className="flex-1"
      style={line ? { borderLeftWidth: 1, borderLeftColor: "#e3e7df", paddingLeft: 16 } : undefined}
    >
      <Text className="text-note font-sans-medium text-ink-3">{label}</Text>
      <Text className="mt-1 text-body font-sans-bold text-ink" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

function CostRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="mt-2 flex-row items-center justify-between">
      <Text className="text-body text-ink-2">{label}</Text>
      <Text className="text-body font-sans-semibold text-ink">{value}</Text>
    </View>
  );
}
