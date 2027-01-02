import { useCallback, useState } from "react";
import { Image } from "expo-image";
import { SideScrollView } from "@/components/tabs/chrome";
import { useSavedHomes } from "@/lib/favourites";
import { useRecentlyViewed } from "@/lib/recentlyViewed";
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
import { SELLS_MEMBERSHIP } from "@/config/features";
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
import { AmbientLight } from "@/components/ui/Ambient";
import { EmptyScene } from "@/components/ui/EmptyScene";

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

export default function InboxScreen() {
  const { isAuthed, owesMembership, user, requireAuth } = useAuth();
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
      if (isAuthed) load();
      else setLoading(false);
    }, [load, isAuthed]),
  );

  const filtered = query.trim()
    ? items.filter((c) =>
        `${c.name} ${c.listing?.title ?? ""}`.toLowerCase().includes(query.trim().toLowerCase()),
      )
    : items;

  const unreadTotal = items.reduce((n, c) => n + (c.unread > 0 ? 1 : 0), 0);

  const guest = !isAuthed;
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
            paddingTop: insets.top + 16,
            paddingBottom: 24,
            borderBottomLeftRadius: 30,
            borderBottomRightRadius: 30,
          }}
        >
          <AmbientLight radius={30} />
          <View className="flex-row items-end gap-4 px-4">
            <View className="flex-1">
              <Text
                className="text-hero font-serif text-white"
              >
                Your{" "}
                <Text className="font-serif-italic" style={{ color: LIME }}>
                  chats
                </Text>
              </Text>
              <Text className="mt-2 text-body font-sans-medium" style={{ color: STAGE_TEXT_2 }}>
                {unreadTotal > 0
                  ? `${unreadTotal} unread`
                  : guest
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
              className="mx-4 mt-4 flex-row items-center gap-2 rounded-full px-4"
              style={{ height: 48, backgroundColor: STAGE_SOFT, borderWidth: 1, borderColor: STAGE_LINE }}
            >
              <Ionicons name="search" size={17} color={STAGE_TEXT_2} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search a name or home"
                placeholderTextColor={STAGE_TEXT_2}
                className="flex-1 text-field font-sans-medium text-white"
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
        {owesMembership ? (
          <ChatIntro
            title="Ask before you visit"
            body={`Message agents straight from a listing. ${
              SELLS_MEMBERSHIP ? "Pay for your month to open your chats." : "Finish setting up your account to open your chats."
            }`}
            action={SELLS_MEMBERSHIP ? "Pay ₦5,000" : "Continue"}
            onAction={() => router.push("/membership" as Href)}
          />
        ) : guest ? (
          <ChatIntro
            title="Ask before you visit"
            body="Message agents straight from a listing. You just need an account."
            action="Create an account"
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
        ) : items.length === 0 ? (
          <ChatIntro
            title="No chats yet"
            body="Open a home you like and tap the message button. The agent’s replies land here."
            action="Browse homes"
            onAction={() => router.push("/(tabs)/explore" as Href)}
          />
        ) : filtered.length === 0 ? (
          <Empty
            icon="chatbubbles-outline"
            title="No matches"
            body="Try another name or home."
          />
        ) : (
          <>
            <View className="gap-2 px-4 pt-4">
              {filtered.map((c, i) => (
                <ConversationRow key={c.id} conv={c} index={i} />
              ))}
            </View>
            {user?.role === "BUYER" && !query.trim() && items.length <= 4 ? (
              <AskNext asked={items} />
            ) : null}
          </>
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
    <View style={{ paddingHorizontal: 16, paddingTop: 24 }}>
      <View
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ borderRadius: 30, backgroundColor: "#e3efe7", padding: 16, gap: 8 }}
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
          className="text-title mt-8 text-center font-serif text-ink"
        >
          {title}
        </Text>
        <Text
          className="mt-2 self-center text-center text-body font-sans-medium text-ink-3"
          style={{ lineHeight: 21, maxWidth: 300 }}
        >
          {body}
        </Text>
        <PressableScale
          onPress={onAction}
          style={{
            marginTop: 24,
            height: 56,
            borderRadius: 28,
            backgroundColor: PRIMARY,
            alignItems: "center",
            justifyContent: "center",
          }}
          accessibilityRole="button"
        >
          <Text className="text-row font-sans-bold text-white">{action}</Text>
        </PressableScale>
        {second ? (
          <Pressable
            onPress={onSecond}
            className="mt-1 h-12 items-center justify-center active:opacity-60"
            accessibilityRole="button"
          >
            <Text className="text-body font-sans-bold text-primary">{second}</Text>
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
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 22,
        borderBottomRightRadius: mine ? 6 : 22,
        borderBottomLeftRadius: mine ? 22 : 6,
        backgroundColor: mine ? PRIMARY : "#ffffff",
      }}
    >
      <Text className="text-body font-sans-medium" style={{ color: mine ? "#ffffff" : INK }}>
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
  const home = conv.listing;
  const preview = `${conv.lastMessageIsYou ? "You: " : ""}${conv.lastMessage || "Sent an attachment"}`;
  return (
    <Appear delay={stagger(index)}>
      <PressableScale
        onPress={() => router.push(`/conversation/${conv.id}` as Href)}
        activeScale={0.98}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 16,
          padding: 8,
          paddingRight: 16,
          borderRadius: 24,
          backgroundColor: hasUnread ? "#e3efe7" : "#f4f6f1",
        }}
        accessibilityRole="button"
      >
        {/* The home, with who you're talking to in its corner */}
        <View style={{ width: 80, height: 80 }}>
          {home ? (
            <>
              <Image
                source={home.coverImage}
                style={{ width: 80, height: 80, borderRadius: 16, backgroundColor: "#dcecdf" }}
                contentFit="cover"
                transition={180}
              />
              <View
                style={{
                  position: "absolute",
                  right: -8,
                  bottom: -4,
                  borderRadius: 20,
                  borderWidth: 3,
                  borderColor: hasUnread ? "#e3efe7" : "#f4f6f1",
                }}
              >
                <PLAvatar initials={initialsOf(conv.name)} uri={conv.avatar} size={32} tone={toneForRole(conv.role)} />
              </View>
            </>
          ) : (
            <View className="flex-1 items-center justify-center rounded-2xl" style={{ backgroundColor: "#dcecdf" }}>
              <PLAvatar initials={initialsOf(conv.name)} uri={conv.avatar} size={56} tone={toneForRole(conv.role)} />
            </View>
          )}
        </View>
        <View className="flex-1">
          <View className="flex-row items-center gap-1">
            <Text className="shrink text-row font-sans-bold text-ink" numberOfLines={1}>
              {conv.name}
            </Text>
            {conv.role === "AGENT" || conv.role === "VENDOR" ? (
              <Ionicons name="shield-checkmark" size={13} color={PRIMARY} />
            ) : null}
            <Text
              className={`ml-auto pl-2 text-note font-sans-semibold ${
                hasUnread ? "text-primary" : "text-ink-3"
              }`}
            >
              {timeAgo(conv.lastMessageAt)}
            </Text>
          </View>
          {home ? (
            <Text className="mt-1 text-note font-sans-semibold text-primary" numberOfLines={1}>
              {home.title}
            </Text>
          ) : null}
          <View className="mt-1 flex-row items-center gap-2">
            <Text
              className={`flex-1 text-body ${hasUnread ? "font-sans-semibold text-ink" : "text-ink-2"}`}
              numberOfLines={1}
            >
              {preview}
            </Text>
            {hasUnread && (
              <View
                className="items-center justify-center rounded-full"
                style={{ minWidth: 24, height: 24, paddingHorizontal: 8, backgroundColor: LIME }}
              >
                <Text className="text-note font-sans-bold" style={{ color: LIME_INK }}>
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

/** A short list leaves room: homes they liked but haven't asked about. */
function AskNext({ asked }: { asked: Conversation[] }) {
  const saved = useSavedHomes();
  const recent = useRecentlyViewed();
  const about = new Set(asked.map((c) => c.listingId));
  const homes = [...saved, ...recent]
    .filter((h, i, all) => h.coverImage && !about.has(h.id) && all.findIndex((x) => x.id === h.id) === i)
    .slice(0, 8);
  if (!homes.length) return null;
  return (
    <Appear delay={240}>
      <Text accessibilityRole="header" className="mt-8 px-4 font-serif text-section text-ink">
        Ask about these too
      </Text>
      <Text className="mt-1 px-4 text-body text-ink-2">Homes you’ve saved or looked at.</Text>
      <SideScrollView
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingTop: 16 }}
      >
        {homes.map((h) => (
          <PressableScale
            key={h.id}
            onPress={() => router.push(`/property/${h.id}` as Href)}
            style={{ width: 152 }}
            accessibilityRole="button"
            accessibilityLabel={`Open ${h.title}`}
          >
            <Image
              source={h.coverImage}
              style={{ width: 152, height: 176, borderRadius: 24, backgroundColor: "#dcecdf" }}
              contentFit="cover"
              transition={180}
            />
            <Text className="mt-2 text-row font-sans-bold text-ink" numberOfLines={1}>
              {h.priceLabel}
            </Text>
            <Text className="mt-1 text-note text-ink-2" numberOfLines={1}>
              {h.title}
            </Text>
          </PressableScale>
        ))}
      </SideScrollView>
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
    <View className="px-4 pt-6">
      <EmptyScene
        scene={icon === "home-outline" ? "homes" : "cards"}
        icon={icon}
        title={title}
        body={body}
        action={actionLabel}
        onAction={onAction}
      />
    </View>
  );
}
