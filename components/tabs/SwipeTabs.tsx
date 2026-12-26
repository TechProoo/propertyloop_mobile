// Tab navigator whose pages follow the finger. It uses React Navigation's own
// tab router, so deep links, router.push, focus events and Android's back
// button behave as they do with the stock tabs; only the view is ours.
//
// Built on gesture-handler + reanimated, which the app already ships, rather
// than a native pager, so it can go out as an over-the-air update.
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import {
  CommonActions,
  createNavigatorFactory,
  TabRouter,
  useNavigationBuilder,
  type DefaultNavigatorOptions,
  type ParamListBase,
  type TabActionHelpers,
  type TabNavigationState,
  type TabRouterOptions,
} from "@react-navigation/native";
import { withLayoutContext } from "expo-router";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
  type GestureType,
} from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useTabBarMetrics } from "@/hooks/use-tab-bar";
import { tapSelection } from "@/lib/haptics";
import { TabChromeContext, TabPageContext, type TabChrome } from "./chrome";
import { FloatingTabBar, type TabItem } from "./FloatingTabBar";

type SwipeTabOptions = {
  title: string;
  icon: TabItem["icon"];
  badge?: number;
};

type SwipeTabEvents = {
  tabPress: { data: undefined; canPreventDefault: true };
};

type Props = DefaultNavigatorOptions<
  ParamListBase,
  string | undefined,
  TabNavigationState<ParamListBase>,
  SwipeTabOptions,
  SwipeTabEvents,
  unknown
> &
  TabRouterOptions & {
    /** Show the last tab as its own circle beside the bar. */
    separateLast?: boolean;
  };

const PAGE_GAP = 16;
const SETTLE = { damping: 32, stiffness: 260, mass: 1, overshootClamping: true } as const;

function SwipeTabNavigator({ separateLast = false, ...options }: Props) {
  const { state, descriptors, navigation, NavigationContent } = useNavigationBuilder<
    TabNavigationState<ParamListBase>,
    TabRouterOptions,
    TabActionHelpers<ParamListBase>,
    SwipeTabOptions,
    SwipeTabEvents
  >(TabRouter, options);

  const { width } = useWindowDimensions();
  const { bottom, space } = useTabBarMetrics();
  const stride = width + PAGE_GAP;
  const { index, routes } = state;
  const lastIndex = routes.length - 1;

  const position = useSharedValue(index);
  const target = useSharedValue(index);
  const grabbed = useSharedValue(index);
  const shrunk = useSharedValue(0);
  // Tapping a tab further along slides straight to it, skipping those between.
  const jumpFrom = useSharedValue(-1);
  const jumpTo = useSharedValue(-1);

  // Screens mount the first time they are needed, then stay mounted.
  const [loaded, setLoaded] = useState<string[]>([routes[index].key]);
  if (!loaded.includes(routes[index].key)) setLoaded([...loaded, routes[index].key]);
  const mountAround = useCallback(
    (at: number) =>
      setLoaded((now) => {
        const next = [routes[at - 1]?.key, routes[at + 1]?.key].filter(
          (key) => key && !now.includes(key),
        );
        return next.length ? [...now, ...next] : now;
      }),
    [routes],
  );

  const goTo = useCallback(
    (to: number) => {
      navigation.dispatch({ ...CommonActions.navigate(routes[to]), target: state.key });
    },
    [navigation, routes, state.key],
  );

  // Where the pages already are or are heading; differs from `index` only when
  // something other than a swipe (a tap, link or back button) changed the tab.
  const heading = useRef(index);
  useEffect(() => {
    const from = heading.current;
    if (from === index) return;
    heading.current = index;
    const far = Math.abs(index - from) > 1;
    jumpFrom.value = far ? from : -1;
    jumpTo.value = far ? index : -1;
    target.value = index;
    shrunk.value = 0;
    position.value = withTiming(
      index,
      { duration: 340, easing: Easing.out(Easing.cubic) },
      (done) => {
        if (!done) return;
        jumpFrom.value = -1;
        jumpTo.value = -1;
      },
    );
  }, [index, jumpFrom, jumpTo, position, shrunk, target]);

  const landed = useCallback(
    (to: number) => {
      heading.current = to;
      tapSelection();
      goTo(to);
    },
    [goTo],
  );

  const [swipeEnabled, setSwipeEnabled] = useState(true);
  const swipe = useRef<GestureType | undefined>(undefined);
  const pan = useMemo(
    () =>
      Gesture.Pan()
        .withRef(swipe)
        .enabled(swipeEnabled)
        .maxPointers(1)
        // Sideways intent only: vertical scrolling and taps win otherwise.
        .activeOffsetX([-16, 16])
        .failOffsetY([-12, 12])
        .onStart(() => {
          cancelAnimation(position);
          if (jumpTo.value >= 0) {
            position.value = jumpTo.value;
            jumpFrom.value = -1;
            jumpTo.value = -1;
          }
          grabbed.value = position.value;
          runOnJS(mountAround)(target.value);
        })
        .onUpdate((e) => {
          const at = grabbed.value - e.translationX / stride;
          const min = Math.max(target.value - 1, 0);
          const max = Math.min(target.value + 1, lastIndex);
          // Past the first or last tab the page resists instead of leaving.
          position.value =
            at < min
              ? min + (min === 0 ? (at - min) * 0.22 : 0)
              : at > max
                ? max + (max === lastIndex ? (at - max) * 0.22 : 0)
                : at;
        })
        .onEnd((e, success) => {
          const speed = -e.velocityX / stride;
          const reach = position.value - target.value + (success ? speed * 0.2 : 0);
          const step = !success || Math.abs(reach) < 0.3 ? 0 : Math.sign(reach);
          const to = Math.min(Math.max(target.value + step, 0), lastIndex);
          const changed = to !== target.value;
          target.value = to;
          position.value = withSpring(to, { ...SETTLE, velocity: speed });
          if (changed) {
            shrunk.value = 0;
            runOnJS(landed)(to);
          }
        }),
    [
      grabbed,
      jumpFrom,
      jumpTo,
      landed,
      lastIndex,
      mountAround,
      position,
      shrunk,
      stride,
      swipeEnabled,
      target,
    ],
  );

  const chrome = useMemo<TabChrome>(
    () => ({ shrunk, target, space, swipe, setSwipeEnabled }),
    [shrunk, space, target],
  );

  const items = routes.map<TabItem>((route) => ({
    key: route.key,
    ...descriptors[route.key].options,
  }));

  const onSelect = (to: number) => {
    const event = navigation.emit({
      type: "tabPress",
      target: routes[to].key,
      canPreventDefault: true,
    });
    tapSelection();
    if (to !== index && !event.defaultPrevented) goTo(to);
  };

  return (
    <NavigationContent>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: "#ffffff" }}>
        <TabChromeContext.Provider value={chrome}>
          <GestureDetector gesture={pan} touchAction="pan-y">
            <View style={{ flex: 1, overflow: "hidden" }} collapsable={false}>
              {routes.map((route, i) =>
                loaded.includes(route.key) ? (
                  <Page
                    key={route.key}
                    index={i}
                    focused={i === index}
                    stride={stride}
                    position={position}
                    jumpFrom={jumpFrom}
                    jumpTo={jumpTo}
                  >
                    {descriptors[route.key].render()}
                  </Page>
                ) : null,
              )}
            </View>
          </GestureDetector>
          <FloatingTabBar
            items={items}
            separateLast={separateLast}
            active={index}
            width={width}
            bottom={bottom}
            position={position}
            shrunk={shrunk}
            onSelect={onSelect}
          />
        </TabChromeContext.Provider>
      </GestureHandlerRootView>
    </NavigationContent>
  );
}

function Page({
  index,
  focused,
  stride,
  position,
  jumpFrom,
  jumpTo,
  children,
}: {
  index: number;
  focused: boolean;
  stride: number;
  position: SharedValue<number>;
  jumpFrom: SharedValue<number>;
  jumpTo: SharedValue<number>;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    let offset = index - position.value;
    if (jumpTo.value >= 0) {
      const from = jumpFrom.value;
      const to = jumpTo.value;
      const side = Math.sign(to - from);
      const progress = (position.value - from) / (to - from);
      offset = index === to ? side * (1 - progress) : index === from ? -side * progress : 2;
    }
    const near = Math.abs(offset) < 1;
    // Park far pages just out of sight and stop drawing them.
    return {
      opacity: near ? 1 : 0,
      transform: [{ translateX: (near ? offset : Math.sign(offset)) * stride }],
    };
  });

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, style]}
      pointerEvents={focused ? "auto" : "none"}
      aria-hidden={!focused}
      accessibilityElementsHidden={!focused}
      importantForAccessibility={focused ? "auto" : "no-hide-descendants"}
    >
      <TabPageContext.Provider value={index}>{children}</TabPageContext.Provider>
    </Animated.View>
  );
}

const { Navigator } = createNavigatorFactory(SwipeTabNavigator)();

export const SwipeTabs = withLayoutContext<
  SwipeTabOptions,
  typeof Navigator,
  TabNavigationState<ParamListBase>,
  SwipeTabEvents
>(Navigator);
