// The cart, with how many things are in it. `glass` is for use over a photo.
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import { PressableScale } from "@/components/anim";
import { LIME, LIME_INK, STAGE_LINE, STAGE_SOFT } from "@/components/deck/theme";
import { tapLight } from "@/lib/haptics";

const GLASS = "rgba(11,29,19,0.72)";

export function GlassButton({
  icon,
  label,
  onPress,
  glass = true,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  glass?: boolean;
}) {
  return (
    <PressableScale
      onPress={() => {
        tapLight();
        onPress();
      }}
      activeScale={0.9}
      hitSlop={6}
      style={{
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: glass ? GLASS : STAGE_SOFT,
        borderWidth: 1,
        borderColor: STAGE_LINE,
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={19} color="#ffffff" />
    </PressableScale>
  );
}

export function CartButton({ count, glass = false }: { count: number; glass?: boolean }) {
  return (
    <View>
      <GlassButton
        icon="cart-outline"
        label={count ? `Cart, ${count} item${count === 1 ? "" : "s"}` : "Cart"}
        glass={glass}
        onPress={() => router.push("/marketplace/cart" as Href)}
      />
      {count > 0 ? (
        <View
          pointerEvents="none"
          className="absolute items-center justify-center rounded-full px-1"
          style={{ right: -4, top: -4, minWidth: 19, height: 19, backgroundColor: LIME }}
        >
          <Text className="text-[11px] font-sans-semibold" style={{ color: LIME_INK }}>
            {count}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
