// The slim bar on a home's page once its photo has gone: back, what it is, save.
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { SharedValue } from "react-native-reanimated";
import { SaveHeart } from "@/components/anim";
import { goBack } from "@/components/stage/Stage";
import { TopGlass } from "@/components/ui/TopGlass";
import type { SavedHome } from "@/lib/guestSaves";

export function HomeBar({
  home,
  offset,
  until,
}: {
  home: SavedHome;
  offset: SharedValue<number>;
  until: SharedValue<number>;
}) {
  return (
    <TopGlass offset={offset} until={until}>
      <Pressable
        onPress={() => goBack()}
        className="h-10 w-10 items-center justify-center rounded-full bg-stage active:opacity-70"
        accessibilityRole="button"
        accessibilityLabel="Go back"
      >
        <Ionicons name="chevron-back" size={18} color="#ffffff" />
      </Pressable>
      <View className="flex-1 px-2">
        <Text className="text-row font-sans-bold text-ink" numberOfLines={1}>
          {home.priceLabel}
          <Text className="text-note font-sans-medium text-ink-2">{home.period ?? ""}</Text>
        </Text>
        <Text className="text-note font-sans-medium text-ink-2" numberOfLines={1}>
          {home.title.trim()}
        </Text>
      </View>
      <View className="h-10 w-10 items-center justify-center">
        <SaveHeart id={home.id} home={home} size={24} color="#1a2120" />
      </View>
    </TopGlass>
  );
}
