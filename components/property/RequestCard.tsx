// Someone asking for a home, for the person who answers and the person who asked.
import { Linking, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BouncyLoader } from "@/components/brand/BouncyLoader";

const PRIMARY = "#1f6f43";
const PRIMARY_INK = "#134a2d";
const LINE = "#e3e7df";

export const DOT = { waiting: "#b9842c", yes: PRIMARY, no: "#b3261e", past: "#6b726b" };

export type RequestCardProps = {
  icon: keyof typeof Ionicons.glyphMap;
  /** "Stay · Two-bedroom flat" */
  tag: string;
  status: { label: string; dot: string };
  headline: string;
  name?: string;
  detail: string;
  /** Shown as text, for the person answering. */
  contact?: string;
  /** Offers a Call button. */
  phone?: string | null;
  busy?: boolean;
  onAccept?: () => void;
  onEnd?: () => void;
  endLabel?: string;
  onOpen?: () => void;
};

export function RequestCard({
  icon,
  tag,
  status,
  headline,
  name,
  detail,
  contact,
  phone,
  busy = false,
  onAccept,
  onEnd,
  endLabel = "Decline",
  onOpen,
}: RequestCardProps) {
  return (
    <View className="overflow-hidden rounded-2xl bg-tile">
      <View className="flex-row items-center gap-2 px-3.5 py-2" style={{ backgroundColor: "#e3efe7" }}>
        <Ionicons name={icon} size={13} color={PRIMARY_INK} />
        <Text className="flex-1 text-[11px] font-sans-semibold" style={{ color: PRIMARY_INK }} numberOfLines={1}>
          {tag}
        </Text>
        <View style={{ width: 6, height: 6, borderRadius: 6, backgroundColor: status.dot }} />
        <Text className="text-[11px] font-sans-semibold" style={{ color: PRIMARY_INK }}>
          {status.label}
        </Text>
      </View>

      <Pressable disabled={!onOpen} onPress={onOpen} className="px-3.5 py-3 active:opacity-80">
        <Text className="font-sans-bold text-ink" style={{ fontSize: 17, letterSpacing: -0.3 }}>
          {headline}
        </Text>
        {name ? (
          <Text className="mt-1 text-[15px] font-sans-semibold text-ink" numberOfLines={1}>
            {name}
          </Text>
        ) : null}
        <Text className="mt-1 text-[13px] text-ink-2">{detail}</Text>
        {contact ? <Text className="mt-1 text-[12px] font-sans-medium text-ink-3">{contact}</Text> : null}
      </Pressable>

      {busy ? (
        <View className="items-center" style={{ borderTopWidth: 0.5, borderTopColor: LINE, paddingVertical: 13 }}>
          <BouncyLoader size="small" color={PRIMARY} />
        </View>
      ) : phone || onEnd || onAccept ? (
        <View className="flex-row" style={{ borderTopWidth: 0.5, borderTopColor: LINE }}>
          {phone ? <Action label="Call" onPress={() => Linking.openURL(`tel:${phone}`)} /> : null}
          {onEnd ? <Action label={endLabel} color="#b3261e" onPress={onEnd} /> : null}
          {onAccept ? <Action label="Accept" filled onPress={onAccept} /> : null}
        </View>
      ) : null}
    </View>
  );
}

function Action({
  label,
  filled,
  color = "#1a2120",
  onPress,
}: {
  label: string;
  filled?: boolean;
  color?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="flex-1 items-center justify-center active:opacity-80"
      style={{
        backgroundColor: filled ? PRIMARY : "transparent",
        paddingVertical: 14,
        borderRightWidth: filled ? 0 : 0.5,
        borderRightColor: LINE,
      }}
    >
      <Text className="text-[13px] font-sans-bold" style={{ color: filled ? "#ffffff" : color }}>
        {label}
      </Text>
    </Pressable>
  );
}
