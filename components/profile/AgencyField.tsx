// Agency name, or a tick for an agent who works alone.
import { View } from "react-native";
import { Chip } from "@/components/form/Controls";
import { LiveField } from "@/components/form/LiveField";
import { INDEPENDENT_AGENT } from "@/lib/profileGaps";

export function AgencyField({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const alone = value.trim() === INDEPENDENT_AGENT;
  return (
    <View style={{ gap: 8 }}>
      {!alone && (
        <LiveField
          label="Agency name"
          icon="business-outline"
          value={value}
          valid={!!value.trim()}
          onChangeText={onChange}
          placeholder="Lekki Premier Realty"
          autoCapitalize="words"
        />
      )}
      <View style={{ alignSelf: "flex-start" }}>
        <Chip
          label="I work independently"
          icon="person-outline"
          on={alone}
          onPress={() => onChange(alone ? "" : INDEPENDENT_AGENT)}
        />
      </View>
    </View>
  );
}
