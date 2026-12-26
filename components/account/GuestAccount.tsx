// The Account tab for someone without an account: what signing up gets them,
// told with homes they've been looking at, plus the help and legal pages.
import { Pressable, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import { useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Appear, PressableScale, Reveal, RevealScrollView } from "@/components/anim";
import { PhotoFan } from "@/components/deck/PhotoFan";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import {
  LIME,
  LIME_INK,
  STAGE,
  STAGE_LINE,
  STAGE_TEXT_2,
} from "@/components/deck/theme";
import { useSavedHomes } from "@/lib/favourites";
import { tapLight } from "@/lib/haptics";

type IonName = keyof typeof Ionicons.glyphMap;

const PRIMARY = "#1f6f43";
const PRIMARY_INK = "#134a2d";

const PERKS: { icon: IonName; title: string; detail: string }[] = [
  { icon: "chatbubble-ellipses", title: "Message", detail: "Talk to agents" },
  { icon: "calendar", title: "Visit", detail: "Book viewings" },
  { icon: "pricetag", title: "Offer", detail: "Track yours" },
];

const LINKS: { icon: IonName; label: string; href: string }[] = [
  { icon: "help-buoy-outline", label: "Help & support", href: "/help" },
  { icon: "reader-outline", label: "Terms of service", href: "/terms" },
  { icon: "shield-checkmark-outline", label: "Privacy policy", href: "/privacy" },
];

export function GuestAccount() {
  const insets = useSafeAreaInsets();
  const saved = useSavedHomes();
  const offset = useSharedValue(0);
  const stage = useSharedValue(0);

  const count = saved.length;

  return (
    <View className="flex-1 bg-white">
      <StageStatusBar offset={offset} until={stage} />
      <RevealScrollView
        offset={offset}
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View
          onLayout={(e) => {
            stage.value = e.nativeEvent.layout.height;
          }}
          style={{
            backgroundColor: STAGE,
            borderBottomLeftRadius: 34,
            borderBottomRightRadius: 34,
            overflow: "hidden",
            paddingTop: insets.top + 22,
            paddingBottom: 26,
          }}
        >
          <LinearGradient
            colors={["rgba(163,230,53,0.20)", "rgba(163,230,53,0)"]}
            style={{ position: "absolute", left: 0, right: 0, top: 0, height: 320 }}
          />

          <PhotoFan />

          <Appear delay={140}>
            <View style={{ paddingHorizontal: 24, marginTop: 22, alignItems: "center" }}>
              <Text
                className="text-center font-serif text-white"
                style={{ fontSize: 34, lineHeight: 40, letterSpacing: -0.9 }}
              >
                Make it{" "}
                <Text className="font-serif-italic" style={{ color: LIME }}>
                  yours
                </Text>
              </Text>
              <Text
                className="mt-2 text-center text-[14px] font-sans-medium"
                style={{ color: STAGE_TEXT_2, lineHeight: 21, maxWidth: 300 }}
              >
                One free account keeps your homes, chats, viewings and offers together.
              </Text>
            </View>
          </Appear>

          <Appear delay={200}>
            <View style={{ paddingHorizontal: 20, marginTop: 22, gap: 10 }}>
              <PressableScale
                onPress={() => {
                  tapLight();
                  router.push("/intro" as Href);
                }}
                style={{
                  height: 56,
                  borderRadius: 28,
                  backgroundColor: LIME,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                }}
                accessibilityRole="button"
                accessibilityLabel="Create a free account"
              >
                <Text className="text-[15.5px] font-sans-bold" style={{ color: LIME_INK }}>
                  Create a free account
                </Text>
                <Ionicons name="arrow-forward" size={17} color={LIME_INK} />
              </PressableScale>
              <PressableScale
                onPress={() => {
                  tapLight();
                  router.push("/login" as Href);
                }}
                style={{
                  height: 52,
                  borderRadius: 26,
                  borderWidth: 1,
                  borderColor: STAGE_LINE,
                  backgroundColor: "rgba(255,255,255,0.06)",
                  alignItems: "center",
                  justifyContent: "center",
                }}
                accessibilityRole="button"
              >
                <Text className="text-[14.5px] font-sans-bold text-white">
                  I already have an account
                </Text>
              </PressableScale>
            </View>
          </Appear>
        </View>

        {/* What's already on this phone */}
        <Reveal style={{ paddingHorizontal: 16, marginTop: 16 }}>
          <PressableScale
            onPress={() => {
              tapLight();
              router.push((count ? "/(tabs)/saved" : "/(tabs)") as Href);
            }}
            style={{
              borderRadius: 26,
              backgroundColor: "#e3efe7",
              padding: 18,
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
            }}
            accessibilityRole="button"
          >
            <View style={{ ...ROUND, backgroundColor: PRIMARY }}>
              <Ionicons name="heart" size={21} color={LIME} />
            </View>
            <View style={{ flex: 1 }}>
              <Text className="text-[16px] font-sans-bold" style={{ color: PRIMARY_INK, letterSpacing: -0.3 }}>
                {count ? `${count} home${count === 1 ? "" : "s"} saved` : "Save as you swipe"}
              </Text>
              <Text className="mt-0.5 text-[12.5px] font-sans-medium text-ink-2" style={{ lineHeight: 18 }}>
                {count
                  ? "On this phone only. Sign up to keep them."
                  : "Swipe right on any home you like."}
              </Text>
            </View>
            <View style={{ ...ROUND, width: 38, height: 38, backgroundColor: "#0b1d13" }}>
              <Ionicons
                name="arrow-forward"
                size={17}
                color="#ffffff"
                style={{ transform: [{ rotate: "-45deg" }] }}
              />
            </View>
          </PressableScale>
        </Reveal>

        <Reveal style={{ flexDirection: "row", gap: 10, paddingHorizontal: 16, marginTop: 10 }}>
          {PERKS.map((p) => (
            <View
              key={p.title}
              style={{ flex: 1, borderRadius: 24, backgroundColor: "#f4f4f1", padding: 14 }}
            >
              <Ionicons name={p.icon} size={21} color={PRIMARY} />
              <Text className="mt-5 text-[14.5px] font-sans-bold text-ink" numberOfLines={1}>
                {p.title}
              </Text>
              <Text className="mt-0.5 text-[11.5px] font-sans-medium text-ink-3" numberOfLines={2}>
                {p.detail}
              </Text>
            </View>
          ))}
        </Reveal>

        <Reveal style={{ paddingHorizontal: 16, marginTop: 22 }}>
          {LINKS.map((row) => (
            <Pressable
              key={row.href}
              onPress={() => {
                tapLight();
                router.push(row.href as Href);
              }}
              className="active:opacity-60"
              style={{ height: 58, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 4 }}
              accessibilityRole="button"
              accessibilityLabel={row.label}
            >
              <View style={{ ...ROUND, width: 40, height: 40, backgroundColor: "#f4f4f1" }}>
                <Ionicons name={row.icon} size={18} color="#1a2120" />
              </View>
              <Text className="flex-1 text-[15px] font-sans-semibold text-ink">{row.label}</Text>
              <Ionicons name="chevron-forward" size={16} color="#a7ada7" />
            </Pressable>
          ))}
        </Reveal>
      </RevealScrollView>
    </View>
  );
}

const ROUND = {
  width: 46,
  height: 46,
  borderRadius: 23,
  alignItems: "center",
  justifyContent: "center",
} as const;
