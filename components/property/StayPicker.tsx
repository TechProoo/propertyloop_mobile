// Check-in day, nights and guests for a shortlet.
import { useMemo, useRef } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  checkOutOf,
  dayKey,
  dayLabel,
  fromKey,
  MAX_GUESTS,
  MAX_NIGHTS,
  MONTHS,
  nightsLabel,
  stayDays,
  weekday,
  type Stay,
} from "@/lib/stay";
import { tapLight } from "@/lib/haptics";

const DAY = 56;
const GAP = 8;

export function StayPicker({ stay, onChange }: { stay: Stay; onChange: (next: Stay) => void }) {
  const days = useMemo(stayDays, []);
  const row = useRef<ScrollView>(null);
  // Only where the row starts; it must not jump as days are tapped.
  const start = useMemo(
    () => Math.max(0, days.findIndex((d) => dayKey(d) === stay.checkIn) - 1) * (DAY + GAP),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [days],
  );

  return (
    <View>
      <Text className="mb-2.5 text-ask font-sans-bold text-ink">Check-in</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        ref={row}
        onContentSizeChange={() => {
          if (start) row.current?.scrollTo({ x: start, animated: false });
        }}
        style={{ marginHorizontal: -20 }}
        contentContainerStyle={{ gap: GAP, paddingHorizontal: 20 }}
      >
        {days.map((d) => {
          const key = dayKey(d);
          const on = key === stay.checkIn;
          const quiet = on ? "text-white/70" : "text-ink-2";
          return (
            <Pressable
              key={key}
              onPress={() => {
                tapLight();
                onChange({ ...stay, checkIn: key });
              }}
              className={`items-center rounded-2xl ${on ? "bg-stage" : "bg-tile"}`}
              style={{ width: DAY, paddingVertical: 9 }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`Check in ${dayLabel(d)}`}
            >
              <Text className={`text-[11px] font-sans-medium ${quiet}`}>{weekday(d)}</Text>
              <Text
                className={`font-sans-bold ${on ? "text-white" : "text-ink"}`}
                style={{ fontSize: 18, letterSpacing: -0.4 }}
              >
                {d.getDate()}
              </Text>
              <Text className={`text-[11px] font-sans-medium ${quiet}`}>{MONTHS[d.getMonth()]}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View className="mt-3 gap-2">
        <Counter
          label="Nights"
          value={stay.nights}
          max={MAX_NIGHTS}
          onChange={(nights) => onChange({ ...stay, nights })}
        />
        <Counter
          label="Guests"
          value={stay.guests}
          max={MAX_GUESTS}
          onChange={(guests) => onChange({ ...stay, guests })}
        />
      </View>

      <View className="mt-2 rounded-2xl bg-primary-soft px-4 py-3">
        <Text className="text-[15px] font-sans-semibold text-ink">
          {dayLabel(fromKey(stay.checkIn))} → {dayLabel(checkOutOf(stay))}
        </Text>
        <Text className="mt-0.5 text-[13px] text-ink-2">
          {nightsLabel(stay.nights)} · {stay.guests} guest{stay.guests === 1 ? "" : "s"}
        </Text>
      </View>
    </View>
  );
}

function Counter({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const button = (icon: "remove" | "add", next: number, name: string) => {
    const off = next < 1 || next > max;
    return (
      <Pressable
        disabled={off}
        onPress={() => {
          tapLight();
          onChange(next);
        }}
        hitSlop={6}
        className="h-9 w-9 items-center justify-center rounded-full bg-white active:opacity-70"
        style={{ opacity: off ? 0.4 : 1 }}
        accessibilityRole="button"
        accessibilityLabel={name}
      >
        <Ionicons name={icon} size={17} color="#1a2120" />
      </Pressable>
    );
  };
  return (
    <View className="flex-row items-center justify-between rounded-2xl bg-tile px-4 py-2.5">
      <Text className="text-[15px] font-sans-semibold text-ink">{label}</Text>
      <View className="flex-row items-center gap-3">
        {button("remove", value - 1, `Fewer ${label.toLowerCase()}`)}
        <Text
          className="font-sans-bold text-ink"
          style={{ fontSize: 17, minWidth: 22, textAlign: "center" }}
        >
          {value}
        </Text>
        {button("add", value + 1, `More ${label.toLowerCase()}`)}
      </View>
    </View>
  );
}
