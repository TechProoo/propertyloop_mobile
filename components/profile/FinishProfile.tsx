// "Finish your profile": lists only what is missing, and disappears once
// nothing is.
import { Pressable, Text, View } from "react-native";
import { router, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/auth";
import { profileGaps } from "@/lib/profileGaps";

export function FinishProfile() {
  const { user } = useAuth();
  const gaps = profileGaps(user);
  if (gaps.length === 0) return null;

  return (
    <View className="mx-4 mt-5 overflow-hidden rounded-3xl bg-tile">
      <View className="flex-row items-center justify-between px-4 pb-1 pt-4">
        <Text className="font-serif text-section text-ink">Finish your profile</Text>
        <View className="rounded-full bg-stage px-2.5 py-1">
          <Text className="font-sans-semibold text-[12px]" style={{ color: "#a3e635" }}>
            {gaps.length} left
          </Text>
        </View>
      </View>
      {gaps.map((g, i) => (
        <Pressable
          key={g.id}
          onPress={() => router.push(g.href as Href)}
          accessibilityRole="button"
          accessibilityLabel={`Add: ${g.title}`}
          className="flex-row items-center gap-3 px-4 py-3 active:opacity-70"
          style={i ? { borderTopWidth: 0.5, borderColor: "#e3e7df" } : undefined}
        >
          <View className="h-10 w-10 items-center justify-center rounded-full bg-white">
            <Ionicons name={g.icon} size={18} color="#1f6f43" />
          </View>
          <View className="flex-1">
            <Text className="font-sans-semibold text-[15px] text-ink">{g.title}</Text>
            <Text className="mt-0.5 text-[12px] leading-4 text-ink-3">{g.detail}</Text>
          </View>
          <Text className="font-sans-bold text-[13px] text-primary">Add</Text>
        </Pressable>
      ))}
    </View>
  );
}
