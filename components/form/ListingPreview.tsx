// The buyer's card, building itself as the form is filled in. Small beside the
// form, full size on the last step and on the "live" screen.
import { Text, View } from "react-native";
import { Image } from "expo-image";
import Animated, { FadeInLeft, LinearTransition, ZoomIn, ZoomOut } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { CountUp } from "@/components/anim";
import { Tag } from "./Controls";

export type Draft = {
  photo?: string;
  photoCount: number;
  status: string;
  price: number;
  per: string;
  title: string;
  area: string;
  beds: number;
  baths: number;
  size: string;
};

const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;

export function ListingPreview({ draft, compact = false }: { draft: Draft; compact?: boolean }) {
  const facts = [
    { key: "beds", icon: "bed-outline" as const, show: draft.beds > 0, text: `${draft.beds} bed` },
    { key: "baths", icon: "water-outline" as const, show: draft.baths > 0, text: `${draft.baths} bath` },
    { key: "size", icon: "expand-outline" as const, show: !!draft.size, text: `${draft.size} m²` },
  ].filter((f) => f.show);

  return (
    <View
      accessibilityLabel="Preview of your listing"
      style={{
        backgroundColor: "#ffffff",
        borderRadius: compact ? 26 : 32,
        padding: compact ? 9 : 11,
        flexDirection: compact ? "row" : "column",
        shadowColor: "#0b1d13",
        shadowOpacity: 0.13,
        shadowRadius: 22,
        shadowOffset: { width: 0, height: 10 },
        elevation: 5,
      }}
    >
      <View
        style={{
          width: compact ? 92 : "100%",
          height: compact ? 92 : 210,
          borderRadius: compact ? 19 : 23,
          overflow: "hidden",
          backgroundColor: "#e4ecdf",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name="home-outline" size={compact ? 28 : 46} color="#8fb39f" />
        {draft.photo ? (
          <Animated.View
            key={draft.photo}
            entering={ZoomIn.springify().damping(16).stiffness(150)}
            style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
          >
            <Image source={{ uri: draft.photo }} contentFit="cover" style={{ width: "100%", height: "100%" }} />
          </Animated.View>
        ) : null}
        {!compact && (
          <>
            <View style={{ position: "absolute", left: 12, top: 12 }}>
              <Tag text={draft.status} />
            </View>
            {draft.photoCount > 1 && (
              <View style={{ position: "absolute", right: 12, bottom: 12 }}>
                <Tag dark text={`${draft.photoCount} photos`} />
              </View>
            )}
          </>
        )}
      </View>

      <View
        style={
          compact
            ? { flex: 1, marginLeft: 13, justifyContent: "center" }
            : { paddingHorizontal: 9, paddingTop: 15, paddingBottom: 8 }
        }
      >
        <Text>
          <CountUp
            value={draft.price}
            duration={500}
            format={naira}
            className="font-sans-bold"
            style={{ fontSize: compact ? 18 : 24, color: draft.price ? "#1f6f43" : "#b9c2b8" }}
          />
          {draft.price > 0 && draft.per ? (
            <Text className="font-sans-medium text-[13.5px] text-ink-2"> {draft.per}</Text>
          ) : null}
        </Text>
        <Line text={draft.title} blank="80%" lines={compact ? 1 : 2} />
        <Line text={draft.area} blank="50%" lines={1} area />
        {!compact && facts.length > 0 && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 13 }}>
            {facts.map((f, i) => (
              <Animated.View
                key={f.key}
                layout={LinearTransition}
                entering={ZoomIn.springify().damping(13).delay(150 + i * 80)}
                exiting={ZoomOut.duration(120)}
                style={{
                  height: 32,
                  borderRadius: 16,
                  paddingHorizontal: 12,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  backgroundColor: "#f1f4ee",
                }}
              >
                <Ionicons name={f.icon} size={14} color="#1f6f43" />
                <Text className="font-sans-semibold text-[13px] text-ink-2">{f.text}</Text>
              </Animated.View>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

function Line({
  text,
  blank,
  lines,
  area = false,
}: {
  text: string;
  blank: `${number}%`;
  lines: number;
  area?: boolean;
}) {
  if (!text.trim())
    return (
      <View style={{ height: 11, width: blank, borderRadius: 6, backgroundColor: "#eef1eb", marginTop: 9 }} />
    );
  return (
    <Animated.View
      entering={FadeInLeft.springify().damping(18)}
      style={{ marginTop: 5, flexDirection: "row", alignItems: "center", gap: 5 }}
    >
      {area && <Ionicons name="location-outline" size={14} color="#1f6f43" />}
      <Text
        numberOfLines={lines}
        className={area ? "flex-1 text-[13.5px] text-ink-2" : "flex-1 font-sans-semibold text-[15.5px] text-ink"}
      >
        {text}
      </Text>
    </Animated.View>
  );
}
