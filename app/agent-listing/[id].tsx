import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Alert } from "@/lib/dialog";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { LinearGradient } from "expo-linear-gradient";
import { PressableScale } from "@/components/anim";
import { HomePhoto } from "@/components/deck/HomePhoto";
import { LIME, LIME_INK } from "@/components/deck/theme";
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
import { Glass } from "@/components/ui/Glass";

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
          className="mt-4 px-4 py-2 rounded-full bg-stage active:opacity-80"
        >
          <Text className="text-white text-body font-sans-bold">Go back</Text>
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
      <StageScroll contentContainerStyle={{ paddingBottom: 136 }} showsVerticalScrollIndicator={false}>
        <View className="px-4">
          <View style={{ height: 344, borderRadius: 28, overflow: "hidden" }}>
            <HomePhoto source={listing.coverImage} inset={120} style={{ flex: 1 }} />
            <LinearGradient
              pointerEvents="none"
              colors={["rgba(11,29,19,0)", "rgba(11,29,19,0.86)", "rgba(11,29,19,0.96)"]}
              locations={[0, 0.5, 1]}
              style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 208 }}
            />
            <View className="absolute left-4 top-4 rounded-full px-4 py-2" style={{ backgroundColor: meta.bg }}>
              <Text className="text-note font-sans-bold" style={{ color: meta.fg }}>
                {meta.label}
              </Text>
            </View>
            <View className="absolute bottom-4 left-4 right-4">
              <Text className="text-hero font-sans-bold text-white" numberOfLines={1} adjustsFontSizeToFit>
                {listing.priceLabel}
                <Text className="text-row font-sans-medium" style={{ letterSpacing: 0 }}>
                  {listing.period ?? ""}
                </Text>
              </Text>
              <Text className="mt-1 text-row font-sans-semibold text-white" numberOfLines={2}>
                {listing.title.trim()}
              </Text>
              <Text className="mt-1 text-note font-sans-medium text-white/70" numberOfLines={1}>
                {listing.location}
              </Text>
            </View>
          </View>

          {/* Unknown counts are saved as 0, so a zero is left out. */}
          <View className="mt-6 flex-row">
            {[
              { n: listing.viewsCount.toLocaleString("en-NG"), l: listing.viewsCount === 1 ? "View" : "Views" },
              listing.beds > 0 && { n: String(listing.beds), l: listing.beds === 1 ? "Bed" : "Beds" },
              listing.baths > 0 && { n: String(listing.baths), l: listing.baths === 1 ? "Bath" : "Baths" },
              !!listing.sqft && { n: String(listing.sqft), l: "m²" },
            ]
              .filter((x): x is { n: string; l: string } => !!x)
              .map((x, i) => (
                <View
                  key={x.l}
                  className="flex-1"
                  style={i ? { borderLeftWidth: 1, borderLeftColor: "#e3e7df", paddingLeft: 16 } : undefined}
                >
                  <Text className="text-section font-sans-bold text-ink" numberOfLines={1} adjustsFontSizeToFit>
                    {x.n}
                  </Text>
                  <Text className="text-note font-sans-medium text-ink-3">{x.l}</Text>
                </View>
              ))}
          </View>

          <PressableScale
            onPress={() => router.push(`/create-listing?id=${listing.id}` as Href)}
            activeScale={0.98}
            className="mt-6 flex-row items-center gap-4 rounded-3xl p-4"
            style={{ backgroundColor: LIME }}
            accessibilityRole="button"
          >
            <View className="flex-1">
              <Text className="text-ask font-sans-bold" style={{ color: LIME_INK }}>
                Edit this listing
              </Text>
              <Text className="mt-1 text-body font-sans-medium" style={{ color: LIME_INK }}>
                Price, photos, description and features
              </Text>
            </View>
            <View className="h-12 w-12 items-center justify-center rounded-full bg-stage">
              <Ionicons name="create-outline" size={18} color={LIME} />
            </View>
          </PressableScale>

          {/* Lifecycle */}
          <Text className="text-section font-serif text-ink mt-8 mb-4">
            {isClosed || listing.status === "PENDING_REVIEW" ? "Where it stands" : "Manage this listing"}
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
                <View className="bg-tile rounded-2xl px-4 py-4">
                  <Text className="text-body text-ink-2">
                    This listing is awaiting review. You&apos;ll be notified once it goes live.
                  </Text>
                </View>
              )}
              {isClosed && (
                <View className="bg-tile rounded-2xl px-4 py-4">
                  <Text className="text-body text-ink-2">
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
        className="absolute left-0 right-0 bottom-0"
        style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: Math.max(insets.bottom, 24) + 8 }}
      >
        <Glass bar />
        <Pressable
          onPress={() => router.push("/(agent-tabs)/leads" as Href)}
          className="bg-primary rounded-full items-center active:opacity-80"
          style={{ paddingVertical: 16 }}
        >
          <Text className="text-white font-sans-bold text-row">
            See leads on this listing
          </Text>
        </Pressable>
      </View>
    </Stage>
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
  const fg = destructive ? "#b3261e" : INK;
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-4 py-2 active:opacity-60"
      accessibilityRole="button"
    >
      <View
        className="h-12 w-12 items-center justify-center rounded-full"
        style={{ backgroundColor: destructive ? "#fdecea" : tone === "primary" ? "#e3efe7" : "#eceee9" }}
      >
        <Ionicons name={icon} size={20} color={tone === "primary" ? PRIMARY_INK : fg} />
      </View>
      <Text className="flex-1 text-row font-sans-semibold" style={{ color: fg }}>
        {label}
      </Text>
      <Ionicons name="chevron-forward" size={16} color={INK_3} />
    </Pressable>
  );
}
