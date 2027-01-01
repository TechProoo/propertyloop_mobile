// Shown instead of the app when this build is too old to keep using.
import { useState } from "react";
import { Linking, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { Appear, PressableScale } from "@/components/anim";
import { PhotoFan } from "@/components/deck/PhotoFan";
import { LIME, LIME_INK, STAGE, STAGE_TEXT_2 } from "@/components/deck/theme";
import { AmbientLight } from "@/components/ui/Ambient";
import { tapMedium } from "@/lib/haptics";
import { APP_STORE_URL } from "@/lib/requiredUpdate";

export function UpdateScreen() {
  const { height } = useWindowDimensions();
  const roomy = height >= 640;
  const [failed, setFailed] = useState(false);

  return (
    <View style={{ flex: 1, backgroundColor: STAGE }}>
      <StatusBar style="light" />
      <AmbientLight />
      <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical={false}
        >
          <View className="flex-1 items-center justify-center py-6">
            <Appear from="fade" duration={700}>
              <Image
                source={require("@/assets/images/logo.png")}
                style={{ width: 424, height: 80 }}
                contentFit="contain"
              />
            </Appear>
            {roomy ? (
              <View style={{ alignSelf: "stretch", marginTop: 24 }}>
                <PhotoFan icon="arrow-up" />
              </View>
            ) : null}
          </View>

          <View className="px-6 pb-6">
            <Appear delay={260}>
              <Text accessibilityRole="header" className="text-display text-white font-serif">
                Please update{"\n"}
                <Text className="font-serif-italic" style={{ color: LIME }}>
                  your app.
                </Text>
              </Text>
            </Appear>

            <Appear delay={360}>
              <Text className="font-sans text-row mt-4 leading-6" style={{ color: STAGE_TEXT_2 }}>
                This version of PropertyLoop no longer works. Get the new one from
                the App Store to carry on. Your account, saved homes and messages
                will still be there.
              </Text>
            </Appear>

            <Appear delay={460}>
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel="Update on the App Store"
                onPress={() => {
                  tapMedium();
                  setFailed(false);
                  Linking.openURL(APP_STORE_URL).catch(() => setFailed(true));
                }}
                style={{
                  marginTop: 24,
                  height: 56,
                  borderRadius: 28,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: LIME,
                }}
              >
                <Text className="font-sans-bold text-row" style={{ color: LIME_INK }}>
                  Update on the App Store
                </Text>
              </PressableScale>
            </Appear>

            {failed ? (
              <Text
                accessibilityLiveRegion="polite"
                className="font-sans text-body text-white text-center mt-4"
              >
                The App Store didn’t open. Open it yourself and search for
                PropertyLoop.
              </Text>
            ) : null}
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
