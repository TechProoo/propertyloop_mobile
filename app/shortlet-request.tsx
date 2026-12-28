import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import listingsService from "@/api/services/listings";
import shortletsService from "@/api/services/shortlets";
import type { Listing } from "@/api/types";
import { LIME, STAGE, STAGE_LINE, STAGE_TEXT_2 } from "@/components/deck/theme";
import { Group } from "@/components/form/Controls";
import { LiveField } from "@/components/form/LiveField";
import { SubmitButton } from "@/components/form/SubmitButton";
import { AskStage } from "@/components/property/AskStage";
import { SentHome } from "@/components/property/SentHome";
import { StayPicker } from "@/components/property/StayPicker";
import { AmbientLight } from "@/components/ui/Ambient";
import { useAuth } from "@/context/auth";
import { Alert } from "@/lib/dialog";
import { tapSuccess } from "@/lib/haptics";
import {
  checkOutOf,
  dayKey,
  dayLabel,
  fromKey,
  nightsLabel,
  startingStay,
  stayIsFree,
  type TakenStay,
} from "@/lib/stay";

const PRIMARY_INK = "#134a2d";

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
  const [failed, setFailed] = useState(!listingId);
  const [stay, setStay] = useState(() => startingStay(from));
  const [taken, setTaken] = useState<TakenStay[]>([]);
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [nudge, setNudge] = useState(0);

  useEffect(() => {
    if (!listingId) return;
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
  const total = nightly * stay.nights;
  const free = stayIsFree(stay, taken);
  const dates = `${dayLabel(fromKey(stay.checkIn))} → ${dayLabel(checkOutOf(stay))}`;
  const needsPhone = !(user?.phone ?? "").trim();

  const submit = async () => {
    if (!listingId || !listing || !free) return;
    const phoneToUse = (user?.phone ?? "").trim() || phone.trim();
    if (!phoneToUse) {
      setNudge((n) => n + 1);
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
      tapSuccess();
      setSent(true);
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

  if (sent && listing) {
    return (
      <SentHome
        home={listing}
        title="Request *sent*"
        body="The host has your dates. Your stay is booked once they accept, and we’ll tell you either way."
        fact={dates}
        action="See your stays"
        onAction={() => router.replace("/stays" as Href)}
      />
    );
  }

  return (
    <AskStage
      title="Request to book"
      big="Your next *stay*"
      listing={listing}
      failed={failed}
      price={listing ? `${listing.priceLabel} a night` : undefined}
      foot="You won’t be charged here"
      action={
        <SubmitButton
          label={free ? "Request to book" : "Pick free dates"}
          busyLabel="Sending your request"
          ready={!!listing && free && (!needsPhone || !!phone.trim())}
          busy={submitting}
          onPress={submit}
        />
      }
    >
      <StayPicker stay={stay} taken={taken} onChange={setStay} bare />

      {/* The stay, as it will read to the host */}
      {free ? (
        <View className="mt-4 rounded-3xl p-4" style={{ backgroundColor: STAGE }}>
          <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, borderRadius: 24, overflow: "hidden" }}>
            <AmbientLight />
          </View>
          <Text className="font-sans-bold text-row text-white">{dates}</Text>
          <Text className="mt-1 text-body" style={{ color: STAGE_TEXT_2 }}>
            {nightsLabel(stay.nights)} · {stay.guests} guest{stay.guests === 1 ? "" : "s"}
          </Text>
          <View className="my-4" style={{ height: 1, backgroundColor: STAGE_LINE }} />
          <View className="flex-row items-end justify-between gap-4">
            <Text className="flex-1 text-body" style={{ color: STAGE_TEXT_2 }}>
              Total for the stay
            </Text>
            <Text className="font-sans-bold text-title" style={{ color: LIME }}>
              {listing ? naira(total) : "—"}
            </Text>
          </View>
        </View>
      ) : null}

      {needsPhone && (
        <View className="mt-8">
          <Group title="How can the host reach you?">
            <LiveField
              label="Phone number"
              icon="call-outline"
              value={phone}
              valid={phone.trim().length >= 10}
              nudge={nudge}
              onChangeText={setPhone}
              placeholder="+234 80 1234 5678"
              keyboardType="phone-pad"
            />
          </Group>
        </View>
      )}

      <View className={`flex-row gap-4 rounded-3xl bg-primary-soft p-4 ${needsPhone ? "" : "mt-4"}`}>
        <Ionicons name="shield-checkmark" size={20} color={PRIMARY_INK} />
        <Text className="flex-1 text-body" style={{ color: PRIMARY_INK }}>
          The host accepts or declines your dates. Payment and arrival are arranged directly with
          them.
        </Text>
      </View>
    </AskStage>
  );
}
