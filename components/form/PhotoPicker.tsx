// The photos of a listing. Each one drops in; the first is the cover, and any
// other can be made the cover.
import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import { Image } from "expo-image";
import Animated, {
  FadeInUp,
  LinearTransition,
  ZoomOut,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { PressableScale } from "@/components/anim";
import { LIME, LIME_INK, STAGE } from "@/components/deck/theme";
import { tapLight, tapSelection } from "@/lib/haptics";
import { Shake } from "./Controls";

export function PhotoPicker({
  photos,
  max,
  nudge = 0,
  wrong = false,
  onAdd,
  onChange,
}: {
  photos: string[];
  max: number;
  nudge?: number;
  wrong?: boolean;
  onAdd: () => void;
  onChange: (photos: string[]) => void;
}) {
  return (
    <Shake nudge={nudge}>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          borderRadius: 28,
          borderWidth: 1.5,
          borderStyle: "dashed",
          borderColor: wrong ? "#d64545" : "#c3cebf",
          backgroundColor: "#f1f4ee",
          padding: 6,
        }}
      >
        {photos.map((uri, i) => (
          <Animated.View
            key={uri}
            layout={LinearTransition.springify().damping(18).stiffness(180)}
            entering={FadeInUp.springify().damping(13).stiffness(170).delay(Math.min(i, 5) * 50)}
            exiting={ZoomOut.duration(160)}
            style={{ width: i === 0 ? "100%" : "50%", height: i === 0 ? 206 : 126, padding: 5 }}
          >
            <Image
              source={{ uri }}
              contentFit="cover"
              accessibilityLabel={i === 0 ? "Cover photo" : `Photo ${i + 1}`}
              style={{ width: "100%", height: "100%", borderRadius: 20 }}
            />
            {i === 0 ? (
              <View
                style={{
                  position: "absolute",
                  left: 15,
                  bottom: 15,
                  height: 28,
                  paddingHorizontal: 13,
                  borderRadius: 14,
                  justifyContent: "center",
                  backgroundColor: LIME,
                }}
              >
                <Text className="font-sans-semibold text-[13px]" style={{ color: LIME_INK }}>
                  Cover
                </Text>
              </View>
            ) : (
              <Pressable
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`Make photo ${i + 1} the cover`}
                onPress={() => {
                  tapSelection();
                  onChange([uri, ...photos.filter((p) => p !== uri)]);
                }}
                style={{
                  position: "absolute",
                  left: 13,
                  bottom: 13,
                  height: 28,
                  paddingHorizontal: 11,
                  borderRadius: 14,
                  justifyContent: "center",
                  backgroundColor: "rgba(255,255,255,0.92)",
                }}
              >
                <Text className="font-sans-semibold text-[12px] text-primary">Make cover</Text>
              </Pressable>
            )}
            <Pressable
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Remove photo ${i + 1}`}
              onPress={() => {
                tapLight();
                onChange(photos.filter((p) => p !== uri));
              }}
              style={{
                position: "absolute",
                right: 12,
                top: 12,
                width: 32,
                height: 32,
                borderRadius: 16,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "rgba(0,0,0,0.55)",
              }}
            >
              <Ionicons name="close" size={17} color="#ffffff" />
            </Pressable>
          </Animated.View>
        ))}
        {photos.length < max && (
          <Animated.View
            layout={LinearTransition.springify().damping(18).stiffness(180)}
            style={{
              width: photos.length === 0 || photos.length % 2 ? "100%" : "50%",
              height: photos.length === 0 ? 206 : photos.length % 2 ? 84 : 126,
              padding: 5,
            }}
          >
            <PressableScale
              activeScale={0.96}
              style={{ flex: 1 }}
              onPress={() => {
                tapLight();
                onAdd();
              }}
              accessibilityRole="button"
              accessibilityLabel="Add photos"
            >
              <View
                style={{
                  flex: 1,
                  borderRadius: 20,
                  backgroundColor: "#ffffff",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: photos.length ? 6 : 12,
                  flexDirection: photos.length % 2 ? "row" : "column",
                }}
              >
                <Camera small={photos.length > 0} />
                <View style={{ alignItems: "center" }}>
                  <Text className="font-sans-bold text-primary" style={{ fontSize: photos.length ? 14 : 16.5 }}>
                    {photos.length ? "Add more" : "Add your photos"}
                  </Text>
                  {!photos.length && (
                    <Text className="mt-1 text-[14px] text-ink-2">Up to {max}, from your library</Text>
                  )}
                </View>
              </View>
            </PressableScale>
          </Animated.View>
        )}
      </View>
    </Shake>
  );
}

/** Bobs until there is a photo. */
function Camera({ small }: { small: boolean }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = small
      ? withTiming(0)
      : withRepeat(withSequence(withTiming(-7, { duration: 800 }), withTiming(0, { duration: 800 })), -1);
  }, [small, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const size = small ? 38 : 64;
  return (
    <Animated.View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: STAGE,
          alignItems: "center",
          justifyContent: "center",
        },
        style,
      ]}
    >
      <Ionicons name={small ? "add" : "camera"} size={small ? 20 : 28} color={LIME} />
    </Animated.View>
  );
}
