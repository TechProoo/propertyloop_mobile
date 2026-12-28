// A home's photos from edge to edge, running up behind the clock, with the
// words on a sheet of glass over the picture. The photo drifts as the page scrolls and stretches
// when it is pulled down. The words cover its lower part, so upright pictures
// lose more from the bottom than the top; a tap opens the whole picture.
import { useState, type ReactNode } from "react";
import { FlatList, Pressable, Text, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LIME, STAGE } from "@/components/deck/theme";
import { Glass, GLASS_SHADOW } from "@/components/ui/Glass";

type Action = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  selected?: boolean;
};

export function PhotoHero({
  gallery,
  offset,
  actions,
  overlap = 0,
  onPhoto,
  onOpenPhoto,
  children,
}: {
  gallery: string[];
  /** How far the page has scrolled. */
  offset: SharedValue<number>;
  /** Round buttons at the top right. */
  actions: Action[];
  /** How much of the bottom edge the next block covers. */
  overlap?: number;
  onOpenPhoto: (index: number) => void;
  /** Told which photo is showing, so the page can take on its light. */
  onPhoto?: (index: number) => void;
  /** Words on the photo. */
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { width, height: winH } = useWindowDimensions();
  const still = useReducedMotion();
  const [photo, setPhoto] = useState(0);
  const height = Math.min(Math.max(Math.round((winH * 0.66) / 8) * 8, 400), 640);

  const drift = useAnimatedStyle(() => {
    const y = offset.value;
    if (y < 0) return { transform: [{ translateY: y / 2 }, { scale: 1 - y / height }] };
    return { transform: [{ translateY: still ? 0 : Math.min(y, height) * 0.35 }, { scale: 1 }] };
  });

  return (
    <View style={{ height }}>
      <Animated.View style={[{ height }, drift]}>
        <FlatList
          data={gallery}
          keyExtractor={(uri, i) => `${i}-${uri}`}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={(e) => {
            const i = Math.round(e.nativeEvent.contentOffset.x / width);
            if (i === photo) return;
            setPhoto(i);
            onPhoto?.(i);
          }}
          scrollEventThrottle={16}
          scrollEnabled={gallery.length > 1}
          getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
          renderItem={({ item, index }) => (
            <Pressable
              onPress={() => onOpenPhoto(index)}
              accessibilityRole="imagebutton"
              accessibilityLabel={`Photo ${index + 1} of ${gallery.length}, opens full screen`}
            >
              <HeroPhoto source={item} width={width} height={height} />
            </Pressable>
          )}
        />
      </Animated.View>

      <LinearGradient
        pointerEvents="none"
        colors={["rgba(11,29,19,0.6)", "rgba(11,29,19,0)"]}
        style={{ position: "absolute", left: 0, right: 0, top: 0, height: insets.top + 88 }}
      />
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(11,29,19,0)", STAGE]}
        style={{ position: "absolute", left: 0, right: 0, bottom: -1, height: overlap + 96 }}
      />

      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: 16,
          right: 16,
          bottom: overlap + 16,
        }}
      >
        {gallery.length > 1 ? (
          <View
            className="mb-2 flex-row items-center gap-1 self-end rounded-full px-2 py-1"
          >
            <Glass tone="dark" radius={12} small />
            <Ionicons name="images-outline" size={12} color="#ffffff" />
            <Text className="text-note font-sans-semibold text-white">
              {photo + 1} / {gallery.length}
            </Text>
          </View>
        ) : null}
        {/* A second sheet peeks out from behind the first. */}
        <View style={{ height: 8, marginHorizontal: 16, overflow: "hidden" }}>
          <View style={{ height: 48 }}>
            <Glass tone="dark" radius={24} small />
          </View>
        </View>
        <View style={{ borderRadius: 24, padding: 16, boxShadow: GLASS_SHADOW }}>
          <Glass tone="dark" radius={24} />
          {children}
        </View>
      </View>

      <View
        className="absolute left-4 right-4 flex-row items-center justify-between"
        style={{ top: insets.top + 8 }}
      >
        <HeroButton icon="chevron-back" label="Go back" onPress={() => router.back()} />
        <View className="flex-row gap-2">
          {actions.map((a) => (
            <HeroButton key={a.label} {...a} />
          ))}
        </View>
      </View>
    </View>
  );
}

function HeroPhoto({ source, width, height }: { source: string; width: number; height: number }) {
  const [upright, setUpright] = useState(false);
  return (
    <Image
      source={source}
      style={{ width, height, backgroundColor: "#16321f" }}
      contentFit="cover"
      contentPosition={upright ? { top: "25%", left: "50%" } : "center"}
      transition={180}
      cachePolicy="memory-disk"
      onLoad={(e) => setUpright(e.source.width <= e.source.height * 1.08)}
    />
  );
}

function HeroButton({ icon, label, onPress, selected }: Action) {
  return (
    <Pressable
      onPress={onPress}
      className="h-12 w-12 items-center justify-center rounded-full active:opacity-70"
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
    >
      <Glass tone="dark" radius={24} small />
      <Ionicons name={icon} size={19} color={selected ? LIME : "#ffffff"} />
    </Pressable>
  );
}
