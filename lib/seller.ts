// Small things the seller screens share.
import { Share } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Alert } from "@/lib/dialog";
import { compatibleImageAssets } from "@/lib/imagePickerOptions";

export const storeUrl = (slug: string) => `https://propertyloop.ng/store/${slug}`;

export function shareStore(store: { slug: string; name: string }) {
  const url = storeUrl(store.slug);
  void Share.share({ message: `Shop at ${store.name} on PropertyLoop: ${url}`, url }).catch(() => {});
}

/** What went wrong, in words a person can act on. */
export function errText(e: any): string {
  const m = e?.response?.data?.message;
  if (m) return Array.isArray(m) ? m.join(", ") : String(m);
  if (e?.response) return "Something went wrong on our side. Please try again.";
  return "Check your internet and try again.";
}

/** Photos from the library, or none if they changed their mind. */
export async function pickPhotos({
  limit = 1,
  aspect,
}: { limit?: number; aspect?: [number, number] } = {}): Promise<string[]> {
  const lib = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!lib.granted) {
    Alert.alert("Photo library", "Allow library access in Settings.");
    return [];
  }
  const r = await ImagePicker.launchImageLibraryAsync({
    ...compatibleImageAssets,
    mediaTypes: ["images"],
    quality: 0.85,
    // The system can crop one photo or pick many, not both.
    ...(aspect
      ? { allowsEditing: true, aspect }
      : { allowsMultipleSelection: limit > 1, selectionLimit: limit }),
  });
  return r.canceled ? [] : r.assets.map((a) => a.uri);
}

/** A photo from the camera. */
export async function takePhoto(): Promise<string[]> {
  const cam = await ImagePicker.requestCameraPermissionsAsync();
  if (!cam.granted) {
    Alert.alert("Camera", "Allow camera access in Settings.");
    return [];
  }
  const r = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.85 });
  return r.canceled ? [] : r.assets.map((a) => a.uri);
}
