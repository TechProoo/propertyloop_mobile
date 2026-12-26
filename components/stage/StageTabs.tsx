// A row of pill tabs for the dark top of a <Stage>. Sits in its `extra` slot.
import { Pressable, Text, View } from "react-native";
import { LIME, LIME_INK, STAGE, STAGE_SOFT, STAGE_TEXT_2 } from "@/components/deck/theme";
import { SideScrollView } from "@/components/tabs/chrome";
import { tapSelection } from "@/lib/haptics";

export function StageTabs<T extends string>({
  tabs,
  value,
  onChange,
  light = false,
}: {
  tabs: readonly { id: T; label: string; count?: number }[];
  value: T;
  onChange: (id: T) => void;
  /** For a row on the white part of a page. */
  light?: boolean;
}) {
  const at = tabs.findIndex((t) => t.id === value);
  return (
    // Bleeds to the edges so the row scrolls out from under the page margin.
    <View style={{ marginHorizontal: -20 }}>
      <SideScrollView
        at={at / Math.max(tabs.length - 1, 1)}
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
      >
        {tabs.map((t) => {
          const on = t.id === value;
          return (
            <Pressable
              key={t.id}
              onPress={() => {
                if (on) return;
                tapSelection();
                onChange(t.id);
              }}
              accessibilityRole="tab"
              aria-selected={on}
              className="flex-row items-center gap-1.5 rounded-full px-4 active:opacity-80"
              style={{ height: 40, backgroundColor: on ? (light ? STAGE : LIME) : light ? "#eceee9" : STAGE_SOFT }}
            >
              <Text className="text-[13px] font-sans-bold" style={{ color: light ? (on ? "#ffffff" : "#4d524f") : on ? LIME_INK : "#ffffff" }}>
                {t.label}
              </Text>
              {t.count !== undefined ? (
                <Text
                  className="text-[12px] font-sans-semibold"
                  style={{ color: on ? "rgba(18,48,28,0.65)" : STAGE_TEXT_2 }}
                >
                  {t.count}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </SideScrollView>
    </View>
  );
}
