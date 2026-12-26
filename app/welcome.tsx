import { Image } from "expo-image";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Stack, router, type Href } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Appear, PressableScale } from "@/components/anim";
import { tapMedium, tapLight } from "@/lib/haptics";
import { PhotoFan } from "@/components/deck/PhotoFan";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import { LIME, STAGE, STAGE_LINE, STAGE_SOFT } from "@/components/deck/theme";

export default function WelcomeScreen() {
  const { height } = useWindowDimensions();
  // Small phones have no room for the photos above the words.
  const roomy = height >= 740;

  return (
    <View className="flex-1">
      <Stack.Screen options={{ headerShown: false }} />
      <LinearGradient colors={["#1c4a2b", STAGE, STAGE]} style={StyleSheet.absoluteFill} />
      <StageStatusBar />
      <SafeAreaView className="flex-1" edges={["top", "bottom"]}>
        {/* Logo — vertically centered in the upper half, fading up on entry */}
        <View className="flex-1 items-center justify-center">
          <Appear from="fade" duration={700}>
            <Image
              source={require("@/assets/images/logo.png")}
              style={{ width: 420, height: roomy ? 78 : 96 }}
              contentFit="contain"
            />
          </Appear>
          {roomy ? (
            <View style={{ alignSelf: "stretch", marginTop: 18 }}>
              <PhotoFan />
            </View>
          ) : null}
        </View>

        {/* Content block — copy cascades in, then the CTAs */}
        <View className="px-6 pb-6">
          <Appear delay={340}>
            <Text className="text-white font-serif"
              style={{ fontSize: 38, lineHeight: 45, letterSpacing: -0.9 }}>
              Find your next home.{"\n"}
              <Text className="font-serif-italic" style={{ color: LIME }}>
                Close the loop.
              </Text>
            </Text>
          </Appear>

          <Appear delay={440}>
            <Text className="text-white/70 text-[15px] mt-4 leading-6">
              From first search to signed contract — and everything after the
              keys are handed over.
            </Text>
          </Appear>

          {/* Primary CTA */}
          <Appear delay={560}>
            <PressableScale
              onPress={() => {
                tapMedium();
                router.push("/intro" as Href);
              }}
              style={{
                marginTop: 26,
                height: 56,
                borderRadius: 28,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: LIME,
              }}
            >
              <Text className="text-[#12301c] font-sans-bold text-[15.5px]">
                Get started
              </Text>
            </PressableScale>
          </Appear>

          {/* Secondary CTA */}
          <Appear delay={640}>
            <PressableScale
              onPress={() => {
                tapLight();
                router.push("/login" as Href);
              }}
              style={{
                marginTop: 10,
                height: 56,
                borderRadius: 28,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: STAGE_SOFT,
                borderWidth: 1,
                borderColor: STAGE_LINE,
              }}
            >
              <Text className="text-white font-sans-semibold text-base">
                I already have an account
              </Text>
            </PressableScale>
          </Appear>

          {/* Guest entry — browsing listings isn't account-based, so it must
              stay reachable without registering (App Store guideline 5.1.1). */}
          <Appear delay={700}>
            <PressableScale
              onPress={() => {
                tapLight();
                router.push("/(tabs)" as Href);
              }}
              className="mt-3 items-center py-2"
              accessibilityRole="button"
              accessibilityLabel="Browse listings without an account"
            >
              <Text className="text-white font-sans-semibold text-base underline">
                Browse without an account
              </Text>
            </PressableScale>
          </Appear>

          <Appear delay={720} from="fade">
            <Text className="text-white/50 text-xs text-center mt-1">
              By continuing you agree to our Terms · Privacy Policy
            </Text>
          </Appear>
        </View>
      </SafeAreaView>
    </View>
  );
}
