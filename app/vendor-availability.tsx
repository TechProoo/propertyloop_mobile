import { useCallback, useState } from "react";
import { Pressable, Switch, Text, View } from "react-native";
import { Alert } from "@/lib/dialog";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { Stack, router, useFocusEffect, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import vendorsService from "@/api/services/vendors";
import { Stage, StageScroll } from "@/components/stage/Stage";

const PRIMARY = "#1f6f43";
const PRIMARY_INK = "#134a2d";
const INK_2 = "#4d524f";
const INK_3 = "#6b726b";

type Day = { day: string; on: boolean; hours: string };
type Blackout = { id: string; date: string; reason?: string | null };

export default function VendorAvailabilityScreen() {
  const [accepting, setAccepting] = useState(true);
  const [schedule, setSchedule]   = useState<Day[]>([]);
  const [maxJobs, setMaxJobs]     = useState(3);
  const [blackouts, setBlackouts] = useState<Blackout[]>([]);
  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState(false);

  const load = useCallback(async () => {
    try {
      const a = await vendorsService.getAvailability();
      setAccepting(a.acceptingBookings);
      setSchedule(Array.isArray(a.schedule) ? a.schedule : []);
      setMaxJobs(a.maxJobsPerDay ?? 3);
      setBlackouts(a.blackouts ?? []);
    } catch {
      /* leave defaults */
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const toggleDay = (day: string) =>
    setSchedule((arr) =>
      arr.map((r) => (r.day === day ? { ...r, on: !r.on, hours: !r.on ? "8:00 AM – 6:00 PM" : "Off" } : r)),
    );

  const save = async () => {
    setSaving(true);
    try {
      await vendorsService.updateAvailability({
        acceptingBookings: accepting,
        maxJobsPerDay: maxJobs,
        schedule,
      });
      Alert.alert("Availability saved", "Customers will see the new hours immediately.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (e: any) {
      Alert.alert("Save failed", e?.response?.data?.message ?? "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Stage title="Availability">
<View className="flex-1 items-center justify-center">
        <Stack.Screen options={{ headerShown: false }} />
        <BouncyLoader color={PRIMARY} />
      </View>
</Stage>
    );
  }

  return (
    <Stage
      title="Availability"
      right={<Pressable onPress={save} hitSlop={8} disabled={saving}>
          <Text className="text-[13px] font-sans-bold text-[#a3e635]">{saving ? "Saving…" : "Save"}</Text>
        </Pressable>}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StageScroll
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Status */}
        <View
          className="rounded-2xl px-4 py-3.5 flex-row items-center gap-3"
          style={{ backgroundColor: "#e3efe7" }}
        >
          <View
            style={{
              width: 10, height: 10, borderRadius: 5,
              backgroundColor: accepting ? PRIMARY : INK_3,
            }}
          />
          <View className="flex-1">
            <Text
              className="text-[14px] font-sans-bold"
              style={{ color: PRIMARY_INK }}
            >
              {accepting ? "Accepting bookings" : "Not accepting"}
            </Text>
            <Text
              className="text-[12px]"
              style={{ color: PRIMARY_INK, opacity: 0.7 }}
            >
              {accepting
                ? "You appear in search and can get requests"
                : "You're hidden from search until you toggle back on"}
            </Text>
          </View>
          <Switch
            value={accepting}
            onValueChange={setAccepting}
            trackColor={{ false: "#cbd5e1", true: PRIMARY }}
            thumbColor="#ffffff"
          />
        </View>

        {/* Working hours */}
        <Label className="mt-8">Working hours</Label>
        <View
          className="bg-tile rounded-2xl overflow-hidden mt-2"
        >
          {schedule.map((row, i, arr) => (
            <View
              key={row.day}
              className="flex-row items-center gap-3 px-3.5 py-3"
              style={{
                borderBottomWidth: i === arr.length - 1 ? 0 : 0.5,
                borderBottomColor: "#e3e7df",
              }}
            >
              <Switch
                value={row.on}
                onValueChange={() => toggleDay(row.day)}
                trackColor={{ false: "#cbd5e1", true: PRIMARY }}
                thumbColor="#ffffff"
              />
              <Text
                className="flex-1 text-[15px] font-sans-semibold"
                style={{ color: row.on ? "#1a2120" : INK_3 }}
              >
                {row.day}
              </Text>
              <Text
                className="text-[13px] font-sans-semibold"
                style={{ color: row.on ? INK_2 : INK_3 }}
              >
                {row.hours}
              </Text>
            </View>
          ))}
        </View>

        {/* Limits */}
        <Label className="mt-8">Limits</Label>
        <View
          className="bg-tile rounded-2xl overflow-hidden mt-2"
        >
          <View className="flex-row items-center justify-between px-3.5 py-3">
            <Text className="text-[14px] font-sans-semibold text-ink">Max jobs per day</Text>
            <View className="flex-row items-center gap-3">
              <Pressable
                onPress={() => setMaxJobs((n) => Math.max(1, n - 1))}
                className="w-7 h-7 rounded-full items-center justify-center"
                style={{ borderWidth: 1, borderColor: "#e3e7df", backgroundColor: "#ffffff" }}
              >
                <Ionicons name="remove" size={14} color={INK_2} />
              </Pressable>
              <Text className="font-sans-bold text-ink" style={{ fontSize: 17, minWidth: 16, textAlign: "center" }}>
                {maxJobs}
              </Text>
              <Pressable
                onPress={() => setMaxJobs((n) => n + 1)}
                className="w-7 h-7 rounded-full items-center justify-center"
                style={{ borderWidth: 1, borderColor: "#e3e7df", backgroundColor: "#ffffff" }}
              >
                <Ionicons name="add" size={14} color={INK_2} />
              </Pressable>
            </View>
          </View>
        </View>

        {/* Blackouts */}
        <Label className="mt-8">Time off</Label>
        <View className="flex-row flex-wrap gap-2 mt-2">
          {blackouts.map((b) => (
            <View
              key={b.id}
              className="flex-row items-center gap-1.5 rounded-full px-3 py-1.5"
              style={{ backgroundColor: "#0b1d13" }}
            >
              <Text className="text-[12px] font-sans-semibold text-white">{b.date}</Text>
            </View>
          ))}
          <Pressable
            onPress={() => router.push("/vendor-blackout" as Href)}
            className="flex-row items-center gap-1.5 rounded-full px-3.5 py-1.5"
            style={{
              borderWidth: 1, borderStyle: "dashed", borderColor: "#cfd5ca",
              backgroundColor: "transparent",
            }}
          >
            <Ionicons name="add" size={13} color={INK_2} />
            <Text className="text-[13px] font-sans-semibold text-ink-2">Block dates</Text>
          </Pressable>
        </View>
      </StageScroll>
    </Stage>
  );
}

function Label({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <Text className={`text-ask font-sans-bold text-ink ${className ??""}`}>
      {children}
    </Text>
  );
}
