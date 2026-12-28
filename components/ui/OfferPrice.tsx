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
      <Text className="text-note font-sans-medium text-ink-2">{label}</Text>
      <Text
        className="text-section font-sans-bold text-ink"
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {amount}
      </Text>
      {asking ? (
        <Text className="mt-1 text-note text-ink-3">Asking {asking}</Text>
      ) : null}
      {earlier ? <Text className="mt-1 text-note text-ink-3">{earlier}</Text> : null}
    </View>
  );
}
