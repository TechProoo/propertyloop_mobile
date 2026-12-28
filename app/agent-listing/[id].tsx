import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Alert } from "@/lib/dialog";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { Image } from "expo-image";
import {
  Stack,
  router,
  useFocusEffect,
  useLocalSearchParams,
  type Href,
} from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import listingsService from "@/api/services/listings";
import type { Listing } from "@/api/types";
import { Stage, StageScroll } from "@/components/stage/Stage";

const PRIMARY = "#1f6f43";
const PRIMARY_INK = "#134a2d";
const INK = "#1a2120";
const INK_2 = "#4d524f";
const INK_3 = "#6b726b";

const STATUS_UI: Record<string, { label: string; bg: string; fg: string }> = {
  ACTIVE: { label: "Live", bg: "#e3efe7", fg: PRIMARY_INK },
  PENDING_REVIEW: { label: "In review", bg: "#f5ead4", fg: "#6b4a16" },
  PAUSED: { label: "Paused", bg: "#eceee9", fg: INK_2 },
  SOLD: { label: "Sold", bg: "#1a2120", fg: "#ffffff" },
  RENTED: { label: "Rented", bg: "#1a2120", fg: "#ffffff" },
  ARCHIVED: { label: "Archived", bg: "#eceee9", fg: INK_3 },
};

export default function AgentListingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const insets = useSafeAreaInsets();

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const l = await listingsService.getById(id);
      setListing(l);
    } catch {
      setListing(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const setStatus = (status: string, confirm: { title: string; message: string; action: string }) => {
    if (!id) return;
    Alert.alert(confirm.title, confirm.message, [
      { text: "Cancel", style: "cancel" },
      {
        text: confirm.action,
        style: status === "ARCHIVED" ? "destructive" : "default",
        onPress: async () => {
          setBusy(true);
          try {
            const updated = await listingsService.update(id, { status });
            setListing(updated);
          } catch (e: any) {
            Alert.alert("Failed", e?.response?.data?.message ?? "Please try again.");
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  const remove = () => {
    if (!id) return;
    Alert.alert("Delete listing?", "This permanently removes the listing.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setBusy(true);
          try {
            await listingsService.remove(id);
            router.replace("/(agent-tabs)/listings" as Href);
          } catch (e: any) {
            Alert.alert("Failed", e?.response?.data?.message ?? "Please try again.");
            setBusy(false);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <Stage title="Listing">
<View className="flex-1 items-center justify-center">
        <Stack.Screen options={{ headerShown: false }} />
        <BouncyLoader color={PRIMARY} />
      </View>
</Stage>
    );
  }

  if (!listing) {
    return (
      <Stage title="Listing">
<View className="flex-1 items-center justify-center px-8">
        <Stack.Screen options={{ headerShown: false }} />
        <Ionicons name="albums-outline" size={34} color={INK_3} />
        <Text className="text-section font-serif text-ink mt-4">Listing not found</Text>
        <Pressable
          onPress={() => router.back()}
          className="mt-4 px-5 py-2.5 rounded-full bg-stage active:opacity-80"
        >
          <Text className="text-white text-[13px] font-sans-bold">Go back</Text>
        </Pressable>
      </View>
</Stage>
    );
  }

  const meta = STATUS_UI[listing.status] ?? STATUS_UI.PAUSED;
  const isClosed = ["SOLD", "RENTED", "ARCHIVED"].includes(listing.status);
  const soldLabel = listing.type === "RENT" ? "Mark as rented" : "Mark as sold";
  const soldStatus = listing.type === "RENT" ? "RENTED" : "SOLD";

  return (
    <Stage
      title="Listing"
      big="Your *listing*"
      right={<Pressable onPress={() => router.push(`/property/${listing.id}` as Href)} hitSlop={8}>
          <Ionicons name="open-outline" size={18} color={"#ffffff"} />
        </Pressable>}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StageScroll contentContainerStyle={{ paddingBottom: 130 }} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <View style={{ height: 210 }} className="relative">
          <Image
            source={listing.coverImage}
            style={{ width: "100%", height: "100%" }}
            contentFit="cover"
          />
          <View className="absolute top-3 left-3 px-2 py-1 rounded-full" style={{ backgroundColor: meta.bg }}>
            <Text
              className="text-[11px] font-sans-semibold"
              style={{ color: meta.fg }}
            >
              {meta.label}
            </Text>
          </View>
        </View>

        <View className="px-5 pt-4">
          <Text
            className="font-sans-bold text-ink"
            style={{ fontSize: 32, lineHeight: 40, letterSpacing: -1.2 }}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {listing.priceLabel}
            <Text className="font-sans-medium text-ink-2" style={{ fontSize: 15, letterSpacing: 0 }}>
              {listing.period ?? ""}
            </Text>
          </Text>
          <Text className="mt-1 text-[17px] font-sans-semibold text-ink" style={{ lineHeight: 23, letterSpacing: -0.3 }}>
            {listing.title}
          </Text>
          <Text className="mt-1 text-[13px] text-ink-3" numberOfLines={1}>
            {listing.location}
          </Text>

          {/* Metrics */}
          <View className="flex-row gap-2 mt-4">
            <Stat n={`${listing.viewsCount}`} l="Views" tone="primary" />
            <Stat n={`${listing.beds}`} l="Beds" />
            <Stat n={`${listing.baths}`} l="Baths" />
            {!!listing.sqft && <Stat n={`${listing.sqft}`} l="m²" />}
          </View>

          {/* Edit */}
          <Pressable
            onPress={() => router.push(`/create-listing?id=${listing.id}` as Href)}
            className="mt-5 bg-tile rounded-2xl px-3.5 py-3 flex-row items-center gap-3 active:opacity-90"
          >
            <View className="w-9 h-9 rounded-xl items-center justify-center" style={{ backgroundColor: "#e3efe7" }}>
              <Ionicons name="create-outline" size={17} color={PRIMARY} />
            </View>
            <View className="flex-1">
              <Text className="text-[15px] font-sans-semibold text-ink">Edit details</Text>
              <Text className="text-[12px] text-ink-3 mt-0.5">
                Price, photos, description, amenities
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={14} color={INK_3} />
          </Pressable>

          {/* Lifecycle */}
          <Text className="text-section font-serif text-ink mt-9 mb-3">
            Manage this listing
          </Text>
          {busy ? (
            <View className="py-4 items-center">
              <BouncyLoader color={PRIMARY} />
            </View>
          ) : (
            <View className="gap-2">
              {listing.status === "ACTIVE" && (
                <>
                  <LifecycleBtn
                    icon="pause-outline"
                    label="Pause listing"
                    onPress={() =>
                      setStatus("PAUSED", {
                        title: "Pause listing?",
                        message: "Buyers won't see it until you reactivate.",
                        action: "Pause",
                      })
                    }
                  />
                  <LifecycleBtn
                    icon="checkmark-circle-outline"
                    label={soldLabel}
                    tone="primary"
                    onPress={() =>
                      setStatus(soldStatus, {
                        title: soldLabel + "?",
                        message: "This closes the listing.",
                        action: "Confirm",
                      })
                    }
                  />
                </>
              )}
              {listing.status === "PAUSED" && (
                <LifecycleBtn
                  icon="play-outline"
                  label="Reactivate listing"
                  tone="primary"
                  onPress={() =>
                    setStatus("ACTIVE", {
                      title: "Reactivate?",
                      message: "The listing becomes visible to buyers again.",
                      action: "Reactivate",
                    })
                  }
                />
              )}
              {listing.status === "PENDING_REVIEW" && (
                <View className="bg-tile rounded-2xl px-3.5 py-3">
                  <Text className="text-[13px] text-ink-2">
                    This listing is awaiting review. You&apos;ll be notified once it goes live.
                  </Text>
                </View>
              )}
              {isClosed && (
                <View className="bg-tile rounded-2xl px-3.5 py-3">
                  <Text className="text-[13px] text-ink-2">
                    This listing is {meta.label.toLowerCase()}.
                  </Text>
                </View>
              )}
              <LifecycleBtn icon="trash-outline" label="Delete listing" destructive onPress={remove} />
            </View>
          )}
        </View>
      </StageScroll>

      {/* Sticky CTA */}
      <View
        className="absolute left-0 right-0 bottom-0 bg-cream border-line"
        style={{ borderTopWidth: 0.5, paddingHorizontal: 16, paddingTop: 14, paddingBottom: Math.max(insets.bottom, 20) + 10 }}
      >
        <Pressable
          onPress={() => router.push("/(agent-tabs)/leads" as Href)}
          className="bg-primary rounded-full items-center active:opacity-80"
          style={{ paddingVertical: 16 }}
        >
          <Text className="text-white font-sans-bold text-[15px]">
            See leads on this listing
          </Text>
        </Pressable>
      </View>
    </Stage>
  );
}

function Stat({ n, l, tone }: { n: string; l: string; tone?: "primary" }) {
  return (
    <View
      className="flex-1 rounded-2xl px-2.5 py-2.5"
      style={{ backgroundColor: tone === "primary" ? "#e3efe7" : "#f1f4ee" }}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        className="font-sans-bold"
        style={{ fontSize: 17, letterSpacing: -0.3, color: tone === "primary" ? PRIMARY_INK : INK }}
      >
        {n}
      </Text>
      <Text className="text-[11px] font-sans-medium text-ink-3 mt-0.5">
        {l}
      </Text>
    </View>
  );
}

function LifecycleBtn({
  icon,
  label,
  onPress,
  tone,
  destructive,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  tone?: "primary";
  destructive?: boolean;
}) {
  // Quiet next to the main button at the foot of the page.
  const bg = tone === "primary" ? "#e3efe7" : destructive ? "transparent" : "#f1f4ee";
  const fg = tone === "primary" ? PRIMARY_INK : destructive ? "#b3261e" : INK;
  return (
    <Pressable
      onPress={onPress}
      className="rounded-2xl px-3.5 py-3 flex-row items-center gap-3 active:opacity-90"
      style={{
        backgroundColor: bg,
      }}
    >
      <Ionicons name={icon} size={17} color={fg} />
      <Text className="text-[15px] font-sans-semibold" style={{ color: fg }}>
        {label}
      </Text>
    </Pressable>
  );
}
