import { useEffect, useState } from "react";
import { Switch, Text, View } from "react-native";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { Stack } from "expo-router";
import usersService, { type UserSettings } from "@/api/services/users";
import { Stage, StageScroll } from "@/components/stage/Stage";

const PRIMARY = "#1f6f43";
const INK_3 = "#6b726b";

type Key = keyof Pick<
  UserSettings,
  "notifMessages" | "notifEmail" | "notifSms" | "notifPriceAlerts" | "notifMarketing"
>;

const ROWS: { key: Key; title: string; detail: string }[] = [
  { key: "notifMessages", title: "Messages", detail: "New chat messages from buyers, agents and sellers" },
  { key: "notifEmail", title: "Email", detail: "Important updates by email" },
  { key: "notifSms", title: "SMS", detail: "Time-sensitive alerts by text" },
  { key: "notifPriceAlerts", title: "Activity alerts", detail: "Offers, viewings and listing activity" },
  { key: "notifMarketing", title: "Product updates", detail: "News and tips from PropertyLoop" },
];

export default function NotificationSettingsScreen() {
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let on = true;
    usersService
      .getSettings()
      .then((s) => on && setSettings(s))
      .catch(() => {})
      .finally(() => on && setLoading(false));
    return () => { on = false; };
  }, []);

  const toggle = async (key: Key) => {
    if (!settings) return;
    const next = !settings[key];
    setSettings({ ...settings, [key]: next }); // optimistic
    try {
      await usersService.updateSettings({ [key]: next });
    } catch {
      setSettings((s) => (s ? { ...s, [key]: !next } : s)); // revert
    }
  };

  return (
    <Stage
      title="Notifications"
      big="What we *tell you*"
      body="Choose how PropertyLoop reaches you. In-app notifications always stay on."
    >
      <Stack.Screen options={{ headerShown: false }} />

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <BouncyLoader color={PRIMARY} />
        </View>
      ) : !settings ? (
        <View className="flex-1 items-center justify-center px-8">
          <Text className="text-[15px] font-sans-semibold text-ink">Couldn’t load settings</Text>
        </View>
      ) : (
        <StageScroll contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
          <View className="bg-tile rounded-2xl overflow-hidden">
            {ROWS.map((r, i) => (
              <View
                key={r.key}
                className="flex-row items-center gap-3 px-3.5 py-3.5"
                style={{ borderBottomWidth: i === ROWS.length - 1 ? 0 : 0.5, borderBottomColor: "#e3e7df" }}
              >
                <View className="flex-1">
                  <Text className="text-[15px] font-sans-semibold text-ink">{r.title}</Text>
                  <Text className="text-[12px] text-ink-3 mt-0.5">{r.detail}</Text>
                </View>
                <Switch
                  value={!!settings[r.key]}
                  onValueChange={() => toggle(r.key)}
                  trackColor={{ false: "#cbd5e1", true: PRIMARY }}
                  thumbColor="#ffffff"
                />
              </View>
            ))}
          </View>
          <Text className="text-[11px] text-ink-3 px-1 mt-3 leading-4" style={{ color: INK_3 }}>
            Changes save automatically.
          </Text>
        </StageScroll>
      )}
    </Stage>
  );
}
