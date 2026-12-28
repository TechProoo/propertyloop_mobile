// An agent's picture in a lime ring, or their initials when they have none.
import { View } from "react-native";
import { PLAvatar } from "@/components/brand/PLAvatar";
import { LIME } from "@/components/deck/theme";

export function initialsOf(name?: string | null) {
  if (!name?.trim()) return "PL";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export function AgentFace({
  name,
  uri,
  size,
  ring = LIME,
}: {
  name?: string | null;
  uri?: string | null;
  size: number;
  ring?: string;
}) {
  return (
    <View style={{ padding: 2, borderRadius: size, borderWidth: 2, borderColor: ring }}>
      {/* Logos are often see-through, so they get white behind them. */}
      <View style={{ borderRadius: size, backgroundColor: "#ffffff" }}>
        <PLAvatar initials={initialsOf(name)} uri={uri || undefined} size={size} />
      </View>
    </View>
  );
}
