import { useState } from "react";
import { Pressable, Text } from "react-native";
import { router, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/auth";
import { Alert } from "@/lib/dialog";
import savedSearchesService, {
  pickSavedSearchFilters,
  type SavedSearchFilters,
} from "@/api/services/savedSearches";

export function SaveSearchButton({ filters }: { filters: SavedSearchFilters }) {
  const { requireAuth } = useAuth();
  const [saving, setSaving] = useState(false);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const selected = pickSavedSearchFilters(filters);
  const key = JSON.stringify(selected);
  const saved = savedKey === key;
  const narrowed = Object.keys(selected).some((field) => field !== "sort");
  async function save() {
    if (!requireAuth("save this search")) return;
    setSaving(true);
    try {
      await savedSearchesService.create(selected);
      setSavedKey(key);
    } catch {
      Alert.alert(
        "Could not save search",
        "Check your connection and try again.",
      );
    } finally {
      setSaving(false);
    }
  }
  // Nothing to save yet, or just saved: the button leads to the saved ones.
  const browse = !narrowed || saved;
  return (
    <Pressable
      onPress={browse ? () => router.push("/saved-searches" as Href) : save}
      disabled={saving}
      accessibilityRole="button"
      className="h-9 flex-row items-center gap-1.5 rounded-full px-3 active:opacity-70"
      style={{ backgroundColor: "#e3efe7", opacity: saving ? 0.5 : 1 }}
    >
      <Ionicons
        name={saved ? "checkmark-circle" : browse ? "bookmarks-outline" : "bookmark-outline"}
        size={14}
        color="#1f6f43"
      />
      <Text className="text-[12px] font-sans-semibold text-primary">
        {saving ? "Saving…" : saved ? "Search saved" : browse ? "My searches" : "Save search"}
      </Text>
    </Pressable>
  );
}
