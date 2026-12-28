import { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Alert } from "@/lib/dialog";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { Image } from "expo-image";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PLAvatar } from "@/components/brand/PLAvatar";
import agentsService from "@/api/services/agents";
import messagesService, { type ConversationRole } from "@/api/services/messages";
import { useAuth } from "@/context/auth";
import { blockUser, reportContent } from "@/lib/moderation";
import { LIME, STAGE_SOFT, STAGE_TEXT_2 } from "@/components/deck/theme";
import { Stage, StageScroll } from "@/components/stage/Stage";

const PRIMARY = "#1f6f43";
const PRIMARY_INK = "#134a2d";
const ACCENT = "#b9842c";

function initialsOf(name?: string | null) {
  if (!name) return "PL";
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}
function naira(n?: number) {
  return n != null ? `₦${Math.round(n).toLocaleString("en-NG")}` : "—";
}

export default function PublicAgentProfileScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { user, requireAuth } = useAuth();
  const [agent, setAgent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!id) { setLoading(false); return; }
    let on = true;
    agentsService.getPublic(id)
      .then((a) => on && setAgent(a))
      .catch(() => {})
      .finally(() => on && setLoading(false));
    return () => { on = false; };
  }, [id]);

  const messageAgent = async () => {
    if (!id || starting) return;
    if (!requireAuth("message this agent")) return;
    if (!user) return;
    setStarting(true);
    try {
      const conv = await messagesService.createOrFind({
        recipientId: id,
        recipientRole: "AGENT",
        senderRole: user.role as ConversationRole,
      });
      router.push(`/conversation/${conv.conversationId}` as Href);
    } catch (e: any) {
      Alert.alert("Couldn't start chat", e?.response?.data?.message ?? "Please try again.");
    } finally {
      setStarting(false);
    }
  };

  if (loading) {
    return (
      <Stage title="Agent profile" slim>
<View className="flex-1 items-center justify-center">
        <Stack.Screen options={{ headerShown: false }} />
        <BouncyLoader color={PRIMARY} />
      </View>
</Stage>
    );
  }
  if (!agent) {
    return (
      <Stage title="Agent profile" slim>
<View className="flex-1 items-center justify-center px-8">
        <Stack.Screen options={{ headerShown: false }} />
        <Text className="text-section font-serif text-ink">Agent not found</Text>
        <Pressable onPress={() => router.back()} className="mt-4 px-5 py-2.5 rounded-full bg-stage active:opacity-80">
          <Text className="text-white text-[13px] font-sans-bold">Go back</Text>
        </Pressable>
      </View>
</Stage>
    );
  }

  const listings: any[] = agent.activeListings ?? [];
  const reviews: any[] = agent.reviews ?? [];
  const specialties: string[] = agent.specialty ?? [];
  const hasUsefulBio = (agent.bio ?? "").trim().length > 12;

  return (
    <Stage
      title="Agent profile"
      big={`*${agent.name}*`}
      body={agent.agency || undefined}
      aside={
        <View className="rounded-full p-[3px]" style={{ backgroundColor: LIME }}>
          {agent.avatarUrl ? (
            <Image
              source={agent.avatarUrl}
              style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: "#ffffff" }}
              contentFit="cover"
            />
          ) : (
            <PLAvatar initials={initialsOf(agent.name)} size={72} tone="primary" />
          )}
        </View>
      }
      extra={
        <>
          <View className="flex-row flex-wrap items-center gap-2">
            <TopPill
              icon={agent.verified ? "shield-checkmark" : "person-outline"}
              label={agent.verified ? "Verified agent" : "PropertyLoop agent"}
            />
            {/* Hidden until the agent has reviews, so nobody shows "0". */}
            {reviews.length > 0 && (
              <TopPill
                icon="star"
                label={`${agent.rating} · ${reviews.length} ${reviews.length === 1 ? "review" : "reviews"}`}
              />
            )}
          </View>
          {/* Only what the agent has earned; a "0" would read as a negative. */}
          {((agent.yearsExperience ?? 0) > 0 ||
            (agent.soldRentedCount ?? 0) > 0 ||
            (agent.listingsCount ?? 0) > 0) && (
            <View className="flex-row gap-2 mt-3.5">
              {(agent.listingsCount ?? 0) > 0 && <Stat n={`${agent.listingsCount}`} l="Listings" />}
              {(agent.soldRentedCount ?? 0) > 0 && <Stat n={`${agent.soldRentedCount}`} l="Closed" />}
              {(agent.yearsExperience ?? 0) > 0 && <Stat n={`${agent.yearsExperience}y`} l="Experience" />}
            </View>
          )}
        </>
      }
      right={<Pressable
          onPress={() => {
            if (!id) return;
            Alert.alert(agent.name, undefined, [
              {
                text: `Report ${agent.name}`,
                onPress: () => reportContent("AGENT", id, agent.name),
              },
              {
                text: `Block ${agent.name}`,
                style: "destructive",
                onPress: () => blockUser(id, agent.name, () => router.back()),
              },
              { text: "Cancel", style: "cancel" },
            ]);
          }}
          className="w-9 h-9 rounded-full bg-white/10 items-center justify-center"
          accessibilityRole="button"
          accessibilityLabel="Report or block"
        >
          <Ionicons name="ellipsis-horizontal" size={16} color={"#ffffff"} />
        </Pressable>}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StageScroll contentContainerStyle={{ paddingBottom: 130 }} showsVerticalScrollIndicator={false}>
        {/* Bio */}
        <View className="px-5">
          {hasUsefulBio && (
            <>
              <Text className="text-section font-serif text-ink mb-3">About</Text>
              <Text className="text-[14px] text-ink-2 leading-5">{agent.bio}</Text>
            </>
          )}

          {!hasUsefulBio && (
            <View className="bg-tile rounded-2xl p-4">
              <Text className="text-[14px] font-sans-semibold text-ink">A local property specialist</Text>
              <Text className="text-[12px] text-ink-3 leading-5 mt-1">
                Browse active listings or message {agent.name?.split(" ")[0] ?? "this agent"} to discuss your property search.
              </Text>
            </View>
          )}

          {specialties.length > 0 && (
            <View className="flex-row gap-2 flex-wrap mt-4">
              {specialties.map((s) => (
                <View key={s} className="px-3 py-1.5 rounded-full" style={{ backgroundColor: "#e3efe7" }}>
                  <Text className="text-[12px] font-sans-semibold" style={{ color: PRIMARY_INK }}>{s}</Text>
                </View>
              ))}
            </View>
          )}

          {listings.length > 0 && (
            <Text className="text-section font-serif text-ink mt-9 mb-3">
              {listings.length} active listings
            </Text>
          )}
        </View>

        {listings.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
            {listings.map((l) => (
              <Pressable
                key={l.id}
                onPress={() => router.push(`/property/${l.id}` as Href)}
                className="bg-tile rounded-2xl overflow-hidden active:opacity-90"
                style={{ width: 210, }}
              >
                <Image source={l.coverImage} style={{ width: "100%", height: 136 }} contentFit="cover" />
                <View className="px-3.5 py-3">
                  <Text className="font-sans-bold text-ink" style={{ fontSize: 17, letterSpacing: -0.3 }}>
                    {l.priceLabel ?? naira(Number(l.priceNaira))}
                  </Text>
                  <Text className="text-[12px] font-sans-semibold text-ink mt-0.5" numberOfLines={2} style={{ lineHeight: 16 }}>{l.title}</Text>
                  <Text className="text-[11px] text-ink-3 mt-0.5" numberOfLines={1}>{l.location}</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {/* Reviews */}
        {reviews.length > 0 && (
          <View className="px-5 mt-6">
            <Text className="text-section font-serif text-ink mb-3">Recent reviews</Text>
            <View className="gap-2.5">
              {reviews.map((r, idx) => (
                <View key={r.id ?? idx} className="bg-tile rounded-2xl p-3.5">
                  <View className="flex-row items-center gap-2.5">
                    <PLAvatar initials={initialsOf(r.reviewerName ?? r.clientName)} size={32} tone="primary" />
                    <View className="flex-1">
                      <Text className="text-[14px] font-sans-semibold text-ink">{r.reviewerName ?? r.clientName ?? "Buyer"}</Text>
                      <View className="flex-row items-center gap-1 mt-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Ionicons key={i} name={i < Math.round(r.rating) ? "star" : "star-outline"} size={11} color={ACCENT} />
                        ))}
                      </View>
                    </View>
                  </View>
                  {!!(r.comment ?? r.body) && (
                    <Text className="text-[13px] text-ink-2 mt-2 leading-5">{r.comment ?? r.body}</Text>
                  )}
                </View>
              ))}
            </View>
          </View>
        )}
      </StageScroll>

      {/* Sticky CTA */}
      <View
        className="absolute left-0 right-0 bottom-0 bg-cream"
        style={{
          paddingHorizontal: 20,
          paddingTop: 14,
          paddingBottom: Math.max(insets.bottom, 20) + 10,
          shadowColor: "#1a2120",
          shadowOpacity: 0.06,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: -4 },
          elevation: 12,
        }}
      >
        <Pressable
          onPress={messageAgent}
          disabled={starting}
          className="bg-primary rounded-full items-center active:opacity-80"
          style={{ paddingVertical: 16, opacity: starting ? 0.6 : 1 }}
        >
          <Text className="text-white font-sans-bold text-[15px]">{starting ? "Opening…" : "Message agent"}</Text>
        </Pressable>
      </View>
    </Stage>
  );
}

function Stat({ n, l }: { n: string; l: string }) {
  return (
    <View className="flex-1 rounded-2xl items-center py-3" style={{ backgroundColor: STAGE_SOFT }}>
      <Text className="font-sans-bold" style={{ fontSize: 21, letterSpacing: -0.3, color: LIME }}>
        {n}
      </Text>
      <Text className="text-[12px] font-sans-semibold mt-0.5" style={{ color: STAGE_TEXT_2 }}>
        {l}
      </Text>
    </View>
  );
}

function TopPill({ icon, label }: { icon: keyof typeof Ionicons.glyphMap; label: string }) {
  return (
    <View
      className="flex-row items-center gap-1.5 rounded-full px-3 py-1.5"
      style={{ backgroundColor: STAGE_SOFT }}
    >
      <Ionicons name={icon} size={12} color={LIME} />
      <Text className="text-[12px] font-sans-semibold text-white">{label}</Text>
    </View>
  );
}
