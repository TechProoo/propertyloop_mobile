// What the agent wrote about a home: the opening line set larger, their own
// headings picked out, and the rest a tap away when it runs long.
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import { tapLight } from "@/lib/haptics";
import { parseHtml, Runs, type Block } from "@/lib/richText";

const BOLD = { fontFamily: "Inter_700Bold", color: "#1a2120" };
/** Roughly a screenful of words. */
const SHORT = 420;

const size = (b: Block) => b.runs.reduce((n, r) => n + r.text.length, 0);

/** How many blocks to show at first, never ending on a heading. */
function firstBlocks(blocks: Block[]) {
  let words = 0;
  let n = 0;
  while (n < blocks.length && (n === 0 || words < SHORT)) words += size(blocks[n++]);
  // Not worth a button for the last line or two.
  if (blocks.slice(n).reduce((t, b) => t + size(b), 0) < 120) return blocks.length;
  while (n > 1 && blocks[n - 1].heading) n -= 1;
  return n;
}

export function AboutHome({ html, title = "About this home" }: { html: string; title?: string }) {
  const [open, setOpen] = useState(false);
  const blocks = useMemo(() => parseHtml(html), [html]);
  const first = useMemo(() => firstBlocks(blocks), [blocks]);
  if (!blocks.length) return null;

  // One endless paragraph is cut by lines instead.
  const long = size(blocks[0]) > SHORT * 1.4;
  const more = first < blocks.length || long;
  const lead = !blocks[0].heading && !blocks[0].bullet && size(blocks[0]) <= 220;

  return (
    <View className="mt-8">
      <Text className="mb-4 text-section font-serif text-ink">{title}</Text>
      {blocks.slice(0, open ? undefined : first).map((b, i) => {
        const text = <Runs runs={b.runs} boldStyle={BOLD} />;
        const body = b.heading ? (
          <Text
            className="text-row font-sans-bold text-ink"
            style={{ marginTop: i ? 24 : 0 }}
            accessibilityRole="header"
          >
            {text}
          </Text>
        ) : b.bullet ? (
          <View className="mt-2 flex-row gap-2">
            <Ionicons name="checkmark" size={16} color="#1f6f43" style={{ marginTop: 4 }} />
            <Text className="flex-1 text-row leading-6 text-ink-2">{text}</Text>
          </View>
        ) : i === 0 && lead ? (
          <Text className="text-ask font-sans-medium text-ink">{text}</Text>
        ) : (
          <Text
            className="text-row leading-6 text-ink-2"
            style={{ marginTop: i === 0 ? 0 : blocks[i - 1].heading ? 4 : 16 }}
            numberOfLines={i === 0 && long && !open ? 8 : undefined}
          >
            {text}
          </Text>
        );
        return i < first ? (
          <View key={i}>{body}</View>
        ) : (
          <Animated.View key={i} entering={FadeInDown.duration(280).delay(Math.min(i - first, 6) * 40)}>
            {body}
          </Animated.View>
        );
      })}
      {more ? (
        <Pressable
          onPress={() => {
            tapLight();
            setOpen(!open);
          }}
          className="mt-2 h-10 flex-row items-center gap-1 self-start active:opacity-60"
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
        >
          <Text className="text-body font-sans-bold text-primary">{open ? "Show less" : "Read more"}</Text>
          <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color="#1f6f43" />
        </Pressable>
      ) : null}
    </View>
  );
}
