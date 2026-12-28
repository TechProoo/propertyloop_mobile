// The rest of the form's moving parts: a sliding pill to pick one, chips that
// pop, numbers that roll, and the line of help that opens under a field.
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOut,
  FadeOutDown,
  FadeOutUp,
  ZoomIn,
  ZoomOut,
  interpolateColor,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { PressableScale, SPRING } from "@/components/anim";
import { LIME, STAGE } from "@/components/deck/theme";
import { tapLight, tapSelection } from "@/lib/haptics";

const PRIMARY = "#1f6f43";
const TILE = "#f1f4ee";
const INK_2 = "#4d524f";
type Icon = keyof typeof Ionicons.glyphMap;

/** Shakes its children each time `nudge` goes up. */
export function Shake({ nudge = 0, children }: { nudge?: number; children: ReactNode }) {
  const x = useSharedValue(0);
  useEffect(() => {
    if (!nudge) return;
    x.value = withSequence(
      withTiming(-9, { duration: 55 }),
      withTiming(8, { duration: 70 }),
      withTiming(-5, { duration: 65 }),
      withSpring(0, { damping: 9, stiffness: 300 }),
    );
  }, [nudge, x]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** The line under a field: what is wrong, or what we understood. */
export function Note({ text, bad = false }: { text?: string | false; bad?: boolean }) {
  if (!text) return null;
  return (
    <Animated.View
      key={bad ? "bad" : "ok"}
      entering={FadeInDown.springify().damping(18).stiffness(200)}
      exiting={FadeOut.duration(120)}
      accessibilityLiveRegion="polite"
      style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingLeft: 14, paddingTop: 7 }}
    >
      {bad && <Ionicons name="alert-circle" size={15} color="#c23b3b" />}
      <Text
        className="flex-1 font-sans-medium text-[13px]"
        style={{ color: bad ? "#c23b3b" : "#5d655e" }}
      >
        {text}
      </Text>
    </Animated.View>
  );
}

/** A heading and the fields that belong to it. */
export function Group({
  title,
  hint,
  at = 0,
  children,
}: {
  title: string;
  hint?: string;
  at?: number;
  children: ReactNode;
}) {
  return (
    <Animated.View
      entering={FadeInDown.springify().damping(19).stiffness(150).delay(60 + at * 70)}
      style={{ marginBottom: 28 }}
    >
      <Text accessibilityRole="header" className="font-serif text-section text-ink">
        {title}
      </Text>
      {hint ? <Text className="mt-1 text-[14px] leading-5 text-ink-2">{hint}</Text> : null}
      <View style={{ marginTop: 14, gap: 12 }}>{children}</View>
    </Animated.View>
  );
}

/** Pick one; the dark pill slides to it. */
export function Segmented({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: string; label: string; icon: Icon }[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [width, setWidth] = useState(0);
  const slot = width ? (width - 12) / options.length : 0;
  const at = Math.max(0, options.findIndex((o) => o.id === value));
  const pill = useAnimatedStyle(
    () => ({ transform: [{ translateX: withSpring(at * slot, SPRING) }] }),
    [at, slot],
  );
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ flexDirection: "row", backgroundColor: TILE, borderRadius: 24, padding: 6 }}
    >
      {slot > 0 && (
        <Animated.View
          style={[
            {
              position: "absolute",
              left: 6,
              top: 6,
              bottom: 6,
              width: slot,
              borderRadius: 19,
              backgroundColor: STAGE,
            },
            pill,
          ]}
        />
      )}
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={o.label}
            onPress={() => {
              tapSelection();
              onChange(o.id);
            }}
            style={{
              flex: 1,
              height: 52,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 7,
            }}
          >
            <Ionicons name={o.icon} size={17} color={on ? LIME : INK_2} />
            <Text className="font-sans-semibold text-[14px]" style={{ color: on ? "#ffffff" : INK_2 }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A choice that pops when picked and grows a tick. */
export function Chip({
  label,
  on,
  onPress,
  icon,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  icon?: Icon;
}) {
  const lit = useDerivedValue(() => withTiming(on ? 1 : 0, { duration: 200 }), [on]);
  const hop = useSharedValue(1);
  const face = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(lit.value, [0, 1], [TILE, PRIMARY]),
    transform: [{ scale: hop.value }],
  }));
  const tick = useAnimatedStyle(() => ({
    width: lit.value * 22,
    opacity: lit.value,
    transform: [{ scale: lit.value }],
  }));
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      onPress={() => {
        tapSelection();
        hop.value = withSequence(
          withTiming(on ? 0.95 : 1.09, { duration: 90 }),
          withSpring(1, { damping: 9, stiffness: 320 }),
        );
        onPress();
      }}
    >
      <Animated.View
        style={[
          { height: 44, borderRadius: 22, paddingHorizontal: 16, flexDirection: "row", alignItems: "center" },
          face,
        ]}
      >
        {icon && (
          <Ionicons name={icon} size={16} color={on ? "#ffffff" : INK_2} style={{ marginRight: 7 }} />
        )}
        <Text className="font-sans-semibold text-[14px]" style={{ color: on ? "#ffffff" : INK_2 }}>
          {label}
        </Text>
        <Animated.View style={[{ alignItems: "flex-end", overflow: "hidden" }, tick]}>
          <Ionicons name="checkmark" size={17} color={LIME} />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

/** Plus and minus, with the number rolling the way it is going. */
export function Stepper({
  label,
  icon,
  value,
  onChange,
}: {
  label: string;
  icon: Icon;
  value: number;
  onChange: (n: number) => void;
}) {
  const [up, setUp] = useState(true);
  const go = (by: number) => {
    if (value + by < 0) return;
    tapLight();
    setUp(by > 0);
    onChange(value + by);
  };
  return (
    <View
      style={{
        height: 66,
        borderRadius: 24,
        backgroundColor: TILE,
        flexDirection: "row",
        alignItems: "center",
        paddingLeft: 13,
        paddingRight: 11,
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: value ? PRIMARY : "#ffffff",
        }}
      >
        <Ionicons name={icon} size={18} color={value ? "#ffffff" : PRIMARY} />
      </View>
      <Text className="ml-3 flex-1 font-sans-semibold text-[15px] text-ink-2">{label}</Text>
      <Round icon="remove" label={`Fewer ${label.toLowerCase()}`} dim={!value} onPress={() => go(-1)} />
      <View
        accessible
        accessibilityLabel={`${value} ${label.toLowerCase()}`}
        style={{ width: 42, height: 34, alignItems: "center", justifyContent: "center", overflow: "hidden" }}
      >
        <Animated.Text
          key={value}
          entering={(up ? FadeInDown : FadeInUp).springify().damping(15).stiffness(260)}
          exiting={(up ? FadeOutUp : FadeOutDown).duration(120)}
          style={{ position: "absolute", fontSize: 20, fontFamily: "Inter_700Bold", color: "#1a2120" }}
        >
          {value}
        </Animated.Text>
      </View>
      <Round icon="add" label={`More ${label.toLowerCase()}`} onPress={() => go(1)} />
    </View>
  );
}

function Round({
  icon,
  label,
  onPress,
  dim = false,
}: {
  icon: Icon;
  label: string;
  onPress: () => void;
  dim?: boolean;
}) {
  return (
    <PressableScale
      activeScale={0.82}
      hitSlop={4}
      disabled={dim}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View
        style={{
          width: 42,
          height: 42,
          borderRadius: 21,
          backgroundColor: "#ffffff",
          alignItems: "center",
          justifyContent: "center",
          opacity: dim ? 0.45 : 1,
        }}
      >
        <Ionicons name={icon} size={19} color={PRIMARY} />
      </View>
    </PressableScale>
  );
}

/** The big dashed button for adding files. */
export function AddTile({
  icon,
  label,
  hint,
  onPress,
}: {
  icon: Icon;
  label: string;
  hint?: string;
  onPress: () => void;
}) {
  return (
    <PressableScale
      activeScale={0.97}
      onPress={() => {
        tapLight();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View
        style={{
          minHeight: 66,
          borderRadius: 24,
          borderWidth: 1.5,
          borderStyle: "dashed",
          borderColor: "#c3cebf",
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingHorizontal: 13,
        }}
      >
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: STAGE,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name={icon} size={18} color={LIME} />
        </View>
        <View style={{ flex: 1 }}>
          <Text className="font-sans-semibold text-[15px] text-primary">{label}</Text>
          {hint ? <Text className="mt-0.5 text-[13px] text-ink-2">{hint}</Text> : null}
        </View>
        <Ionicons name="add" size={22} color={PRIMARY} />
      </View>
    </PressableScale>
  );
}

/** A file that has been added. */
export function FileRow({
  icon,
  name,
  onRemove,
  children,
}: {
  icon: Icon;
  name: string;
  onRemove: () => void;
  children?: ReactNode;
}) {
  return (
    <Animated.View
      entering={FadeInUp.springify().damping(16).stiffness(190)}
      exiting={FadeOut.duration(140)}
      style={{
        minHeight: 66,
        borderRadius: 24,
        backgroundColor: TILE,
        flexDirection: "row",
        alignItems: "center",
        paddingLeft: 13,
        paddingRight: 14,
        paddingVertical: 10,
        gap: 12,
      }}
    >
      <Animated.View
        entering={ZoomIn.springify().damping(12).delay(120)}
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: PRIMARY,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={icon} size={18} color="#ffffff" />
      </Animated.View>
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} className="font-sans-semibold text-[15px] text-ink">
          {name}
        </Text>
        {children}
      </View>
      <Pressable hitSlop={12} onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Remove ${name}`}>
        <Ionicons name="close" size={20} color="#6b726b" />
      </Pressable>
    </Animated.View>
  );
}

/** A tag that swaps with a little pop when its words change. */
export function Tag({ text, dark = false }: { text: string; dark?: boolean }) {
  return (
    <Animated.View
      key={text}
      entering={ZoomIn.springify().damping(13).stiffness(240)}
      exiting={ZoomOut.duration(100)}
      style={{
        height: 28,
        borderRadius: 14,
        paddingHorizontal: 12,
        justifyContent: "center",
        backgroundColor: dark ? "rgba(0,0,0,0.55)" : "#ffffff",
      }}
    >
      <Animated.Text
        entering={FadeIn}
        style={{ fontSize: 12.5, fontFamily: "Inter_700Bold", color: dark ? "#ffffff" : PRIMARY }}
      >
        {text}
      </Animated.Text>
    </Animated.View>
  );
}

/** What went wrong, in a soft red card. */
export function Problem({ text }: { text?: string | null }) {
  if (!text) return null;
  return (
    <Animated.View
      key={text}
      entering={FadeInDown.springify().damping(16).stiffness(200)}
      exiting={FadeOut.duration(120)}
      accessibilityLiveRegion="polite"
      style={{
        borderRadius: 18,
        backgroundColor: "#fdecec",
        paddingHorizontal: 14,
        paddingVertical: 12,
        flexDirection: "row",
        gap: 10,
      }}
    >
      <Ionicons name="alert-circle" size={18} color="#c23b3b" />
      <Text className="flex-1 font-sans-medium text-[14px] leading-[19px]" style={{ color: "#8f2626" }}>
        {text}
      </Text>
    </Animated.View>
  );
}
