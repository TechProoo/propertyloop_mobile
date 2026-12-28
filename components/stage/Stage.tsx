// The shared frame for inner screens: a dark top with a big serif title that
// folds into a slim bar as the page scrolls.
//
//   <Stage title="Help centre" big="How can we *help*?" body="…">
//     <StageScroll contentContainerStyle={{ padding: 16 }}>…</StageScroll>
//   </Stage>
//
// Words between *stars* are set in lime italics. A screen whose tabs slide
// sideways passes `fixed`, which keeps the title still instead of folding it.
import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { StyleSheet, Text, View, type FlatListProps, type ScrollViewProps } from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type AnimatedRef,
  type SharedValue,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import { PressableScale, RevealFlatList, RevealScrollView } from "@/components/anim";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import { LIME, STAGE, STAGE_LINE, STAGE_SOFT, STAGE_TEXT_2 } from "@/components/deck/theme";
import { tapLight } from "@/lib/haptics";
import { AmbientLight } from "@/components/ui/Ambient";

const CURVE = 24;

type StageProps = {
  /** Shown in the slim bar; also the big title unless `big` is given. */
  title: string;
  big?: string;
  body?: string;
  /** Leave out the back button, e.g. on a tab. */
  noBack?: boolean;
  /** A cross instead of an arrow, for sheets. */
  close?: boolean;
  onBack?: () => void;
  right?: ReactNode;
  /** "Step 2 of 4" bars. */
  step?: [now: number, total: number];
  /** Sits beside the big title. */
  aside?: ReactNode;
  /** Extra controls on the dark area, under the title. */
  extra?: ReactNode;
  fixed?: boolean;
  /** Only the slim bar, for screens that need the room. */
  slim?: boolean;
  /** Keep clear of the home indicator. */
  bottom?: boolean;
  background?: string;
  children: ReactNode;
};

type StageState = {
  top: ReactNode;
  slim: boolean;
  offset: SharedValue<number>;
  claim: () => () => void;
};
const StageContext = createContext<StageState | null>(null);

/** Splits "How can we *help*?" into plain and lime parts. */
export function StageWords({ children }: { children: string }) {
  return children.split("*").map((part, i) =>
    i % 2 ? (
      <Text key={i} className="font-serif-italic" style={{ color: LIME }}>
        {part}
      </Text>
    ) : (
      part
    ),
  );
}

/** Without stars of its own, a title of two or more words gets its last one. */
function starred(title: string) {
  if (title.includes("*")) return title;
  const at = title.trim().lastIndexOf(" ");
  return at < 0 ? title : `${title.slice(0, at + 1)}*${title.trim().slice(at + 1)}*`;
}

export function goBack(fallback: Href = "/(tabs)") {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

export function StageButton({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <PressableScale
      onPress={() => {
        tapLight();
        onPress();
      }}
      activeScale={0.9}
      hitSlop={6}
      style={{
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: STAGE_SOFT,
        borderWidth: 1,
        borderColor: STAGE_LINE,
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Ionicons name={icon} size={18} color="#ffffff" />
    </PressableScale>
  );
}

export function Stage({
  title,
  big,
  body,
  noBack = false,
  close = false,
  onBack,
  right,
  step,
  aside,
  extra,
  fixed = false,
  slim = false,
  bottom = false,
  background = "#ffffff",
  children,
}: StageProps) {
  const offset = useSharedValue(0);
  const height = useSharedValue(0);
  const [scrolls, setScrolls] = useState(0);
  // A tab with nothing beside its title doesn't need the bar until it folds.
  const bare = noBack && !right && !slim;

  const top = slim ? null : (
    <View
      onLayout={(e) => {
        height.value = e.nativeEvent.layout.height;
      }}
      style={{
        backgroundColor: STAGE,
        paddingHorizontal: 16,
        paddingTop: bare ? 16 : 8,
        paddingBottom: 24,
        borderBottomLeftRadius: CURVE,
        borderBottomRightRadius: CURVE,
      }}
    >
      {/* Keeps the dark going when the page is pulled down. */}
      <View style={styles.above} />
      <AmbientLight radius={CURVE} seam />
      {step ? <StepBars now={step[0]} total={step[1]} /> : null}
      <Animated.View
        entering={FadeInDown.duration(380).delay(40)}
        style={{ flexDirection: "row", alignItems: "center", gap: 16 }}
      >
        <View style={{ flex: 1 }}>
        <Animated.View key={big ?? title} entering={FadeIn.duration(320)}>
        <Text
          accessibilityRole="header"
          className="text-hero font-serif text-white"
        >
          <StageWords>{starred(big ?? title)}</StageWords>
        </Text>
        </Animated.View>
        {body ? (
          <Text
            className="mt-2 text-body font-sans-medium"
            style={{ color: STAGE_TEXT_2, lineHeight: 20 }}
          >
            {body}
          </Text>
        ) : null}
        </View>
        {aside}
      </Animated.View>
      {extra ? <View style={{ marginTop: 16 }}>{extra}</View> : null}
    </View>
  );

  const state = useMemo(
    () => ({
      slim,
      offset,
      claim: () => {
        setScrolls((n) => n + 1);
        return () => setScrolls((n) => n - 1);
      },
    }),
    [offset, slim],
  );
  const folds = !fixed && !slim;

  // The small title takes over as the big one slides under the bar.
  const smallTitle = useAnimatedStyle(() => {
    if (slim) return { opacity: 1 };
    const h = height.value;
    if (!folds || !h) return { opacity: 0 };
    const p = interpolate(offset.value, [h * 0.35, h * 0.75], [0, 1], "clamp");
    return { opacity: p, transform: [{ translateY: (1 - p) * 10 }] };
  });
  const skirt = useAnimatedStyle(() => ({
    opacity: slim || (folds && height.value > 0 && offset.value >= height.value - CURVE) ? 1 : 0,
  }));

  return (
    <SafeAreaView edges={bottom ? ["bottom"] : []} style={{ flex: 1, backgroundColor: background }}>
      <StageStatusBar />
      <SafeAreaView edges={["top"]} style={{ backgroundColor: STAGE, zIndex: 5 }}>
        <View
          style={{
            height: bare ? 8 : 56,
            paddingHorizontal: 16,
            flexDirection: "row",
            alignItems: "center",
          }}
        >
          <Animated.View pointerEvents="none" style={[styles.smallTitle, smallTitle]}>
            {bare ? null : (
              <Text numberOfLines={1} className="text-row font-sans-bold text-white">
                {title.replace(/\*/g, "")}
              </Text>
            )}
          </Animated.View>
          {noBack ? null : (
            <StageButton
              icon={close ? "close" : "chevron-back"}
              label={close ? "Close" : "Back"}
              onPress={onBack ?? goBack}
            />
          )}
          <View style={{ flex: 1 }} />
          {right}
        </View>
        <Animated.View pointerEvents="none" style={[styles.skirt, skirt]} />
      </SafeAreaView>
      {folds && scrolls > 0 ? null : top}
      <StageContext.Provider
        value={useMemo(() => ({ ...state, top: folds ? top : null }), [state, folds, top])}
      >
        <View style={{ flex: 1, paddingTop: slim ? CURVE : 0 }}>{children}</View>
      </StageContext.Provider>
    </SafeAreaView>
  );
}

/** The page under a <Stage>. Takes everything a ScrollView does. */
export function StageScroll({
  children,
  contentContainerStyle,
  scroller,
  ...props
}: ScrollViewProps & {
  children: ReactNode;
  scroller?: AnimatedRef<Animated.ScrollView>;
  keyboardOffset?: number;
}) {
  const stage = useContext(StageContext);
  const claim = stage?.claim;
  useLayoutEffect(() => claim?.(), [claim]);
  return (
    <RevealScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      {...props}
      offset={stage?.offset}
      scroller={scroller}
      contentContainerStyle={{ flexGrow: 1 }}
    >
      {stage?.top}
      <Animated.View entering={FadeIn.duration(320)} style={[{ paddingTop: stage?.slim ? 8 : 16 }, contentContainerStyle]}>
        {children}
      </Animated.View>
    </RevealScrollView>
  );
}

/** The same for a long list. Its rows carry their own side margins. */
export function StageList<T>(
  props: Omit<FlatListProps<T>, "onScroll" | "CellRendererComponent" | "ListHeaderComponent">,
) {
  const stage = useContext(StageContext);
  const claim = stage?.claim;
  useLayoutEffect(() => claim?.(), [claim]);
  return (
    <RevealFlatList
      showsVerticalScrollIndicator={false}
      {...props}
      offset={stage?.offset}
      ListHeaderComponent={<>{stage?.top}</>}
    />
  );
}

function StepBars({ now, total }: { now: number; total: number }) {
  return (
    <View
      style={{ flexDirection: "row", gap: 8, marginBottom: 16 }}
      accessible
      accessibilityLabel={`Step ${now} of ${total}`}
    >
      {Array.from({ length: total }, (_, i) => (
        <StepBar key={i} on={i < now} />
      ))}
    </View>
  );
}

/** Fills from the left as its step is reached. */
function StepBar({ on }: { on: boolean }) {
  const fill = useAnimatedStyle(
    () => ({ transform: [{ scaleX: withSpring(on ? 1 : 0, { damping: 20, stiffness: 120 }) }] }),
    [on],
  );
  return (
    <View style={{ flex: 1, height: 4, borderRadius: 2, overflow: "hidden", backgroundColor: STAGE_LINE }}>
      <Animated.View
        style={[{ flex: 1, borderRadius: 2, backgroundColor: LIME, transformOrigin: "left center" }, fill]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  above: { position: "absolute", left: 0, right: 0, top: -600, height: 600, backgroundColor: STAGE },
  smallTitle: {
    position: "absolute",
    left: 72,
    right: 72,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  skirt: {
    position: "absolute",
    left: 0,
    right: 0,
    top: "100%",
    height: CURVE,
    backgroundColor: STAGE,
    borderBottomLeftRadius: CURVE,
    borderBottomRightRadius: CURVE,
  },
});
