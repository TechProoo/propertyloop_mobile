// A page of things this person has asked for: stays, or homes to rent.
import { useCallback, useState, type ReactNode } from "react";
import { View } from "react-native";
import { Stack, router, useFocusEffect, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Alert } from "@/lib/dialog";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { EmptyScene } from "@/components/ui/EmptyScene";

type Icon = keyof typeof Ionicons.glyphMap;

export function MyRequests<T extends { id: string }>({
  title,
  big,
  icon,
  emptyText,
  failedText,
  list,
  end,
  render,
}: {
  title: string;
  big: string;
  icon: Icon;
  emptyText: string;
  failedText: string;
  /** Stable across renders. */
  list: () => Promise<{ items: T[] }>;
  end: { title: string; body: (item: T) => string; action: string; run: (id: string) => Promise<unknown> };
  render: (item: T, props: { busy: boolean; onEnd: () => void }) => ReactNode;
}) {
  const [items, setItems] = useState<T[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setItems((await list()).items);
    } catch {
      setFailed(true);
    }
  }, [list]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const confirmEnd = (item: T) =>
    Alert.alert(end.title, end.body(item), [
      { text: "Keep it", style: "cancel" },
      {
        text: end.action,
        style: "destructive",
        onPress: async () => {
          setBusyId(item.id);
          try {
            await end.run(item.id);
            await load();
          } catch (e: any) {
            Alert.alert("That didn’t go through", e?.response?.data?.message ?? "Please try again.");
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);

  return (
    <Stage title={title} big={big}>
      <Stack.Screen options={{ headerShown: false }} />
      <StageScroll contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, gap: 16 }}>
        {items?.length ? (
          items.map((item) => (
            <View key={item.id}>
              {render(item, { busy: busyId === item.id, onEnd: () => confirmEnd(item) })}
            </View>
          ))
        ) : failed ? (
          <Empty icon="cloud-offline-outline" text={failedText} action="Try again" onPress={load} />
        ) : items ? (
          <Empty
            icon={icon}
            text={emptyText}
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
  icon: Icon;
  text: string;
  action: string;
  onPress: () => void;
}) {
  const failed = action === "Try again";
  return (
    <EmptyScene
      scene={failed ? "cards" : "homes"}
      icon={icon}
      title={failed ? "Something went wrong" : "Nothing here yet"}
      body={text}
      action={action}
      onAction={onPress}
    />
  );
}
