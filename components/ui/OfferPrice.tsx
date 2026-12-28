// The figure on an offer card. Only the amount being decided on is loud; the
// asking price and any earlier offer sit under it for comparison.
import { Text, View } from "react-native";

export function OfferPrice({
  label,
  amount,
  asking,
  earlier,
}: {
  label: string;
  amount: string;
  asking?: string | null;
  earlier?: string | null;
}) {
  return (
    <View className="mt-2">
      <Text className="text-[12px] font-sans-medium text-ink-2">{label}</Text>
      <Text
        className="font-sans-bold text-ink"
        style={{ fontSize: 21, lineHeight: 27, letterSpacing: -0.6 }}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {amount}
      </Text>
      {asking ? (
        <Text className="mt-0.5 text-[12px] text-ink-3">Asking {asking}</Text>
      ) : null}
      {earlier ? <Text className="mt-0.5 text-[12px] text-ink-3">{earlier}</Text> : null}
    </View>
  );
}
