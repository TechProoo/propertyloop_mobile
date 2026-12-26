import { useEffect, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { Alert } from "@/lib/dialog";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { Image } from "expo-image";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import listingsService from "@/api/services/listings";
import viewingsService, { type Viewing } from "@/api/services/viewings";
import type { Listing } from "@/api/types";
import { useAuth } from "@/context/auth";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { StageDone } from "@/components/stage/StageDone";
import { LIME, LIME_INK, STAGE_SOFT, STAGE_TEXT_2 } from "@/components/deck/theme";
import { PressableScale } from "@/components/anim";

const PRIMARY = "#1f6f43";
const INK_3 = "#7f857f";

type Mode = "in-person" | "video";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const SLOTS = ["09:00", "10:00", "11:30", "13:00", "14:30", "16:00"];
const DAYS_AHEAD = 14;

function buildDates(): Date[] {
  const out: Date[] = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  for (let i = 1; i <= DAYS_AHEAD; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    out.push(d);
  }
  return out;
}

export default function BookViewingScreen() {
  const { listingId } = useLocalSearchParams<{ listingId?: string }>();
  const { user } = useAuth();
  const dates = useMemo(buildDates, []);

  const [listing, setListing] = useState<Listing | null>(null);
  const [dateIdx, setDateIdx] = useState(0);
  const [slot, setSlot] = useState("10:00");
  const [mode, setMode] = useState<Mode>("in-person");
  const [note, setNote] = useState("");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [requestedViewing, setRequestedViewing] = useState<Viewing | null>(null);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!listingId) return;
    let active = true;
    listingsService
      .getById(listingId)
      .then((l) => active && setListing(l))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [listingId]);

  const selectedDate = dates[dateIdx];

  // An agent can't book a viewing on their own listing. The detail screen hides
  // the entry point, but guard here too in case the screen is reached directly.
  const isOwnListing = !!user && !!listing?.agent && user.id === listing.agent.id;

  const submit = async () => {
    if (!listingId) return;
    if (isOwnListing) {
      Alert.alert(
        "That's your listing",
        "You can't book a viewing on a property you listed.",
      );
      return;
    }
    const phoneToUse = (user?.phone ?? "").trim() || phone.trim();
    if (!phoneToUse) {
      Alert.alert(
        "Add a phone number",
        "The agent needs a number to confirm your viewing.",
      );
      return;
    }
    const [hh, mm] = slot.split(":").map(Number);
    const when = new Date(selectedDate);
    when.setHours(hh, mm, 0, 0);

    setSubmitting(true);
    try {
      const viewing = await viewingsService.create({
        listingId,
        scheduledFor: when.toISOString(),
        // Send the buyer's profile name/phone explicitly — the booking is keyed
        // to the signed-in user, but the create endpoint is optional-auth, so we
        // can't rely on it resolving the session to fill these server-side.
        clientName: (user?.name ?? "").trim() || undefined,
        clientPhone: phoneToUse,
        notes:
          (mode === "video" ? "Video tour requested. " : "") + note.trim(),
      });
      setRequestedViewing(viewing);
    } catch (e: any) {
      if (e?.response?.status === 409) {
        Alert.alert(
          "That time is no longer available",
          "Another viewing was booked for this time. Please choose a different slot and try again.",
        );
        return;
      }
      const msg =
        e?.response?.data?.message ??
        "Couldn't request the viewing. Please try again.";
      Alert.alert("Request failed", Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSubmitting(false);
    }
  };

  const needsPhone = !(user?.phone ?? "").trim();

  if (requestedViewing) {
    return <ViewingRequestedScreen viewing={requestedViewing} listing={listing} />;
  }

  return (
    <Stage
      title="Book a viewing"
      close
      big="When works *best for you*?"
      body="Pick a day and time — the agent confirms from their side."
    >
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <StageScroll
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 140 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Property mini-card */}
          <View
            className="flex-row gap-3 p-2.5 bg-tile rounded-2xl items-center"
          >
            <Image
              source={listing?.coverImage}
              style={{ width: 56, height: 56, borderRadius: 10 }}
              contentFit="cover"
            />
            <View className="flex-1">
              <Text className="text-[14px] font-sans-bold text-ink" numberOfLines={2} style={{ lineHeight: 18 }}>
                {listing?.title ?? "Loading…"}
              </Text>
              <Text className="text-xs text-ink-3 mt-0.5" numberOfLines={1}>
                {listing
                  ? `${listing.priceLabel}${listing.period ?? ""} · ${listing.location}`
                  : ""}
              </Text>
            </View>
          </View>

          {!!listing?.agent && (
            <View className="flex-row items-center gap-2.5 mt-3 px-1">
              <View className="w-8 h-8 rounded-full items-center justify-center" style={{ backgroundColor: "#e3efe7" }}>
                <Ionicons name="person" size={15} color={PRIMARY} />
              </View>
              <Text className="text-[12px] text-ink-2">
                Your request will be sent to <Text className="font-sans-bold text-ink">{listing.agent.name}</Text>
              </Text>
            </View>
          )}

          {/* Heading */}

          {/* Date row */}
          <Text className="text-[15px] font-sans-bold text-ink mt-5 mb-2">
            {MONTHS[selectedDate.getMonth()]} {selectedDate.getFullYear()}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
          >
            {dates.map((d, i) => {
              const selected = dateIdx === i;
              return (
                <Pressable
                  key={d.toISOString()}
                  onPress={() => setDateIdx(i)}
                  className={`rounded-2xl items-center ${
                    selected ? "bg-stage" : "bg-tile"
                  }`}
                  style={{
                    width: 56,
                    paddingVertical: 9,
                  }}
                >
                  <Text
                    className={`text-[11px] font-sans-bold ${
                      selected ?"text-white/70" : "text-ink/60"
                    }`}
                  >
                    {WEEKDAYS[d.getDay()]}
                  </Text>
                  <Text
                    className={`font-serif ${selected ? "text-white" : "text-ink"}`}
                    style={{ fontSize: 19, letterSpacing: -0.4 }}
                  >
                    {d.getDate()}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Slots */}
          <Text className="text-[15px] font-sans-bold text-ink mt-5 mb-2.5">
            Available times
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {SLOTS.map((s) => {
              const selected = slot === s;
              return (
                <Pressable
                  key={s}
                  onPress={() => setSlot(s)}
                  className={`rounded-xl items-center ${
                    selected ? "bg-primary" : "bg-tile"
                  }`}
                  style={{
                    width: "30.5%",
                    paddingVertical: 11,
                  }}
                >
                  <Text
                    className={`text-[14px] font-sans-bold ${
                      selected ? "text-white" : "text-ink"
                    }`}
                  >
                    {s}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Mode */}
          <Text className="text-[15px] font-sans-bold text-ink mt-5 mb-2.5">
            How would you like to view?
          </Text>
          <View className="flex-row gap-2">
            <ModeCard
              label="In person"
              detail="Meet at the home"
              selected={mode === "in-person"}
              onPress={() => setMode("in-person")}
            />
            <ModeCard
              label="Video tour"
              detail="Live walkthrough on WhatsApp"
              selected={mode === "video"}
              onPress={() => setMode("video")}
            />
          </View>

          <View className="bg-tile rounded-2xl p-3.5 mt-5">
            <View className="flex-row items-center justify-between">
              <Text className="text-[15px] font-sans-bold text-ink">Your request</Text>
              <Ionicons name="checkmark-circle" size={16} color={PRIMARY} />
            </View>
            <Text className="text-[13.5px] font-sans-bold text-ink mt-2" numberOfLines={2}>
              {listing?.title ?? "Property viewing"}
            </Text>
            <Text className="text-[12px] text-ink-2 mt-1">
              {WEEKDAYS[selectedDate.getDay()]}, {selectedDate.getDate()} {MONTHS[selectedDate.getMonth()]} · {slot}
            </Text>
            <Text className="text-[12px] text-ink-3 mt-0.5">
              {mode === "in-person" ? "In-person viewing" : "Video tour"}
              {listing?.agent?.name ? ` · with ${listing.agent.name}` : ""}
            </Text>
          </View>

          {/* Phone (only if profile has none) */}
          {needsPhone && (
            <>
              <Text className="text-[15px] font-sans-bold text-ink mt-5 mb-2">
                Your phone number
              </Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                placeholder="+234 80 1234 5678"
                placeholderTextColor={INK_3}
                keyboardType="phone-pad"
                className="bg-tile rounded-2xl px-3.5 py-3.5 text-ink text-[15px]"
              />
            </>
          )}

          {/* Note */}
          <View className="flex-row items-baseline gap-1 mt-5 mb-2">
            <Text className="text-[15px] font-sans-bold text-ink">
              Note to agent
            </Text>
            <Text className="text-[13px] font-sans-medium text-ink-3 tracking-wider">
              · optional
            </Text>
          </View>
          <TextInput
            value={note}
            onChangeText={setNote}
            multiline
            placeholder='"Bringing my partner. Could we see the rooftop too?"'
            placeholderTextColor={INK_3}
            className="bg-tile rounded-2xl px-3.5 py-3 text-ink text-[14px]"
            style={{ minHeight: 70, fontFamily: "PlayfairDisplay_400Regular_Italic" }}
            textAlignVertical="top"
          />
        </StageScroll>

        {/* Sticky CTA */}
        <View
          className="absolute left-0 right-0 bottom-0 border-line"
          style={{
            backgroundColor: "rgba(255,255,255,0.97)",
            borderTopWidth: 0.5,
            paddingHorizontal: 16,
            paddingTop: 14,
            paddingBottom: Math.max(insets.bottom, 20) + 10,
          }}
        >
          <Pressable
            disabled={submitting || isOwnListing}
            className="bg-primary rounded-full items-center active:opacity-80"
            style={{ paddingVertical: 17, opacity: submitting || isOwnListing ? 0.6 : 1 }}
            onPress={submit}
          >
            {submitting && <BouncyLoader color="#ffffff" />}
            {!submitting && <Text className="text-white font-sans-bold text-[15px]">
              {isOwnListing
                ? "This is your listing"
                : submitting
                  ? "Requesting…"
                  : `Request viewing · ${WEEKDAYS[selectedDate.getDay()]} ${selectedDate.getDate()}, ${slot}`}
            </Text>}
          </Pressable>
          <Text className="text-center text-[11px] text-ink-3 mt-1.5">
            {isOwnListing
              ? "You can't book a viewing on your own listing"
              : "You'll get a confirmation from the agent"}
          </Text>
        </View>
      </KeyboardAvoidingView>
    </Stage>
  );
}

function ModeCard({
  label,
  detail,
  selected,
  onPress,
}: {
  label: string;
  detail: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`flex-1 rounded-2xl px-3 py-3 ${
        selected ? "bg-primary-soft" : "bg-tile"
      }`}
      style={{
        borderWidth: 1.5,
        borderColor: selected ? PRIMARY : "transparent",
      }}
    >
      <Text className="text-[13px] font-sans-bold text-ink">{label}</Text>
      <Text className="text-[11px] text-ink-3 mt-0.5 leading-4">{detail}</Text>
    </Pressable>
  );
}

function ViewingRequestedScreen({
  viewing,
  listing,
}: {
  viewing: Viewing;
  listing: Listing | null;
}) {
  const when = new Date(viewing.scheduledFor);
  const whenLabel = `${WEEKDAYS[when.getDay()]}, ${when.getDate()} ${MONTHS[when.getMonth()]} · ${when.toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" })}`;
  return (
    <StageDone
      title="Viewing *requested*"
      body="The agent will confirm your appointment shortly."
    >
      <Stack.Screen options={{ headerShown: false }} />
      <View className="mt-7 rounded-3xl p-5" style={{ backgroundColor: STAGE_SOFT }}>
        <Text className="text-[15px] font-sans-bold text-white" numberOfLines={2}>
          {listing?.title ?? "Property viewing"}
        </Text>
        <Text className="mt-1.5 text-[13.5px] font-sans-semibold" style={{ color: LIME }}>
          {whenLabel}
        </Text>
        <Text className="mt-1 text-[12.5px]" style={{ color: STAGE_TEXT_2 }}>
          {viewing.notes?.startsWith("Video tour") ? "Video tour" : "In-person viewing"}
          {viewing.agent?.name ? ` · ${viewing.agent.name}` : ""}
        </Text>
        {!!listing?.location && (
          <View className="flex-row items-center gap-1.5 mt-3">
            <Ionicons name="location-outline" size={14} color={STAGE_TEXT_2} />
            <Text className="text-[12.5px]" style={{ color: STAGE_TEXT_2 }}>
              Address shared after agent confirmation
            </Text>
          </View>
        )}
      </View>
      <PressableScale
          onPress={() => router.replace("/(tabs)/account")}
          style={{
            marginTop: 28,
            height: 56,
            borderRadius: 28,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: LIME,
          }}
          accessibilityRole="button"
        >
          <Text className="text-[15.5px] font-sans-bold" style={{ color: LIME_INK }}>
            Back to my account
          </Text>
        </PressableScale>
      <Pressable
        onPress={() => router.back()}
        className="mt-2 h-12 items-center justify-center active:opacity-60"
        accessibilityRole="button"
      >
        <Text className="text-[14px] font-sans-bold text-white">View property</Text>
      </Pressable>
    </StageDone>
  );
}
