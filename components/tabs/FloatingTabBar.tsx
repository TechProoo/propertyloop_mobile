// The floating tab bar. A green capsule glides under the tabs in step with the
// page swipe, and the whole pill folds into a circle around the current tab
// while the screen scrolls down.
//
// The capsule carries its own white copy of the icons, counter-shifted so it
// lines up with the grey ones beneath: each glyph changes colour exactly where
// the capsule's edge crosses it.
import { useEffect, useState } from "react";
import { AccessibilityInfo, Keyboard, Platform, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { TAB_BAR_HEIGHT as H } from "@/hooks/use-tab-bar";
import { Glass, GLASS_SHADOW } from "@/components/ui/Glass";

const GREEN = "#1f6f43";
// Dark enough to read when the glass is over a dark photo.
const GREY = "#414843";
const RED = "#e5484d";
const EDGE = 16; // gap to the sides of the screen
const GAP = 8; // gap between the pill and the separate circle
const PAD = 4; // white rim around the capsule
const CAPSULE = H - PAD * 2;
const MAX_WIDTH = 460;

type IonName = keyof typeof Ionicons.glyphMap;

export type TabItem = {
  key: string;
  title: string;
  icon: { off: IonName; on: IonName };
  badge?: number;
};

type Motion = {
  /** Which tab the pages are at; fractional mid-swipe. */
  position: SharedValue<number>;
  /** 0 open, 1 folded into a circle. */
  fold: SharedValue<number>;
};

export function FloatingTabBar({
  items,
  separateLast,
  active,
  width,
  bottom,
  position,
  shrunk,
  onSelect,
}: {
  items: TabItem[];
  /** Show the last tab as its own circle beside the pill. */
  separateLast: boolean;
  active: number;
  width: number;
  bottom: number;
  position: SharedValue<number>;
  shrunk: SharedValue<number>;
  onSelect: (index: number) => void;
}) {
  const inPill = separateLast ? items.slice(0, -1) : items;
  const side = separateLast ? items[items.length - 1] : null;
  const last = inPill.length - 1;

  const barWidth = Math.min(width - EDGE * 2, MAX_WIDTH);
  const pillWidth = barWidth - (side ? H + GAP : 0);
  const tabWidth = (pillWidth - PAD * 2) / inPill.length;

  // The pill tab to fold around while the separate circle's tab is open.
  const [anchor, setAnchor] = useState(Math.min(active, last));
  if (active <= last && anchor !== active) setAnchor(active);

  const [folded, setFolded] = useState(false);
  const readerOn = useScreenReader();
  const fold = useDerivedValue(() =>
    withSpring(readerOn ? 0 : shrunk.value, { damping: 24, stiffness: 230, mass: 0.8 }),
  );
  useAnimatedReaction(
    () => !readerOn && shrunk.value === 1,
    (now, before) => {
      if (now !== before) runOnJS(setFolded)(now);
    },
  );

  const hidden = useHideWithKeyboard();
  const barStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: hidden.value * (H + bottom + 24) }],
  }));

  const pillStyle = useAnimatedStyle(() => ({
    width: interpolate(fold.value, [0, 1], [pillWidth, H], "clamp"),
  }));
  // Slides the row so the current tab ends up in the middle of the circle.
  const rowStyle = useAnimatedStyle(() => {
    const out = Math.min(Math.max(position.value - last, 0), 1);
    const index = Math.min(position.value, last) + out * (anchor - last);
    return {
      transform: [{ translateX: -fold.value * (PAD + tabWidth * (index + 0.5) - H / 2) }],
    };
  });

  // Capsule left edge, measured inside the row.
  const capsuleWidth = useDerivedValue(() =>
    interpolate(fold.value, [0, 1], [tabWidth, CAPSULE], "clamp"),
  );
  const capsuleLeft = useDerivedValue(
    () =>
      PAD +
      tabWidth * (Math.min(Math.max(position.value, -0.1), last) + 0.5) -
      capsuleWidth.value / 2,
  );
  const capsuleStyle = useAnimatedStyle(() => ({
    width: capsuleWidth.value,
    opacity: interpolate(position.value, [last, last + 0.6], [1, 0], "clamp"),
    transform: [{ translateX: capsuleLeft.value }],
  }));
  const capsuleRowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -capsuleLeft.value }],
  }));

  const sideFill = useAnimatedStyle(() => {
    const on = interpolate(position.value, [last + 0.3, last + 1], [0, 1], "clamp");
    return { opacity: on, transform: [{ scale: 0.6 + on * 0.4 }] };
  });

  const hasBadge = inPill.some((t, i) => t.badge && i !== anchor);
  const dotStyle = useAnimatedStyle(() => ({ opacity: fold.value, transform: [{ scale: fold.value }] }));

  const row = (tone: "off" | "on") =>
    inPill.map((item, i) => (
      <TabFace
        key={item.key}
        item={item}
        index={i}
        tone={tone}
        width={tabWidth}
        keep={i === anchor}
        position={position}
        fold={fold}
      />
    ));

  return (
    <Animated.View
      pointerEvents="box-none"
      accessibilityRole="tablist"
      style={[
        {
          position: "absolute",
          bottom,
          left: (width - barWidth) / 2,
          width: barWidth,
          height: H,
          flexDirection: "row",
          justifyContent: "space-between",
        },
        barStyle,
      ]}
    >
      <Animated.View style={[SURFACE, pillStyle]}>
        <Glass radius={H / 2} />
        <View style={{ flex: 1, borderRadius: H / 2, overflow: "hidden" }}>
          <Animated.View style={[{ width: pillWidth, height: H }, rowStyle]}>
            <View pointerEvents="none" style={ROW}>
              {row("off")}
            </View>
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: "absolute",
                  left: 0,
                  top: PAD,
                  height: CAPSULE,
                  borderRadius: CAPSULE / 2,
                  backgroundColor: GREEN,
                  overflow: "hidden",
                },
                capsuleStyle,
              ]}
            >
              <Animated.View style={[ROW, { top: -PAD, width: pillWidth }, capsuleRowStyle]}>
                {row("on")}
              </Animated.View>
            </Animated.View>
            <View style={ROW}>
              {inPill.map((item, i) => (
                <TabTarget
                  key={item.key}
                  item={item}
                  selected={active === i}
                  disabled={folded}
                  style={{ width: tabWidth, height: H }}
                  onPress={() => onSelect(i)}
                />
              ))}
            </View>
          </Animated.View>
          {folded ? (
            <Pressable
              onPress={() => {
                shrunk.value = 0;
              }}
              accessibilityRole="button"
              accessibilityLabel="Show all tabs"
              testID="tabs-open"
              style={{ position: "absolute", left: 0, top: 0, width: H, height: H }}
            />
          ) : null}
        </View>
        {hasBadge ? (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: "absolute",
                left: H - 17,
                top: 2,
                width: 13,
                height: 13,
                borderRadius: 7,
                borderWidth: 2,
                borderColor: "#ffffff",
                backgroundColor: RED,
              },
              dotStyle,
            ]}
          />
        ) : null}
      </Animated.View>

      {side ? (
        <View style={[SURFACE, { width: H, alignItems: "center", justifyContent: "center" }]}>
          <Glass radius={H / 2} />
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: "absolute",
                width: CAPSULE,
                height: CAPSULE,
                borderRadius: CAPSULE / 2,
                backgroundColor: GREEN,
              },
              sideFill,
            ]}
          />
          <Ionicons
            name={active > last ? side.icon.on : side.icon.off}
            size={23}
            color={active > last ? "#ffffff" : GREY}
          />
          <TabTarget
            item={side}
            selected={active > last}
            style={{ position: "absolute", left: 0, top: 0, width: H, height: H }}
            onPress={() => onSelect(last + 1)}
          />
        </View>
      ) : null}
    </Animated.View>
  );
}

const ROW = {
  position: "absolute",
  left: 0,
  top: 0,
  height: H,
  paddingHorizontal: PAD,
  flexDirection: "row",
} as const;

const SURFACE = {
  height: H,
  borderRadius: H / 2,
  boxShadow: GLASS_SHADOW,
} as const;

/** Icon + label. Folding drops the label and centres the icon. */
function TabFace({
  item,
  index,
  tone,
  width,
  keep,
  position,
  fold,
}: Motion & {
  item: TabItem;
  index: number;
  tone: "off" | "on";
  width: number;
  /** The tab that stays visible in the circle. */
  keep: boolean;
}) {
  const color = tone === "on" ? "#ffffff" : GREY;
  const faceStyle = useAnimatedStyle(() => {
    const near = keep ? 0 : Math.min(Math.abs(index - position.value), 1);
    return { opacity: 1 - Math.min(fold.value * 1.8, 1) * near };
  });
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ translateY: fold.value * 7 }] }));
  const labelStyle = useAnimatedStyle(() => ({ opacity: 1 - Math.min(fold.value * 2, 1) }));

  return (
    <Animated.View
      style={[{ width, height: H, alignItems: "center", justifyContent: "center" }, faceStyle]}
    >
      <Animated.View style={iconStyle}>
        <Ionicons name={tone === "on" ? item.icon.on : item.icon.off} size={21} color={color} />
        {item.badge ? (
          <View
            style={{
              position: "absolute",
              left: 12,
              top: -5,
              minWidth: 16,
              height: 16,
              borderRadius: 8,
              paddingHorizontal: 4,
              backgroundColor: RED,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              allowFontScaling={false}
              style={{ color: "#ffffff", fontSize: 10, lineHeight: 12, fontFamily: "Inter_700Bold" }}
            >
              {item.badge > 99 ? "99+" : item.badge}
            </Text>
          </View>
        ) : null}
      </Animated.View>
      <Animated.Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.15}
        style={[
          { color, fontSize: 10, lineHeight: 12, marginTop: 2, fontFamily: "Inter_600SemiBold" },
          labelStyle,
        ]}
      >
        {item.title}
      </Animated.Text>
    </Animated.View>
  );
}

function TabTarget({
  item,
  selected,
  disabled,
  style,
  onPress,
}: {
  item: TabItem;
  selected: boolean;
  disabled?: boolean;
  style: object;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="tab"
      accessibilityLabel={item.badge ? `${item.title}, ${item.badge} unread` : item.title}
      aria-selected={selected}
      accessibilityElementsHidden={disabled}
      importantForAccessibility={disabled ? "no" : "yes"}
      testID={`tab-${item.title.toLowerCase()}`}
      style={style}
    />
  );
}

// A folded bar hides tabs from anyone navigating by screen reader, so it stays
// open for them.
function useScreenReader() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    // The web build always answers yes, whatever the visitor uses.
    if (Platform.OS === "web") return;
    let live = true;
    AccessibilityInfo.isScreenReaderEnabled().then((v) => live && setOn(v));
    const sub = AccessibilityInfo.addEventListener("screenReaderChanged", setOn);
    return () => {
      live = false;
      sub.remove();
    };
  }, []);
  return on;
}

function useHideWithKeyboard() {
  const hidden = useSharedValue(0);
  useEffect(() => {
    const move = (to: number) => () => {
      hidden.value = withTiming(to, { duration: 180 });
    };
    const show = Keyboard.addListener("keyboardDidShow", move(1));
    const hide = Keyboard.addListener("keyboardDidHide", move(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [hidden]);
  return hidden;
}
