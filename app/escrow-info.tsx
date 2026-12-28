import { Pressable, Text, View } from "react-native";
import { Stack, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { Glass } from "@/components/ui/Glass";

const PRIMARY = "#1f6f43";
const INK_2 = "#4d524f";
const INK_3 = "#6b726b";
const AMBER_BG = "#f5ead4";
const AMBER_FG = "#6b4a16";

const STEPS = [
  {
    title: "You pay into escrow",
    detail:
      "Money leaves your card but goes to PropertyLoop, not the vendor.",
    icon: "card-outline" as const,
  },
  {
    title: "Vendor does the work",
    detail:
      "They show up and complete the job, knowing payment is secured.",
    icon: "construct-outline" as const,
  },
  {
    title: "You confirm it's done",
    detail:
      "Happy? Release the funds. Not happy? Raise a dispute before releasing.",
    icon: "checkmark-circle-outline" as const,
  },
  {
    title: "Vendor gets paid",
    detail: "Funds released to their bank account via Paystack transfer.",
    icon: "cash-outline" as const,
  },
];

export default function EscrowInfoScreen() {
  const insets = useSafeAreaInsets();
  return (
    <Stage
      title="How escrow works"
      close
      big="Your money, *held safe*"
      body="When you hire a vendor, you don't pay them directly. PropertyLoop holds the money until you confirm the job's done — so it's safe to hire someone you've never met."
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StageScroll
        contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 144 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Shield emblem */}

        {/* Flow */}
        <View className="mt-6">
          {STEPS.map((s, i) => {
            const active = i === 2;
            const last = i === STEPS.length - 1;
            return (
              <View key={s.title} className="flex-row gap-4">
                <View className="items-center" style={{ width: 48 }}>
                  <View
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 12,
                      backgroundColor: active ? PRIMARY : "#eceee9",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ionicons
                      name={s.icon}
                      size={20}
                      color={active ? "#ffffff" : INK_2}
                    />
                  </View>
                  {!last && (
                    <View
                      style={{
                        flex: 1,
                        width: 2,
                        backgroundColor: "#e3e7df",
                        marginVertical: 4,
                        minHeight: 18,
                      }}
                    />
                  )}
                </View>
                <View
                  style={{ flex: 1, paddingBottom: last ? 0 : 16 }}
                >
                  <Text className="text-row font-sans-semibold text-ink">
                    {s.title}
                  </Text>
                  <Text className="text-body text-ink-2 mt-1">
                    {s.detail}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>

        {/* Dispute callout */}
        <View
          className="mt-4 rounded-2xl px-4 py-4 flex-row gap-4 items-start"
          style={{ backgroundColor: AMBER_BG }}
        >
          <View
            className="w-10 h-10 rounded-xl bg-white items-center justify-center"
          >
            <Ionicons name="warning-outline" size={18} color={AMBER_FG} />
          </View>
          <View className="flex-1">
            <Text
              className="text-body font-sans-bold"
              style={{ color: AMBER_FG }}
            >
              If something goes wrong
            </Text>
            <Text
              className="text-body mt-1"
              style={{ color: AMBER_FG, opacity: 0.85 }}
            >
              Raise a dispute before releasing. Our team reviews evidence from
              both sides and can refund you.
            </Text>
          </View>
        </View>
      </StageScroll>

      {/* Sticky CTA */}
      <View
        className="absolute left-0 right-0 bottom-0"
        style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: Math.max(insets.bottom, 24) + 8 }}
      >
        <Glass bar />
        <Pressable
          onPress={() => router.back()}
          className="bg-primary rounded-full items-center active:opacity-80"
          style={{ paddingVertical: 16 }}
        >
          <Text className="text-white font-sans-bold text-row">Got it</Text>
        </Pressable>
      </View>
    </Stage>
  );
}

// Quiet unused-warning when not referenced inline.
void INK_3;
