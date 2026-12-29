// The app's own pop-up, used in place of React Native's `Alert`.
//
// Call sites use `Alert.alert(title, message, buttons)` exactly as before; they
// import `Alert` from here instead of "react-native". The call is handed to one
// <DialogHost/> at the app root, which slides a card up from the bottom:
//
//   a question  the words, the answer as a big button, the way out under it
//   a notice    a tick or a warning, the words, and OK
//   a choice    one row per option
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Alert as RNAlert,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FullWindowOverlay } from "react-native-screens";
import { PressableScale } from "@/components/anim";
import { LIME, LIME_INK, STAGE } from "@/components/deck/theme";
import { tapLight, tapMedium } from "@/lib/haptics";

const PRIMARY = "#1f6f43";
const DANGER = "#b93636";
const TILE = "#f1f4ee";
const LEAVE_MS = 200;

type IconName = keyof typeof Ionicons.glyphMap;

export type AlertButton = {
  text?: string;
  onPress?: () => void;
  style?: "default" | "cancel" | "destructive";
};

type DialogRequest = {
  title?: string;
  message?: string;
  buttons?: AlertButton[];
};

// ── Imperative bridge ───────────────────────────────────────────────────────
// The host registers its enqueue fn here on mount; `Alert.alert` calls it.
let hostHandler: ((req: DialogRequest) => void) | null = null;

/** Drop-in for react-native's `Alert`, with the same signature. */
export const Alert = {
  alert(
    title?: string,
    message?: string,
    buttons?: AlertButton[],
    _options?: unknown,
  ) {
    if (hostHandler) hostHandler({ title, message, buttons });
    // Host not mounted yet (very early in startup): use the phone's own alert so
    // a message is never silently lost.
    else RNAlert.alert(title ?? "", message, buttons as never);
  },
};

/**
 * Puts the card above everything else. On iPhone a <Modal> at the app root opens
 * behind screens that are themselves shown as modals (a new listing, an offer),
 * so there the card goes straight on the window instead.
 */
function OnTop({ onBack, children }: { onBack: () => void; children: ReactNode }) {
  if (Platform.OS === "ios") return <FullWindowOverlay>{children}</FullWindowOverlay>;
  return (
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onBack}
    >
      {children}
    </Modal>
  );
}

/** The mark on a notice, read from its words. */
function markFor(req: DialogRequest): { icon: IconName; color: string; bg: string } {
  const t = `${req.title ?? ""} ${req.message ?? ""}`.toLowerCase();
  if (/(fail|error|wrong|invalid|couldn['’]?t|can['’]?t|didn['’]?t|denied|unable|not allowed|not sent|expired|missing|required|too )/.test(t))
    return { icon: "alert", color: DANGER, bg: "#fbeae8" };
  if (/(saved|success|sent|done|updated|published|confirmed|added|booked|submitted|posted|complete|live)/.test(t))
    return { icon: "checkmark", color: LIME, bg: STAGE };
  return { icon: "information", color: PRIMARY, bg: "#e3efe7" };
}

/** The picture at the end of a big button. */
function iconFor(b: AlertButton): IconName {
  if (b.style !== "destructive") return "arrow-forward";
  const t = (b.text ?? "").toLowerCase();
  if (/sign out|log out/.test(t)) return "log-out-outline";
  if (/remove|delete|clear/.test(t)) return "trash-outline";
  return "close";
}

// ── Host (mount once at the app root) ────────────────────────────────────────
export function DialogHost() {
  const [queue, setQueue] = useState<DialogRequest[]>([]);
  const current = queue[0] ?? null;
  const leaving = useRef(false);
  const insets = useSafeAreaInsets();
  const rise = useSharedValue(0);
  const dim = useSharedValue(0);

  useEffect(() => {
    hostHandler = (req) => {
      Keyboard.dismiss();
      setQueue((q) => [...q, req]);
    };
    return () => {
      hostHandler = null;
    };
  }, []);

  useEffect(() => {
    if (!current) return;
    leaving.current = false;
    rise.value = 0;
    dim.value = 0;
    rise.value = withSpring(1, { damping: 20, stiffness: 210, mass: 0.9 });
    dim.value = withTiming(1, { duration: 220 });
  }, [current, rise, dim]);

  const press = useCallback(
    (b: AlertButton) => {
      if (leaving.current) return;
      leaving.current = true;
      rise.value = withTiming(0, { duration: LEAVE_MS, easing: Easing.in(Easing.cubic) });
      dim.value = withTiming(0, { duration: LEAVE_MS });
      setTimeout(() => setQueue((q) => q.slice(1)), LEAVE_MS);
      // Run the action only once the card is gone: a photo picker or share sheet
      // can't open while it is still on screen.
      if (b.onPress) setTimeout(b.onPress, LEAVE_MS + 120);
    },
    [rise, dim],
  );

  const scrim = useAnimatedStyle(() => ({ opacity: dim.value }));
  const card = useAnimatedStyle(() => ({
    opacity: Math.min(1, dim.value * 1.6),
    transform: [{ translateY: (1 - rise.value) * 120 }, { scale: 0.96 + rise.value * 0.04 }],
  }));

  if (!current) return null;

  const buttons: AlertButton[] = current.buttons?.length ? current.buttons : [{ text: "OK" }];
  const cancel = buttons.find((b) => b.style === "cancel");
  const actions = buttons.filter((b) => b !== cancel);
  const notice = buttons.length === 1;
  const choice = actions.length > 1;
  const mark = notice ? markFor(current) : null;

  // Tapping outside, or Android's back: the way out if there is one, or OK on a
  // notice. A choice with no way out waits for an answer.
  const onBackdrop = () => {
    if (cancel) press(cancel);
    else if (notice) press(buttons[0]);
  };

  return (
    <OnTop onBack={onBackdrop}>
      <View style={[StyleSheet.absoluteFill, { justifyContent: "flex-end", alignItems: "center" }]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(11,29,19,0.56)" }, scrim]}>
          <Pressable
            style={{ flex: 1 }}
            onPress={onBackdrop}
            accessibilityRole="button"
            accessibilityLabel="Close"
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            {
              width: "100%",
              maxWidth: 480,
              maxHeight: "80%",
              paddingHorizontal: 16,
              paddingBottom: Math.max(insets.bottom, 16),
            },
            card,
          ]}
        >
          <View className="bg-white rounded-[32px] p-6" style={styles.card}>
            <ScrollView
              style={{ flexGrow: 0, flexShrink: 1 }}
              bounces={false}
              showsVerticalScrollIndicator={false}
            >
              {mark ? (
                <View
                  className="w-12 h-12 rounded-full items-center justify-center mb-4"
                  style={{ backgroundColor: mark.bg }}
                >
                  <Ionicons name={mark.icon} size={24} color={mark.color} />
                </View>
              ) : null}
              {current.title ? (
                <Text accessibilityRole="header" className="text-title font-serif text-ink">
                  {current.title}
                </Text>
              ) : null}
              {current.message ? (
                <Text className="text-ink-2 text-row leading-6 mt-2">{current.message}</Text>
              ) : null}
            </ScrollView>

            <View className="mt-6 gap-2">
              {actions.map((b, i) =>
                choice ? (
                  <ChoiceRow key={i} btn={b} onPress={() => press(b)} />
                ) : (
                  <MainButton key={i} btn={b} plain={notice} onPress={() => press(b)} />
                ),
              )}
              {cancel ? (
                <Pressable
                  onPress={() => {
                    tapLight();
                    press(cancel);
                  }}
                  accessibilityRole="button"
                  className="h-12 items-center justify-center rounded-full active:opacity-60"
                >
                  <Text className="font-sans-semibold text-row text-ink-2">{cancel.text ?? "Cancel"}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </Animated.View>
      </View>
    </OnTop>
  );
}

/** The answer: the same big button the forms use, in red when it can't be undone. */
function MainButton({ btn, plain, onPress }: { btn: AlertButton; plain: boolean; onPress: () => void }) {
  const danger = btn.style === "destructive";
  return (
    <PressableScale
      onPress={() => {
        tapMedium();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={btn.text ?? "OK"}
    >
      <View
        className="rounded-full items-center justify-center"
        style={{ height: 56, paddingHorizontal: plain ? 24 : 64, backgroundColor: danger ? DANGER : PRIMARY }}
      >
        <Text numberOfLines={1} className="font-sans-bold text-row text-white">
          {btn.text ?? "OK"}
        </Text>
        {plain ? null : (
          <View
            className="absolute w-12 h-12 rounded-full items-center justify-center"
            style={{ right: 4, top: 4, backgroundColor: danger ? "#ffffff" : LIME }}
          >
            <Ionicons name={iconFor(btn)} size={20} color={danger ? DANGER : LIME_INK} />
          </View>
        )}
      </View>
    </PressableScale>
  );
}

function ChoiceRow({ btn, onPress }: { btn: AlertButton; onPress: () => void }) {
  const color = btn.style === "destructive" ? DANGER : PRIMARY;
  return (
    <PressableScale
      onPress={() => {
        tapLight();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={btn.text ?? "OK"}
    >
      <View
        className="flex-row items-center justify-between rounded-3xl px-4"
        style={{ minHeight: 56, backgroundColor: TILE }}
      >
        <Text
          className="flex-1 font-sans-semibold text-row text-ink"
          style={btn.style === "destructive" ? { color } : undefined}
        >
          {btn.text ?? "OK"}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={color} />
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { flexShrink: 1, boxShadow: "0px 16px 40px rgba(11, 29, 19, 0.28)" },
});
