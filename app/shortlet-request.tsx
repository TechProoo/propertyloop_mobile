import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { Alert } from "@/lib/dialog";
import { Image } from "expo-image";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import listingsService from "@/api/services/listings";
import shortletsService from "@/api/services/shortlets";
import type { Listing } from "@/api/types";
import { useAuth } from "@/context/auth";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { StayPicker } from "@/components/property/StayPicker";
import { checkOutOf, dayKey, nightsLabel, startingStay, stayIsFree, stayPrice, type TakenStay } from "@/lib/stay";

const PRIMARY = "#1f6f43";
const PRIMARY_INK = "#134a2d";
const INK_3 = "#6b726b";

function naira(n: number) {
  return `₦${Math.round(n).toLocaleString("en-NG")}`;
}

export default function ShortletRequestScreen() {
  const { listingId, ...from } = useLocalSearchParams<{
    listingId?: string;
    checkIn?: string;
    nights?: string;
    guests?: string;
  }>();
  const { user } = useAuth();

  const [listing, setListing] = useState<Listing | null>(null);
  const [failed, setFailed] = useState(false);
  const [stay, setStay] = useState(() => startingStay(from));
  const [taken, setTaken] = useState<TakenStay[]>([]);
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [submitting, setSubmitting] = useState(false);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!listingId) {
      setFailed(true);
      return;
    }
    let active = true;
    listingsService
      .getById(listingId)
      .then((l) => active && setListing(l))
      .catch(() => active && setFailed(true));
    // Without these the page still works: the server checks every request.
    shortletsService
      .taken(listingId)
      .then((t) => active && setTaken(t))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [listingId]);

  const nightly = listing?.priceNaira ?? 0;
  const { subtotal, serviceFee, total } = stayPrice(nightly, stay.nights);
  const free = stayIsFree(stay, taken);
  const needsPhone = !(user?.phone ?? "").trim();

  const submit = async () => {
    if (!listingId || !listing) return;
    const phoneToUse = (user?.phone ?? "").trim() || phone.trim();
    if (!phoneToUse) {
      Alert.alert("Add a phone number", "The host needs a number to confirm.");
      return;
    }
    setSubmitting(true);
    try {
      await shortletsService.create({
        listingId,
        guests: stay.guests,
        checkIn: stay.checkIn,
        checkOut: dayKey(checkOutOf(stay)),
        guestPhone: phoneToUse,
      });
      Alert.alert(
        "Request sent",
        "The host has your dates. Your stay is booked once they accept, and we’ll tell you either way.",
        [
          { text: "See your stays", onPress: () => router.replace("/stays" as Href) },
          { text: "Done", onPress: () => router.back() },
        ],
      );
    } catch (e: any) {
      const msg =
        e?.response?.data?.message ?? "Couldn't request the stay. Try again.";
      // Someone may have just been given these nights.
      shortletsService.taken(listingId).then(setTaken).catch(() => {});
      Alert.alert("Request not sent", Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Stage
      title="Request to book"
      big="Request to *book*"
    >
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <StageScroll
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 150 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Listing */}
          <View
            className="flex-row gap-3 p-3 bg-tile rounded-2xl"
          >
            <Image
              source={listing?.coverImage}
              style={{ width: 70, height: 70, borderRadius: 12 }}
              contentFit="cover"
            />
            <View className="flex-1">
              <Text
                className="text-[11px] font-sans-semibold"
                style={{ color: PRIMARY }}
              >
                Shortlet
              </Text>
              <Text className="text-[15px] font-sans-semibold text-ink mt-0.5" numberOfLines={1}>
                {listing?.title ?? (failed ? "Couldn’t load this home" : "Loading…")}
              </Text>
              <Text className="text-xs text-ink-3" numberOfLines={1}>
                {listing ? `${listing.priceLabel} / night · ${listing.location}` : ""}
              </Text>
            </View>
          </View>

          <View className="mt-8">
            <StayPicker stay={stay} taken={taken} onChange={setStay} />
          </View>

          {/* Price summary */}
          <SectionLabel className="mt-8">Price summary</SectionLabel>
          <View
            className="mt-2 bg-tile rounded-2xl px-4 py-3.5"
          >
            <PriceLine label={`${naira(nightly)} × ${nightsLabel(stay.nights)}`} value={naira(subtotal)} />
            <PriceLine label="Service fee" value={naira(serviceFee)} />
            <View className="my-2.5" style={{ height: 0.5, backgroundColor: "#e3e7df" }} />
            <View className="flex-row items-baseline justify-between">
              <Text className="text-[15px] font-sans-semibold text-ink">Total · NGN</Text>
              <Text className="font-sans-bold text-ink" style={{ fontSize: 21, letterSpacing: -0.4 }}>
                {naira(total)}
              </Text>
            </View>
          </View>

          {needsPhone && (
            <>
              <SectionLabel className="mt-8">Your phone number</SectionLabel>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                placeholder="+234 80 1234 5678"
                placeholderTextColor={INK_3}
                keyboardType="phone-pad"
                className="bg-tile rounded-2xl px-3.5 py-3.5 text-ink text-[15px] mt-2"
              />
            </>
          )}

          <View className="mt-4 bg-primary-soft rounded-2xl px-3.5 py-3.5 flex-row gap-2.5">
            <Ionicons name="shield-checkmark" size={18} color={PRIMARY_INK} style={{ marginTop: 1 }} />
            <Text
              className="flex-1 text-[12px] leading-4"
              style={{ color: PRIMARY_INK, opacity: 0.8 }}
            >
              The host accepts or declines your dates. Payment and arrival are
              arranged directly with them.
            </Text>
          </View>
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
            disabled={submitting || !listing || !free}
            className="bg-primary rounded-full items-center active:opacity-80"
            style={{ paddingVertical: 17, opacity: submitting || !listing || !free ? 0.6 : 1 }}
            onPress={submit}
          >
            <Text className="text-white font-sans-bold text-[15px]">
              {submitting
                ? "Sending…"
                : !free
                  ? "Pick free dates"
                  : listing
                    ? `Request to book · ${naira(total)}`
                    : failed
                      ? "Go back and try again"
                      : "Loading…"}
            </Text>
          </Pressable>
          <Text className="text-center text-[11px] text-ink-3 mt-1.5">
            You won&apos;t be charged here
          </Text>
        </View>
      </KeyboardAvoidingView>
    </Stage>
  );
}

function SectionLabel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Text
      className={`text-ask font-sans-bold text-ink ${className ??""}`}
    >
      {children}
    </Text>
  );
}

function PriceLine({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-baseline justify-between py-1">
      <Text className="text-[13px] text-ink-2">{label}</Text>
      <Text className="text-[13px] font-sans-semibold text-ink">{value}</Text>
    </View>
  );
}
