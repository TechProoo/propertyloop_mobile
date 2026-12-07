import { useEffect } from "react";
import { ScrollView, Text, View, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useLaunchUpdate } from "@/lib/launchUpdate";

export function MaintenanceScreen() {
  useLaunchUpdate();
  useEffect(() => { void SplashScreen.hideAsync().catch(() => {}); }, []);
  return (
    <SafeAreaView style={styles.canvas}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.panel}>
          <Text style={styles.brand}>PropertyLoop</Text>
          <View accessible={false} style={styles.arch}><View style={styles.inner}><View style={styles.door} /></View></View>
          <Text accessibilityRole="header" style={styles.title}>Under{"\n"}<Text style={styles.accent}>maintenance.</Text></Text>
          <Text style={styles.copy}>PropertyLoop is currently undergoing maintenance. Access to the app and website is temporarily paused. Please check back later.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
const curve = { borderTopLeftRadius: 80, borderTopRightRadius: 80, borderColor: "#cfb687", borderWidth: 1, justifyContent: "flex-end" as const, alignItems: "center" as const };
const styles = StyleSheet.create({
  canvas: { flex: 1, backgroundColor: "#102c25" },
  page: { flexGrow: 1, justifyContent: "center", padding: 24 },
  panel: { width: "100%", maxWidth: 540, alignSelf: "center", borderColor: "#688075", borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: 26 },
  brand: { color: "#f7f4e7", fontWeight: "600", fontSize: 19 },
  arch: { ...curve, width: 90, height: 110, marginVertical: 26 },
  inner: { ...curve, width: 64, height: 90 },
  door: { ...curve, width: 40, height: 68, backgroundColor: "#d5bb8a" },
  title: { fontSize: 42, color: "#f7f4e7", letterSpacing: -1.6 },
  accent: { color: "#dfbe89", fontStyle: "italic" },
  copy: { color: "#d3dfd4", fontSize: 16, lineHeight: 25, marginTop: 16 },
});
