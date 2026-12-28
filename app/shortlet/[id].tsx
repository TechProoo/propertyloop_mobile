import { useEffect, useState } from "react";
import { Pressable, Share, Text, View } from "react-native";
import { useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { AgentCard } from "@/components/agent/AgentCard";
import { AboutHome } from "@/components/property/AboutHome";
import { HomeBar } from "@/components/property/HomeBar";
import { HomeFeatures } from "@/components/property/HomeFeatures";
import { HomePlace } from "@/components/property/HomePlace";
import listingsService from "@/api/services/listings";
import type { Listing } from "@/api/types";
import { useAuth } from "@/context/auth";
import { Reveal, RevealScrollView } from "@/components/anim";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import { LIME } from "@/components/deck/theme";
import { PhotoViewer } from "@/components/PhotoViewer";
import { PhotoHero } from "@/components/property/PhotoHero";
import { StayPicker } from "@/components/property/StayPicker";
import {
  nearestFree,
  nightsLabel,
  startingStay,
  type TakenStay,
} from "@/lib/stay";
import shortletsService from "@/api/services/shortlets";
import bookmarksService from "@/api/services/bookmarks";
import { hydrateOne, saveHome, unsaveHome, useIsSaved } from "@/lib/favourites";
import { tapLight } from "@/lib/haptics";
import { Glass } from "@/components/ui/Glass";

const PRIMARY = "#1f6f43";
const ACCENT = "#b9842c";
const INK_3 = "#6b726b";

function naira(n?: number | null) {
  return n != null ? `₦${Math.round(n).toLocaleString("en-NG")}` : "—";
}
export default function ShortletDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      setError(true);
      return;
    }
    let active = true;
    setLoading(true);
    setError(false);
    listingsService
      .getById(id)
      .then((l) => active && setListing(l))
      .catch(() => active && setError(true))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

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
        <Ionicons name="bed-outline" size={36} color={INK_3} />
        <Text className="text-section font-serif text-ink mt-4 text-center">
          This shortlet isn’t available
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

  return <ShortletDetail listing={listing} />;
}

function ShortletDetail({ listing }: { listing: Listing }) {
  const insets = useSafeAreaInsets();
  const { requireAuth, isAuthed, status } = useAuth();
  const [stay, setStay] = useState(() => startingStay());
  const [taken, setTaken] = useState<TakenStay[]>([]);
  const listingId = listing.id;
  // Without these the page still works: the server checks every request.
  useEffect(() => {
    if (!listingId) return;
    let active = true;
    shortletsService
      .taken(listingId)
      .then((t) => {
        if (!active) return;
        setTaken(t);
        setStay((s) => nearestFree(s, t));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [listingId]);
  const saved = useIsSaved(listing.id);
  // The server knows what was saved on another phone or the website.
  useEffect(() => {
    if (status !== "authed" || !listingId) return;
    let active = true;
    bookmarksService
      .checkProperty(listingId)
      .then((res) => active && hydrateOne(listingId, !!res?.bookmarked))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [listingId, status]);
  const [viewer, setViewer] = useState<number | null>(null);
  const offset = useSharedValue(0);
  const heroH = useSharedValue(0);

  // `images` already includes the cover as its first element; dedupe so a
  // repeated cover doesn't create a phantom slide.
  const gallery = Array.from(
    new Set(
      (listing.images?.length ? listing.images : [listing.coverImage]).filter(
        Boolean,
      ),
    ),
  );
  const toggleSaved = () => {
    tapLight();
    if (saved) unsaveHome(listing.id);
    else if (!saveHome(listing, isAuthed)) requireAuth("keep saving homes");
  };

  const agent = listing.agent;
  const total = listing.priceNaira * stay.nights;

  const handleShare = () =>
    Share.share({
      title: listing.title,
      message: `${listing.title} — ${listing.priceLabel}/night · ${listing.address}`,
    }).catch(() => {});

  return (
    <View className="flex-1 bg-cream">
      <Stack.Screen options={{ headerShown: false }} />
      <StageStatusBar offset={offset} until={heroH} />
      <RevealScrollView
        offset={offset}
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        <View
          onLayout={(e) => {
            heroH.value = e.nativeEvent.layout.height;
          }}
        >
          <PhotoHero
            gallery={gallery}
            offset={offset}
            overlap={24}
            onOpenPhoto={setViewer}
            actions={[
              { icon: "share-outline", label: "Share this home", onPress: handleShare },
              {
                icon: saved ? "heart" : "heart-outline",
                label: saved ? "Remove from saved" : "Save this home",
                onPress: toggleSaved,
                selected: saved,
              },
            ]}
          >
            <Text className="text-title font-serif text-white" numberOfLines={2}>
              {listing.title.trim()}
            </Text>
            <View className="mt-1 flex-row items-center gap-1">
              <Ionicons name="location-outline" size={14} color={LIME} />
              <Text
                className="text-body font-sans-medium"
                style={{ color: "rgba(255,255,255,0.82)", flexShrink: 1 }}
                numberOfLines={1}
              >
                {listing.address || listing.location}
              </Text>
            </View>
          </PhotoHero>
        </View>

        {/* Body */}
        <View
          className="bg-cream px-4 pt-6"
          style={{ marginTop: -24, borderTopLeftRadius: 24, borderTopRightRadius: 24 }}
        >
          <View className="flex-row items-end gap-4">
            <View className="flex-1">
              <Text className="text-note font-sans-medium text-ink-3">Shortlet, per night</Text>
              <Text className="mt-1 text-hero font-sans-bold text-ink" numberOfLines={1} adjustsFontSizeToFit>
                {listing.priceLabel}
              </Text>
            </View>
            {listing.verified ? <Mark icon="shield-checkmark" color={PRIMARY} text="Verified" /> : null}
            {listing.rating > 0 ? <Mark icon="star" color={ACCENT} text={String(listing.rating)} /> : null}
          </View>

          <View className="mt-8">
            <StayPicker stay={stay} taken={taken} onChange={setStay} />
          </View>

          {!!listing.description && (
            <Reveal>
              <AboutHome html={listing.description} title="About this place" />
            </Reveal>
          )}
          {listing.features?.length > 0 && (
            <Reveal>
              <HomeFeatures features={listing.features} title="What’s included" />
            </Reveal>
          )}
          <Reveal>
            <HomePlace address={listing.address} area={listing.location} />
          </Reveal>
          {agent ? (
            <Reveal>
              <Text className="mb-4 mt-8 text-section font-serif text-ink">Hosted by</Text>
              <AgentCard agent={agent} />
            </Reveal>
          ) : null}
        </View>
      </RevealScrollView>
      <HomeBar home={listing} offset={offset} until={heroH} />
      <PhotoViewer
        visible={viewer !== null}
        images={gallery}
        initialIndex={viewer ?? 0}
        onClose={() => setViewer(null)}
      />

      {/* Sticky CTA */}
      <View
        className="absolute left-0 right-0 bottom-0"
        style={{
          paddingHorizontal: 16,
          paddingTop: 16,
          paddingBottom: Math.max(insets.bottom, 24) + 8,
        }}
      >
        <Glass bar />
        <View className="flex-row items-center gap-4">
          <View className="flex-1">
            <Text className="text-note font-sans-medium text-ink-3">
              For {nightsLabel(stay.nights)}
            </Text>
            <Text
              className="text-section font-sans-bold text-ink"
            >
              {naira(total)}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              if (!requireAuth("book this stay")) return;
              router.push({
                pathname: "/shortlet-request",
                params: {
                  listingId: listing.id,
                  checkIn: stay.checkIn,
                  nights: String(stay.nights),
                  guests: String(stay.guests),
                },
              } as Href);
            }}
            className="bg-primary rounded-full active:opacity-80"
            style={{ paddingHorizontal: 24, paddingVertical: 16 }}
          >
            <Text className="text-body font-sans-bold text-white">
              Reserve
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function Mark({
  icon,
  color,
  text,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  text: string;
}) {
  return (
    <View className="mb-2 flex-row items-center gap-1">
      <Ionicons name={icon} size={16} color={color} />
      <Text className="text-body font-sans-semibold text-ink">{text}</Text>
    </View>
  );
}
