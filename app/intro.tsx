import { useEffect, useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { Stack, router, type Href } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Appear, PressableScale } from "@/components/anim";
import { tapMedium } from "@/lib/haptics";
import { Ionicons } from "@expo/vector-icons";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import { LIME, STAGE } from "@/components/deck/theme";

type Slide = {
  titlePre: string;
  titleItalic: string;
  titlePost: string;
  subtitle: string;
  /** Either a local require() (number) or a remote URL string. */
  image: number | string;
};

const SLIDES: Slide[] = [
  {
    titlePre: "Every home, ",
    titleItalic: "walked",
    titlePost: " in person.",
    subtitle:
      "Our inspectors visit each property before it's listed. No catfish, no surprises — just verified addresses, photos, and details.",
    image: require("@/assets/images/intro-verified.jpg"),
  },
  {
    titlePre: "Talk to the ",
    titleItalic: "listing",
    titlePost: " agent.",
    subtitle:
      "Only PropertyLoop connects you directly to the person who knows the property best — the listing agent. No chain of calls, no runaround.",
    image: require("@/assets/images/intro-agent.jpg"),
  },
  {
    titlePre: "Every repair, ",
    titleItalic: "every",
    titlePost: " record.",
    subtitle:
      "Each property carries a permanent digital logbook — maintenance, repairs, and services recorded with verified vendor details. Full history, full transparency.",
    image: require("@/assets/images/intro-logbook.jpg"),
  },
];

export default function IntroScreen() {
  const [page, setPage] = useState(0);
  const slide = SLIDES[page];
  const { height } = useWindowDimensions();
  const photoH = Math.min(400, height * 0.44);
  const isLast = page === SLIDES.length - 1;

  const handleContinue = () => {
    if (isLast) {
      router.push("/role-select" as Href);
    } else {
      setPage(page + 1);
    }
  };

  // Skip the intro slides → go straight to role selection (which leads into
  // sign-up). It must NOT jump into "/(tabs)": that's the authed home and an
  // unauthenticated user landing there crashes on the first authed API call.
  const handleSkip = () => router.push("/role-select" as Href);

  const onContinue = () => {
    tapMedium();
    handleContinue();
  };

  return (
    <View className="flex-1" style={{ backgroundColor: STAGE }}>
      <StageStatusBar />
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView className="flex-1" edges={["top", "bottom"]}>
        {/* Top bar — logo left, Skip right */}
        <View className="flex-row items-center justify-between px-5 pt-2">
          <Image
            source={require("@/assets/images/logo.png")}
            style={{ width: 120, height: 48 }}
            contentFit="contain"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip introduction"
            onPress={handleSkip}
            hitSlop={8}
            className="min-w-16 min-h-12 px-4 rounded-full items-center justify-center active:bg-white/10"
          >
            <Text className="text-white/80 text-[14px] font-sans-bold">Skip</Text>
          </Pressable>
        </View>

        {/* Photo — re-animates per slide */}
        <Appear key={`img-${page}`} from="fade" duration={420}>
        <View className="px-5 mt-4">
          <View className="rounded-3xl overflow-hidden bg-white/10">
            <Image
              source={slide.image}
              style={{ width: "100%", height: photoH }}
              contentFit="cover"
              transition={250}
            />
          </View>

        </View>
        </Appear>

        {/* Copy block — re-animates per slide, cascading after the image */}
        <Appear key={`copy-${page}`} delay={90}>
        <View className="px-5 mt-8">
          <Text className="text-white font-serif text-[2.1rem] leading-[41px]">
            {slide.titlePre}
            <Text className="font-serif-italic" style={{ color: LIME }}>{slide.titleItalic}</Text>
            {slide.titlePost}
          </Text>
          <Text className="text-white/70 text-[14.5px] leading-6 mt-4">
            {slide.subtitle}
          </Text>
        </View>
        </Appear>

        {/* Bottom row — animated page dots + Continue */}
        <View className="flex-1" />
        <View className="px-5 pb-2 flex-row items-center justify-between">
          <Dots count={SLIDES.length} active={page} />
          <PressableScale
            onPress={onContinue}
            style={{
                height: 54,
                paddingHorizontal: 26,
                borderRadius: 27,
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                backgroundColor: LIME,
              }}
          >
            <Text className="text-[#12301c] font-sans-bold text-[15px]">
              {isLast ? "Get started" : "Continue"}
            </Text>
            <Ionicons name="arrow-forward" size={17} color="#12301c" />
          </PressableScale>
        </View>
      </SafeAreaView>
    </View>
  );
}

// Pagination dots — the active dot stretches into an emerald pill on a spring
// as you move between slides; the others stay small and grey.
function Dots({ count, active }: { count: number; active: number }) {
  return (
    <View className="flex-row items-center gap-1.5">
      {Array.from({ length: count }).map((_, i) => (
        <Dot key={i} on={i === active} />
      ))}
    </View>
  );
}

function Dot({ on }: { on: boolean }) {
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    v.value = withSpring(on ? 1 : 0, { damping: 16, stiffness: 200 });
  }, [on, v]);
  const style = useAnimatedStyle(() => ({
    width: 6 + v.value * 16,
    backgroundColor: v.value > 0.5 ? LIME : "rgba(255,255,255,0.3)",
  }));
  return <Animated.View style={[{ height: 6, borderRadius: 3 }, style]} />;
}
