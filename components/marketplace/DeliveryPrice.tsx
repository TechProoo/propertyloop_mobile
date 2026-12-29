import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { naira } from "@/lib/money";

/** What a store charges to deliver, in one line. */
export function DeliveryPrice({
  store,
}: {
  store: { deliveryFeeNaira?: number; freeDeliveryFrom?: number | null };
}) {
  const { deliveryFeeNaira: fee, freeDeliveryFrom: from } = store;
  if (fee === undefined) return null;
  return (
    <View className="flex-row items-center gap-1">
      <Ionicons name="car-outline" size={14} color="#6b726b" />
      <Text className="shrink text-body text-ink-2">
        {fee ? `Delivery ${naira(fee)}${from ? `, free from ${naira(from)}` : ""}` : "Free delivery"}
      </Text>
    </View>
  );
}
