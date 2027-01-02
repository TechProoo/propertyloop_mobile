// A plain copy of components/brand/UpdateScreen.tsx, for builds that don't have it.
import { useEffect, useState } from "react";
import {
  Animated,
  Image,
  Linking,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useFonts } from "expo-font";

const STORE_URL = "https://apps.apple.com/app/id6790199019";
const STAGE = "#0b1d13";
const LIME = "#a3e635";
const LIME_INK = "#12301c";

function Appear({ delay = 0, style, children }) {
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(shown, { toValue: 1, duration: 500, delay, useNativeDriver: true }).start();
  }, [shown, delay]);
  const translateY = shown.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });
  return <Animated.View style={[style, { opacity: shown, transform: [{ translateY }] }]}>{children}</Animated.View>;
}

const Card = ({ photo, style, dim }) => (
  <View style={[styles.card, style]}>
    <Image source={photo} style={styles.photo} resizeMode="cover" />
    {dim ? <View style={styles.dim} /> : null}
  </View>
);

export default function UpdateNow() {
  const { height, width } = useWindowDimensions();
  const [failed, setFailed] = useState(false);
  const [loaded, fontError] = useFonts({
    Inter: require("@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf"),
    InterBold: require("@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf"),
    Playfair: require("@expo-google-fonts/playfair-display/400Regular/PlayfairDisplay_400Regular.ttf"),
    PlayfairItalic: require("@expo-google-fonts/playfair-display/400Regular_Italic/PlayfairDisplay_400Regular_Italic.ttf"),
  });
  // Without our fonts the phone's own will do.
  const font = (fontFamily) => (fontError ? null : { fontFamily });

  return (
    <View style={styles.stage}>
      <StatusBar barStyle="light-content" />
      <Image source={require("../assets/images/glow-green.png")} style={[styles.glow, { width: width * 1.5, height: width * 1.5, left: -width * 0.7, top: -width * 0.6 }]} />
      <Image source={require("../assets/images/glow-lime.png")} style={[styles.glow, { width: width * 1.3, height: width * 1.3, right: -width * 0.7, top: height * 0.3, opacity: 0.35 }]} />
      {loaded || fontError ? (
        <SafeAreaView style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false} alwaysBounceVertical={false}>
            <View style={styles.top}>
              <Appear>
                <Image source={require("../assets/images/logo.png")} style={{ width: Math.min(424, width), height: 80 }} resizeMode="contain" />
              </Appear>
              {height >= 640 ? (
                <Appear delay={120} style={styles.fan}>
                  <Card dim photo={require("../assets/images/intro-agent.jpg")} style={{ marginLeft: -142, top: 24, transform: [{ rotate: "-11deg" }] }} />
                  <Card dim photo={require("../assets/images/intro-verified.jpg")} style={{ marginLeft: 22, top: 24, transform: [{ rotate: "11deg" }] }} />
                  <Card photo={require("../assets/images/hero-1.jpg")} style={styles.front} />
                  <View style={styles.badge}>
                    <Text style={[styles.arrow, font("InterBold")]}>↑</Text>
                  </View>
                </Appear>
              ) : null}
            </View>

            <Appear delay={260} style={{ paddingHorizontal: 24, paddingBottom: 24 }}>
              <Text accessibilityRole="header" style={[styles.title, font("Playfair")]}>
                Please update{"\n"}
                <Text style={[{ color: LIME }, font("PlayfairItalic")]}>your app.</Text>
              </Text>
              <Text style={[styles.body, font("Inter")]}>
                This version of PropertyLoop no longer works. Get the new one from the App Store to carry on. Your account,
                saved homes and messages will still be there.
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Update on the App Store"
                onPress={() => {
                  setFailed(false);
                  Linking.openURL(STORE_URL).catch(() => setFailed(true));
                }}
                style={({ pressed }) => [styles.button, pressed && { opacity: 0.85 }]}
              >
                <Text style={[styles.buttonText, font("InterBold")]}>Update on the App Store</Text>
              </Pressable>
              {failed ? (
                <Text accessibilityLiveRegion="polite" style={[styles.failed, font("Inter")]}>
                  That didn’t open. Open the App Store yourself and search for PropertyLoop.
                </Text>
              ) : null}
            </Appear>
          </ScrollView>
        </SafeAreaView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, backgroundColor: STAGE, overflow: "hidden" },
  glow: { position: "absolute", opacity: 0.6 },
  top: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 24 },
  fan: { alignSelf: "stretch", height: 196, marginTop: 24 },
  card: {
    position: "absolute",
    left: "50%",
    width: 120,
    height: 154,
    borderRadius: 26,
    overflow: "hidden",
    backgroundColor: "#1c3a28",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  front: { marginLeft: -68, top: 4, width: 136, height: 180, borderWidth: 2, borderColor: LIME },
  photo: { width: "100%", height: "100%" },
  dim: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(11,29,19,0.38)" },
  badge: {
    position: "absolute",
    left: "50%",
    marginLeft: 38,
    top: 122,
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: LIME,
    borderWidth: 4,
    borderColor: STAGE,
  },
  arrow: { fontSize: 18, lineHeight: 22, color: LIME_INK },
  title: { fontSize: 40, lineHeight: 48, letterSpacing: -1, color: "#fff" },
  body: { marginTop: 16, fontSize: 16, lineHeight: 24, color: "rgba(255,255,255,0.68)" },
  button: { marginTop: 24, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: LIME },
  buttonText: { fontSize: 16, color: LIME_INK },
  failed: { marginTop: 16, fontSize: 14, lineHeight: 20, textAlign: "center", color: "#fff" },
});
