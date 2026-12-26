// Agency name, or a tick for an agent who works alone.
import { Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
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
    <View>
      <Text className="mb-1.5 font-sans-semibold text-[13px] text-ink-2">Agency name</Text>
      {!alone && (
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder="e.g. Lekki Premier Realty"
          placeholderTextColor="#7f857f"
          autoCapitalize="words"
          accessibilityLabel="Agency name"
          className="rounded-2xl bg-tile px-4 py-3.5 text-[15px] text-ink"
        />
      )}
      <Pressable
        onPress={() => onChange(alone ? "" : INDEPENDENT_AGENT)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: alone }}
        className={`flex-row items-center gap-2.5 rounded-2xl active:opacity-80 ${
          alone ? "bg-primary-soft px-4 py-3.5" : "mt-1 px-1 py-2.5"
        }`}
      >
        <View
          className="h-5 w-5 items-center justify-center rounded-md"
          style={{
            borderWidth: 1.5,
            borderColor: alone ? "#1f6f43" : "#b9c0b6",
            backgroundColor: alone ? "#1f6f43" : "transparent",
          }}
        >
          {alone && <Ionicons name="checkmark" size={13} color="#ffffff" />}
        </View>
        <Text className="font-sans-medium text-[14px] text-ink">I work independently</Text>
      </Pressable>
    </View>
  );
}
