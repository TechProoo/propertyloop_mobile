// Top agents — the full, paginated directory behind the Home rail's
// "View more". Agents are ranked by listing count (same ordering as the
// rail), each row opening the agent's public profile.
import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Stack, router, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { AgentFace } from "@/components/agent/AgentFace";
import { homesLabel } from "@/components/agent/AgentTile";
import { Appear, PressableScale, Reveal } from "@/components/anim";
import { tapLight } from "@/lib/haptics";
import agentsService, { type PublicAgent } from "@/api/services/agents";
import { Stage, StageList, StageScroll } from "@/components/stage/Stage";
import { LIME, LIME_INK, STAGE_LINE, STAGE_SOFT, STAGE_TEXT_2 } from "@/components/deck/theme";
import { EmptyScene } from "@/components/ui/EmptyScene";

const PRIMARY = "#1f6f43";

const PAGE_SIZE = 20;

const open = (a: PublicAgent) => {
  tapLight();
  router.push(`/agent-profile/${a.id}` as Href);
};

export default function TopAgentsScreen() {
  const [items, setItems] = useState<PublicAgent[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);

  const fetchPage = useCallback(async (p: number, replace: boolean) => {
    if (replace) setLoading(true);
    else setLoadingMore(true);
    setError(false);
    try {
      const res = await agentsService.list({
        sort: "most_listings",
        page: p,
        limit: PAGE_SIZE,
      });
      setItems((prev) =>
        replace
          ? res.items
          : [
              ...prev,
              ...res.items.filter((n) => !prev.some((o) => o.id === n.id)),
            ],
      );
      setPage(p);
      setPages(res.pages);
    } catch {
      if (replace) setError(true);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    fetchPage(1, true);
  }, [fetchPage]);

  const loadMore = () => {
    if (!loading && !loadingMore && page < pages) fetchPage(page + 1, false);
  };

  // Nobody is a top agent with nothing listed.
  const ranked = items.filter((a) => (a.listingsCount ?? 0) > 0);
  const podium = ranked.length >= 3;

  return (
    <Stage
      title="Top agents"
      body="Ranked by the homes they have listed."
      extra={podium ? <Podium agents={ranked.slice(0, 3)} /> : undefined}
    >
      <Stack.Screen options={{ headerShown: false }} />

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <BouncyLoader color={PRIMARY} />
        </View>
      ) : error ? (
        <StageScroll contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 24, paddingBottom: 40 }}>
          <EmptyScene
            icon="cloud-offline-outline"
            title="Couldn’t load agents"
            body="Check your connection and try again."
            action="Try again"
            onAction={() => fetchPage(1, true)}
          />
        </StageScroll>
      ) : (
        <StageList
          data={podium ? ranked.slice(3) : ranked}
          keyExtractor={(a) => a.id}
          contentContainerStyle={{ paddingBottom: 32 }}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          renderItem={({ item, index }) => (
            <Reveal>
              <AgentRow agent={item} rank={index + (podium ? 4 : 1)} />
            </Reveal>
          )}
          ListEmptyComponent={
            podium ? null : (
              <View className="px-4 pt-6">
                <EmptyScene icon="people-outline" title="No agents to show yet" body="Agents appear here as they join." />
              </View>
            )
          }
          ListFooterComponent={
            loadingMore ? (
              <BouncyLoader color={PRIMARY} style={{ marginTop: 16, alignSelf: "center" }} />
            ) : null
          }
        />
      )}
    </Stage>
  );
}

/** The first three, on steps. Second stands on the left, third on the right. */
function Podium({ agents }: { agents: PublicAgent[] }) {
  const [first, second, third] = agents;
  return (
    <View className="flex-row items-end gap-2">
      <Step agent={second} place={2} step={72} face={56} delay={180} />
      <Step agent={first} place={1} step={104} face={80} delay={60} />
      <Step agent={third} place={3} step={56} face={56} delay={300} />
    </View>
  );
}

function Step({
  agent,
  place,
  step,
  face,
  delay,
}: {
  agent: PublicAgent;
  place: number;
  step: number;
  face: number;
  delay: number;
}) {
  const top = place === 1;
  return (
    <Appear delay={delay} style={{ flex: 1 }}>
      <PressableScale
        onPress={() => open(agent)}
        activeScale={0.96}
        style={{ alignItems: "center" }}
        accessibilityRole="button"
        accessibilityLabel={`Number ${place}, ${agent.name}, ${homesLabel(agent.listingsCount)}`}
      >
        <AgentFace name={agent.name} uri={agent.avatarUrl} size={face} ring={top ? LIME : STAGE_LINE} />
        <Text
          className="mt-2 text-center text-note font-sans-bold text-white"
          style={{ height: 32 }}
          numberOfLines={2}
        >
          {agent.name.trim()}
        </Text>
        <View
          style={{
            marginTop: 8,
            width: "100%",
            height: step,
            borderRadius: 16,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: top ? LIME : STAGE_SOFT,
          }}
        >
          <Text
            className={top ? "text-hero font-sans-bold" : "text-section font-sans-bold"}
            style={{ color: top ? LIME_INK : "#ffffff" }}
          >
            {place}
          </Text>
          <Text
            className="text-note font-sans-semibold"
            style={{ color: top ? LIME_INK : STAGE_TEXT_2 }}
          >
            {homesLabel(agent.listingsCount)}
          </Text>
        </View>
      </PressableScale>
    </Appear>
  );
}

function AgentRow({ agent, rank }: { agent: PublicAgent; rank: number }) {
  const n = agent.listingsCount ?? 0;
  return (
    <PressableScale
      onPress={() => open(agent)}
      activeScale={0.98}
      className="mx-4 flex-row items-center gap-4 py-4"
      style={{ borderBottomWidth: 1, borderBottomColor: "#eceee9" }}
      accessibilityRole="button"
      accessibilityLabel={`Number ${rank}, ${agent.name}, ${homesLabel(n)}`}
    >
      <Text className="text-row font-sans-bold text-ink-3" style={{ width: 24 }}>
        {rank}
      </Text>
      <AgentFace name={agent.name} uri={agent.avatarUrl} size={52} ring="#e3efe7" />
      <View className="flex-1">
        <Text className="text-row font-sans-semibold text-ink" numberOfLines={2}>
          {agent.name.trim()}
        </Text>
        {agent.verified || agent.location ? (
          <View className="mt-1 flex-row items-center gap-1">
            {agent.verified ? <Ionicons name="shield-checkmark" size={12} color={PRIMARY} /> : null}
            <Text className="flex-1 text-note font-sans-medium text-ink-3" numberOfLines={1}>
              {[agent.verified ? "Verified" : null, agent.location].filter(Boolean).join(" · ")}
            </Text>
          </View>
        ) : null}
      </View>
      <View className="items-end">
        <Text className="text-ask font-sans-bold text-ink">{n}</Text>
        <Text className="text-note font-sans-medium text-ink-3">{n === 1 ? "home" : "homes"}</Text>
      </View>
    </PressableScale>
  );
}
