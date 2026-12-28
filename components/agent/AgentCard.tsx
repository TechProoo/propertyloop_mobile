// The person behind a home, at the foot of its page.
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import type { AgentPublic } from "@/api/types";
import { AgentFace } from "@/components/agent/AgentFace";
import { PressableScale } from "@/components/anim";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { LIME, LIME_INK, STAGE, STAGE_LINE, STAGE_SOFT, STAGE_TEXT_2 } from "@/components/deck/theme";
import { AmbientLight } from "@/components/ui/Ambient";
import { tapLight } from "@/lib/haptics";

export function AgentCard({
  agent,
  busy = false,
  onMessage,
}: {
  agent: AgentPublic;
  busy?: boolean;
  /** Leave out when there is nobody to message, such as on their own home. */
  onMessage?: () => void;
}) {
  // Only what is true of them: nothing is shown for a zero.
  const known = [
    agent.agency && agent.agency.trim() !== agent.name.trim() ? agent.agency.trim() : null,
    agent.listingsCount > 0 ? `${agent.listingsCount} home${agent.listingsCount === 1 ? "" : "s"} listed` : null,
    agent.soldRentedCount > 0 ? `${agent.soldRentedCount} closed` : null,
  ].filter(Boolean);

  return (
    <View className="overflow-hidden rounded-3xl p-4" style={{ backgroundColor: STAGE }}>
      <AmbientLight />
      <View className="flex-row items-center gap-4">
        <AgentFace name={agent.name} uri={agent.avatarUrl} size={72} />
        <View className="flex-1">
          <Text className="text-section font-serif text-white" numberOfLines={2}>
            {agent.name.trim()}
          </Text>
          <Text className="mt-1 text-note font-sans-medium" style={{ color: STAGE_TEXT_2 }} numberOfLines={2}>
            {known.join(" · ") || "Agent on PropertyLoop"}
          </Text>
          {agent.verified || agent.rating > 0 ? (
            <View className="mt-2 flex-row items-center gap-4">
              {agent.verified ? <Mark icon="shield-checkmark" text="Verified" /> : null}
              {agent.rating > 0 ? <Mark icon="star" text={String(agent.rating)} /> : null}
            </View>
          ) : null}
        </View>
      </View>

      <View className="mt-4 flex-row gap-2">
        {onMessage ? (
          <CardButton filled icon="chatbubble-ellipses" label="Message" busy={busy} onPress={onMessage} />
        ) : null}
        <CardButton
          icon="person-outline"
          label="See profile"
          onPress={() => router.push(`/agent-profile/${agent.id}` as Href)}
        />
      </View>
    </View>
  );
}

function Mark({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View className="flex-row items-center gap-1">
      <Ionicons name={icon} size={12} color={LIME} />
      <Text className="text-note font-sans-semibold text-white">{text}</Text>
    </View>
  );
}

function CardButton({
  icon,
  label,
  filled = false,
  busy = false,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  filled?: boolean;
  busy?: boolean;
  onPress: () => void;
}) {
  const ink = filled ? LIME_INK : "#ffffff";
  return (
    <PressableScale
      onPress={() => {
        tapLight();
        onPress();
      }}
      disabled={busy}
      style={{
        flex: 1,
        height: 48,
        borderRadius: 24,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        backgroundColor: filled ? LIME : STAGE_SOFT,
        borderWidth: 1,
        borderColor: filled ? LIME : STAGE_LINE,
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy }}
    >
      {busy ? <BouncyLoader size="small" color={ink} /> : <Ionicons name={icon} size={16} color={ink} />}
      <Text className="text-body font-sans-bold" style={{ color: ink }}>
        {label}
      </Text>
    </PressableScale>
  );
}
