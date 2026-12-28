import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { Image } from "expo-image";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import listingsService, {
  type Comp,
  type CompsResponse,
} from "@/api/services/listings";
import { PressableScale, Reveal } from "@/components/anim";
import { LIME, LIME_INK, STAGE, STAGE_LINE, STAGE_TEXT_2 } from "@/components/deck/theme";
import { AmbientLight } from "@/components/ui/Ambient";
import { tapLight } from "@/lib/haptics";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { EmptyScene } from "@/components/ui/EmptyScene";

const PRIMARY = "#1f6f43";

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
          <PriceLine data={data} />

          <Text className="mb-2 mt-8 text-section font-serif text-ink">
            {data.count === 1 ? "The home it’s compared with" : "The homes it’s compared with"}
          </Text>
          {data.comps.map((c, i) => (
            <Reveal key={c.id}>
              <CompRow comp={c} asking={data.asking.priceNaira} first={i === 0} />
            </Reveal>
          ))}
        </StageScroll>
      )}
    </Stage>
  );
}

/** Every home on one line from cheapest to dearest, with this one picked out. */
function PriceLine({ data }: { data: CompsResponse }) {
  const pct = data.askingVsMedianPct;
  const others = data.comps.map((c) => Number(c.priceNaira)).filter((n) => n > 0);
  const mine = Number(data.asking.priceNaira);
  const all = [...others, mine];
  const low = Math.min(...all);
  const high = Math.max(...all);
  const at = (n: number) => (high > low ? ((n - low) / (high - low)) * 100 : 50);

  return (
    <View className="overflow-hidden rounded-3xl p-4" style={{ backgroundColor: STAGE }}>
      <AmbientLight />
      <Text className="text-note font-sans-medium" style={{ color: STAGE_TEXT_2 }}>
        This home
      </Text>
      <Text className="mt-1 text-hero font-sans-bold text-white" numberOfLines={1} adjustsFontSizeToFit>
        {data.asking.priceLabel}
      </Text>
      {pct != null ? (
        <View className="mt-2 self-start rounded-full px-4 py-1" style={{ backgroundColor: LIME }}>
          <Text className="text-note font-sans-bold" style={{ color: LIME_INK }}>
            {pct === 0 ? "Right at the middle price" : `${Math.abs(pct)}% ${pct > 0 ? "above" : "below"} the middle price`}
          </Text>
        </View>
      ) : null}

      <View
        style={{ height: 24, marginTop: 24, marginHorizontal: 8, justifyContent: "center" }}
        accessible
        accessibilityLabel={`Prices run from ${compactNaira(low)} to ${compactNaira(high)}`}
      >
        <View style={{ height: 2, borderRadius: 1, backgroundColor: STAGE_LINE }} />
        {others.map((n, i) => (
          <Dot key={i} at={at(n)} size={12} color="rgba(255,255,255,0.6)" />
        ))}
        <Dot at={at(mine)} size={24} color={LIME} />
      </View>
      <View className="mt-1 flex-row justify-between">
        <Text className="text-note font-sans-medium" style={{ color: STAGE_TEXT_2 }}>{compactNaira(low)}</Text>
        <Text className="text-note font-sans-medium" style={{ color: STAGE_TEXT_2 }}>{compactNaira(high)}</Text>
      </View>

      <View className="mt-4 flex-row gap-4 pt-4" style={{ borderTopWidth: 1, borderTopColor: STAGE_LINE }}>
        {data.medianNaira != null ? <Figure n={compactNaira(data.medianNaira)} l="Middle price" /> : null}
        {data.avgDaysListed != null ? (
          <Figure n={`${data.avgDaysListed} day${data.avgDaysListed === 1 ? "" : "s"}`} l="Usual time listed" />
        ) : null}
      </View>
    </View>
  );
}

function Dot({ at, size, color }: { at: number; size: number; color: string }) {
  return (
    <View
      style={{
        position: "absolute",
        left: `${at}%`,
        top: 12 - size / 2,
        marginLeft: -size / 2,
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 2,
        borderColor: STAGE,
        backgroundColor: color,
      }}
    />
  );
}

function Figure({ n, l }: { n: string; l: string }) {
  return (
    <View className="flex-1">
      <Text className="text-ask font-sans-bold text-white">{n}</Text>
      <Text className="mt-1 text-note font-sans-medium" style={{ color: STAGE_TEXT_2 }}>
        {l}
      </Text>
    </View>
  );
}

function CompRow({ comp, asking, first }: { comp: Comp; asking: number; first: boolean }) {
  const gap = Number(comp.priceNaira) - Number(asking);
  // Unknown counts are saved as 0, so a zero is left out.
  const facts = [
    comp.beds > 0 ? `${comp.beds} bed` : null,
    comp.baths > 0 ? `${comp.baths} bath` : null,
    comp.sqft ? `${comp.sqft} m²` : null,
    comp.pricePerSqm != null ? `₦${Math.round(comp.pricePerSqm / 1000)}k per m²` : null,
  ].filter(Boolean);
  return (
    <PressableScale
      onPress={() => {
        tapLight();
        router.push(`/property/${comp.id}` as Href);
      }}
      activeScale={0.98}
      className="flex-row items-center gap-4 py-4"
      style={first ? undefined : { borderTopWidth: 1, borderTopColor: "#eceee9" }}
      accessibilityRole="button"
    >
      <Image
        source={comp.coverImage}
        style={{ width: 96, height: 120, borderRadius: 20, backgroundColor: "#dfe3dd" }}
        contentFit="cover"
        contentPosition="top"
        transition={180}
      />
      <View className="flex-1">
        <Text className="text-ask font-sans-bold text-ink" numberOfLines={1} adjustsFontSizeToFit>
          {comp.priceLabel}
        </Text>
        <Text className="mt-1 text-body font-sans-semibold text-ink" numberOfLines={2}>
          {comp.title.trim()}
        </Text>
        <Text className="mt-1 text-note font-sans-medium text-ink-3" numberOfLines={1}>
          {[comp.location, ...facts].join(" · ")}
        </Text>
        {gap ? (
          <Text
            className="mt-2 text-note font-sans-bold"
            style={{ color: gap < 0 ? PRIMARY : "#6b4a16" }}
          >
            {compactNaira(Math.abs(gap))} {gap < 0 ? "less" : "more"} than this home
          </Text>
        ) : null}
      </View>
    </PressableScale>
  );
}
