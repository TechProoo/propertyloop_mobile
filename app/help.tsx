import { ARTISAN_CORNER } from "@/config/features";
import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { Alert } from "@/lib/dialog";
import { Stack, router, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { HELP_CONTACT, HELP_FAQ } from "@/mocks/buyer-extra";
import messagesService from "@/api/services/messages";
import { Stage, StageScroll } from "@/components/stage/Stage";

const PRIMARY = "#1f6f43";
const PRIMARY_INK = "#134a2d";
const INK_2 = "#4d524f";
const INK_3 = "#7f857f";

const TOPICS: {
  id: string;
  icon: keyof typeof import("@expo/vector-icons").Ionicons.glyphMap;
  label: string;
  href: string;
}[] = [
  // Service escrow comes back with Artisan Corner (config/features.ts); the
  // marketplace takes its tile so the grid stays even.
  ARTISAN_CORNER
    ? {
        id: "escrow",
        icon: "lock-closed-outline",
        label: "Escrow",
        href: "/escrow-info",
      }
    : {
        id: "marketplace",
        icon: "storefront-outline",
        label: "Marketplace",
        href: "/marketplace",
      },
  {
    id: "logbook",
    icon: "document-text-outline",
    label: "Logbook",
    href: "/logbook-info",
  },
  {
    id: "offers",
    icon: "swap-horizontal-outline",
    label: "Offers",
    href: "/offers",
  },
  {
    id: "facility",
    icon: "business-outline",
    label: "Facilities",
    href: "/facility-management",
  },
];

export default function HelpScreen() {
  const [openId, setOpenId] = useState<string | null>(HELP_FAQ[0].q);
  const [openingSupport, setOpeningSupport] = useState(false);

  // Open (or resume) the user's PropertyLoop support chat, then jump into it.
  const openSupport = async () => {
    if (openingSupport) return;
    setOpeningSupport(true);
    try {
      const { conversationId } = await messagesService.startSupport();
      router.push({
        pathname: "/conversation/[id]",
        params: { id: conversationId },
      } as Href);
    } catch (e: any) {
      Alert.alert(
        "Couldn't start chat",
        e?.response?.data?.message ?? "Please try again in a moment.",
      );
    } finally {
      setOpeningSupport(false);
    }
  };

  return (
    <Stage
      title="Help centre"
      big="How can we *help*?"
      body="Search articles, browse a topic, or reach our team directly."
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StageScroll
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Search */}
        <View
          className="mt-4 bg-tile rounded-full px-4 py-3 flex-row items-center gap-2.5"
        >
          <Ionicons name="search" size={16} color={INK_2} />
          <Text className="flex-1 text-[13.5px] text-ink-3 font-sans-medium">
            Search help articles…
          </Text>
        </View>

        {/* Topic tiles */}
        <Text className="text-[15px] font-sans-bold text-ink mt-6 mb-2">
          Browse by topic
        </Text>
        <View className="flex-row flex-wrap justify-between" style={{ rowGap: 10 }}>
          {TOPICS.map((t) => (
            <Pressable
              key={t.id}
              onPress={() => router.push(t.href as Href)}
              className="bg-tile flex-row items-center justify-center gap-2.5 rounded-2xl active:opacity-90"
              style={{
                width: "48.5%",
                paddingVertical: 15,
              }}
            >
              <Ionicons name={t.icon} size={20} color={PRIMARY} />
              <Text className="text-[13px] font-sans-bold text-ink">
                {t.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* FAQ */}
        <Text className="text-[15px] font-sans-bold text-ink mt-6 mb-2">
          Frequently asked
        </Text>
        <View
          className="bg-tile rounded-2xl overflow-hidden"
        >
          {HELP_FAQ.map((f, i) => {
            const open = openId === f.q;
            return (
              <View
                key={f.q}
                style={{
                  borderBottomWidth: i === HELP_FAQ.length - 1 ? 0 : 0.5,
                  borderBottomColor: "#e3e7df",
                }}
              >
                <Pressable
                  onPress={() => setOpenId(open ? null : f.q)}
                  className="flex-row items-center gap-2 px-4 py-3.5 active:opacity-90"
                >
                  <Text className="flex-1 text-[13.5px] font-sans-bold text-ink">
                    {f.q}
                  </Text>
                  <Ionicons
                    name={open ? "chevron-up" : "chevron-down"}
                    size={14}
                    color={INK_2}
                  />
                </Pressable>
                {open && (
                  <Text className="text-[12.5px] text-ink-2 px-4 pb-4 leading-5">
                    {f.a}
                  </Text>
                )}
              </View>
            );
          })}
        </View>

        {/* Contact strip */}
        <Text className="text-[15px] font-sans-bold text-ink mt-6 mb-2">
          Still need help?
        </Text>
        <View className="gap-2">
          <ContactRow
            icon="call-outline"
            title="Call us"
            detail={`${HELP_CONTACT.phoneLabel} · ${HELP_CONTACT.hours}`}
            onPress={() => Linking.openURL(`tel:${HELP_CONTACT.phoneTel}`)}
          />
          <ContactRow
            icon="mail-outline"
            title="Email"
            detail={HELP_CONTACT.email}
            onPress={() =>
              Linking.openURL(`mailto:${HELP_CONTACT.emailTarget}`)
            }
          />
          <ContactRow
            icon="chatbubble-ellipses-outline"
            title="Message us in-app"
            detail={
              openingSupport
                ? "Opening chat…"
                : "Chat with PropertyLoop · avg. reply in 12 min"
            }
            onPress={openSupport}
          />
        </View>
      </StageScroll>
    </Stage>
  );
}

function ContactRow({
  icon,
  title,
  detail,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  detail: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className="bg-tile rounded-2xl px-3.5 py-3 flex-row items-center gap-3 active:opacity-90"
    >
      <View
        className="w-10 h-10 rounded-xl items-center justify-center"
        style={{ backgroundColor: "#e3efe7" }}
      >
        <Ionicons name={icon} size={18} color={PRIMARY_INK} />
      </View>
      <View className="flex-1">
        <Text className="text-[13.5px] font-sans-bold text-ink">{title}</Text>
        <Text className="text-[11.5px] text-ink-3 mt-0.5">{detail}</Text>
      </View>
      <Ionicons name="chevron-forward" size={14} color={INK_3} />
    </Pressable>
  );
}
