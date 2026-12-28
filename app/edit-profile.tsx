import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, Text, View } from "react-native";
import { Alert } from "@/lib/dialog";
import { Stack, router, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { compatibleImageAssets } from "@/lib/imagePickerOptions";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PLAvatar } from "@/components/brand/PLAvatar";
import { useAuth } from "@/context/auth";
import usersService from "@/api/services/users";
import agentsService from "@/api/services/agents";
import { AgencyField } from "@/components/profile/AgencyField";
import { PressableScale } from "@/components/anim";
import { LIME, LIME_INK, STAGE, STAGE_TEXT_2 } from "@/components/deck/theme";
import { Chip, Group, Note } from "@/components/form/Controls";
import { LiveArea } from "@/components/form/LiveArea";
import { LiveField } from "@/components/form/LiveField";
import { SubmitButton } from "@/components/form/SubmitButton";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { Glass } from "@/components/ui/Glass";
import { tapLight, tapSuccess } from "@/lib/haptics";

const SPECIALTIES = [
  "Sales",
  "Rentals",
  "Shortlets",
  "Luxury",
  "Land",
  "Commercial",
  "New developments",
];
const MAX_SPECIALTIES = 3;

function initialsOf(name?: string | null) {
  if (!name) return "PL";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export default function EditProfileScreen() {
  const { user, refreshUser } = useAuth();
  const [name, setName]   = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [location, setLocation] = useState("");
  const [bio, setBio]     = useState("");
  const [avatarUri, setAvatarUri] = useState<string | null>(user?.avatarUrl ?? null);
  const isAgent = user?.role === "AGENT";
  const [agency, setAgency] = useState(user?.agentProfile?.agencyName ?? "");
  const [address, setAddress] = useState(user?.agentProfile?.businessAddress ?? "");
  const [regNumber, setRegNumber] = useState(user?.agentProfile?.licenseNumber ?? "");
  const [years, setYears] = useState("");
  const [specialties, setSpecialties] = useState<string[]>([]);
  // These two aren't on the light account record, so they are only sent when
  // they were touched. Otherwise a save before the profile is in would wipe them.
  const touched = useRef({ years: false, specialties: false });
  const [saving, setSaving] = useState(false);
  const [tries, setTries] = useState(0);
  const insets = useSafeAreaInsets();

  // Bio / location aren't on the lightweight auth user — pull the full profile.
  useEffect(() => {
    let active = true;
    usersService
      .getProfile()
      .then((p) => {
        if (!active) return;
        if (p?.name) setName(p.name);
        if (p?.phone) setPhone(p.phone);
        if (p?.location) setLocation(p.location);
        if (p?.bio) setBio(p.bio);
        if (p?.agentProfile) {
          setAgency(p.agentProfile.agencyName ?? "");
          setAddress(p.agentProfile.businessAddress ?? "");
          setRegNumber(p.agentProfile.licenseNumber ?? "");
          if (!touched.current.years) setYears(p.agentProfile.yearsExperience ? String(p.agentProfile.yearsExperience) : "");
          if (!touched.current.specialties) setSpecialties(p.agentProfile.specialty ?? []);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const pickAvatar = () =>
    Alert.alert("Profile photo", "Choose a source", [
      { text: "Photo library", onPress: pickFromLibrary },
      { text: "Take a photo",  onPress: takeWithCamera },
      avatarUri ? { text: "Remove", style: "destructive" as const, onPress: () => setAvatarUri(null) } : null,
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
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!r.canceled && r.assets[0]) setAvatarUri(r.assets[0].uri);
  };

  const takeWithCamera = async () => {
    const cam = await ImagePicker.requestCameraPermissionsAsync();
    if (!cam.granted) {
      Alert.alert("Camera", "Allow camera access in Settings.");
      return;
    }
    const r = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!r.canceled && r.assets[0]) setAvatarUri(r.assets[0].uri);
  };

  const onSave = async () => {
    if (!name.trim()) {
      setTries((n) => n + 1);
      return;
    }
    setSaving(true);
    try {
      // Resolve the avatar into what the API should store:
      //  • a freshly-picked local file (not an http URL) → upload, send the URL
      //  • cleared (null) when one existed before → send "" to remove it
      //  • unchanged remote URL → omit, so we don't re-send the same value
      const original = user?.avatarUrl ?? null;
      let avatarUrl: string | undefined;
      if (avatarUri && !/^https?:\/\//.test(avatarUri)) {
        avatarUrl = await usersService.uploadAvatar(avatarUri);
      } else if (avatarUri === null && original) {
        avatarUrl = "";
      }

      const profile = {
        name: name.trim(),
        phone: phone.trim() || undefined,
        location: location.trim() || undefined,
        bio: bio.trim() || undefined,
        ...(avatarUrl !== undefined ? { avatarUrl } : {}),
      };
      if (isAgent) {
        await agentsService.updateMe({
          ...profile,
          agencyName: agency.trim(),
          businessAddress: address.trim(),
          licenseNumber: regNumber.trim(),
          ...(touched.current.years ? { yearsExperience: Number(years) || 0 } : {}),
          ...(touched.current.specialties ? { specialty: specialties } : {}),
        });
      } else {
        await usersService.updateProfile(profile);
      }
      await refreshUser();
      tapSuccess();
      Alert.alert("Saved", "Your profile has been updated.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (e: any) {
      const msg = e?.response?.data?.message ?? "Couldn't save. Please try again.";
      Alert.alert("Save failed", Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSaving(false);
    }
  };

  const missing = [
    !avatarUri && "photo",
    !phone.trim() && "phone",
    isAgent && !agency.trim() && "agency",
    isAgent && !address.trim() && "business address",
  ].filter(Boolean) as string[];

  const toggle = (s: string) => {
    touched.current.specialties = true;
    setSpecialties((all) =>
      all.includes(s)
        ? all.filter((x) => x !== s)
        : all.length < MAX_SPECIALTIES
          ? [...all, s]
          : all,
    );
  };

  return (
    <Stage
      title="Edit profile"
      big="Your *profile*"
      right={
        <Pressable onPress={onSave} hitSlop={12} disabled={saving} accessibilityRole="button">
          <Text className="text-body font-sans-bold" style={{ color: LIME }}>
            {saving ? "Saving…" : "Save"}
          </Text>
        </Pressable>
      }
      extra={
        <View className="flex-row items-center gap-4">
          <PressableScale
            onPress={() => {
              tapLight();
              pickAvatar();
            }}
            accessibilityRole="button"
            accessibilityLabel={avatarUri ? "Change your photo" : "Add your photo"}
          >
            <View style={{ padding: 4, borderRadius: 56, borderWidth: 2, borderColor: LIME }}>
              <PLAvatar initials={initialsOf(name)} uri={avatarUri} size={96} tone="primary" />
            </View>
            <View
              className="absolute h-10 w-10 items-center justify-center rounded-full"
              style={{ right: -4, bottom: -4, backgroundColor: LIME, borderWidth: 3, borderColor: STAGE }}
            >
              <Ionicons name="camera" size={16} color={LIME_INK} />
            </View>
          </PressableScale>
          <View className="flex-1">
            <Text className="text-ask font-sans-bold text-white" numberOfLines={2}>
              {name.trim() || "Your name"}
            </Text>
            <Text className="mt-1 text-body" style={{ color: STAGE_TEXT_2 }}>
              {missing.length ? `Still to add: ${missing.join(", ")}` : "Everything important is here"}
            </Text>
          </View>
        </View>
      }
    >
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <StageScroll
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 24, paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Group title="About you">
            <View>
              <LiveField
                label="Full name"
                icon="person-outline"
                value={name}
                valid={!!name.trim()}
                nudge={name.trim() ? 0 : tries}
                onChangeText={setName}
                autoCapitalize="words"
              />
              <Note bad text={tries > 0 && !name.trim() && "Your name is needed"} />
            </View>
            <LiveField
              label="Phone"
              icon="call-outline"
              value={phone}
              valid={phone.trim().length >= 10}
              onChangeText={setPhone}
              placeholder="+234 80 1234 5678"
              keyboardType="phone-pad"
            />
            <LiveField
              label="Location"
              icon="location-outline"
              value={location}
              valid={!!location.trim()}
              onChangeText={setLocation}
              placeholder="Lekki, Lagos"
              autoCapitalize="words"
            />
            <View className="flex-row items-center gap-2 pl-4">
              <Ionicons name="lock-closed-outline" size={14} color="#6b726b" />
              <Text className="flex-1 text-body text-ink-3" numberOfLines={1}>
                {user?.email ? `You sign in with ${user.email}` : "Signed in"}
              </Text>
            </View>
          </Group>

          {user?.role === "BUYER" && (
            <PressableScale
              onPress={() => router.push("/buyer-preferences" as Href)}
              accessibilityRole="button"
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 16,
                borderRadius: 24,
                padding: 16,
                marginBottom: 32,
                backgroundColor: STAGE,
              }}
            >
              <View className="h-10 w-10 items-center justify-center rounded-full" style={{ backgroundColor: LIME }}>
                <Ionicons name="options" size={18} color={LIME_INK} />
              </View>
              <View className="flex-1">
                <Text className="text-row font-sans-bold text-white">What you’re looking for</Text>
                <Text className="mt-1 text-body" style={{ color: STAGE_TEXT_2 }} numberOfLines={1}>
                  {[
                    user.buyerProfile?.lookingFor,
                    user.buyerProfile?.preferredLocations,
                    user.buyerProfile?.budgetRange,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Your areas and budget"}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={LIME} />
            </PressableScale>
          )}

          {isAgent && (
            <>
              <Group title="Your work" hint="Buyers see this on your public page." at={1}>
                <AgencyField value={agency} onChange={setAgency} />
                <LiveField
                  label="Business address"
                  icon="navigate-outline"
                  value={address}
                  valid={!!address.trim()}
                  onChangeText={setAddress}
                  placeholder="36 Lekki-Epe Expressway"
                  autoCapitalize="words"
                />
                <LiveField
                  label="Years of experience"
                  icon="ribbon-outline"
                  value={years}
                  valid={!!years}
                  onChangeText={(t) => {
                    touched.current.years = true;
                    setYears(t.replace(/\D/g, "").slice(0, 2));
                  }}
                  placeholder="8"
                  keyboardType="number-pad"
                />
              </Group>
              <Group title="What you do best" hint={`Pick up to ${MAX_SPECIALTIES}.`} at={2}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {[...new Set([...SPECIALTIES, ...specialties])].map((s) => {
                    const on = specialties.includes(s);
                    const full = !on && specialties.length >= MAX_SPECIALTIES;
                    return (
                      <View key={s} style={{ opacity: full ? 0.45 : 1 }}>
                        <Chip label={s} on={on} onPress={() => toggle(s)} />
                      </View>
                    );
                  })}
                </View>
              </Group>
              <Group title="Get verified" hint="Buyers don’t see this number." at={3}>
                <LiveField
                  label="Registration number (optional)"
                  icon="shield-checkmark-outline"
                  value={regNumber}
                  valid={!!regNumber.trim()}
                  onChangeText={setRegNumber}
                  placeholder="NIESV or CAC number"
                  autoCapitalize="characters"
                  autoCorrect={false}
                />
              </Group>
            </>
          )}

          <Group
            title="In your own words"
            hint={isAgent ? "Shown on your public page." : "Shared with agents you reach out to."}
            at={isAgent ? 4 : 2}
          >
            <LiveArea
              label="A short intro (optional)"
              icon="chatbubble-ellipses-outline"
              value={bio}
              onChangeText={setBio}
              placeholder={
                isAgent
                  ? "The areas you cover and the homes you handle."
                  : "What you’re looking for and when you’d like to move."
              }
            />
          </Group>
        </StageScroll>

        <View
          className="absolute left-0 right-0 bottom-0"
          style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: Math.max(insets.bottom, 16) + 8 }}
        >
          <Glass bar />
          <SubmitButton
            label="Save changes"
            busyLabel="Saving"
            ready={!!name.trim()}
            busy={saving}
            onPress={onSave}
          />
        </View>
      </KeyboardAvoidingView>
    </Stage>
  );
}
