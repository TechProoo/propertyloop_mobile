import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Alert } from "@/lib/dialog";
import { Image } from "expo-image";
import { Stack, router, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { compatibleImageAssets } from "@/lib/imagePickerOptions";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PLAvatar } from "@/components/brand/PLAvatar";
import { LANGUAGES } from "@/mocks/vendor";
import vendorsService from "@/api/services/vendors";
import OnboardingCta from "@/components/onboarding/OnboardingCta";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { Glass } from "@/components/ui/Glass";

const PRIMARY = "#1f6f43";
const INK_2 = "#4d524f";
const INK_3 = "#6b726b";

export default function VendorSetupScreen() {
  const insets = useSafeAreaInsets();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [name, setName]         = useState("");
  const [tagline, setTagline]   = useState("");
  const [about, setAbout]       = useState("");
  const [years, setYears]       = useState("");
  const [crew, setCrew]         = useState("");
  const [langs, setLangs]       = useState<string[]>(["English", "Pidgin"]);
  const [submitting, setSubmitting] = useState(false);

  const initials = name
    ? name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()
    : "SC";

  const toggleLang = (l: string) =>
    setLangs((arr) => (arr.includes(l) ? arr.filter((x) => x !== l) : [...arr, l]));

  const pickPhoto = () =>
    Alert.alert("Business photo", "Choose a source", [
      { text: "Photo library", onPress: pickFromLibrary },
      { text: "Take a photo",  onPress: takeWithCamera },
      photoUri ? { text: "Remove", style: "destructive" as const, onPress: () => setPhotoUri(null) } : null,
      { text: "Cancel", style: "cancel" as const },
    ].filter(Boolean) as Parameters<typeof Alert.alert>[2]);

  const pickFromLibrary = async () => {
    const lib = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!lib.granted) {
      Alert.alert("Photo library", "Allow library access in Settings.");
      return;
    }
    const r = await ImagePicker.launchImageLibraryAsync({
      ...compatibleImageAssets,
      mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.85,
    });
    if (!r.canceled && r.assets[0]) setPhotoUri(r.assets[0].uri);
  };
  const takeWithCamera = async () => {
    const cam = await ImagePicker.requestCameraPermissionsAsync();
    if (!cam.granted) {
      Alert.alert("Camera", "Allow camera access in Settings.");
      return;
    }
    const r = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.85,
    });
    if (!r.canceled && r.assets[0]) setPhotoUri(r.assets[0].uri);
  };

  const canContinue = name.trim().length > 1 && about.trim().length > 10 && langs.length > 0;

  const onContinue = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      let avatar: string | undefined;
      if (photoUri) avatar = await vendorsService.uploadImage(photoUri);
      await vendorsService.updateMe({
        name: name.trim(),
        bio: about.trim(),
        yearsExperience: years.trim() || undefined,
        ...(avatar ? { avatarUrl: avatar } : {}),
      });
      router.push("/vendor-categories" as Href);
    } catch (e: any) {
      Alert.alert("Couldn't save", e?.response?.data?.message ?? "Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const missing = () =>
    [
      name.trim().length <= 1 && "a display name",
      about.trim().length <= 10 && "an About of at least 10 characters",
      langs.length === 0 && "at least one language",
    ].filter(Boolean) as string[];

  return (
    <View className="flex-1 bg-cream">
      <Stack.Screen options={{ headerShown: false }} />
      <Stage
        title="Vendor setup"
        step={[1, 4]}
        big="Set up your *trade profile*"
        body="This is what customers see before they hire you. Make it count."
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <StageScroll
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 136 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Avatar */}
            <View className="flex-row items-center gap-4 mt-6">
              <Pressable onPress={pickPhoto} className="relative active:opacity-90">
                {photoUri ? (
                  <Image
                    source={{ uri: photoUri }}
                    style={{ width: 72, height: 72, borderRadius: 36 }}
                    contentFit="cover"
                  />
                ) : (
                  <PLAvatar initials={initials} size={68} tone="primary" />
                )}
                <View
                  className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-stage items-center justify-center"
                  style={{ borderWidth: 3, borderColor: "#ffffff" }}
                >
                  <Ionicons name="add" size={14} color="#ffffff" />
                </View>
              </Pressable>
              <View className="flex-1">
                <Text className="text-row font-sans-semibold text-ink">
                  Business photo or logo
                </Text>
                <Text className="text-note text-ink-3 mt-1">
                  Builds trust at a glance
                </Text>
              </View>
            </View>

            <Field label="Display name" value={name} onChangeText={setName} placeholder="e.g. Sparkle & Co." autoCapitalize="words" />
            <Field
              label="Tagline"
              value={tagline}
              onChangeText={(t) => setTagline(t.slice(0, 40))}
              placeholder="One short line about what you do"
              trail={<Text className="text-note text-ink-3">{tagline.length} / 40</Text>}
            />
            <View className="flex-row items-center justify-between mt-4">
              <Label>About</Label>
              <Text className="text-note text-ink-3">
                {about.trim().length <= 10
                  ? `${Math.max(0, 11 - about.trim().length)} more characters`
                  : "✓"}
              </Text>
            </View>
            <TextInput
              value={about}
              onChangeText={setAbout}
              multiline
              textAlignVertical="top"
              placeholder="Who you are, what you do, who you serve."
              placeholderTextColor={INK_3}
              className="bg-tile rounded-2xl px-4 py-4 text-ink-2 text-field mt-2"
              style={{ minHeight: 88, fontFamily: "PlayfairDisplay_400Regular_Italic" }}
            />

            <View className="flex-row gap-4 mt-4">
              <View className="flex-1">
                <Field
                  label="Years' experience"
                  value={years}
                  onChangeText={(t) => setYears(t.replace(/[^0-9]/g, ""))}
                  placeholder="e.g. 5"
                  keyboardType="number-pad"
                />
              </View>
              <View className="flex-1">
                <Field
                  label="Crew size"
                  value={crew}
                  onChangeText={(t) => setCrew(t.replace(/[^0-9]/g, ""))}
                  placeholder="e.g. 4 people"
                  keyboardType="number-pad"
                />
              </View>
            </View>

            <Label className="mt-6">Languages</Label>
            <View className="flex-row flex-wrap gap-2 mt-2">
              {LANGUAGES.map((l) => {
                const on = langs.includes(l);
                return (
                  <Pressable
                    key={l}
                    onPress={() => toggleLang(l)}
                    className="px-4 py-2 rounded-full"
                    style={{
                      backgroundColor: on ? "#0b1d13" : "#f1f4ee",
                    }}
                  >
                    <Text className="text-body font-sans-bold" style={{ color: on ? "#ffffff" : INK_2 }}>
                      {l}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </StageScroll>

          <View
            className="absolute left-0 right-0 bottom-0"
            style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: Math.max(insets.bottom, 24) + 8 }}
          >
            <Glass bar />
            <OnboardingCta
              label={submitting ? "Saving…" : "Continue"}
              ready={canContinue && !submitting}
              onPress={onContinue}
              getMissing={missing}
            />
          </View>
        </KeyboardAvoidingView>
      </Stage>
    </View>
  );
}

function Field({
  label, trail, ...rest
}: { label: string; trail?: React.ReactNode } & React.ComponentProps<typeof TextInput>) {
  return (
    <View className="mt-4">
      <View className="flex-row items-center justify-between">
        <Text className="text-row font-sans-semibold text-ink">
          {label}
        </Text>
        {trail}
      </View>
      <TextInput
        placeholderTextColor={INK_3}
        className="bg-tile rounded-2xl px-4 py-4 text-ink text-field mt-2"
        {...rest}
      />
    </View>
  );
}

function Label({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <Text className={`text-row font-sans-semibold text-ink ${className ??""}`}>
      {children}
    </Text>
  );
}

void PRIMARY;
