import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { Image } from "expo-image";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import listingsService, {
  type Comp,
  type CompsResponse,
} from "@/api/services/listings";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { EmptyScene } from "@/components/ui/EmptyScene";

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
        <StageScroll contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 24, paddingBottom: 40 }}>
          <EmptyScene
            scene="homes"
            icon="bar-chart-outline"
            title="Nothing to compare yet"
            body="We couldn’t find similar homes nearby. Have a look at what else is listed."
            action="Browse homes"
            onAction={() => router.push("/search-results" as Href)}
          />
        </StageScroll>
      ) : (
        <StageScroll
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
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
            className="mt-4 bg-tile rounded-2xl px-4 py-4"
          >
            <Text className="text-row font-sans-semibold text-ink">
              This listing
            </Text>
            <View className="flex-row items-baseline gap-2 mt-1">
              <Text className="text-section font-sans-bold text-ink">
                {data.asking.priceLabel}
              </Text>
              {pct != null && pct !== 0 && (
                <Text
                  className="text-note font-sans-semibold"
                  style={{ color: pct > 0 ? "#a8421a" : PRIMARY }}
                >
                  {pct > 0 ? `${pct}% above` : `${-pct}% below`} median
                </Text>
              )}
            </View>
          </View>

          {/* Comp list */}
          <Text className="text-section font-serif text-ink mt-8 mb-4">
            Comparable · {data.count}
          </Text>
          <View className="gap-4">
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
      <View className="flex-row gap-4 p-4">
        <Image
          source={comp.coverImage}
          style={{ width: 80, height: 80, borderRadius: 10 }}
          contentFit="cover"
        />
        <View className="flex-1">
          <View className="flex-row items-baseline justify-between">
            <Text
              className="text-ask font-sans-bold text-ink"
            >
              {comp.priceLabel}
            </Text>
            <View className="px-2 py-1 rounded-full" style={{ backgroundColor: "#e3efe7" }}>
              <Text
                className="text-note font-sans-semibold"
                style={{ color: PRIMARY_INK }}
              >
                Listed {comp.daysListed}d ago
              </Text>
            </View>
          </View>
          <Text className="text-body font-sans-semibold text-ink mt-1" numberOfLines={1}>
            {comp.title}
          </Text>
          <Text className="text-note text-ink-3 mt-1" numberOfLines={1}>
            {comp.location}
          </Text>
          <View className="flex-row items-center gap-4 mt-2 flex-wrap">
            <MetaChip text={`${comp.beds} bed`} />
            <MetaChip text={`${comp.baths} bath`} />
            {!!comp.sqft && <MetaChip text={`${comp.sqft} m²`} />}
            {comp.pricePerSqm != null && (
              <Text className="text-note font-sans-semibold text-ink-2 ml-auto">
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
      className="flex-1 rounded-2xl px-2 py-4"
      style={{ backgroundColor: primary ? PRIMARY : "#f1f4ee" }}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        className="text-ask font-sans-bold"
        style={{ color: primary ? "#ffffff" : "#1a2120" }}
      >
        {n}
      </Text>
      <Text
        className="text-note font-sans-semibold mt-1"
        style={{ color: primary ? "rgba(255,255,255,0.8)" : INK_3 }}
      >
        {l}
      </Text>
    </View>
  );
}

function MetaChip({ text }: { text: string }) {
  return (
    <Text className="text-note font-sans-medium text-ink-3">{text}</Text>
  );
}
