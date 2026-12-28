// Set an offer by sliding: from 30% under the asking price to 10% over it. It
// moves in round sums and catches on the asking price as it goes past.
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { LIME, LIME_INK, STAGE_TEXT_2 } from "@/components/deck/theme";
import { tapMedium, tapSelection } from "@/lib/haptics";
import { nairaWords } from "@/lib/naira";

const LOW = 0.7;
const HIGH = 1.1;
const TICKS = 41;
const THUMB = 40;
/** Where the asking price falls along the dial. */
const HOME = (1 - LOW) / (HIGH - LOW);

/** A round sum, no more than half a percent of the price. */
export function offerStep(asking: number) {
  const raw = asking * 0.005;
  if (raw < 1) return 1;
  const ten = 10 ** Math.floor(Math.log10(raw));
  const lead = raw / ten;
  return (lead >= 5 ? 5 : lead >= 2 ? 2 : 1) * ten;
}

/** A share of the asking price, as a round sum. */
export function offerAt(asking: number, share: number) {
  const step = offerStep(asking);
  const sum = Math.round((asking * share) / step) * step;
  return Math.abs(sum - asking) < step ? asking : sum;
}

export function OfferDial({
  asking,
  amount,
  onChange,
}: {
  asking: number;
  amount: number;
  onChange: (n: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const run = Math.max(0, width - THUMB);
  const at = useSharedValue(0);
  const from = useSharedValue(0);
  const grip = useSharedValue(1);
  const holding = useRef(false);
  const told = useRef(amount);

  const spot = asking ? Math.min(1, Math.max(0, (amount / asking - LOW) / (HIGH - LOW))) : HOME;
  useEffect(() => {
    if (run && !holding.current) at.value = withSpring(spot * run, { damping: 18, stiffness: 190 });
  }, [at, run, spot]);

  useEffect(() => {
    told.current = amount;
  }, [amount]);

  const hold = (on: boolean) => {
    holding.current = on;
    // Settle on the round sum it was let go at.
    if (!on) at.value = withSpring(spot * run, { damping: 18, stiffness: 190 });
  };
  const slide = (x: number) => {
    const next = offerAt(asking, LOW + (HIGH - LOW) * (x / run));
    if (next === told.current) return;
    const percent = (n: number) => Math.round((n / asking) * 100);
    if (next === asking) tapMedium();
    else if (percent(next) !== percent(told.current)) tapSelection();
    told.current = next;
    onChange(next);
  };

  const pan = Gesture.Pan()
    .enabled(run > 0 && asking > 0)
    .activeOffsetX([-4, 4])
    .failOffsetY([-14, 14])
    .onStart(() => {
      from.value = at.value;
      grip.value = withSpring(1.15);
      runOnJS(hold)(true);
    })
    .onUpdate((e) => {
      at.value = Math.min(run, Math.max(0, from.value + e.translationX));
      runOnJS(slide)(at.value);
    })
    .onFinalize((_, moved) => {
      grip.value = withSpring(1);
      if (moved) runOnJS(hold)(false);
    });
  const tap = Gesture.Tap()
    .enabled(run > 0 && asking > 0)
    .onEnd((e) => {
      runOnJS(slide)(Math.min(run, Math.max(0, e.x - THUMB / 2)));
    });

  const thumb = useAnimatedStyle(() => ({
    transform: [{ translateX: at.value }, { scale: grip.value }],
  }));
  const lit = useAnimatedStyle(() => ({ width: at.value + THUMB / 2 }));
  const nudge = (by: number) => onChange(Math.max(0, amount + by * offerStep(asking)));

  return (
    <View>
      <GestureDetector gesture={Gesture.Exclusive(pan, tap)} touchAction="pan-y">
        <View
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          style={{ height: 56, justifyContent: "center" }}
          collapsable={false}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Slide to set your offer"
          accessibilityValue={{ text: nairaWords(amount) || "0" }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === "increment" ? 1 : -1)}
        >
          <Ticks width={width} color="rgba(255,255,255,0.22)" />
          <Animated.View
            pointerEvents="none"
            style={[{ position: "absolute", left: 0, top: 0, bottom: 0, overflow: "hidden", justifyContent: "center" }, lit]}
          >
            <Ticks width={width} color={LIME} />
          </Animated.View>
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: "absolute",
                left: 0,
                width: THUMB,
                height: THUMB,
                borderRadius: THUMB / 2,
                backgroundColor: LIME,
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0px 0px 24px rgba(163,230,53,0.45)",
              },
              thumb,
            ]}
          >
            <Ionicons name="code-outline" size={18} color={LIME_INK} />
          </Animated.View>
        </View>
      </GestureDetector>
      {run > 0 ? (
        <Text
          className="text-center font-sans-semibold text-note"
          style={{ width: 64, marginLeft: THUMB / 2 + run * HOME - 32, color: STAGE_TEXT_2 }}
        >
          Asking
        </Text>
      ) : null}
    </View>
  );
}

function Ticks({ width, color }: { width: number; color: string }) {
  if (!width) return null;
  return (
    <View
      pointerEvents="none"
      style={{
        width,
        height: 40,
        paddingHorizontal: THUMB / 2 - 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      {Array.from({ length: TICKS }, (_, i) => (
        <View
          key={i}
          style={{
            width: 2,
            borderRadius: 1,
            height: i === Math.round(HOME * (TICKS - 1)) ? 40 : i % 5 ? 16 : 24,
            backgroundColor: color,
          }}
        />
      ))}
    </View>
  );
}
