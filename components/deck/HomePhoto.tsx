// A listing picture on a blurred copy of itself. Many covers are agents'
// flyers with the price and terms printed on them, so upright and square
// pictures are shown whole; only wide photos are cropped to fill.
import { useState } from "react";
import { View, type ViewStyle } from "react-native";
import { Image } from "expo-image";

export function HomePhoto({
  source,
  inset = 0,
  top = 0,
  style,
}: {
  source: string;
  /** Room at the bottom to keep an upright picture clear of. */
  inset?: number;
  /** The same at the top. */
  top?: number;
  style?: ViewStyle;
}) {
  const [wide, setWide] = useState(true);
  return (
    <View style={[{ backgroundColor: "#16321f", overflow: "hidden" }, style]}>
      {wide ? null : (
        <Image
          source={source}
          style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, opacity: 0.75 }}
          contentFit="cover"
          blurRadius={30}
        />
      )}
      <Image
        source={source}
        style={{ position: "absolute", left: 0, right: 0, top: wide ? 0 : top, bottom: wide ? 0 : inset }}
        contentFit={wide ? "cover" : "contain"}
        transition={180}
        cachePolicy="memory-disk"
        onLoad={(e) => setWide(e.source.width > e.source.height * 1.08)}
      />
    </View>
  );
}
