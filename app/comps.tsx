import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { Image } from "expo-image";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import listingsService, {
  type Comp,
  type CompsResponse,
} from "@/api/services/listings";
import { Stage, StageScroll } from "@/components/stage/Stage";

const PRIMARY = "#1f6f43";
const PRIMARY_INK = "#134a2d";
const ACCENT_INK = "#6b4a16";
const INK_3 = "#6b726b";

function naira(n: number) {
  return `₦${Math.round(n).toLocaleString("en-NG")}`;
}
function compactNaira(n: number) {
  if (n >= 1_000_000) return `₦${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`;
  if (n >= 1_000) return `₦${Math.round(n / 1_000)}k`;
  return naira(n);
}

export default function CompsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [data, setData] = useState<CompsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      return;
    }
    let active = true;
    listingsService
      .getComps(id)
      .then((d) => active && setData(d))
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);

  const pct = data?.askingVsMedianPct ?? null;

  return (
    <Stage
      title="Comparable listings"
      big="How similar homes *are priced*"
      body={!data?.count ? undefined : `${data.count} active listing${data.count === 1 ? "" : "s"} in ${data.location} · around ${data.beds} bed${data.beds === 1 ? "" : "s"}.`}
    >
      <Stack.Screen options={{ headerShown: false }} />

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <BouncyLoader color={PRIMARY} />
        </View>
      ) : !data || data.count === 0 ? (
        <View className="flex-1 items-center justify-center px-8">
          <Ionicons name="bar-chart-outline" size={34} color={INK_3} />
          <Text className="text-section font-serif text-ink mt-4 text-center">
            No comparables yet
          </Text>
          <Text className="text-[13px] text-ink-3 mt-1.5 text-center leading-5">
            We couldn’t find similar active listings nearby to compare against.
          </Text>
        </View>
      ) : (
        <StageScroll
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Stat strip */}
          <View className="flex-row gap-2 mt-4">
            <Stat
              n={data.medianNaira != null ? compactNaira(data.medianNaira) : "—"}
              l="Median asking"
              tone="primary"
            />
            <Stat
              n={pct != null ? `${pct > 0 ? "+" : ""}${pct}%` : "—"}
              l="This vs median"
            />
            <Stat
              n={data.avgDaysListed != null ? `${data.avgDaysListed}d` : "—"}
              l="Avg days listed"
            />
          </View>

          {/* This listing */}
          <View
            className="mt-4 bg-tile rounded-2xl px-3.5 py-3"
          >
            <Text className="text-[15px] font-sans-semibold text-ink">
              This listing
            </Text>
            <View className="flex-row items-baseline gap-2 mt-1">
              <Text className="font-sans-bold text-ink" style={{ fontSize: 21, letterSpacing: -0.4 }}>
                {data.asking.priceLabel}
              </Text>
              {pct != null && pct !== 0 && (
                <Text
                  className="text-[12px] font-sans-semibold"
                  style={{ color: pct > 0 ? "#a8421a" : PRIMARY }}
                >
                  {pct > 0 ? `${pct}% above` : `${-pct}% below`} median
                </Text>
              )}
            </View>
          </View>

          {/* Comp list */}
          <Text className="text-section font-serif text-ink mt-9 mb-3">
            Comparable · {data.count}
          </Text>
          <View className="gap-3">
            {data.comps.map((c) => (
              <CompCard key={c.id} comp={c} />
            ))}
          </View>
        </StageScroll>
      )}
    </Stage>
  );
}

function CompCard({ comp }: { comp: Comp }) {
  return (
    <Pressable
      onPress={() => router.push(`/property/${comp.id}` as Href)}
      className="bg-tile rounded-2xl overflow-hidden active:opacity-90"
    >
      <View className="flex-row gap-3 p-3">
        <Image
          source={comp.coverImage}
          style={{ width: 76, height: 76, borderRadius: 10 }}
          contentFit="cover"
        />
        <View className="flex-1">
          <View className="flex-row items-baseline justify-between">
            <Text
              className="font-sans-bold text-ink"
              style={{ fontSize: 17, letterSpacing: -0.3 }}
            >
              {comp.priceLabel}
            </Text>
            <View className="px-1.5 py-0.5 rounded-full" style={{ backgroundColor: "#e3efe7" }}>
              <Text
                className="text-[11px] font-sans-semibold"
                style={{ color: PRIMARY_INK }}
              >
                Listed {comp.daysListed}d ago
              </Text>
            </View>
          </View>
          <Text className="text-[14px] font-sans-semibold text-ink mt-0.5" numberOfLines={1}>
            {comp.title}
          </Text>
          <Text className="text-[12px] text-ink-3 mt-0.5" numberOfLines={1}>
            {comp.location}
          </Text>
          <View className="flex-row items-center gap-3 mt-1.5 flex-wrap">
            <MetaChip text={`${comp.beds} bed`} />
            <MetaChip text={`${comp.baths} bath`} />
            {!!comp.sqft && <MetaChip text={`${comp.sqft} m²`} />}
            {comp.pricePerSqm != null && (
              <Text className="text-[11px] font-sans-semibold text-ink-2 ml-auto">
                ₦{Math.round(comp.pricePerSqm / 1000)}k/m²
              </Text>
            )}
          </View>
        </View>
      </View>
    </Pressable>
  );
}

function Stat({ n, l, tone }: { n: string; l: string; tone?: "primary" }) {
  const primary = tone === "primary";
  return (
    <View
      className="flex-1 rounded-2xl px-2.5 py-3"
      style={{ backgroundColor: primary ? PRIMARY : "#f1f4ee" }}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        className="font-sans-bold"
        style={{ fontSize: 17, letterSpacing: -0.3, color: primary ? "#ffffff" : "#1a2120" }}
      >
        {n}
      </Text>
      <Text
        className="text-[11px] font-sans-semibold mt-0.5"
        style={{ color: primary ? "rgba(255,255,255,0.8)" : INK_3 }}
      >
        {l}
      </Text>
    </View>
  );
}

function MetaChip({ text }: { text: string }) {
  return (
    <Text className="text-[11px] font-sans-medium text-ink-3">{text}</Text>
  );
}
