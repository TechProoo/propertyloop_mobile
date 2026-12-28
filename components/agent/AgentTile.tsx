// One agent in a sideways row: their picture on the brand's green.
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router, type Href } from "expo-router";
import type { PublicAgent } from "@/api/services/agents";
import { AgentFace } from "@/components/agent/AgentFace";
import { PressableScale } from "@/components/anim";
import { LIME, STAGE, STAGE_TEXT_2 } from "@/components/deck/theme";
import { tapLight } from "@/lib/haptics";

export const homesLabel = (n?: number) => `${n ?? 0} home${n === 1 ? "" : "s"}`;

export function AgentTile({ agent }: { agent: PublicAgent }) {
  return (
    <PressableScale
      onPress={() => {
        tapLight();
        router.push(`/agent-profile/${agent.id}` as Href);
      }}
      activeScale={0.96}
      style={{
        width: 160,
        height: 208,
        borderRadius: 28,
        overflow: "hidden",
        backgroundColor: STAGE,
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingTop: 24,
        paddingBottom: 16,
      }}
      accessibilityRole="button"
      accessibilityLabel={`${agent.name}, ${homesLabel(agent.listingsCount)}`}
    >
      <LinearGradient
        colors={["#1f6f43", STAGE]}
        locations={[0, 0.8]}
        style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
      />
      <AgentFace name={agent.name} uri={agent.avatarUrl} size={80} />
      <View className="w-full items-center">
        <Text className="text-center text-body font-sans-bold text-white" numberOfLines={2}>
          {agent.name.trim()}
        </Text>
        <View className="mt-1 flex-row items-center gap-1">
          {agent.verified ? <Ionicons name="shield-checkmark" size={12} color={LIME} /> : null}
          <Text className="text-note font-sans-medium" style={{ color: STAGE_TEXT_2 }}>
            {homesLabel(agent.listingsCount)}
          </Text>
        </View>
      </View>
    </PressableScale>
  );
}
