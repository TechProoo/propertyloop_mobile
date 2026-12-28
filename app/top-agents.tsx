// Top agents — the full, paginated directory behind the Home rail's
// "View more". Agents are ranked by listing count (same ordering as the
// rail), each row opening the agent's public profile.
import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Stack, router, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { PLAvatar } from "@/components/brand/PLAvatar";
import { PressableScale, Reveal, RevealFlatList } from "@/components/anim";
import { tapLight } from "@/lib/haptics";
import agentsService, { type PublicAgent } from "@/api/services/agents";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { EmptyScene } from "@/components/ui/EmptyScene";

const PRIMARY = "#1f6f43";
const INK_3 = "#6b726b";
const ACCENT = "#b9842c";

const PAGE_SIZE = 20;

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

  return (
    <Stage
      title="Top agents"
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
        <RevealFlatList
          data={items}
          keyExtractor={(a) => a.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32, gap: 8 }}
          showsVerticalScrollIndicator={false}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          renderItem={({ item, index }) => (
            <Reveal>
              <AgentRow agent={item} rank={index + 1} />
            </Reveal>
          )}
          ListEmptyComponent={
            <EmptyScene icon="people-outline" title="No agents to show yet" body="Agents appear here as they join." />
          }
          ListFooterComponent={
            loadingMore ? (
              <BouncyLoader color={PRIMARY} style={{ marginTop: 8 }} />
            ) : null
          }
        />
      )}
    </Stage>
  );
}

function AgentRow({ agent, rank }: { agent: PublicAgent; rank: number }) {
  // No rating shown until the agent has actually been rated.
  const hasRating = (agent.rating ?? 0) > 0;
  const meta = [
    `${agent.listingsCount ?? 0} listing${(agent.listingsCount ?? 0) === 1 ? "" : "s"}`,
    agent.location ?? null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <PressableScale
      onPress={() => {
        tapLight();
        router.push(`/agent-profile/${agent.id}` as Href);
      }}
      activeScale={0.98}
      className="bg-tile rounded-2xl px-4 py-4 flex-row items-center gap-4"
    >
      <View>
        <PLAvatar initials={initialsOf(agent.name)} uri={agent.avatarUrl ?? undefined} size={50} tone="primary" />
        {rank <= 3 && (
          <View className="absolute -right-1 -bottom-1 w-5 h-5 rounded-full items-center justify-center" style={{ backgroundColor: ACCENT }}>
            <Text className="text-micro font-sans-semibold text-white">{rank}</Text>
          </View>
        )}
      </View>
      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <Text className="text-row font-sans-semibold text-ink" numberOfLines={2} style={{ lineHeight: 18 }}>
            {agent.name}
          </Text>
          {agent.verified && (
            <Ionicons name="shield-checkmark" size={13} color={PRIMARY} />
          )}
        </View>
        <View className="flex-row items-center gap-1 mt-1">
          {hasRating && (
            <>
              <Ionicons name="star" size={11} color={ACCENT} />
              <Text className="text-note font-sans-semibold text-ink">
                {agent.rating}
              </Text>
              <Text className="text-note text-ink-3">·</Text>
            </>
          )}
          <Text className="text-note font-sans-medium text-ink-3" numberOfLines={1}>
            {meta}
          </Text>
        </View>
      </View>
      <Ionicons name="chevron-forward" size={15} color={INK_3} />
    </PressableScale>
  );
}
