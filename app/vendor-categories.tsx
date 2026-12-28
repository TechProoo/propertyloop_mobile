import { useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Alert } from "@/lib/dialog";
import { Image } from "expo-image";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { compatibleImageAssets } from "@/lib/imagePickerOptions";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { VENDOR_CATEGORIES } from "@/mocks/vendor";
import vendorsService from "@/api/services/vendors";
import OnboardingCta from "@/components/onboarding/OnboardingCta";
import { Stage, StageScroll } from "@/components/stage/Stage";

const PRIMARY = "#1f6f43";
const INK_2 = "#4d524f";
const INK_3 = "#6b726b";

export default function VendorCategoriesScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ mode?: string }>();
  const isManage = params.mode === "manage";

  const [cats, setCats]       = useState<string[]>(["cleaning"]);
  const [customCat, setCustomCat] = useState("");
  const [area, setArea]       = useState("Lekki, Ikoyi, V.I.");
  const [radius, setRadius]   = useState("10");
  const [skillDone, setSkillDone]   = useState(false);
  const [samples, setSamples]       = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Once the vendor has picked (or the seed has applied) we stop overwriting,
  // so a slow profile fetch can't clobber a quick manual selection.
  const seededRef = useRef(false);

  // Seed the chip + service area from the vendor's saved profile. Without this,
  // the screen always defaulted to "Cleaning" — so opening it in manage mode and
  // saving would silently overwrite the vendor's real trade. Their signup also
  // sets serviceCategory/serviceArea, so onboarding now reflects that too.
  useEffect(() => {
    let active = true;
    vendorsService
      .getMe()
      .then((me) => {
        if (!active || seededRef.current || !me) return;
        const sc = String(me.serviceCategory ?? "").trim();
        if (sc) {
          const match = VENDOR_CATEGORIES.find(
            (c) => c.label.toLowerCase() === sc.toLowerCase(),
          );
          if (match) {
            setCats([match.id]);
          } else {
            setCats(["other"]);
            setCustomCat(sc);
          }
        }
        const sa = String(me.serviceArea ?? "").trim();
        if (sa) setArea(sa);
        seededRef.current = true;
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Single-select: a vendor registers one headline trade, to stay consistent
  // with their signup category, their edit-profile field, and how the dashboard
  // and services marketplace filter them. Tapping a chip replaces the choice.
  const select = (id: string) => {
    seededRef.current = true;
    setCats([id]);
  };

  const pickSamples = async () => {
    const lib = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!lib.granted) {
      Alert.alert("Photo library", "Allow library access in Settings.");
      return;
    }
    const r = await ImagePicker.launchImageLibraryAsync({
      ...compatibleImageAssets,
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 8 - samples.length,
      quality: 0.85,
    });
    if (!r.canceled) {
      setSamples((p) => [...p, ...r.assets.map((a) => a.uri)].slice(0, 8));
      if (samples.length + r.assets.length >= 3) setSkillDone(true);
    }
  };

  // Resolve a selected chip id to the label we save. "other" maps to whatever
  // trade the vendor typed, so professions outside the preset list aren't lost.
  const resolveLabel = (id: string) =>
    id === "other"
      ? customCat.trim()
      : VENDOR_CATEGORIES.find((c) => c.id === id)?.label ?? id;

  // If they picked "Other" they must type a trade — otherwise we'd save a blank
  // category and they'd show up as "Other" in the directory.
  const otherNeedsTrade = cats.includes("other") && !customCat.trim();
  const hasValidCats = cats.length > 0 && !otherNeedsTrade;

  const canContinueOnboarding = hasValidCats && (skillDone || samples.length >= 3);
  const canSaveManage = hasValidCats;
  const canContinue = isManage ? canSaveManage : canContinueOnboarding;

  const onContinue = async () => {
    if (!canContinue) {
      Alert.alert(
        "Almost there",
        isManage
          ? "Pick your trade to save."
          : "Pick your trade and finish the verification steps.",
      );
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    try {
      const primary = resolveLabel(cats[0]);
      let portfolio: string[] | undefined;
      if (samples.length) {
        portfolio = await Promise.all(samples.map((u) => vendorsService.uploadImage(u)));
      }
      await vendorsService.updateMe({
        serviceCategory: primary,
        serviceArea: area,
        ...(portfolio ? { portfolioImages: portfolio } : {}),
      });
      if (isManage) {
        Alert.alert("Categories saved", "Your service category has been updated.", [
          { text: "OK", onPress: () => router.back() },
        ]);
      } else {
        router.push("/vendor-first-service" as Href);
      }
    } catch (e: any) {
      Alert.alert("Couldn't save", e?.response?.data?.message ?? "Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View className="flex-1 bg-cream">
      <Stack.Screen options={{ headerShown: false }} />
      <Stage
        title="Service category"
        step={!isManage ? [2, 4] : undefined}
        big="What do you *do*?"
        body="Pick your main trade. You can change it later."
      >
        <StageScroll
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 130 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Categories */}
          <View className="flex-row flex-wrap gap-2 mt-4">
            {VENDOR_CATEGORIES.map((c) => {
              const on = cats.includes(c.id);
              return (
                <Pressable
                  key={c.id}
                  onPress={() => select(c.id)}
                  className="flex-row items-center gap-1.5 rounded-full px-3.5 py-2"
                  style={{
                    backgroundColor: on ? "#0b1d13" : "#f1f4ee",
                  }}
                >
                  <Ionicons name={c.icon} size={14} color={on ? "#ffffff" : INK_2} />
                  <Text className="text-[13px] font-sans-semibold" style={{ color: on ? "#ffffff" : INK_2 }}>
                    {c.label}
                  </Text>
                </Pressable>
              );
            })}

            {/* Anything not in the preset list — vendor types their own trade */}
            {(() => {
              const on = cats.includes("other");
              return (
                <Pressable
                  key="other"
                  onPress={() => select("other")}
                  className="flex-row items-center gap-1.5 rounded-full px-3.5 py-2"
                  style={{
                    backgroundColor: on ? "#0b1d13" : "#f1f4ee",
                  }}
                >
                  <Ionicons name="add-outline" size={14} color={on ? "#ffffff" : INK_2} />
                  <Text className="text-[13px] font-sans-semibold" style={{ color: on ? "#ffffff" : INK_2 }}>
                    Other
                  </Text>
                </Pressable>
              );
            })()}
          </View>

          {/* Custom trade input — revealed when "Other" is selected */}
          {cats.includes("other") && (
            <TextInput
              value={customCat}
              onChangeText={setCustomCat}
              placeholder="Type your trade (e.g. Tiler, Welder, Locksmith)"
              placeholderTextColor={INK_3}
              autoCapitalize="words"
              maxLength={60}
              className="mt-3 bg-tile rounded-2xl px-3.5 py-3 text-[14px] font-sans-bold text-ink"
            />
          )}

          {/* Service area */}
          <Label className="mt-8">Service area</Label>
          <View
            className="mt-2 bg-tile rounded-2xl px-3.5 py-3 flex-row items-center gap-2.5"
          >
            <Ionicons name="location-outline" size={16} color={PRIMARY} />
            <Text className="flex-1 text-[15px] font-sans-semibold text-ink">{area}</Text>
            <Text className="text-[12px] text-ink-3 font-sans-medium">{radius} km radius</Text>
          </View>

          {/* Work samples */}
          {!isManage && (
          <>
          <View className="flex-row items-baseline justify-between mt-6 mb-2">
            <Label className="">Work samples</Label>
            <Text className="text-[11px] font-sans-medium text-ink-3">{samples.length} of 8</Text>
          </View>
          <View className="flex-row flex-wrap gap-1.5">
            {samples.map((uri) => (
              <View key={uri} className="relative" style={{ width: "23.5%" }}>
                <Image
                  source={{ uri }}
                  style={{ width: "100%", aspectRatio: 1, borderRadius: 10 }}
                  contentFit="cover"
                />
                <Pressable
                  onPress={() => setSamples((p) => p.filter((u) => u !== uri))}
                  className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-white items-center justify-center"
                  hitSlop={6}
                  style={{ borderWidth: 1, borderColor: "#e3e7df" }}
                >
                  <Ionicons name="close" size={10} color={INK_2} />
                </Pressable>
              </View>
            ))}
            {samples.length < 8 && (
              <Pressable
                onPress={pickSamples}
                className="items-center justify-center"
                style={{
                  width: "23.5%",
                  aspectRatio: 1,
                  borderRadius: 10,
                  borderWidth: 1.5,
                  borderStyle: "dashed",
                  borderColor: "#cfd5ca",
                }}
              >
                <Ionicons name="add" size={18} color={INK_2} />
              </Pressable>
            )}
          </View>
          </>
          )}
        </StageScroll>

        <View
          className="absolute left-0 right-0 bottom-0 bg-cream border-line"
          style={{ borderTopWidth: 0.5, paddingHorizontal: 16, paddingTop: 14, paddingBottom: Math.max(insets.bottom, 20) + 10 }}
        >
          <OnboardingCta
            label={submitting ? "Saving…" : isManage ? "Save category" : "Continue"}
            ready={canContinue && !submitting}
            onPress={onContinue}
            getMissing={() => {
              const catMissing = otherNeedsTrade
                ? "your trade name"
                : cats.length === 0 && "your trade";
              return isManage
                ? ([catMissing].filter(Boolean) as string[])
                : ([
                    catMissing,
                    !(skillDone || samples.length >= 3) &&
                      "a skill certificate or 3 work samples",
                  ].filter(Boolean) as string[]);
            }}
          />
        </View>
      </Stage>
    </View>
  );
}

function Label({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <Text className={`text-ask font-sans-bold text-ink ${className ??""}`}>
      {children}
    </Text>
  );
}
