import { useEffect, useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { Alert } from "@/lib/dialog";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AgentFace } from "@/components/agent/AgentFace";
import { PressableScale, Reveal } from "@/components/anim";
import { PhotoTile } from "@/components/listings/PhotoTile";
import { EmptyScene } from "@/components/ui/EmptyScene";
import agentsService from "@/api/services/agents";
import messagesService, { type ConversationRole } from "@/api/services/messages";
import { useAuth } from "@/context/auth";
import { blockUser, reportContent } from "@/lib/moderation";
import { LIME, LIME_INK, STAGE_SOFT, STAGE_TEXT_2 } from "@/components/deck/theme";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { Glass } from "@/components/ui/Glass";

const PRIMARY = "#1f6f43";

/** Homes shown before "View more", and added by each press. */
const STEP = 6;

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
  const { width } = useWindowDimensions();
  const [shown, setShown] = useState(STEP);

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
        <Pressable onPress={() => router.back()} className="mt-4 px-4 py-2 rounded-full bg-stage active:opacity-80">
          <Text className="text-white text-body font-sans-bold">Go back</Text>
        </Pressable>
      </View>
</Stage>
    );
  }

  const listings: any[] = agent.activeListings ?? [];
  const reviews: any[] = agent.reviews ?? [];
  const specialties: string[] = agent.specialty ?? [];
  const first: string = agent.name?.trim().split(/\s+/)[0] || "this agent";
  const hasUsefulBio = (agent.bio ?? "").trim().length > 12;

  return (
    <Stage
      title="Agent profile"
      big={`*${agent.name}*`}
      body={agent.agency || undefined}
      aside={
        <AgentFace name={agent.name} uri={agent.avatarUrl} size={72} />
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
            <View className="flex-row gap-2 mt-4">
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
          className="w-10 h-10 rounded-full bg-white/10 items-center justify-center"
          accessibilityRole="button"
          accessibilityLabel="Report or block"
        >
          <Ionicons name="ellipsis-horizontal" size={16} color={"#ffffff"} />
        </Pressable>}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StageScroll contentContainerStyle={{ paddingBottom: 136 }} showsVerticalScrollIndicator={false}>
        <View className="px-4">
          {hasUsefulBio && (
            <View className="mt-2">
              <Text className="mb-4 text-section font-serif text-ink">About</Text>
              <Text className="text-row leading-6 text-ink-2">{agent.bio.trim()}</Text>
            </View>
          )}

          {specialties.length > 0 && (
            <View className="mt-4 flex-row flex-wrap gap-2">
              {specialties.map((s) => (
                <View key={s} className="rounded-full bg-stage px-4 py-2">
                  <Text className="text-note font-sans-semibold text-white">{s}</Text>
                </View>
              ))}
            </View>
          )}

          {listings.length > 0 && (
            <>
              <Text className="mb-4 mt-8 text-section font-serif text-ink">
                {listings.length === 1 ? "On the market now" : `${first}’s homes`}
              </Text>
              <View className="flex-row flex-wrap" style={{ gap: 16 }}>
                {listings.slice(0, shown).map((l) => (
                  <Reveal key={l.id}>
                    <PhotoTile
                      width={listings.length === 1 ? Math.min(width - 32, 320) : Math.floor((width - 48) / 2)}
                      home={{ ...l, priceLabel: l.priceLabel ?? naira(Number(l.priceNaira)) }}
                    />
                  </Reveal>
                ))}
              </View>
              {listings.length > shown ? (
                <PressableScale
                  onPress={() => setShown((n) => n + STEP)}
                  className="mt-4 h-14 flex-row items-center justify-center gap-2 rounded-full bg-stage"
                  accessibilityRole="button"
                >
                  <Text className="text-row font-sans-bold text-white">View more</Text>
                  <Text className="text-body font-sans-medium text-white/65">
                    {listings.length - shown} left
                  </Text>
                </PressableScale>
              ) : null}
            </>
          )}

          {!hasUsefulBio && !listings.length ? (
            <EmptyScene
              scene="homes"
              icon="home-outline"
              title="No homes listed right now"
              body={`Message ${first} to ask what is coming up.`}
            />
          ) : null}

          {reviews.length > 0 && (
            <>
              <Text className="mb-4 mt-8 text-section font-serif text-ink">
                {reviews.length === 1 ? "What a client said" : "What clients say"}
              </Text>
              {reviews.map((r, i) => (
                <Reveal key={r.id ?? i}>
                  <View className="flex-row gap-4 py-4" style={i ? { borderTopWidth: 1, borderTopColor: "#eceee9" } : undefined}>
                    <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: LIME }}>
                      <Text className="text-body font-sans-bold" style={{ color: LIME_INK }}>
                        {Math.round(r.rating)}★
                      </Text>
                    </View>
                    <View className="flex-1">
                      {!!(r.comment ?? r.body) && (
                        <Text className="mb-1 text-row leading-6 text-ink">“{(r.comment ?? r.body).trim()}”</Text>
                      )}
                      <Text className="text-note font-sans-semibold text-ink-3">
                        {r.reviewerName ?? r.clientName ?? "Buyer"}
                      </Text>
                    </View>
                  </View>
                </Reveal>
              ))}
            </>
          )}
        </View>
      </StageScroll>

      {/* Sticky CTA */}
      <View
        className="absolute left-0 right-0 bottom-0"
        style={{
          paddingHorizontal: 16,
          paddingTop: 16,
          paddingBottom: Math.max(insets.bottom, 24) + 8,
          shadowColor: "#1a2120",
          shadowOpacity: 0.06,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: -4 },
          elevation: 12,
        }}
      >
        <Glass bar />
        <Pressable
          onPress={messageAgent}
          disabled={starting}
          className="bg-primary rounded-full items-center active:opacity-80"
          style={{ paddingVertical: 16, opacity: starting ? 0.6 : 1 }}
        >
          <Text className="text-white font-sans-bold text-row">{starting ? "Opening…" : "Message agent"}</Text>
        </Pressable>
      </View>
    </Stage>
  );
}

function Stat({ n, l }: { n: string; l: string }) {
  return (
    <View className="flex-1 rounded-2xl items-center py-4" style={{ backgroundColor: STAGE_SOFT }}>
      <Text className="text-section font-sans-bold" style={{ color: LIME }}>
        {n}
      </Text>
      <Text className="text-note font-sans-semibold mt-1" style={{ color: STAGE_TEXT_2 }}>
        {l}
      </Text>
    </View>
  );
}

function TopPill({ icon, label }: { icon: keyof typeof Ionicons.glyphMap; label: string }) {
  return (
    <View
      className="flex-row items-center gap-2 rounded-full px-4 py-2"
      style={{ backgroundColor: STAGE_SOFT }}
    >
      <Ionicons name={icon} size={12} color={LIME} />
      <Text className="text-note font-sans-semibold text-white">{label}</Text>
    </View>
  );
}
