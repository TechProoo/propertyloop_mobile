import { useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import listingsService from "@/api/services/listings";
import offersService from "@/api/services/offers";
import type { Listing } from "@/api/types";
import { PressableScale } from "@/components/anim";
import {
  LIME,
  LIME_INK,
  STAGE,
  STAGE_SOFT,
  STAGE_TEXT_2,
} from "@/components/deck/theme";
import { Shake } from "@/components/form/Controls";
import { LiveArea } from "@/components/form/LiveArea";
import { SubmitButton } from "@/components/form/SubmitButton";
import { AskStage } from "@/components/property/AskStage";
import { OfferDial, offerAt } from "@/components/property/OfferDial";
import { SentHome } from "@/components/property/SentHome";
import { AmbientLight } from "@/components/ui/Ambient";
import { Alert } from "@/lib/dialog";
import { tapSelection, tapSuccess } from "@/lib/haptics";
import { nairaWords, withCommas } from "@/lib/naira";

const PRIMARY = "#1f6f43";
const INK_2 = "#4d524f";

const SHARES = [
  { label: "10% under", share: 0.9 },
  { label: "5% under", share: 0.95 },
  { label: "At asking", share: 1 },
];

type Financing = "cash" | "own";

export default function MakeOfferScreen() {
  const { listingId } = useLocalSearchParams<{ listingId?: string }>();
  const [listing, setListing] = useState<Listing | null>(null);
  const [failed, setFailed] = useState(!listingId);
  const [amount, setAmount] = useState(0);
  const [typing, setTyping] = useState(false);
  const [nudge, setNudge] = useState(0);
  const [financing, setFinancing] = useState<Financing>("cash");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const input = useRef<TextInput>(null);

  useEffect(() => {
    if (!listingId) return;
    let active = true;
    listingsService
      .getById(listingId)
      .then((l) => {
        if (!active) return;
        setListing(l);
        setAmount(l.priceNaira); // start at asking
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [listingId]);

  const asking = listing?.priceNaira ?? 0;

  const long = amount >= 1e9;

  const submit = async () => {
    if (!listingId || !listing) return;
    if (amount <= 0) {
      setNudge((n) => n + 1);
      input.current?.focus();
      return;
    }
    setSubmitting(true);
    try {
      await offersService.create({
        listingId,
        amountNaira: amount,
        financing: financing === "cash" ? "CASH" : "OWN_FINANCING",
        note: note.trim() || undefined,
      });
      tapSuccess();
      setSent(true);
    } catch (e: any) {
      const msg =
        e?.response?.data?.message ??
        "Couldn't send your offer. Please try again.";
      Alert.alert("Offer failed", Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (sent && listing) {
    return (
      <SentHome
        home={listing}
        title="Your offer is *in*"
        body="The agent has it now. We’ll tell you the moment they answer."
        fact={`₦${withCommas(String(amount))}`}
        action="View offers"
        onAction={() => router.replace("/offers" as Href)}
      />
    );
  }

  return (
    <AskStage
      title="Make an offer"
      big="Make it *yours*"
      listing={listing}
      failed={failed}
      foot="Non-binding · you and the seller settle directly"
      action={
        <SubmitButton
          label="Send offer"
          busyLabel="Sending your offer"
          ready={!!listing && amount > 0}
          busy={submitting}
          onPress={submit}
        />
      }
    >
      <Stack.Screen options={{ headerShown: false }} />

      {/* The one number that matters */}
      <View style={{ borderRadius: 24, backgroundColor: STAGE, padding: 16, paddingTop: 24 }}>
        <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, borderRadius: 24, overflow: "hidden" }}>
          <AmbientLight />
        </View>
        <Text className="text-center font-sans-semibold text-body" style={{ color: STAGE_TEXT_2 }}>
          Your offer
        </Text>
        <Shake nudge={nudge}>
          <TextInput
            ref={input}
            value={amount ? `₦${withCommas(String(amount))}` : ""}
            onChangeText={(t) => setAmount(Number(t.replace(/[^0-9]/g, "").slice(0, 13)) || 0)}
            onFocus={() => setTyping(true)}
            onBlur={() => setTyping(false)}
            keyboardType="number-pad"
            placeholder="₦0"
            placeholderTextColor="rgba(255,255,255,0.4)"
            selectionColor={LIME}
            accessibilityLabel="Your offer in naira"
            className="font-sans-bold text-white"
            style={
              {
                marginTop: 8,
                padding: 0,
                height: 48,
                textAlign: "center",
                fontSize: long ? 32 : 40,
                letterSpacing: -1,
                outline: "none",
              } as object
            }
          />
        </Shake>
        <Text className="mt-1 text-center font-sans-semibold text-body" style={{ color: LIME, minHeight: 20 }}>
          {typing ? nairaWords(amount) : against(amount, asking)}
        </Text>

        <View className="mt-2">
          <OfferDial asking={asking} amount={amount} onChange={setAmount} />
        </View>

        <View className="mt-4 flex-row gap-2">
          {SHARES.map((s) => {
            const sum = offerAt(asking, s.share);
            const on = !!asking && amount === sum;
            return (
              <PressableScale
                key={s.label}
                disabled={!asking}
                onPress={() => {
                  tapSelection();
                  setAmount(sum);
                }}
                style={{
                  flex: 1,
                  height: 48,
                  borderRadius: 24,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: on ? LIME : STAGE_SOFT,
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <Text className="font-sans-bold text-body" style={{ color: on ? LIME_INK : "#ffffff" }}>
                  {s.label}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      </View>

      <Text accessibilityRole="header" className="mt-8 font-serif text-section text-ink">
        How you’ll pay
      </Text>
      <View className="mt-4 flex-row gap-2" accessibilityRole="radiogroup">
        <PayTile
          icon="cash-outline"
          label="Cash"
          detail="The full amount, straight to the seller"
          on={financing === "cash"}
          onPress={() => setFinancing("cash")}
        />
        <PayTile
          icon="business-outline"
          label="Own loan"
          detail="Financing you’ve arranged yourself"
          on={financing === "own"}
          onPress={() => setFinancing("own")}
        />
      </View>

      <Text accessibilityRole="header" className="mb-4 mt-8 font-serif text-section text-ink">
        Say something to the seller
      </Text>
      <LiveArea
        label="Your note (optional)"
        icon="chatbubble-ellipses-outline"
        value={note}
        onChangeText={setNote}
        placeholder="Why you love it, or when you could move."
      />
    </AskStage>
  );
}

/** How an offer sits next to the asking price. */
function against(amount: number, asking: number) {
  if (!asking || !amount) return "Tap the number to type your own";
  if (amount === asking) return "That’s the asking price";
  const off = Math.abs(Math.round(((asking - amount) / asking) * 100));
  const side = amount < asking ? "below" : "above";
  const gap = nairaWords(Math.abs(asking - amount));
  return off ? `${gap || `${off}%`} ${side} asking${gap ? ` · ${off}%` : ""}` : `Just ${side} asking`;
}

function PayTile({
  icon,
  label,
  detail,
  on,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  detail: string;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={() => {
        tapSelection();
        onPress();
      }}
      style={{ flex: 1, borderRadius: 24, padding: 16, backgroundColor: on ? STAGE : "#f1f4ee" }}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={`${label}. ${detail}`}
    >
      <View className="flex-row items-center justify-between">
        <View
          className="h-10 w-10 items-center justify-center rounded-full"
          style={{ backgroundColor: on ? STAGE_SOFT : "#ffffff" }}
        >
          <Ionicons name={icon} size={20} color={on ? LIME : PRIMARY} />
        </View>
        {on ? <Ionicons name="checkmark-circle" size={24} color={LIME} /> : null}
      </View>
      <Text className="mt-4 font-sans-bold text-row" style={{ color: on ? "#ffffff" : "#1a2120" }}>
        {label}
      </Text>
      <Text className="mt-1 text-note" style={{ color: on ? STAGE_TEXT_2 : INK_2 }}>
        {detail}
      </Text>
    </Pressable>
  );
}
