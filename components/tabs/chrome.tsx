// What a tab screen needs to know about the floating bar: how much room to
// leave for it, how to report scrolling so it can shrink, and how to keep a
// sideways drag for itself instead of changing tab.
//
// Everything degrades to a plain scroll view outside the tabs, so shared
// components (dashboards, rails) can use these anywhere.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type RefObject,
} from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
} from "react-native";
import { Gesture, GestureDetector, type GestureType } from "react-native-gesture-handler";
import { runOnUI, useSharedValue, type SharedValue } from "react-native-reanimated";

export type TabChrome = {
  /** 1 while the bar should be shrunk, 0 while it should be open. */
  shrunk: SharedValue<number>;
  /** Index of the tab on screen (or being settled on). */
  target: SharedValue<number>;
  /** Room to leave at the bottom of a screen. */
  space: number;
  swipe: RefObject<GestureType | undefined>;
  setSwipeEnabled: (on: boolean) => void;
};

export const TabChromeContext = createContext<TabChrome | null>(null);
export const TabPageContext = createContext(0);

/** Swipes around this one, nearest first: tab strips inside a screen. */
export const SwipeAreaContext = createContext<RefObject<GestureType | undefined>[]>([]);

/** Every swipe a sideways drag here should win over. */
export function useSwipeParents() {
  const tabs = useContext(TabChromeContext)?.swipe;
  const areas = useContext(SwipeAreaContext);
  return useMemo(
    () => (tabs && !areas.includes(tabs) ? [...areas, tabs] : areas),
    [areas, tabs],
  );
}

// Travel in one direction before the bar reacts, so a resting thumb or the
// bounce at either end of a list doesn't make it flicker.
const SHRINK_AFTER = 22;
const OPEN_AFTER = 14;

/** Worklet: feed it scroll positions and it shrinks or opens the bar. */
export function useReportScroll() {
  const chrome = useContext(TabChromeContext);
  const page = useContext(TabPageContext);
  const last = useSharedValue(0);
  const travel = useSharedValue(0);
  const shrunk = chrome?.shrunk;
  const target = chrome?.target;

  return useCallback(
    (offset: number, max: number) => {
      "worklet";
      // A list still gliding after its tab was left must not move the bar.
      if (!shrunk || !target || target.value !== page) return;
      const y = Math.min(Math.max(offset, 0), Math.max(max, 0));
      const step = y - last.value;
      last.value = y;
      if (y < 12) {
        travel.value = 0;
        shrunk.value = 0;
        return;
      }
      if (step === 0) return;
      travel.value = travel.value * step < 0 ? step : travel.value + step;
      if (travel.value > SHRINK_AFTER) shrunk.value = 1;
      else if (travel.value < -OPEN_AFTER) shrunk.value = 0;
    },
    [last, page, shrunk, target, travel],
  );
}

/** Bottom padding that clears the bar, or the given padding outside the tabs. */
export function useTabContentStyle(style: ScrollViewProps["contentContainerStyle"]) {
  const space = useContext(TabChromeContext)?.space;
  return useMemo(() => {
    if (!space) return style;
    const own = Number(StyleSheet.flatten(style)?.paddingBottom ?? 0) || 0;
    return [style, { paddingBottom: space + Math.min(own, 24) }];
  }, [space, style]);
}

/** Spread onto a tab screen's main list (e.g. a FlatList). */
export function useTabScroll() {
  const report = useReportScroll();
  const onScroll = useCallback(
    ({ nativeEvent: e }: NativeSyntheticEvent<NativeScrollEvent>) => {
      runOnUI(report)(e.contentOffset.y, e.contentSize.height - e.layoutMeasurement.height);
    },
    [report],
  );
  return { onScroll, scrollEventThrottle: 16 };
}

/** The main vertical scroll of a tab screen. */
export function TabScrollView({ contentContainerStyle, ...props }: ScrollViewProps) {
  const scroll = useTabScroll();
  const content = useTabContentStyle(contentContainerStyle);
  return <ScrollView {...props} {...scroll} contentContainerStyle={content} />;
}

/** Wrap a sideways list so dragging it scrolls the list, not the tabs. */
export function KeepSwipe({ children, on = true }: { children: ReactElement; on?: boolean }) {
  const parents = useSwipeParents();
  const gesture = useMemo(
    () => (parents.length && on ? Gesture.Native().blocksExternalGesture(...parents) : null),
    [on, parents],
  );
  if (!gesture) return children;
  return <GestureDetector gesture={gesture}>{children}</GestureDetector>;
}

/**
 * A sideways row that keeps its own drags, unless everything in it already fits.
 * For a tab strip, `at` (0 to 1, how far along the selected tab is) keeps that
 * tab in view when it changes by swiping.
 */
export function SideScrollView({ at, ...props }: ScrollViewProps & { at?: number }) {
  const row = useRef<ScrollView>(null);
  const [content, setContent] = useState(0);
  const [visible, setVisible] = useState(0);
  // Assume it scrolls until measured. A row that fits must not hold the gesture
  // at all: a disabled one still makes the tab swipe wait for it.
  const scrolls = !content || !visible || content > visible + 1;
  const spare = Math.max(content - visible, 0);
  useEffect(() => {
    if (at !== undefined && spare) row.current?.scrollTo({ x: spare * at, animated: true });
  }, [at, spare]);
  return (
    <KeepSwipe on={scrolls}>
      <ScrollView
        {...props}
        ref={row}
        horizontal
        // Browsers would also block vertical scrolling that starts on the row.
        scrollEnabled={scrolls || Platform.OS === "web"}
        onContentSizeChange={setContent}
        onLayout={(e) => setVisible(e.nativeEvent.layout.width)}
      />
    </KeepSwipe>
  );
}

/** Room the floating bar needs, for things pinned to the bottom of a tab. */
export function useTabSpace() {
  return useContext(TabChromeContext)?.space ?? 12;
}

/** The tab swipe, for a gesture that has to win over it (`blocksExternalGesture`). */
export function useTabSwipeRef() {
  return useContext(TabChromeContext)?.swipe;
}

/** Turns tab swiping off while `off` is true, e.g. over a map. */
export function useNoTabSwipe(off: boolean) {
  const set = useContext(TabChromeContext)?.setSwipeEnabled;
  useEffect(() => {
    if (!off || !set) return;
    set(false);
    return () => set(true);
  }, [off, set]);
}
