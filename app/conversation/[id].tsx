import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Keyboard,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
// Keyboard-controller's KAV actually works on Android (RN's is iOS-only in
// behavior), so the composer rises above the keyboard on both platforms.
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { Alert } from "@/lib/dialog";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { Image } from "expo-image";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { compatibleImageAssets } from "@/lib/imagePickerOptions";
import * as DocumentPicker from "expo-document-picker";
import { PLAvatar } from "@/components/brand/PLAvatar";
import { PhotoViewer } from "@/components/PhotoViewer";
import { Appear, PressableScale } from "@/components/anim/motion";
import { useAuth } from "@/context/auth";
import { blockUser, reportContent } from "@/lib/moderation";
import messagesService, {
  type Conversation,
  type Message,
} from "@/api/services/messages";
import { getChatSocket } from "@/api/socket";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import { LIME, STAGE, STAGE_SOFT, STAGE_TEXT_2 } from "@/components/deck/theme";

const PRIMARY = "#1f6f43";
const PRIMARY_INK = "#134a2d";
const INK = "#1a2120";
const INK_2 = "#4d524f";
const INK_3 = "#6b726b";
const LINE = "#e3e7df";
const CREAM_2 = "#eceee9";
const ONLINE = "#34c759";
const READ_TICK = "#9be8b7"; // read ✓✓ on the green bubble

// Up to 3 media files per message — picker, staging strip and send all share
// this cap (the backend accepts up to 10, so 3 keeps well inside it).
const MAX_ATT = 3;

// Messages from the same sender within this window collapse into one visual
// group (tighter spacing, single timestamp/tail on the last bubble).
const GROUP_WINDOW_MS = 5 * 60 * 1000;

type PendingAttachment = {
  localUri: string;
  name: string;
  mimeType: string;
  kind: "image" | "file";
};

// A message in the UI: the server shape plus client-only optimistic state.
type ChatMessage = Message & {
  pending?: boolean;
  failed?: boolean;
  errorReason?: string;
  localAttachments?: PendingAttachment[];
};

// Outbox — pending/failed outgoing messages that must survive leaving and
// returning to a thread. The screen unmounts on navigate-back, so component
// state alone loses them (the bug where failed uploads "auto-deleted"). This
// module-level cache keeps them for the app session, keyed by conversation id;
// entries are dropped the moment they deliver, so it stays small.
const outbox = new Map<string, ChatMessage[]>();

function outboxUpsert(convId: string, msg: ChatMessage) {
  const list = outbox.get(convId) ?? [];
  const idx = list.findIndex((m) => m.id === msg.id);
  const next = idx >= 0 ? list.map((m) => (m.id === msg.id ? msg : m)) : [...list, msg];
  outbox.set(convId, next);
}

function outboxRemove(convId: string, msgId: string) {
  const list = outbox.get(convId);
  if (!list) return;
  const next = list.filter((m) => m.id !== msgId);
  if (next.length) outbox.set(convId, next);
  else outbox.delete(convId);
}

function outboxGet(convId: string): ChatMessage[] {
  return outbox.get(convId) ?? [];
}

// Merge server messages with any still-undelivered local ones for this thread,
// so returning to a conversation keeps pending/failed bubbles the user can retry.
function mergeOutbox(convId: string, server: Message[]): ChatMessage[] {
  const pending = outboxGet(convId).filter(
    (o) => !server.some((s) => s.id === o.id),
  );
  return [...server, ...pending];
}

// Pull a human-readable reason out of an axios error so the failed bubble can
// say *why* (e.g. "File must be an image or PDF", "File too large").
function reasonFromError(e: any): string {
  const msg = e?.response?.data?.message;
  if (Array.isArray(msg)) return msg.join(", ");
  if (typeof msg === "string") return msg;
  if (e?.response?.status === 413) return "File too large";
  if (e?.message === "Network Error") return "No connection";
  return "Couldn't send. Tap to retry.";
}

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

function formatTime(iso: string) {
  try {
    const d = new Date(iso);
    let h = d.getHours();
    const m = d.getMinutes();
    const ap = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return `${h}:${m.toString().padStart(2, "0")} ${ap}`;
  } catch {
    return "";
  }
}

function dayLabel(iso: string) {
  try {
    const d = new Date(iso);
    const start = (x: Date) =>
      new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((start(new Date()) - start(d)) / 86400000);
    if (diff <= 0) return "Today";
    if (diff === 1) return "Yesterday";
    if (diff < 7)
      return d.toLocaleDateString(undefined, { weekday: "long" });
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

const isImageUrl = (u: string) =>
  /\.(jpe?g|png|webp|gif|avif|heic|bmp)(\?|$)/i.test(u);

const fileNameFromUrl = (u: string) => {
  try {
    return decodeURIComponent(u.split("?")[0].split("/").pop() ?? "file");
  } catch {
    return "file";
  }
};

// Two messages collapse into the same visual group when they're from the same
// sender, on the same day, and close together in time.
function sameGroup(a: ChatMessage, b: ChatMessage) {
  return (
    a.isYou === b.isYou &&
    a.senderUserId === b.senderUserId &&
    dayLabel(a.createdAt) === dayLabel(b.createdAt) &&
    Math.abs(new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) <
      GROUP_WINDOW_MS
  );
}

export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const myId = user?.id;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conv, setConv] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  // Presence of the other participant(s), keyed by userId.
  const [presence, setPresence] = useState<Record<string, boolean>>({});
  const [otherTyping, setOtherTyping] = useState(false);
  // Full-screen image viewer over every image in the thread.
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const scrollRef = useRef<ScrollView | null>(null);
  // Guards against launching a second image/document picker while one is still
  // open — expo-document-picker throws "Different document picking in progress"
  // (and the image picker misbehaves) if called concurrently.
  const pickingRef = useRef(false);
  // Throttle for typing pings + idle timer that sends the stop signal.
  const lastTypingSentRef = useRef(0);
  const typingIdleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const typingClearTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [msgs, convos] = await Promise.all([
        messagesService.getMessages(id),
        messagesService.listConversations(),
      ]);
      // Keep any pending/failed local messages so they survive re-entering the
      // thread and can still be retried.
      setMessages(mergeOutbox(id, msgs));
      setConv(convos.items.find((c) => c.id === id) ?? null);
    } catch {
      /* leave empty */
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Mark the thread read once it's open.
  useEffect(() => {
    if (id) messagesService.markRead(id).catch(() => {});
  }, [id]);

  // Realtime: join the room; live-append messages; track presence, typing and
  // read receipts so the screen behaves like a modern messenger.
  useEffect(() => {
    if (!id) return;
    const socket = getChatSocket();
    const join = () => socket.emit("join_conversation", { conversationId: id });
    if (socket.connected) join();
    socket.on("connect", join);

    const onNew = (msg: Message & { conversationId: string }) => {
      if (msg.conversationId !== id) return;
      setMessages((arr) => {
        if (arr.some((m) => m.id === msg.id)) return arr;
        // Drop a matching optimistic bubble so our own message isn't doubled.
        const cleaned = msg.isYou
          ? arr.filter((m) => !(m.pending && m.text === msg.text))
          : arr;
        return [...cleaned, msg];
      });
      // We're looking at the thread — mark their message read immediately so
      // their ✓ flips to ✓✓ and our inbox badge stays at zero.
      if (!msg.isYou) {
        socket.emit("mark_read", { conversationId: id });
        setOtherTyping(false);
      }
    };
    socket.on("new_message", onNew);

    const onPresence = (p: { userId: string; online: boolean }) => {
      setPresence((cur) =>
        cur[p.userId] === p.online ? cur : { ...cur, [p.userId]: p.online },
      );
    };
    socket.on("presence", onPresence);

    const onRead = (p: {
      conversationId: string;
      readerUserId: string;
      readAt: string;
    }) => {
      if (p.conversationId !== id || p.readerUserId === myId) return;
      setMessages((arr) =>
        arr.some((m) => m.isYou && !m.read && !m.pending && !m.failed)
          ? arr.map((m) =>
              m.isYou && !m.pending && !m.failed ? { ...m, read: true } : m,
            )
          : arr,
      );
    };
    socket.on("messages_read", onRead);

    const onTyping = (p: {
      conversationId: string;
      userId: string;
      isTyping: boolean;
    }) => {
      if (p.conversationId !== id || p.userId === myId) return;
      setOtherTyping(p.isTyping);
      // Safety: never let a lost "stopped typing" strand the indicator.
      if (typingClearTimer.current) clearTimeout(typingClearTimer.current);
      if (p.isTyping) {
        typingClearTimer.current = setTimeout(() => setOtherTyping(false), 5000);
      }
    };
    socket.on("user_typing", onTyping);

    return () => {
      socket.off("new_message", onNew);
      socket.off("presence", onPresence);
      socket.off("messages_read", onRead);
      socket.off("user_typing", onTyping);
      socket.off("connect", join);
      if (typingIdleTimer.current) clearTimeout(typingIdleTimer.current);
      if (typingClearTimer.current) clearTimeout(typingClearTimer.current);
    };
  }, [id, myId]);

  useEffect(() => {
    const t = setTimeout(
      () => scrollRef.current?.scrollToEnd({ animated: true }),
      80,
    );
    return () => clearTimeout(t);
  }, [messages.length, otherTyping]);

  // Tell the other side we're typing (throttled), and auto-send the stop
  // signal after a short idle pause.
  const onDraftChange = (text: string) => {
    setDraft(text);
    if (!id) return;
    const socket = getChatSocket();
    const now = Date.now();
    if (text.length > 0 && now - lastTypingSentRef.current > 1500) {
      lastTypingSentRef.current = now;
      socket.emit("typing", { conversationId: id, isTyping: true });
    }
    if (typingIdleTimer.current) clearTimeout(typingIdleTimer.current);
    typingIdleTimer.current = setTimeout(() => {
      socket.emit("typing", { conversationId: id, isTyping: false });
      lastTypingSentRef.current = 0;
    }, 2200);
  };

  const addAttachments = (items: PendingAttachment[]) =>
    setAttachments((cur) => [...cur, ...items].slice(0, MAX_ATT));

  const pickImages = async () => {
    if (pickingRef.current) return;
    pickingRef.current = true;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("Photos", "Allow photo access in Settings to attach images.");
        return;
      }
      const remaining = MAX_ATT - attachments.length;
      const r = await ImagePicker.launchImageLibraryAsync({
      ...compatibleImageAssets,
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: remaining,
        quality: 0.85,
      });
      if (r.canceled) return;
      addAttachments(
        r.assets.map((a) => ({
          localUri: a.uri,
          name: a.fileName ?? `photo-${Date.now()}.jpg`,
          mimeType: a.mimeType ?? "image/jpeg",
          kind: "image" as const,
        })),
      );
    } finally {
      pickingRef.current = false;
    }
  };

  const pickDocs = async () => {
    if (pickingRef.current) return;
    pickingRef.current = true;
    try {
      const r = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "image/*"],
        copyToCacheDirectory: true,
        multiple: true,
      });
      if (r.canceled) return;
      addAttachments(
        r.assets.map((a) => ({
          localUri: a.uri,
          name: a.name,
          mimeType: a.mimeType ?? "application/octet-stream",
          kind: a.mimeType?.startsWith("image/") ? "image" : "file",
        })),
      );
    } catch (e: any) {
      // Swallow the concurrent-pick race; surface anything else.
      if (!String(e?.message ?? "").includes("Different document picking")) {
        Alert.alert("Couldn't open files", "Please try again.");
      }
    } finally {
      pickingRef.current = false;
    }
  };

  const onAttach = () => {
    if (attachments.length >= MAX_ATT) {
      Alert.alert("Limit reached", `You can attach up to ${MAX_ATT} files.`);
      return;
    }
    Alert.alert("Add attachment", undefined, [
      { text: "Photo", onPress: pickImages },
      { text: "Document", onPress: pickDocs },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  // Upload any attachments, then send. Replaces the optimistic bubble (tempId)
  // with the server message, or marks it failed so the user can retry.
  const deliver = async (
    tempId: string,
    text: string,
    atts: PendingAttachment[],
  ) => {
    if (!id) return;
    try {
      const urls: string[] = [];
      for (const a of atts) {
        const { url } = await messagesService.uploadAttachment(a.localUri, {
          name: a.name,
          type: a.mimeType,
        });
        urls.push(url);
      }
      const msg = await messagesService.sendMessage(id, text, urls);
      outboxRemove(id, tempId); // delivered — stop tracking it
      setMessages((arr) => {
        const withoutTemp = arr.filter((m) => m.id !== tempId);
        return withoutTemp.some((m) => m.id === msg.id)
          ? withoutTemp
          : [...withoutTemp, msg];
      });
    } catch (e) {
      const errorReason = reasonFromError(e);
      // Persist the failure so it survives leaving the thread (module-level),
      // and reflect it in the UI if we're still mounted.
      const existing = outboxGet(id).find((m) => m.id === tempId);
      if (existing) {
        outboxUpsert(id, {
          ...existing,
          pending: false,
          failed: true,
          errorReason,
        });
      }
      setMessages((arr) =>
        arr.map((m) =>
          m.id === tempId
            ? { ...m, pending: false, failed: true, errorReason }
            : m,
        ),
      );
    }
  };

  const send = () => {
    const text = draft.trim();
    if ((!text && attachments.length === 0) || !id) return;
    // Sending implies we've stopped typing.
    getChatSocket().emit("typing", { conversationId: id, isTyping: false });
    if (typingIdleTimer.current) clearTimeout(typingIdleTimer.current);
    lastTypingSentRef.current = 0;

    const atts = attachments;
    const tempId = `temp-${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    const optimistic: ChatMessage = {
      id: tempId,
      conversationId: id,
      senderUserId: "me",
      senderName: "You",
      senderAvatar: null,
      isYou: true,
      text,
      attachmentUrls: [],
      createdAt: new Date().toISOString(),
      pending: true,
      localAttachments: atts,
    };
    // Track it in the outbox up front so a failure survives navigating away
    // mid-send (the screen can unmount before deliver settles).
    outboxUpsert(id, optimistic);
    setMessages((arr) => [...arr, optimistic]);
    setDraft("");
    setAttachments([]);
    void deliver(tempId, text, atts);
  };

  const retry = (m: ChatMessage) => {
    if (!id) return;
    outboxUpsert(id, { ...m, failed: false, pending: true, errorReason: undefined });
    setMessages((arr) =>
      arr.map((x) =>
        x.id === m.id
          ? { ...x, failed: false, pending: true, errorReason: undefined }
          : x,
      ),
    );
    void deliver(m.id, m.text, m.localAttachments ?? []);
  };

  // Every image in the thread, in order — powers the full-screen viewer so
  // users can swipe through a conversation's photos like a gallery.
  const galleryUrls = useMemo(
    () =>
      messages.flatMap((m) =>
        attachmentsOf(m)
          .filter((a) => a.isImage)
          .map((a) => a.uri),
      ),
    [messages],
  );
  const openImage = (uri: string) => {
    const idx = galleryUrls.indexOf(uri);
    if (idx >= 0) setViewerIndex(idx);
  };

  const title = conv?.name ?? "Conversation";

  // Report/block this conversation's other participant — the required
  // App Store guideline 1.2 controls, surfaced from the thread itself.
  const openMenu = () => {
    if (!conv?.otherUserId) return;
    const otherId = conv.otherUserId;
    const name = conv.name || "this user";
    Alert.alert(title, undefined, [
      {
        text: `Report ${name}`,
        onPress: () => reportContent("USER", otherId, name),
      },
      {
        text: `Block ${name}`,
        style: "destructive",
        onPress: () =>
          blockUser(otherId, name, () => router.back()),
      },
      { text: "Cancel", style: "cancel" },
    ]);
  };

  const canSend = draft.trim().length > 0 || attachments.length > 0;
  const otherOnline = conv?.otherUserId
    ? presence[conv.otherUserId]
    : undefined;
  const subtitle = otherTyping
    ? "typing…"
    : otherOnline === true
      ? "Online"
      : otherOnline === false
        ? "Offline"
        : conv?.role
          ? conv.role.charAt(0) + conv.role.slice(1).toLowerCase()
          : "";

  // Reserve room below the composer for the system nav bar. The app runs
  // edge-to-edge on Android, so without this the 3-button nav (≈48dp) sits on
  // top of the input and send button. `insets.bottom` carries the real height
  // once measured; on Android it can read 0 before that resolves, so fall back
  // to the tallest common nav bar rather than let the buttons tuck under.
  // While the keyboard is up the nav-bar area is covered by the keyboard
  // itself, so the pad collapses — otherwise there'd be a dead gap between
  // the composer and the keyboard.
  const insets = useSafeAreaInsets();
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => {
    const showEvt = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const s = Keyboard.addListener(showEvt, () => setKeyboardOpen(true));
    const h = Keyboard.addListener(hideEvt, () => setKeyboardOpen(false));
    return () => {
      s.remove();
      h.remove();
    };
  }, []);
  const composerBottomPad = keyboardOpen
    ? 10
    : (insets.bottom > 0
        ? insets.bottom
        : Platform.OS === "android"
          ? 48
          : 0) + 10;

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: STAGE }} edges={["top"]}>
      <StageStatusBar />
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: "#ffffff" }}>
        {/* Header */}
        <View
          className="flex-row items-center gap-2 px-4 pt-2 pb-4"
          style={{
            backgroundColor: STAGE,
            borderBottomLeftRadius: 26,
            borderBottomRightRadius: 26,
          }}
        >
          <PressableScale
            onPress={() => router.back()}
            activeScale={0.85}
            hitSlop={6}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              backgroundColor: STAGE_SOFT,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="chevron-back" size={18} color="#ffffff" />
          </PressableScale>
          <View>
            {conv?.avatar ? (
              <Image
                source={{ uri: conv.avatar }}
                style={{ width: 40, height: 40, borderRadius: 20 }}
                contentFit="cover"
              />
            ) : (
              <PLAvatar initials={initialsOf(title)} size={40} tone="primary" />
            )}
            {/* Presence dot pinned to the avatar */}
            {otherOnline !== undefined && (
              <View
                style={{
                  position: "absolute",
                  bottom: -1,
                  right: -1,
                  width: 13,
                  height: 13,
                  borderRadius: 7,
                  backgroundColor: otherOnline ? ONLINE : "#b9b3a8",
                  borderWidth: 2.5,
                  borderColor: STAGE,
                }}
              />
            )}
          </View>
          <View className="flex-1">
            <View className="flex-row items-center gap-1">
              <Text
                className="text-row font-sans-bold text-white"
                numberOfLines={1}
              >
                {title}
              </Text>
              {conv?.role === "AGENT" || conv?.role === "VENDOR" ? (
                <Ionicons name="shield-checkmark" size={13} color={LIME} />
              ) : null}
            </View>
            {subtitle ? (
              <Text
                className="text-note font-sans-semibold mt-1"
                style={{
                  color: otherTyping
                    ? LIME
                    : otherOnline
                      ? LIME
                      : STAGE_TEXT_2,
                }}
              >
                {subtitle}
              </Text>
            ) : null}
          </View>
          {conv?.otherUserId ? (
            <PressableScale
              onPress={openMenu}
              activeScale={0.85}
              hitSlop={8}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: STAGE_SOFT,
                alignItems: "center",
                justifyContent: "center",
              }}
              accessibilityRole="button"
              accessibilityLabel="Report or block"
            >
              <Ionicons name="ellipsis-horizontal" size={18} color="#ffffff" />
            </PressableScale>
          ) : null}
        </View>

        {/* Pinned listing */}
        {conv?.listingId ? (
          <View className="px-4 pt-2">
            <Pressable
              onPress={() => router.push(`/property/${conv.listingId}` as Href)}
              className="flex-row items-center gap-2 p-2 bg-primary-soft rounded-2xl active:opacity-90"
            >
              {conv.listing ? (
                <Image
                  source={conv.listing.coverImage}
                  style={{ width: 48, height: 48, borderRadius: 12 }}
                  contentFit="cover"
                  transition={180}
                />
              ) : (
                <View className="w-10 h-10 rounded-xl bg-white items-center justify-center">
                  <Ionicons name="home" size={16} color={PRIMARY} />
                </View>
              )}
              <View className="flex-1">
                <Text
                  className="text-body font-sans-semibold"
                  style={{ color: PRIMARY_INK }}
                  numberOfLines={1}
                >
                  {conv.listing?.title ?? "View the property in this chat"}
                </Text>
                {conv.listing ? (
                  <Text className="mt-1 text-note text-ink-2">See the home</Text>
                ) : null}
              </View>
              <Ionicons name="chevron-forward" size={14} color={PRIMARY_INK} />
            </Pressable>
          </View>
        ) : null}

        {/* Messages */}
        {loading ? (
          <View className="flex-1 items-center justify-center">
            <BouncyLoader color={PRIMARY} />
          </View>
        ) : (
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={{ padding: 16, paddingBottom: 8 }}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() =>
              scrollRef.current?.scrollToEnd({ animated: false })
            }
            keyboardShouldPersistTaps="handled"
          >
            {messages.length === 0 ? (
              <Appear delay={60} from="fade">
                <View className="items-center mt-16 px-8">
                  <View
                    className="w-16 h-16 rounded-full items-center justify-center mb-4"
                    style={{ backgroundColor: "#e3efe7" }}
                  >
                    <Ionicons name="chatbubbles" size={26} color={PRIMARY} />
                  </View>
                  <Text className="text-center text-section font-serif text-ink">
                    Say hello
                  </Text>
                  <Text className="text-center text-note text-ink-3 mt-2">
                    This is the start of your conversation
                    {conv?.name ? ` with ${conv.name}` : ""}.
                  </Text>
                </View>
              </Appear>
            ) : (
              messages.map((m, i) => {
                const prev = messages[i - 1];
                const next = messages[i + 1];
                const showDay =
                  !prev || dayLabel(prev.createdAt) !== dayLabel(m.createdAt);
                const groupedWithPrev = !!prev && !showDay && sameGroup(prev, m);
                const groupedWithNext =
                  !!next &&
                  dayLabel(next.createdAt) === dayLabel(m.createdAt) &&
                  sameGroup(m, next);
                return (
                  <View key={m.id}>
                    {showDay ? <DaySeparator iso={m.createdAt} /> : null}
                    <Appear from="up" duration={320}>
                      <Bubble
                        message={m}
                        isLastInGroup={!groupedWithNext}
                        groupedWithPrev={groupedWithPrev}
                        avatarUri={conv?.avatar}
                        avatarInitials={initialsOf(conv?.name)}
                        onRetry={() => retry(m)}
                        onImagePress={openImage}
                      />
                    </Appear>
                  </View>
                );
              })
            )}
            {/* Typing indicator bubble */}
            {otherTyping && (
              <Appear from="up" duration={220}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-end",
                    gap: 8,
                    marginTop: 8,
                  }}
                >
                  {conv?.avatar ? (
                    <Image
                      source={{ uri: conv.avatar }}
                      style={{ width: 24, height: 24, borderRadius: 12 }}
                      contentFit="cover"
                    />
                  ) : (
                    <PLAvatar
                      initials={initialsOf(conv?.name)}
                      size={24}
                      tone="primary"
                    />
                  )}
                  <View
                    style={{
                      backgroundColor: "#ffffff",
                      borderWidth: 0.5,
                      borderColor: LINE,
                      borderRadius: 18,
                      borderBottomLeftRadius: 6,
                      paddingHorizontal: 16,
                      paddingVertical: 8,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: "Inter_700Bold",
                        fontSize: 14,
                        letterSpacing: 2,
                        color: INK_3,
                      }}
                    >
                      •••
                    </Text>
                  </View>
                </View>
              </Appear>
            )}
          </ScrollView>
        )}

        {/* Staged attachments */}
        {attachments.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="bg-cream"
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingTop: 8,
              gap: 8,
            }}
            style={{ borderTopWidth: 0.5, borderTopColor: LINE }}
          >
            {attachments.map((a, i) => (
              <View key={`${a.localUri}-${i}`} style={{ position: "relative" }}>
                {a.kind === "image" ? (
                  <Image
                    source={{ uri: a.localUri }}
                    style={{ width: 56, height: 56, borderRadius: 12 }}
                    contentFit="cover"
                  />
                ) : (
                  <View
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: 12,
                      backgroundColor: CREAM_2,
                      alignItems: "center",
                      justifyContent: "center",
                      paddingHorizontal: 4,
                    }}
                  >
                    <Ionicons name="document-text" size={20} color={INK_2} />
                    <Text
                      numberOfLines={1}
                      style={{ fontSize: 10, color: INK_3, marginTop: 2 }}
                    >
                      {a.name}
                    </Text>
                  </View>
                )}
                <Pressable
                  onPress={() =>
                    setAttachments((cur) => cur.filter((_, j) => j !== i))
                  }
                  hitSlop={6}
                  style={{
                    position: "absolute",
                    top: -6,
                    right: -6,
                    width: 20,
                    height: 20,
                    borderRadius: 10,
                    backgroundColor: "#0b1d13",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name="close" size={12} color="#fff" />
                </Pressable>
              </View>
            ))}
            {/* Add-more tile — makes the up-to-3 limit discoverable */}
            {attachments.length < MAX_ATT && (
              <Pressable
                onPress={onAttach}
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 12,
                  borderWidth: 1.5,
                  borderStyle: "dashed",
                  borderColor: "#cfd5ca",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="add" size={18} color={INK_2} />
                <Text style={{ fontSize: 10, color: INK_3, marginTop: 1 }}>
                  {attachments.length}/{MAX_ATT}
                </Text>
              </Pressable>
            )}
          </ScrollView>
        )}

        {/* Composer */}
        <View
          className="px-4 pt-2 flex-row items-end gap-2 bg-cream"
          style={{
            borderTopWidth: 0.5,
            borderTopColor: LINE,
            paddingBottom: composerBottomPad,
          }}
        >
          <PressableScale
            onPress={onAttach}
            activeScale={0.88}
            hitSlop={6}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: CREAM_2,
            }}
          >
            <Ionicons name="add" size={20} color={INK_2} />
          </PressableScale>
          <View
            className="flex-1 rounded-3xl px-4 py-2"
            style={{
              maxHeight: 120,
              backgroundColor: "#f1f4ee",
            }}
          >
            <TextInput
              value={draft}
              onChangeText={onDraftChange}
              placeholder={`Message ${conv?.name ?? ""}…`}
              placeholderTextColor={INK_3}
              className="text-field text-ink"
              style={{
                fontFamily: "Inter_500Medium",
                paddingVertical: 0,
                minHeight: 22,
              }}
              multiline
            />
          </View>
          <PressableScale
            onPress={send}
            disabled={!canSend}
            activeScale={0.86}
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: canSend ? PRIMARY : CREAM_2,
              shadowColor: PRIMARY,
              shadowOpacity: canSend ? 0.3 : 0,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 3 },
              elevation: canSend ? 3 : 0,
            }}
          >
            <Ionicons
              name="arrow-up"
              size={19}
              color={canSend ? "#ffffff" : INK_3}
            />
          </PressableScale>
        </View>
      </KeyboardAvoidingView>

      {/* Full-screen image viewer — swipe through every photo in the thread */}
      <PhotoViewer
        visible={viewerIndex !== null}
        images={galleryUrls}
        initialIndex={Math.max(0, viewerIndex ?? 0)}
        onClose={() => setViewerIndex(null)}
      />
    </SafeAreaView>
  );
}

function DaySeparator({ iso }: { iso: string }) {
  return (
    <View style={{ alignItems: "center", marginVertical: 8 }}>
      <View
        style={{
          paddingHorizontal: 16,
          paddingVertical: 4,
          borderRadius: 999,
          backgroundColor: CREAM_2,
        }}
      >
        <Text
          style={{
            fontFamily: "Inter_600SemiBold",
            fontSize: 12,
            color: INK_3,
            letterSpacing: 0.2,
          }}
        >
          {dayLabel(iso)}
        </Text>
      </View>
    </View>
  );
}

type RenderAttachment = { uri: string; isImage: boolean; name: string; remote: boolean };

function attachmentsOf(m: ChatMessage): RenderAttachment[] {
  if (m.localAttachments?.length) {
    return m.localAttachments.map((a) => ({
      uri: a.localUri,
      isImage: a.kind === "image",
      name: a.name,
      remote: false,
    }));
  }
  return (m.attachmentUrls ?? []).map((u) => ({
    uri: u,
    isImage: isImageUrl(u),
    name: fileNameFromUrl(u),
    remote: true,
  }));
}

/** Sent/read ticks on your own delivered messages: ✓ sent, ✓✓ read. */
function Ticks({ read }: { read?: boolean }) {
  return (
    <Ionicons
      name={read ? "checkmark-done" : "checkmark"}
      size={13}
      color={read ? READ_TICK : "rgba(255,255,255,0.75)"}
    />
  );
}

function Bubble({
  message,
  isLastInGroup,
  groupedWithPrev,
  avatarUri,
  avatarInitials,
  onRetry,
  onImagePress,
}: {
  message: ChatMessage;
  isLastInGroup: boolean;
  groupedWithPrev: boolean;
  avatarUri?: string | null;
  avatarInitials: string;
  onRetry: () => void;
  onImagePress: (uri: string) => void;
}) {
  const isMe = message.isYou;
  const atts = attachmentsOf(message);
  const bubbleBg = isMe ? PRIMARY : "#ffffff";
  const textColor = isMe ? "#ffffff" : INK;
  const subColor = isMe ? "rgba(255,255,255,0.75)" : INK_3;

  const openAttachment = (a: RenderAttachment) => {
    if (a.isImage) {
      onImagePress(a.uri);
    } else if (a.remote) {
      Linking.openURL(a.uri).catch(() => {});
    }
  };

  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: isMe ? "flex-end" : "flex-start",
        alignItems: "flex-end",
        gap: 8,
        marginTop: groupedWithPrev ? 2 : 8,
      }}
    >
      {/* Other party's avatar — once per group, aligned to the last bubble */}
      {!isMe &&
        (isLastInGroup ? (
          avatarUri ? (
            <Image
              source={{ uri: avatarUri }}
              style={{ width: 24, height: 24, borderRadius: 12 }}
              contentFit="cover"
            />
          ) : (
            <PLAvatar initials={avatarInitials} size={24} tone="primary" />
          )
        ) : (
          <View style={{ width: 24 }} />
        ))}
      <View
        style={{
          maxWidth: "78%",
          paddingHorizontal: atts.length && !message.text ? 8 : 16,
          paddingVertical: atts.length && !message.text ? 8 : 8,
          borderRadius: 18,
          borderBottomRightRadius: isMe && isLastInGroup ? 5 : 18,
          borderBottomLeftRadius: !isMe && isLastInGroup ? 5 : 18,
          backgroundColor: bubbleBg,
          borderWidth: isMe ? 0 : 0.5,
          borderColor: LINE,
          gap: atts.length ? 8 : 0,
          shadowColor: isMe ? PRIMARY : "#1a2120",
          shadowOpacity: isMe ? 0.16 : 0.04,
          shadowRadius: 5,
          shadowOffset: { width: 0, height: 2 },
          elevation: 1,
        }}
      >
        {/* Attachments */}
        {atts.map((a, i) =>
          a.isImage ? (
            <Pressable key={i} onPress={() => openAttachment(a)}>
              <Image
                source={{ uri: a.uri }}
                style={{ width: 208, height: 160, borderRadius: 12 }}
                contentFit="cover"
              />
            </Pressable>
          ) : (
            <Pressable
              key={i}
              onPress={() => openAttachment(a)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                paddingVertical: 8,
                paddingHorizontal: 8,
                borderRadius: 12,
                backgroundColor: isMe ? "rgba(255,255,255,0.15)" : CREAM_2,
                minWidth: 160,
              }}
            >
              <Ionicons
                name="document-text"
                size={20}
                color={isMe ? "#fff" : PRIMARY}
              />
              <Text
                numberOfLines={1}
                style={{
                  flex: 1,
                  fontFamily: "Inter_600SemiBold",
                  fontSize: 12,
                  color: textColor,
                }}
              >
                {a.name}
              </Text>
            </Pressable>
          ),
        )}

        {/* Text */}
        {message.text ? (
          <Text
            style={{
              fontFamily: "Inter_500Medium",
              fontSize: 14,
              lineHeight: 20,
              color: textColor,
              paddingHorizontal: atts.length && !message.text ? 8 : 0,
            }}
          >
            {message.text}
          </Text>
        ) : null}

        {/* Meta: time + ticks / sending / failed — only on the last of a group */}
        {message.failed ? (
          <Pressable
            onPress={onRetry}
            style={{ alignItems: "flex-end", gap: 1, marginTop: 4 }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Ionicons name="alert-circle" size={12} color="#ffd3d0" />
              <Text
                style={{
                  fontFamily: "Inter_600SemiBold",
                  fontSize: 10,
                  color: isMe ? "#ffd3d0" : "#d9534f",
                }}
              >
                Failed · Tap to retry
              </Text>
            </View>
            {message.errorReason ? (
              <Text
                style={{
                  fontFamily: "Inter_500Medium",
                  fontSize: 10,
                  color: isMe ? "#ffd3d0" : "#d9534f",
                  opacity: 0.9,
                  maxWidth: 220,
                  textAlign: "right",
                }}
              >
                {message.errorReason}
              </Text>
            ) : null}
          </Pressable>
        ) : message.pending ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              alignSelf: "flex-end",
              gap: 4,
              marginTop: 4,
            }}
          >
            <Ionicons name="time-outline" size={11} color={subColor} />
          </View>
        ) : isLastInGroup ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              alignSelf: "flex-end",
              gap: 4,
              marginTop: 4,
            }}
          >
            <Text
              style={{ fontFamily: "Inter_500Medium", fontSize: 10, color: subColor }}
            >
              {formatTime(message.createdAt)}
            </Text>
            {isMe ? <Ticks read={message.read} /> : null}
          </View>
        ) : isMe ? (
          // Grouped middles still show ticks (tiny), so read state is never hidden
          <View style={{ alignSelf: "flex-end", marginTop: 2 }}>
            <Ticks read={message.read} />
          </View>
        ) : null}
      </View>
    </View>
  );
}
