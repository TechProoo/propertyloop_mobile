// The shortlets this person has asked to stay in.
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Stack, router, useFocusEffect, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Alert } from "@/lib/dialog";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { StayCard } from "@/components/property/StayCard";
import { Stage, StageScroll } from "@/components/stage/Stage";
import shortletsService, { type StayBooking } from "@/api/services/shortlets";
import { stayRange } from "@/lib/stay";

export default function StaysScreen() {
  const [stays, setStays] = useState<StayBooking[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setStays((await shortletsService.listMine()).items);
    } catch {
      setFailed(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const cancel = (stay: StayBooking) =>
    Alert.alert("Cancel this stay?", `${stayRange(stay)}. The host will be told.`, [
      { text: "Keep it", style: "cancel" },
      {
        text: "Cancel stay",
        style: "destructive",
        onPress: async () => {
          setBusyId(stay.id);
          try {
            await shortletsService.cancel(stay.id);
            await load();
          } catch (e: any) {
            Alert.alert("Couldn’t cancel", e?.response?.data?.message ?? "Please try again.");
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);

  return (
    <Stage title="Your stays" big="Your *stays*">
      <Stack.Screen options={{ headerShown: false }} />
      <StageScroll contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, gap: 12 }}>
        {stays?.length ? (
          stays.map((s) => (
            <StayCard
              key={s.id}
              stay={s}
              busy={busyId === s.id}
              onDecline={() => cancel(s)}
              onOpen={() => router.push(`/shortlet/${s.listingId}` as Href)}
            />
          ))
        ) : failed ? (
          <Empty
            icon="cloud-offline-outline"
            text="Couldn’t load your stays."
            action="Try again"
            onPress={load}
          />
        ) : stays ? (
          <Empty
            icon="bed-outline"
            text="Ask for dates at a shortlet and you can follow the host’s answer here."
            action="Browse homes"
            onPress={() => router.push("/(tabs)/explore" as Href)}
          />
        ) : (
          <View className="items-center py-16">
            <BouncyLoader color="#1f6f43" />
          </View>
        )}
      </StageScroll>
    </Stage>
  );
}

function Empty({
  icon,
  text,
  action,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
  action: string;
  onPress: () => void;
}) {
  return (
    <View className="items-center px-6 py-12">
      <View className="h-14 w-14 items-center justify-center rounded-full bg-tile">
        <Ionicons name={icon} size={24} color="#1f6f43" />
      </View>
      <Text className="mt-3 text-center text-[14px] leading-5 text-ink-2">{text}</Text>
      <Pressable onPress={onPress} className="mt-5 rounded-full bg-stage px-5 py-3 active:opacity-80">
        <Text className="text-[13px] font-sans-bold text-white">{action}</Text>
      </Pressable>
    </View>
  );
}
