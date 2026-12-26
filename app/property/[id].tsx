import { useEffect, useState } from "react";
import {
  Linking,
  Pressable,
  Share,
  Text,
  View,
} from "react-native";
import { Alert } from "@/lib/dialog";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { useVideoPlayer, VideoView } from "expo-video";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PLAvatar } from "@/components/brand/PLAvatar";
import {
  Reveal,
  RevealScrollView,
  PressableScale,
} from "@/components/anim";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import { useSharedValue } from "react-native-reanimated";
import { PropertyStage } from "@/components/property/PropertyStage";
import { PhotoViewer } from "@/components/PhotoViewer";
import { RichText } from "@/lib/richText";
import { tapLight, tapMedium } from "@/lib/haptics";
import listingsService from "@/api/services/listings";
import messagesService, { type ConversationRole } from "@/api/services/messages";
import bookmarksService from "@/api/services/bookmarks";
import { hydrateOne } from "@/lib/favourites";
import { recordListingView } from "@/lib/recentlyViewed";
import { useAuth } from "@/context/auth";
import { reportContent } from "@/lib/moderation";
import type { Listing } from "@/api/types";

const PRIMARY = "#1f6f43";
const PRIMARY_INK = "#134a2d";
const ACCENT = "#b9842c";
const INK_2 = "#4d524f";
const INK_3 = "#7f857f";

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

function daysAgo(iso: string) {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return Math.max(0, d);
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
        <Text className="text-[16px] font-sans-bold text-ink mt-4 text-center">
          This listing isn’t available
        </Text>
        <Text className="text-[13px] text-ink-3 mt-1.5 text-center leading-5">
          It may have been removed or is no longer active.
        </Text>
        <Pressable
          onPress={() => router.back()}
          className="mt-5 px-5 py-2.5 rounded-full bg-stage active:opacity-80"
        >
          <Text className="text-white text-[13px] font-sans-bold">Go back</Text>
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

  const openMap = () => {
    const query = encodeURIComponent(listing.address || listing.location);
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`).catch(() => {
      Alert.alert("Couldn't open maps", "Please try again in a moment.");
    });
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
          className="bg-cream px-5 pt-6"
          style={{
            marginTop: -24,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
          }}
        >
          {/* Tag row */}
          <View className="flex-row items-center gap-2 mb-3">
            {/* Rating badge hidden until the listing actually has a rating —
                a bare "★ 0" reads as a bad score, not "not yet rated". */}
            {(listing.rating ?? 0) > 0 && (
              <View className="bg-accent-soft px-2.5 py-1.5 rounded-full flex-row items-center gap-1">
                <Ionicons name="star" size={12} color={ACCENT} />
                <Text
                  className="text-[12.5px] font-sans-bold"
                  style={{ color: "#6b4a16" }}
                >
                  {listing.rating}
                </Text>
              </View>
            )}
            <View className="bg-cream-2 px-3 py-1.5 rounded-full">
              <Text className="text-[12px] font-sans-bold text-ink-2">
                {listing.propertyType}
              </Text>
            </View>
            <Text className="ml-auto text-[12px] font-sans-semibold text-ink-3">
              {listedDays === 0 ? "Listed today" : `Listed ${listedDays} day${listedDays === 1 ? "" : "s"} ago`}
            </Text>
          </View>

          {listing.type === "SALE" && (
            <View className="flex-row items-center justify-between rounded-2xl bg-primary-soft px-4 py-3.5">
              <Text className="text-[13px]" style={{ color: PRIMARY_INK }}>
                Open to <Text className="font-sans-bold">offers</Text>
              </Text>
              <Pressable
                onPress={() => {
                  tapLight();
                  router.push(`/comps?id=${listingId}` as Href);
                }}
                hitSlop={8}
                className="flex-row items-center gap-1"
                accessibilityRole="button"
                accessibilityLabel="See comparable sales"
              >
                <Text className="text-[13px] font-sans-bold" style={{ color: PRIMARY_INK }}>
                  Compare prices
                </Text>
                <Ionicons name="arrow-forward" size={12} color={PRIMARY_INK} />
              </Pressable>
            </View>
          )}

          {listing.type === "RENT" && (
            <View className="bg-tile rounded-2xl p-4 mt-3.5">
              <Text className="text-[15px] font-sans-bold text-ink">Estimated move-in costs</Text>
              <CostRow label="Rent" value={`${formatNaira(listing.priceNaira)} per year`} />
              <CostRow label="Agency fee · 10%" value={formatNaira(fees)} />
              <CostRow label="Legal fee · 10%" value={formatNaira(fees)} />
              <CostRow label="Caution fee · 10%" value={formatNaira(fees)} last />
            </View>
          )}

          {/* Description */}
          {!!listing.description && (
            <Reveal>
              <>
                <Text className="text-[15px] font-sans-bold text-ink mt-6 mb-2">
                  About this home
                </Text>
                <RichText
                  html={listing.description}
                  style={{
                    fontSize: 13.5,
                    lineHeight: 22,
                    color: INK_2,
                    fontFamily: "Inter_400Regular",
                  }}
                  boldStyle={{ fontFamily: "Inter_700Bold", color: "#1a2120" }}
                />
              </>
            </Reveal>
          )}

          <View className="bg-tile rounded-2xl p-4 mt-6">
            <View className="flex-row items-center justify-between">
              <View>
                <Text className="text-[15px] font-sans-bold text-ink">Listing details</Text>
                <Text className="text-[12px] text-ink-2 mt-1">ID {listing.id.slice(-8).toUpperCase()} · {listing.viewsCount.toLocaleString("en-NG")} views</Text>
                <Text className="text-[12px] text-ink-3 mt-0.5">Listed {listedDays === 0 ? "today" : `${listedDays} days ago`}</Text>
              </View>
              <Pressable onPress={openMap} className="rounded-full px-3 py-2 flex-row items-center gap-1.5" style={{ backgroundColor: "#e3efe7" }}>
                <Ionicons name="map-outline" size={14} color={PRIMARY} />
                <Text className="text-[12px] font-sans-bold text-primary">View on map</Text>
              </Pressable>
            </View>
          </View>

          {/* Features */}
          {listing.features?.length > 0 && (
            <Reveal>
              <Text className="text-[15px] font-sans-bold text-ink mt-6 mb-2.5">
                Features
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {listing.features.map((f) => (
                  <View
                    key={f}
                    className="bg-cream-2 px-3 py-2 rounded-full flex-row items-center gap-1.5"
                  >
                    <Ionicons name="checkmark-circle" size={13} color={PRIMARY} />
                    <Text className="text-[12.5px] font-sans-medium text-ink-2">
                      {f}
                    </Text>
                  </View>
                ))}
              </View>
            </Reveal>
          )}

          {/* Video tour */}
          {videos.length > 0 && (
            <Reveal>
              <Text className="text-[15px] font-sans-bold text-ink mt-6 mb-2.5">
                {videos.length > 1 ? "Video tours" : "Video tour"}
              </Text>
              <View className="gap-3">
                {videos.map((uri) => (
                  <ListingVideo key={uri} uri={uri} />
                ))}
              </View>
            </Reveal>
          )}

          {/* Listed by */}
          {listing.agent && (
            <Reveal>
              <>
                <Text className="text-[14px] font-sans-bold text-ink mt-6 mb-2.5">
                  Listed by
                </Text>
                <Pressable
                  onPress={() =>
                    router.push(`/agent-profile/${listing.agent!.id}` as Href)
                  }
                  className="bg-tile rounded-2xl p-3 flex-row items-center gap-3 active:opacity-90"
                >
                  <PLAvatar initials={initialsOf(listing.agent.name)} size={46} tone="primary" />
                  <View className="flex-1">
                    <View className="flex-row items-center gap-1.5">
                      <Text className="text-[14px] font-sans-bold text-ink">
                        {listing.agent.name}
                      </Text>
                      {listing.agent.verified && (
                        <Ionicons name="shield-checkmark" size={14} color={PRIMARY} />
                      )}
                    </View>
                    <Text className="text-xs font-sans-semibold text-ink-3 mt-0.5">
                      {[
                        listing.agent.agency,
                        listing.agent.soldRentedCount > 0
                          ? `${listing.agent.soldRentedCount} deals`
                          : null,
                        listing.agent.rating > 0
                          ? `⭐ ${listing.agent.rating}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                  </View>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      messageAgent();
                    }}
                    disabled={startingChat}
                    hitSlop={8}
                    className="w-10 h-10 rounded-full bg-primary-soft items-center justify-center active:opacity-80"
                    accessibilityRole="button"
                    accessibilityLabel="Message agent"
                  >
                    {startingChat ? (
                      <BouncyLoader size="small" color={PRIMARY} />
                    ) : (
                      <Ionicons name="chatbubble-ellipses" size={17} color={PRIMARY} />
                    )}
                  </Pressable>
                </Pressable>
              </>
            </Reveal>
          )}
        </View>
      </RevealScrollView>

      {/* ── Sticky dual CTA ─────────────────────────────────────────── */}
      <View
        className="absolute left-0 right-0 bottom-0 bg-white/95 border-line"
        style={{
          borderTopWidth: 0.5,
          paddingTop: 14,
          paddingBottom: Math.max(insets.bottom, 20) + 10,
          paddingHorizontal: 16,
        }}
      >
        {isOwnListing ? (
          <PressableScale
            onPress={() => {
              tapLight();
              router.push(`/agent-listing/${listing.id}` as Href);
            }}
            style={{ paddingVertical: 15 }}
            className="bg-stage rounded-full flex-row items-center justify-center gap-1.5"
            accessibilityRole="button"
            accessibilityLabel="Manage your listing"
          >
            <Ionicons name="create-outline" size={16} color="#ffffff" />
            <Text className="text-[14px] font-sans-bold text-white">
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
              style={{ flex: 1, paddingVertical: 15 }}
              className="bg-cream-2 rounded-full items-center"
              accessibilityRole="button"
              accessibilityLabel="Book a viewing"
            >
              <Text className="text-[14px] font-sans-bold text-ink">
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
              style={{ flex: 1, paddingVertical: 15 }}
              className="bg-primary rounded-full flex-row items-center justify-center gap-1.5"
              accessibilityRole="button"
              accessibilityLabel={primaryCta.label}
            >
              <Text className="text-[14px] font-sans-bold text-white">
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

function CostRow({
  label,
  value,
  last = false,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View
      className="flex-row items-center justify-between py-2.5"
      style={{ borderBottomWidth: last ? 0 : 0.5, borderBottomColor: "#e3e7df" }}
    >
      <Text className="text-[12.5px] text-ink-2">{label}</Text>
      <Text className="text-[12.5px] font-sans-bold text-ink">{value}</Text>
    </View>
  );
}

/**
 * A single listing video. Doesn't autoplay — the buyer taps play, so opening a
 * listing never blasts audio. Native controls give scrub/fullscreen for free.
 */
function ListingVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });

  return (
    <VideoView
      player={player}
      style={{
        width: "100%",
        aspectRatio: 16 / 9,
        borderRadius: 16,
        backgroundColor: "#000000",
      }}
      nativeControls
      allowsFullscreen
      contentFit="contain"
    />
  );
}
