import { useEffect, useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import listingsService from "@/api/services/listings";
import rentalsService from "@/api/services/rentals";
import type { Listing } from "@/api/types";
import { PressableScale } from "@/components/anim";
import { LIME, STAGE } from "@/components/deck/theme";
import { Group, Segmented } from "@/components/form/Controls";
import { LiveField } from "@/components/form/LiveField";
import { SubmitButton } from "@/components/form/SubmitButton";
import { AskStage } from "@/components/property/AskStage";
import { SentHome } from "@/components/property/SentHome";
import { useAuth } from "@/context/auth";
import { Alert } from "@/lib/dialog";
import { tapSelection, tapSuccess } from "@/lib/haptics";
import { dayKey } from "@/lib/stay";

const PRIMARY_INK = "#134a2d";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const LEASE_OPTIONS = ["1 year", "2 years", "3 years"].map((label, i) => ({
  id: label,
  label,
  icon: (["sunny-outline", "leaf-outline", "home-outline"] as const)[i],
}));

const dayName = (d: Date) => `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;

function buildDates(): Date[] {
  const out: Date[] = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  for (let i = 0; i < 30; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i * 7); // weekly options for move-in
    out.push(d);
  }
  return out.slice(0, 12);
}

export default function RentalApplicationScreen() {
  const { listingId } = useLocalSearchParams<{ listingId?: string }>();
  const { user } = useAuth();
  const dates = useMemo(buildDates, []);

  const [listing, setListing] = useState<Listing | null>(null);
  const [failed, setFailed] = useState(!listingId);
  const [lease, setLease] = useState("1 year");
  const [dateIdx, setDateIdx] = useState(0);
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
    return () => {
      active = false;
    };
  }, [listingId]);

  const startDate = dates[dateIdx];
  const needsPhone = !(user?.phone ?? "").trim();

  const submit = async () => {
    if (!listingId || !listing) return;
    const phoneToUse = (user?.phone ?? "").trim() || phone.trim();
    if (!phoneToUse) {
      setNudge((n) => n + 1);
      return;
    }
    setSubmitting(true);
    try {
      await rentalsService.create({
        listingId,
        leaseDuration: lease,
        startDate: dayKey(startDate),
        applicantPhone: phoneToUse,
      });
      tapSuccess();
      setSent(true);
    } catch (e: any) {
      const msg =
        e?.response?.data?.message ?? "Couldn't send your application. Try again.";
      Alert.alert("Application not sent", Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (sent && listing) {
    return (
      <SentHome
        home={listing}
        title="Application *sent*"
        body="We’ll tell you when the agent answers. Don’t pay anyone before you’ve seen the home."
        fact={`${lease} from ${dayName(startDate)}`}
        action="View it"
        onAction={() => router.replace("/applications" as Href)}
      />
    );
  }

  return (
    <AskStage
      title="Apply to rent"
      big="Could this be *home*?"
      listing={listing}
      failed={failed}
      price={
        listing ? `${listing.priceLabel} ${/mo/i.test(listing.period ?? "") ? "a month" : "a year"}` : undefined
      }
      foot="The agent answers, and we’ll tell you either way"
      action={
        <SubmitButton
          label="Send application"
          busyLabel="Sending your application"
          ready={!!listing && (!needsPhone || !!phone.trim())}
          busy={submitting}
          onPress={submit}
        />
      }
    >
      <Group title="How long for?">
        <Segmented label="Lease" options={LEASE_OPTIONS} value={lease} onChange={setLease} />
      </Group>

      <Group title="When would you move in?" at={1}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -16 }}
          contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}
        >
          {dates.map((d, i) => {
            const on = dateIdx === i;
            return (
              <PressableScale
                key={d.toISOString()}
                onPress={() => {
                  tapSelection();
                  setDateIdx(i);
                }}
                activeScale={0.94}
                style={{
                  width: 72,
                  paddingVertical: 16,
                  borderRadius: 24,
                  alignItems: "center",
                  backgroundColor: on ? STAGE : "#f1f4ee",
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`Move in ${dayName(d)}`}
              >
                <Text className={`text-note font-sans-semibold ${on ? "text-white/70" : "text-ink-2"}`}>
                  {MONTHS[d.getMonth()]}
                </Text>
                <Text className="mt-1 text-section font-sans-bold" style={{ color: on ? LIME : "#1a2120" }}>
                  {d.getDate()}
                </Text>
                <Text className={`mt-1 text-note font-sans-medium ${on ? "text-white/70" : "text-ink-2"}`}>
                  {WEEKDAYS[d.getDay()]}
                </Text>
              </PressableScale>
            );
          })}
        </ScrollView>
      </Group>

      {needsPhone && (
        <Group title="How can the agent reach you?" at={2}>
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
      )}

      <View className="flex-row gap-4 rounded-3xl bg-primary-soft p-4">
        <Ionicons name="shield-checkmark" size={20} color={PRIMARY_INK} />
        <Text className="flex-1 text-body" style={{ color: PRIMARY_INK }}>
          You won’t be charged here. If the agent accepts, you agree the lease and any agency,
          legal or caution fees with them directly.
        </Text>
      </View>
    </AskStage>
  );
}
