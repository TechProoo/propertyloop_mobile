import { useCallback, useState } from "react";
import { Text, View } from "react-native";
import { Alert } from "@/lib/dialog";
import { Stack, useFocusEffect } from "expo-router";
import { Image } from "expo-image";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { PLAvatar } from "@/components/brand/PLAvatar";
import { Appear, PressableScale } from "@/components/anim";
import blocksService, { type BlockedUser } from "@/api/services/blocks";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { EmptyScene } from "@/components/ui/EmptyScene";

const PRIMARY = "#1f6f43";
const INK = "#1a2120";
const INK_3 = "#6b726b";

function initialsOf(name?: string | null) {
  if (!name) return "PL";
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

export default function BlockedUsersScreen() {
  const [items, setItems] = useState<BlockedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [working, setWorking] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(false);
    try {
      const res = await blocksService.list();
      setItems(res);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const unblock = (u: BlockedUser) => {
    Alert.alert(`Unblock ${u.name}?`, "They'll be able to message you again.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Unblock",
        onPress: async () => {
          setWorking(u.id);
          try {
            await blocksService.unblock(u.id);
            setItems((arr) => arr.filter((x) => x.id !== u.id));
          } catch {
            Alert.alert("Couldn't unblock", "Please try again.");
          } finally {
            setWorking(null);
          }
        },
      },
    ]);
  };

  return (
    <Stage
      title="Blocked users"
      body="People you block can’t message you."
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StageScroll
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <View className="py-20 items-center">
            <BouncyLoader color={PRIMARY} />
          </View>
        ) : error ? (
          <Appear from="fade">
            <View className="items-center pt-16">
              <Text className="text-row font-sans-semibold text-ink">
                Couldn't load blocked users
              </Text>
              <Text className="text-note text-ink-3 mt-1">
                Check your connection and try again.
              </Text>
            </View>
          </Appear>
        ) : items.length === 0 ? (
          <Appear from="fade">
            <EmptyScene
              icon="shield-checkmark-outline"
              title="No blocked users"
              body="Anyone you block from a chat or their profile shows up here."
            />
          </Appear>
        ) : (
          <View className="mt-4 gap-2">
            {items.map((u) => (
              <View
                key={u.id}
                className="flex-row items-center gap-4 bg-tile rounded-2xl p-4"
              >
                {u.avatarUrl ? (
                  <Image
                    source={{ uri: u.avatarUrl }}
                    style={{ width: 48, height: 48, borderRadius: 24 }}
                    contentFit="cover"
                  />
                ) : (
                  <PLAvatar initials={initialsOf(u.name)} size={44} tone="primary" />
                )}
                <View className="flex-1">
                  <Text className="text-row font-sans-semibold text-ink">
                    {u.name}
                  </Text>
                  <Text className="text-note text-ink-3 mt-1">
                    Blocked ·{" "}
                    {new Date(u.blockedAt).toLocaleDateString()}
                  </Text>
                </View>
                <PressableScale
                  onPress={() => unblock(u)}
                  disabled={working === u.id}
                  className="px-4 py-2 rounded-full"
                  style={{ backgroundColor: "#eceee9" }}
                >
                  <Text className="text-note font-sans-semibold text-ink-2">
                    {working === u.id ? "…" : "Unblock"}
                  </Text>
                </PressableScale>
              </View>
            ))}
          </View>
        )}
      </StageScroll>
    </Stage>
  );
}
