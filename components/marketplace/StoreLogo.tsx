import { Text, View } from "react-native";
import { Image } from "expo-image";

/** A store's logo, or its initials when the seller hasn't added one yet. */
export function StoreLogo({ logo, name, size }: { logo: string; name: string; size: number }) {
  if (logo) {
    return (
      <Image source={{ uri: logo }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
    );
  }
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  return (
    <View className="flex-1 items-center justify-center" style={{ backgroundColor: "#134a2d" }}>
      <Text className="text-white font-sans-bold" style={{ fontSize: size }}>
        {initials}
      </Text>
    </View>
  );
}
