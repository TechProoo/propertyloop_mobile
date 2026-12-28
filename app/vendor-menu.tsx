import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Alert } from "@/lib/dialog";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { Stack, router, useFocusEffect, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import vendorServicesService, { type VendorService } from "@/api/services/vendorServices";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { LIME } from "@/components/deck/theme";

const PRIMARY = "#1f6f43";
const INK_3 = "#6b726b";

export default function VendorMenuScreen() {
  const [services, setServices] = useState<VendorService[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setServices(await vendorServicesService.list());
    } catch {
      /* leave empty */
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const active = services.filter((s) => s.active);
  const archived = services.filter((s) => !s.active);

  return (
    <Stage
      title="Service menu"
      right={<Pressable
          onPress={() => router.push("/vendor-first-service?mode=add" as Href)}
          className="flex-row items-center gap-1 px-3 py-1.5 rounded-full"
          style={{ backgroundColor: LIME }}
        >
          <Ionicons name="add" size={14} color="#ffffff" />
          <Text className="text-[12px] font-sans-semibold text-white">Add</Text>
        </Pressable>}
    >
      <Stack.Screen options={{ headerShown: false }} />

      {loading ? (
        <View className="py-16 items-center">
          <BouncyLoader color={PRIMARY} />
        </View>
      ) : (
        <StageScroll contentContainerStyle={{ padding: 16, paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
          {services.length === 0 ? (
            <View className="bg-tile rounded-2xl py-12 items-center">
              <Ionicons name="list-outline" size={26} color={INK_3} />
              <Text className="text-[14px] font-sans-semibold text-ink mt-2">No services yet</Text>
              <Text className="text-[12px] text-ink-3 mt-1 text-center px-8">
                Tap Add to create your first bookable service.
              </Text>
            </View>
          ) : (
            <>
              <Text className="text-ask font-sans-bold text-ink mb-2.5 px-1">
                Active · {active.length}
              </Text>
              <View className="gap-2.5">
                {active.map((s) => (
                  <ServiceCard key={s.id} service={s} onChanged={load} />
                ))}
              </View>

              {archived.length > 0 && (
                <>
                  <Text className="text-ask font-sans-bold text-ink mb-2.5 mt-7 px-1">
                    Archived · {archived.length}
                  </Text>
                  <View className="gap-2.5">
                    {archived.map((s) => (
                      <ServiceCard key={s.id} service={s} onChanged={load} />
                    ))}
                  </View>
                </>
              )}
            </>
          )}
        </StageScroll>
      )}
    </Stage>
  );
}

function ServiceCard({ service, onChanged }: { service: VendorService; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const archived = !service.active;
  const edit = () => router.push(`/vendor-first-service?id=${service.id}` as Href);

  const toggle = () =>
    Alert.alert(
      archived ? "Restore service?" : "Archive service?",
      archived
        ? `"${service.name}" will become bookable again.`
        : `Customers won't see "${service.name}" until you restore it.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: archived ? "Restore" : "Archive",
          style: archived ? "default" : "destructive",
          onPress: async () => {
            setBusy(true);
            try {
              await vendorServicesService.update(service.id, { active: archived });
              onChanged();
            } catch (e: any) {
              Alert.alert("Failed", e?.response?.data?.message ?? "Please try again.");
              setBusy(false);
            }
          },
        },
      ],
    );

  return (
    <View className="bg-tile rounded-2xl overflow-hidden" style={{ opacity: archived ? 0.55 : 1 }}>
      <View className="p-3.5 flex-row items-start gap-3">
        <View className="flex-1">
          <Text className="text-[15px] font-sans-semibold text-ink">{service.name}</Text>
          <Text className="text-[12px] text-ink-3 mt-1 leading-4">{service.description}</Text>
        </View>
        <View className="items-end">
          <Text className="font-sans-bold text-ink" style={{ fontSize: 17, letterSpacing: -0.3 }}>{service.priceLabel}</Text>
          {!!service.duration && (
            <Text className="text-[11px] font-sans-medium text-ink-3 mt-0.5">{service.duration}</Text>
          )}
        </View>
      </View>
      {busy ? (
        <View className="py-2.5 items-center" style={{ borderTopWidth: 0.5, borderTopColor: "#e3e7df" }}>
          <BouncyLoader color={PRIMARY} />
        </View>
      ) : (
        <View className="flex-row" style={{ borderTopWidth: 0.5, borderTopColor: "#e3e7df" }}>
          <Pressable onPress={edit} className="flex-1 items-center py-2.5 active:opacity-80" style={{ borderRightWidth: 0.5, borderRightColor: "#e3e7df" }}>
            <Text className="text-[13px] font-sans-semibold text-ink">Edit</Text>
          </Pressable>
          <Pressable onPress={toggle} className="flex-1 items-center py-2.5 active:opacity-80">
            <Text className="text-[13px] font-sans-medium text-ink-3">{archived ? "Restore" : "Archive"}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}
