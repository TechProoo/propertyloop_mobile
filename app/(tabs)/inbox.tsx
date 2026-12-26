import { useCallback, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { router, useFocusEffect, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { PLAvatar } from "@/components/brand/PLAvatar";
import { Appear, PressableScale, stagger } from "@/components/anim/motion";
import messagesService, { type Conversation } from "@/api/services/messages";
import { useAuth } from "@/context/auth";
import { RevealScrollView } from "@/components/anim";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import {
  LIME,
  LIME_INK,
  STAGE,
  STAGE_LINE,
  STAGE_SOFT,
  STAGE_TEXT_2,
} from "@/components/deck/theme";

const PRIMARY = "#1f6f43";
const INK = "#1a2120";

type Tone = "primary" | "accent" | "neutral";

const toneForRole = (role?: string): Tone =>
  role === "VENDOR" ? "accent" : role === "AGENT" ? "primary" : "neutral";

function initialsOf(name?: string | null) {
  if (!name) return "PL";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  return `${Math.floor(d / 7)}w`;
}

export default function InboxScreen({ vendor = false }: { vendor?: boolean } = {}) {
  const { status, requireAuth } = useAuth();
  const [items, setItems] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setError(false);
    try {
      const res = await messagesService.listConversations();
      setItems(res.items);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  // Messaging is account-based — a guest has no conversations to fetch.
  useFocusEffect(
    useCallback(() => {
      if (status === "authed") load();
      else setLoading(false);
    }, [load, status]),
  );

  const filtered = query.trim()
    ? items.filter((c) =>
        c.name.toLowerCase().includes(query.trim().toLowerCase()),
      )
    : items;

  const unreadTotal = items.reduce((n, c) => n + (c.unread > 0 ? 1 : 0), 0);

  const guest = status !== "authed";
  const insets = useSafeAreaInsets();
  const offset = useSharedValue(0);
  const stage = useSharedValue(0);

  return (
    <View className="flex-1 bg-white">
      <StageStatusBar offset={offset} until={stage} />
      <RevealScrollView
        offset={offset}
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View
          onLayout={(e) => {
            stage.value = e.nativeEvent.layout.height;
          }}
          style={{
            backgroundColor: STAGE,
            paddingTop: insets.top + 14,
            paddingBottom: 22,
            borderBottomLeftRadius: 30,
            borderBottomRightRadius: 30,
          }}
        >
          <View className="flex-row items-end gap-3 px-5">
            <View className="flex-1">
              <Text
                className="font-serif text-white"
                style={{ fontSize: 32, lineHeight: 38, letterSpacing: -0.7 }}
              >
                Your{" "}
                <Text className="font-serif-italic" style={{ color: LIME }}>
                  chats
                </Text>
              </Text>
              <Text className="mt-1.5 text-[13px] font-sans-medium" style={{ color: STAGE_TEXT_2 }}>
                {unreadTotal > 0
                  ? `${unreadTotal} unread`
                  : guest || vendor
                    ? "Every conversation in one place."
                    : items.length > 0
                      ? "You’re all caught up."
                      : "Talk to agents about any home."}
              </Text>
            </View>
            {guest ? null : (
              <PressableScale
                onPress={() => {
                  if (!requireAuth("start a new conversation")) return;
                  router.push("/new-message" as Href);
                }}
                activeScale={0.9}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: LIME,
                }}
                accessibilityRole="button"
                accessibilityLabel="New message"
              >
                <Ionicons name="create-outline" size={21} color={LIME_INK} />
              </PressableScale>
            )}
          </View>

          {/* Only once there's something to search */}
          {!guest && items.length > 0 ? (
            <View
              className="mx-4 mt-4 flex-row items-center gap-2.5 rounded-full px-4"
              style={{ height: 48, backgroundColor: STAGE_SOFT, borderWidth: 1, borderColor: STAGE_LINE }}
            >
              <Ionicons name="search" size={17} color={STAGE_TEXT_2} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search by name"
                placeholderTextColor={STAGE_TEXT_2}
                className="flex-1 text-[14px] font-sans-medium text-white"
                style={{ paddingVertical: 0 }}
                accessibilityLabel="Search conversations"
              />
              {query.length > 0 ? (
                <Pressable
                  onPress={() => setQuery("")}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                >
                  <Ionicons name="close-circle" size={18} color={STAGE_TEXT_2} />
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>

        {/* List */}
        {guest ? (
          <ChatIntro
            title="Ask before you visit"
            body="Message agents straight from a listing. You just need a free account."
            action="Create a free account"
            onAction={() => router.push("/intro" as Href)}
            second="I already have an account"
            onSecond={() => router.push("/login" as Href)}
          />
        ) : loading ? (
          <View className="py-20 items-center">
            <BouncyLoader color={PRIMARY} />
          </View>
        ) : error ? (
          <Empty
            icon="cloud-offline-outline"
            title="Couldn’t load messages"
            body="Check your connection and try again."
            actionLabel="Try again"
            onAction={() => {
              setLoading(true);
              load();
            }}
          />
        ) : items.length === 0 && !vendor ? (
          <ChatIntro
            title="No chats yet"
            body="Open a home you like and tap the message button. The agent’s replies land here."
            action="Browse homes"
            onAction={() => router.push("/(tabs)/explore" as Href)}
          />
        ) : filtered.length === 0 ? (
          <Empty
            icon="chatbubbles-outline"
            title={query ? "No matches" : "No conversations yet"}
            body={
              query
                ? "Try a different name."
                : "Messages from your clients will show up here."
            }
          />
        ) : (
          <View className="px-2.5 pt-3.5">
            {filtered.map((c, i) => (
              <ConversationRow key={c.id} conv={c} index={i} />
            ))}
          </View>
        )}
      </RevealScrollView>
    </View>
  );
}

/** Before there's anything here: what a chat looks like, and the way in. */
function ChatIntro({
  title,
  body,
  action,
  onAction,
  second,
  onSecond,
}: {
  title: string;
  body: string;
  action: string;
  onAction: () => void;
  second?: string;
  onSecond?: () => void;
}) {
  return (
    <View style={{ paddingHorizontal: 20, paddingTop: 26 }}>
      <View
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ borderRadius: 30, backgroundColor: "#f4f4f1", padding: 18, gap: 10 }}
      >
        <Appear delay={80}>
          <Bubble mine>Is this home still available?</Bubble>
        </Appear>
        <Appear delay={260}>
          <Bubble>Yes, it is. Would you like to see it?</Bubble>
        </Appear>
        <Appear delay={440}>
          <Bubble mine>Saturday morning works for me</Bubble>
        </Appear>
      </View>
      <Appear delay={160}>
        <Text
          className="mt-7 text-center font-serif text-ink"
          style={{ fontSize: 28, lineHeight: 34, letterSpacing: -0.7 }}
        >
          {title}
        </Text>
        <Text
          className="mt-2 self-center text-center text-[14px] font-sans-medium text-ink-3"
          style={{ lineHeight: 21, maxWidth: 300 }}
        >
          {body}
        </Text>
        <PressableScale
          onPress={onAction}
          style={{
            marginTop: 22,
            height: 56,
            borderRadius: 28,
            backgroundColor: PRIMARY,
            alignItems: "center",
            justifyContent: "center",
          }}
          accessibilityRole="button"
        >
          <Text className="text-[15px] font-sans-bold text-white">{action}</Text>
        </PressableScale>
        {second ? (
          <Pressable
            onPress={onSecond}
            className="mt-1 h-12 items-center justify-center active:opacity-60"
            accessibilityRole="button"
          >
            <Text className="text-[14px] font-sans-bold text-primary">{second}</Text>
          </Pressable>
        ) : null}
      </Appear>
    </View>
  );
}

function Bubble({ children, mine = false }: { children: string; mine?: boolean }) {
  return (
    <View
      style={{
        alignSelf: mine ? "flex-end" : "flex-start",
        maxWidth: "82%",
        paddingHorizontal: 15,
        paddingVertical: 11,
        borderRadius: 22,
        borderBottomRightRadius: mine ? 6 : 22,
        borderBottomLeftRadius: mine ? 22 : 6,
        backgroundColor: mine ? PRIMARY : "#f1f4ee",
      }}
    >
      <Text className="text-[14px] font-sans-medium" style={{ color: mine ? "#ffffff" : INK }}>
        {children}
      </Text>
    </View>
  );
}

function ConversationRow({
  conv,
  index,
}: {
  conv: Conversation;
  index: number;
}) {
  const hasUnread = conv.unread > 0;
  const preview = `${conv.lastMessageIsYou ? "You: " : ""}${conv.lastMessage || "No messages yet"}`;
  return (
    <Appear delay={stagger(index)}>
      <PressableScale
        onPress={() => router.push(`/conversation/${conv.id}` as Href)}
        activeScale={0.98}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingHorizontal: 10,
          paddingVertical: 11,
          borderRadius: 20,
          marginBottom: 2,
          backgroundColor: hasUnread ? "rgba(31,111,67,0.06)" : "transparent",
        }}
      >
        <View>
          <PLAvatar
            initials={initialsOf(conv.name)}
            uri={conv.avatar}
            size={52}
            tone={toneForRole(conv.role)}
          />
          {hasUnread ? (
            <View
              style={{
                position: "absolute",
                top: -1,
                right: -1,
                width: 14,
                height: 14,
                borderRadius: 7,
                backgroundColor: PRIMARY,
                borderWidth: 2.5,
                borderColor: "#ffffff",
              }}
            />
          ) : null}
        </View>
        <View className="flex-1">
          <View className="flex-row items-center gap-1.5">
            <Text
              className={`text-[15px] text-ink ${
                hasUnread ? "font-sans-bold" : "font-sans-semibold"
              }`}
              numberOfLines={1}
              style={{ maxWidth: 200 }}
            >
              {conv.name}
            </Text>
            {conv.role === "AGENT" || conv.role === "VENDOR" ? (
              <Ionicons name="shield-checkmark" size={13} color={PRIMARY} />
            ) : null}
            <Text
              className={`ml-auto text-[11px] font-sans-semibold ${
                hasUnread ? "text-primary" : "text-ink-3"
              }`}
            >
              {timeAgo(conv.lastMessageAt)}
            </Text>
          </View>
          <View className="flex-row items-center gap-2 mt-1">
            <Text
              className={`text-[13px] flex-1 ${
                hasUnread ? "font-sans-semibold text-ink-2" : "text-ink-3"
              }`}
              numberOfLines={1}
            >
              {preview}
            </Text>
            {hasUnread && (
              <View
                className="bg-primary rounded-full items-center justify-center"
                style={{ minWidth: 20, height: 20, paddingHorizontal: 6 }}
              >
                <Text className="text-[10.5px] font-sans-bold text-white">
                  {conv.unread}
                </Text>
              </View>
            )}
          </View>
        </View>
      </PressableScale>
    </Appear>
  );
}

function Empty({
  icon,
  title,
  body,
  actionLabel,
  onAction,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <Appear delay={80} from="fade">
      <View className="px-8 pt-24 items-center">
        <View
          className="w-20 h-20 rounded-full items-center justify-center"
          style={{ backgroundColor: "#e3efe7" }}
        >
          <Ionicons name={icon} size={32} color={PRIMARY} />
        </View>
        <Text className="text-[17px] font-sans-bold text-ink mt-5 text-center">
          {title}
        </Text>
        <Text className="text-[13px] text-ink-3 mt-2 text-center leading-5">
          {body}
        </Text>
        {actionLabel && onAction && (
          <PressableScale
            onPress={onAction}
            activeScale={0.95}
            style={{
              marginTop: 18,
              paddingHorizontal: 20,
              paddingVertical: 11,
              borderRadius: 999,
              backgroundColor: "#0b1d13",
            }}
          >
            <Text className="text-white text-[13px] font-sans-bold">
              {actionLabel}
            </Text>
          </PressableScale>
        )}
      </View>
    </Appear>
  );
}
