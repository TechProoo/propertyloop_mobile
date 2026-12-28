// What a home comes with, each with a picture of what it is.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import { LIME } from "@/components/deck/theme";
import { tapLight } from "@/lib/haptics";

type Icon = keyof typeof Ionicons.glyphMap;

// The first match wins, so the more exact words come first.
const ICONS: [RegExp, Icon][] = [
  [/occupancy|title|deed|survey|consent|excision|gazette|document|c of o/i, "document-text"],
  [/pool|swim/i, "water"],
  [/water|borehole/i, "water"],
  [/bath|toilet|shower|en-?suite|jacuzzi/i, "water"],
  [/bed|bq|quarters|room/i, "bed"],
  [/power|electric|light|generator|inverter|meter|transformer/i, "flash"],
  [/solar|sun/i, "sunny"],
  [/park|garage|car\b/i, "car"],
  [/cctv|camera/i, "videocam"],
  [/secur|gate|guard|fence|estate/i, "shield-checkmark"],
  [/gym|fitness/i, "barbell"],
  [/tennis|court|sport/i, "tennisball"],
  [/basket/i, "basketball"],
  [/play|child|kid/i, "happy"],
  [/green|garden|tree|landscap|park/i, "leaf"],
  [/air|ac\b|hvac|cool/i, "snow"],
  [/wi-?fi|internet|fibre|fiber/i, "wifi"],
  [/tv|cinema|smart/i, "tv"],
  [/kitchen|dining|cook/i, "restaurant"],
  [/road|drain|street|access/i, "trail-sign"],
  [/view|balcony|terrace|rooftop|ocean|water ?front/i, "image"],
  [/lift|elevator|floor|storey/i, "business"],
  [/pet|dog/i, "paw"],
  [/furnish|sofa|wardrobe/i, "file-tray-stacked"],
];
const iconFor = (f: string): Icon => ICONS.find(([re]) => re.test(f))?.[1] ?? "checkmark";

const FIRST = 6;

export function HomeFeatures({ features, title = "What it comes with" }: { features: string[]; title?: string }) {
  const [all, setAll] = useState(false);
  const list = Array.from(new Set(features.map((f) => f.trim()).filter(Boolean)));
  if (!list.length) return null;
  // One or two left over are shown rather than hidden behind a button.
  const first = list.length <= FIRST + 2 ? list.length : FIRST;

  return (
    <View className="mt-8">
      <Text className="mb-4 text-section font-serif text-ink">{title}</Text>
      <View className="flex-row flex-wrap" style={{ rowGap: 16 }}>
        {list.slice(0, all ? undefined : first).map((f, i) => (
          <Animated.View
            key={f}
            entering={i < first ? undefined : FadeInDown.duration(280).delay((i - first) * 30)}
            style={{ width: "50%", paddingRight: 8, flexDirection: "row", alignItems: "center", gap: 8 }}
          >
            <View className="h-10 w-10 items-center justify-center rounded-full bg-stage">
              <Ionicons name={iconFor(f)} size={18} color={LIME} />
            </View>
            <Text className="flex-1 text-body font-sans-semibold text-ink" numberOfLines={2}>
              {f}
            </Text>
          </Animated.View>
        ))}
      </View>
      {first < list.length ? (
        <Pressable
          onPress={() => {
            tapLight();
            setAll(!all);
          }}
          className="mt-4 h-10 flex-row items-center gap-1 self-start active:opacity-60"
          accessibilityRole="button"
          accessibilityState={{ expanded: all }}
        >
          <Text className="text-body font-sans-bold text-primary">
            {all ? "Show fewer" : `Show all ${list.length}`}
          </Text>
          <Ionicons name={all ? "chevron-up" : "chevron-down"} size={16} color="#1f6f43" />
        </Pressable>
      ) : null}
    </View>
  );
}
