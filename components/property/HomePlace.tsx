// Where a home is, and the way there.
import { Linking, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { PressableScale } from "@/components/anim";
import { LIME, LIME_INK, STAGE, STAGE_TEXT_2 } from "@/components/deck/theme";
import { AmbientLight } from "@/components/ui/Ambient";
import { Alert } from "@/lib/dialog";
import { tapLight } from "@/lib/haptics";

const RINGS = [72, 136, 208, 288];

export function HomePlace({ address, area }: { address?: string | null; area: string }) {
  const place = address?.trim() || area;
  const open = () => {
    tapLight();
    Linking.openURL(
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`,
    ).catch(() => {
      Alert.alert("Couldn't open maps", "Please try again in a moment.");
    });
  };

  return (
    <View className="mt-8">
      <Text className="mb-4 text-section font-serif text-ink">Where it is</Text>
      <PressableScale
        onPress={open}
        activeScale={0.98}
        style={{ height: 208, borderRadius: 28, overflow: "hidden", backgroundColor: STAGE, justifyContent: "flex-end", padding: 16 }}
        accessibilityRole="button"
        accessibilityLabel={`Open ${place} in maps`}
      >
        <AmbientLight />
        <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 64, alignItems: "center" }}>
          {RINGS.map((d, i) => (
            <View
              key={d}
              style={{
                position: "absolute",
                top: -d / 2,
                width: d,
                height: d,
                borderRadius: d / 2,
                borderWidth: 1,
                borderColor: `rgba(163,230,53,${0.4 - i * 0.09})`,
              }}
            />
          ))}
          <View
            style={{
              position: "absolute",
              top: -24,
              width: 48,
              height: 48,
              borderRadius: 24,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: LIME,
            }}
          >
            <Ionicons name="location" size={24} color={LIME_INK} />
          </View>
        </View>
        <View className="flex-row items-end gap-4">
          <View className="flex-1">
            <Text className="text-row font-sans-bold text-white" numberOfLines={2}>
              {place}
            </Text>
            {place !== area ? (
              <Text className="mt-1 text-note font-sans-medium" style={{ color: STAGE_TEXT_2 }} numberOfLines={1}>
                {area}
              </Text>
            ) : null}
          </View>
          <View className="h-10 flex-row items-center gap-2 rounded-full bg-white px-4">
            <Text className="text-body font-sans-bold text-ink">Directions</Text>
            <Ionicons name="navigate" size={14} color="#1a2120" />
          </View>
        </View>
      </PressableScale>
    </View>
  );
}
