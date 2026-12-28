// One shortlet booking, for the host who answers it and the guest who asked.
import { Linking, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import type { StayBooking } from "@/api/services/shortlets";
import { isOver, nightsLabel, stayRange } from "@/lib/stay";

const PRIMARY = "#1f6f43";
const PRIMARY_INK = "#134a2d";
const LINE = "#e3e7df";

const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;

function statusOf(stay: StayBooking, host: boolean): { label: string; dot: string } {
  switch (stay.status) {
    case "PENDING":
      if (isOver(stay)) return { label: "Not answered", dot: "#6b726b" };
      return { label: host ? "Needs your answer" : "Waiting for the host", dot: "#b9842c" };
    case "CONFIRMED":
      return { label: "Confirmed", dot: PRIMARY };
    case "CHECKED_IN":
      return { label: "Checked in", dot: PRIMARY };
    case "COMPLETED":
      return { label: "Completed", dot: "#6b726b" };
    case "CANCELLED":
      return { label: "Not going ahead", dot: "#b3261e" };
  }
}

export function StayCard({
  stay,
  host = false,
  busy = false,
  onAccept,
  onDecline,
  onOpen,
}: {
  stay: StayBooking;
  host?: boolean;
  busy?: boolean;
  onAccept?: () => void;
  /** Declines or cancels, whichever fits. */
  onDecline?: () => void;
  onOpen?: () => void;
}) {
  const status = statusOf(stay, host);
  const live = !isOver(stay);
  const canAccept = host && live && stay.status === "PENDING";
  const canEnd = live && (stay.status === "PENDING" || stay.status === "CONFIRMED");
  const phone = host ? stay.guestPhone : stay.status === "CONFIRMED" ? stay.listing?.agent?.phone : null;
  const calls = !!phone && stay.status !== "CANCELLED" && live;

  return (
    <View className="overflow-hidden rounded-2xl bg-tile">
      <View className="flex-row items-center gap-2 px-3.5 py-2" style={{ backgroundColor: "#e3efe7" }}>
        <Ionicons name="bed-outline" size={13} color={PRIMARY_INK} />
        <Text className="flex-1 text-[11px] font-sans-semibold" style={{ color: PRIMARY_INK }} numberOfLines={1}>
          Stay · {stay.listing?.title ?? "Shortlet"}
        </Text>
        <View style={{ width: 6, height: 6, borderRadius: 6, backgroundColor: status.dot }} />
        <Text className="text-[11px] font-sans-semibold" style={{ color: PRIMARY_INK }}>
          {status.label}
        </Text>
      </View>

      <Pressable disabled={!onOpen} onPress={onOpen} className="px-3.5 py-3 active:opacity-80">
        <Text className="font-sans-bold text-ink" style={{ fontSize: 17, letterSpacing: -0.3 }}>
          {stayRange(stay)}
        </Text>
        {host ? (
          <Text className="mt-1 text-[15px] font-sans-semibold text-ink" numberOfLines={1}>
            {stay.guestName}
          </Text>
        ) : null}
        <Text className="mt-1 text-[13px] text-ink-2">
          {nightsLabel(stay.nights)} · {stay.guests} guest{stay.guests === 1 ? "" : "s"} · {naira(stay.total)}
        </Text>
        {host ? (
          <Text className="mt-1 text-[12px] font-sans-medium text-ink-3">{stay.guestPhone}</Text>
        ) : null}
      </Pressable>

      {busy ? (
        <View className="items-center" style={{ borderTopWidth: 0.5, borderTopColor: LINE, paddingVertical: 13 }}>
          <BouncyLoader size="small" color={PRIMARY} />
        </View>
      ) : canEnd || calls ? (
        <View className="flex-row" style={{ borderTopWidth: 0.5, borderTopColor: LINE }}>
          {calls ? <Action label="Call" onPress={() => Linking.openURL(`tel:${phone}`)} /> : null}
          {canEnd && onDecline ? (
            <Action label={canAccept ? "Decline" : "Cancel stay"} color="#b3261e" onPress={onDecline} />
          ) : null}
          {canAccept && onAccept ? <Action label="Accept" filled onPress={onAccept} /> : null}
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
