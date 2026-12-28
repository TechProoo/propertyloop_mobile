// Check-in day, nights and guests for a shortlet.
import { useMemo, useRef } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  checkOutOf,
  dayKey,
  dayLabel,
  freeNights,
  fromKey,
  MAX_GUESTS,
  MAX_NIGHTS,
  MONTHS,
  nightsLabel,
  stayDays,
  stayIsFree,
  weekday,
  type Stay,
  type TakenStay,
} from "@/lib/stay";
import { tapLight } from "@/lib/haptics";

const DAY = 56;
const GAP = 8;

export function StayPicker({
  stay,
  taken = [],
  onChange,
  bare = false,
}: {
  stay: Stay;
  /** Nights other guests already have. */
  taken?: TakenStay[];
  onChange: (next: Stay) => void;
  /** The page sums the stay up itself, so only speak up when dates clash. */
  bare?: boolean;
}) {
  const days = useMemo(stayDays, []);
  const row = useRef<ScrollView>(null);
  // Only where the row starts; it must not jump as days are tapped.
  const start = useMemo(
    () => Math.max(0, days.findIndex((d) => dayKey(d) === stay.checkIn) - 1) * (DAY + GAP),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [days],
  );

  const free = stayIsFree(stay, taken);

  return (
    <View>
      <Text className="mb-2 text-ask font-sans-bold text-ink">Check-in</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        ref={row}
        onContentSizeChange={() => {
          if (start) row.current?.scrollTo({ x: start, animated: false });
        }}
        style={{ marginHorizontal: -16 }}
        contentContainerStyle={{ gap: GAP, paddingHorizontal: 16 }}
      >
        {days.map((d) => {
          const key = dayKey(d);
          const on = key === stay.checkIn;
          const open = freeNights(key, taken);
          const quiet = on ? "text-white/70" : "text-ink-2";
          return (
            <Pressable
              key={key}
              disabled={!open}
              onPress={() => {
                tapLight();
                onChange({ ...stay, checkIn: key, nights: Math.min(stay.nights, open) });
              }}
              className={`items-center rounded-2xl ${on ? "bg-stage" : "bg-tile"}`}
              style={{ width: DAY, paddingVertical: 8, opacity: open || on ? 1 : 0.35 }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on, disabled: !open }}
              accessibilityLabel={open ? `Check in ${dayLabel(d)}` : `${dayLabel(d)}, already booked`}
            >
              <Text className={`text-note font-sans-medium ${quiet}`}>{weekday(d)}</Text>
              <Text
                className={`font-sans-bold ${on ? "text-white" : "text-ink"}`}
                style={{
                  fontSize: 18,
                  lineHeight: 24,
                  letterSpacing: -0.3,
                  textDecorationLine: open ? "none" : "line-through",
                }}
              >
                {d.getDate()}
              </Text>
              <Text className={`text-note font-sans-medium ${quiet}`}>{MONTHS[d.getMonth()]}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View className="mt-4 gap-2">
        <Counter
          label="Nights"
          value={stay.nights}
          max={free ? freeNights(stay.checkIn, taken) : MAX_NIGHTS}
          onChange={(nights) => onChange({ ...stay, nights })}
        />
        <Counter
          label="Guests"
          value={stay.guests}
          max={MAX_GUESTS}
          onChange={(guests) => onChange({ ...stay, guests })}
        />
      </View>

      {bare && free ? null : (
      <View
        className={`mt-2 rounded-2xl px-4 py-4 ${free ? "bg-primary-soft" : ""}`}
        style={free ? undefined : { backgroundColor: "#fbe9e7" }}
      >
        <Text className="text-row font-sans-semibold text-ink">
          {dayLabel(fromKey(stay.checkIn))} → {dayLabel(checkOutOf(stay))}
        </Text>
        <Text className="mt-1 text-body text-ink-2">
          {free
            ? `${nightsLabel(stay.nights)} · ${stay.guests} guest${stay.guests === 1 ? "" : "s"}`
            : "Some of these nights are already booked. Pick another day."}
        </Text>
      </View>
      )}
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
        className="h-10 w-10 items-center justify-center rounded-full bg-white active:opacity-70"
        style={{ opacity: off ? 0.4 : 1 }}
        accessibilityRole="button"
        accessibilityLabel={name}
      >
        <Ionicons name={icon} size={17} color="#1a2120" />
      </Pressable>
    );
  };
  return (
    <View className="flex-row items-center justify-between rounded-2xl bg-tile px-4 py-2">
      <Text className="text-row font-sans-semibold text-ink">{label}</Text>
      <View className="flex-row items-center gap-4">
        {button("remove", value - 1, `Fewer ${label.toLowerCase()}`)}
        <Text
          className="text-ask font-sans-bold text-ink"
          style={{ minWidth: 22, textAlign: "center" }}
        >
          {value}
        </Text>
        {button("add", value + 1, `More ${label.toLowerCase()}`)}
      </View>
    </View>
  );
}
