// Stars and a few words for something that has been delivered.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import marketplaceService from "@/api/services/marketplace";
import { LiveArea } from "@/components/form/LiveArea";
import { SubmitButton } from "@/components/form/SubmitButton";
import { errText } from "@/lib/errText";
import { tapSelection, tapSuccess } from "@/lib/haptics";

const GOLD = "#d99a2b";

export function RateItem({
  orderNumber,
  productId,
  name,
  given,
}: {
  orderNumber: string;
  productId: string;
  name: string;
  given?: number;
}) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [saved, setSaved] = useState(given ?? 0);

  if (saved) {
    return (
      <View
        className="mt-2 flex-row items-center gap-1"
        accessible
        accessibilityLabel={`You rated this ${saved} out of 5`}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <Animated.View key={n} entering={ZoomIn.springify().damping(12).delay(n * 50)}>
            <Ionicons name={n <= saved ? "star" : "star-outline"} size={16} color={GOLD} />
          </Animated.View>
        ))}
        <Text className="ml-1 font-sans-medium text-note text-ink-3">Your rating</Text>
      </View>
    );
  }

  const send = async () => {
    setBusy(true);
    setProblem("");
    try {
      await marketplaceService.review(orderNumber, { productId, rating, comment: comment.trim() || undefined });
      tapSuccess();
      setSaved(rating);
    } catch (e) {
      setProblem(errText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="mt-4">
      <Text className="font-sans-semibold text-body text-ink-2">How was it?</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={`Rate ${name}`} className="mt-2 flex-row gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable
            key={n}
            onPress={() => {
              tapSelection();
              setRating(n);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: rating === n }}
            accessibilityLabel={n === 1 ? "1 star" : `${n} stars`}
            className="h-10 w-10 items-center justify-center active:opacity-60"
          >
            <Ionicons name={n <= rating ? "star" : "star-outline"} size={28} color={n <= rating ? GOLD : "#a9b3a8"} />
          </Pressable>
        ))}
      </View>
      {rating > 0 && (
        <Animated.View entering={FadeInDown.springify().damping(18)} style={{ marginTop: 8, gap: 8 }}>
          <LiveArea
            label="Tell other buyers (optional)"
            icon="chatbox-ellipses-outline"
            value={comment}
            onChangeText={setComment}
            placeholder="Was it as described? How was the delivery?"
            maxLength={1000}
          />
          <Text className="text-note text-ink-3">Shown with your first name.</Text>
          <SubmitButton label="Send rating" busyLabel="Sending" ready busy={busy} onPress={send} />
        </Animated.View>
      )}
      {problem ? (
        <Text accessibilityLiveRegion="polite" className="mt-2 text-body" style={{ color: "#b3261e" }}>
          {problem}
        </Text>
      ) : null}
    </View>
  );
}
