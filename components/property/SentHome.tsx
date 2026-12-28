// After asking for a home: it's sent, here is the home, here is what's next.
import { Pressable, Text } from "react-native";
import { Stack } from "expo-router";
import type { Listing } from "@/api/types";
import { PressableScale } from "@/components/anim";
import { LIME, LIME_INK, STAGE_TEXT_2 } from "@/components/deck/theme";
import { goBack } from "@/components/stage/Stage";
import { StageDone } from "@/components/stage/StageDone";

export function SentHome({
  home,
  title,
  body,
  fact,
  action,
  onAction,
}: {
  home: Listing;
  title: string;
  body: string;
  /** What was asked for: the sum, or the dates. */
  fact: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <StageDone title={title} body={body} photo={home.coverImage}>
      <Stack.Screen options={{ headerShown: false }} />
      <Text className="mt-6 text-center font-sans-bold text-section" style={{ color: LIME }}>
        {fact}
      </Text>
      <Text className="mt-1 text-center text-body" style={{ color: STAGE_TEXT_2 }} numberOfLines={1}>
        {home.title}
      </Text>
      <PressableScale
        onPress={onAction}
        style={{
          marginTop: 32,
          height: 56,
          borderRadius: 28,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: LIME,
        }}
        accessibilityRole="button"
      >
        <Text className="font-sans-bold text-row" style={{ color: LIME_INK }}>
          {action}
        </Text>
      </PressableScale>
      <Pressable
        onPress={() => goBack()}
        className="mt-2 h-12 items-center justify-center active:opacity-60"
        accessibilityRole="button"
      >
        <Text className="font-sans-bold text-row text-white">Done</Text>
      </Pressable>
    </StageDone>
  );
}
