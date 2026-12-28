// The top of Home: a stack of homes to swipe. Right saves, left passes. It
// fills the screen down to the tab bar; the rest of Home scrolls up from below.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { runOnUI, useSharedValue } from "react-native-reanimated";
import { useListings } from "@/api/hooks/useListings";
import notificationsService from "@/api/services/notifications";
import type { Listing, ListingType } from "@/api/types";
import { PressableScale } from "@/components/anim";
import { NotificationBell } from "@/components/brand/NotificationBell";
import { PLAvatar } from "@/components/brand/PLAvatar";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { LocationSheet } from "@/components/LocationSheet";
import { SideScrollView, useTabSpace } from "@/components/tabs/chrome";
import { useAuth } from "@/context/auth";
import { saveHome, unsaveHome, useSavedHomes, useSavedIds } from "@/lib/favourites";
import { tapLight, tapSelection } from "@/lib/haptics";
import { labelForLocation, useSelectedLocation } from "@/lib/location";
import { clearPassed, passHome, unpassHome, usePassed } from "@/lib/passedHomes";
import { HeartBurst } from "./HeartBurst";
import { SwipeArea } from "@/components/tabs/SwipeArea";
import { SwipeCard, type Direction } from "./SwipeCard";
import { LIME, LIME_INK, STAGE, STAGE_LINE, STAGE_SOFT, STAGE_TEXT_2 } from "./theme";
import { AmbientLight, AmbientPhoto } from "@/components/ui/Ambient";

const KINDS: { label: string; type?: ListingType }[] = [
  { label: "All" },
  { label: "Buy", type: "SALE" },
  { label: "Rent", type: "RENT" },
  { label: "Shortlet", type: "SHORTLET" },
];

type Exit = { listing: Listing; to: Direction; auto: boolean };

function firstName(name?: string | null) {
  const n = (name ?? "").trim().split(/\s+/)[0] ?? "";
  return n ? n.charAt(0).toUpperCase() + n.slice(1).toLowerCase() : "there";
}

export function HomeDeck() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const tabSpace = useTabSpace();
  const { requireAuth, isAuthed } = useAuth();
  const location = useSelectedLocation();
  const [kind, setKind] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);

  const type = KINDS[kind].type;
  const query = useMemo(
    () => ({ type, location: location || undefined, sort: "newest" as const, limit: 20 }),
    [location, type],
  );
  const { items, stale, loading, loadingMore, error, hasMore, loadMore, reload } = useListings(query);

  const passed = usePassed();
  const savedIds = useSavedIds();
  const savedHomes = useSavedHomes();
  const [exits, setExits] = useState<Exit[]>([]);
  const [last, setLast] = useState<Exit | null>(null);
  // A card brought back is a new card, so it can fly in again even if the old
  // one is still on its way out.
  const [back, setBack] = useState<{ id: string; from: Direction } | null>(null);
  const [returns, setReturns] = useState<Record<string, number>>({});
  const [burst, setBurst] = useState(0);
  const lift = useSharedValue(0);

  const deck = useMemo(() => {
    const seen = new Set([...savedIds, ...savedHomes.map((h) => h.id), ...exits.map((e) => e.listing.id)]);
    // Until the first page is in, `items` is still the previous choice.
    if (stale) return [];
    return items.filter((l) => l.coverImage && !passed.ids.has(l.id) && !seen.has(l.id));
  }, [exits, items, passed.ids, savedHomes, savedIds, stale]);

  // Top up before the stack runs dry, however many of a page were seen before.
  useEffect(() => {
    if (passed.ready && deck.length < 5 && hasMore) loadMore();
  }, [deck.length, hasMore, loadMore, passed.ready]);

  const topId = deck[0]?.id;
  useEffect(() => {
    // After the cards have taken over from the drag (child effects run first).
    runOnUI(() => {
      "worklet";
      lift.value = 0;
    })();
  }, [lift, topId]);

  const bringBack = (id: string, from: Direction) => {
    setExits((all) => all.filter((e) => e.listing.id !== id));
    setReturns((all) => ({ ...all, [id]: (all[id] ?? 0) + 1 }));
    setBack({ id, from });
  };

  const swipe = (listing: Listing, to: Direction, auto: boolean) => {
    if (to === 1) {
      if (!saveHome(listing, isAuthed)) {
        // A guest has filled their on-device shortlist.
        bringBack(listing.id, 1);
        requireAuth("keep saving homes");
        return;
      }
      setBurst((n) => n + 1);
    } else {
      tapLight();
      passHome(listing.id);
    }
    const exit = { listing, to, auto };
    setLast(exit);
    setBack(null);
    setExits((all) => [...all.filter((e) => e.listing.id !== listing.id), exit]);
  };

  const undo = () => {
    if (!last) return;
    const { listing, to } = last;
    if (to === 1) unsaveHome(listing.id);
    else {
      tapLight();
      unpassHome(listing.id);
    }
    bringBack(listing.id, to);
    setLast(null);
  };

  const showKind = (i: number) => {
    setKind(i);
    setLast(null);
    setBack(null);
  };

  const open = useCallback((id: string) => {
    tapLight();
    router.push(`/property/${id}` as Href);
  }, []);

  // Everything but the card has a fixed height; the card takes the rest. Small
  // phones drop the saved row rather than squeeze the photo.
  const total = height - tabSpace + 2;
  const fixed = insets.top + 8 + 48 + 16 + 48 + 24 + 24 + 64 + 16;
  const showSaved = total - fixed - 88 >= 330;
  const cardH = Math.max(total - fixed - (showSaved ? 88 : 0), 250);
  const cardW = Math.min(width - 48, 440);

  const cards = deck.slice(0, 3);
  const top = cards[0];
  const waiting = !top && (loading || (stale && !error) || loadingMore || !passed.ready || (hasMore && !error));

  return (
    <View
      style={{
        paddingTop: insets.top + 8,
        backgroundColor: STAGE,
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
        overflow: "hidden",
      }}
    >
      {/* The home on top lights the room. */}
      {top ? <AmbientPhoto source={top.coverImage} /> : <AmbientLight />}
      <DeckHeader location={labelForLocation(location)} onPickLocation={() => setPickerOpen(true)} />
      <LocationSheet visible={pickerOpen} selected={location} onClose={() => setPickerOpen(false)} />

      {showSaved ? <SavedRow /> : null}

      {/* What to look at. The cards use the swipe, so slide on the strip itself. */}
      <SwipeArea still index={kind} count={KINDS.length} onChange={showKind}>
      <View
        className="mx-4 mt-4 flex-row rounded-full"
        style={{ height: 48, padding: 4, backgroundColor: STAGE_SOFT }}
        accessibilityRole="tablist"
      >
        {KINDS.map((k, i) => {
          const on = i === kind;
          return (
            <Pressable
              key={k.label}
              onPress={() => {
                if (on) return;
                tapSelection();
                showKind(i);
              }}
              className="flex-1 items-center justify-center rounded-full"
              style={{ backgroundColor: on ? LIME : "transparent" }}
              accessibilityRole="tab"
              aria-selected={on}
              accessibilityLabel={`Show ${k.label.toLowerCase()} homes`}
            >
              <Text
                className="text-body font-sans-bold"
                style={{ color: on ? LIME_INK : STAGE_TEXT_2 }}
              >
                {k.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      </SwipeArea>

      {/* The stack */}
      <View style={{ height: cardH, marginTop: 24, alignItems: "center" }}>
        <View style={{ width: cardW, height: cardH }}>
          {top || exits.length ? (
            [...exits.map((e) => e.listing), ...cards].map((listing) => {
              const exit = exits.find((e) => e.listing.id === listing.id) ?? null;
              return (
                <SwipeCard
                  key={`${listing.id}-${returns[listing.id] ?? 0}`}
                  listing={listing}
                  depth={exit ? 0 : cards.indexOf(listing)}
                  leaving={exit}
                  enterFrom={back?.id === listing.id ? back.from : null}
                  width={cardW}
                  height={cardH}
                  lift={lift}
                  onSwipe={(to) => swipe(listing, to, false)}
                  onGone={() =>
                    setExits((all) => all.filter((e) => e.listing.id !== listing.id))
                  }
                  onOpen={() => open(listing.id)}
                />
              );
            })
          ) : null}
          {!top ? (
            waiting ? (
              <View className="flex-1 items-center justify-center">
                <BouncyLoader color={LIME} />
              </View>
            ) : error ? (
              <DeckMessage
                icon="cloud-offline-outline"
                title="Couldn’t load homes"
                body="Check your connection and try again."
                action="Try again"
                onAction={reload}
              />
            ) : passed.ids.size > 0 ? (
              <DeckMessage
                icon="checkmark-done-outline"
                title="You’ve seen them all"
                body="New homes will show up here. You can also give the ones you passed another look."
                action="See passed homes again"
                onAction={() => {
                  tapLight();
                  setLast(null);
                  clearPassed();
                }}
              />
            ) : (
              <DeckMessage
                icon="home-outline"
                title="No new homes here"
                body="Try another area, or switch between Buy, Rent and Shortlet."
                action="Change area"
                onAction={() => setPickerOpen(true)}
              />
            )
          ) : null}
        </View>
      </View>

      {/* Buttons do everything a swipe does */}
      <View className="flex-row items-center justify-center gap-6" style={{ marginTop: 24, height: 64, marginBottom: 16 }}>
        <RoundButton
          icon="close"
          label="Pass on this home"
          size={56}
          disabled={!top}
          onPress={() => top && swipe(top, -1, true)}
        />
        <View>
          <PressableScale
            onPress={() => top && swipe(top, 1, true)}
            disabled={!top}
            style={{
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 999,
              width: 64,
              height: 64,
              backgroundColor: LIME,
              opacity: top ? 1 : 0.35,
              shadowColor: LIME,
              shadowOpacity: 0.45,
              shadowRadius: 16,
              shadowOffset: { width: 0, height: 0 },
              elevation: 8,
            }}
            accessibilityRole="button"
            accessibilityLabel="Save this home"
          >
            <Ionicons name="heart" size={30} color={LIME_INK} />
          </PressableScale>
          <View pointerEvents="none" style={{ position: "absolute", left: 32, top: 20 }}>
            {burst > 0 ? <HeartBurst key={burst} /> : null}
          </View>
        </View>
        <RoundButton
          icon="arrow-undo"
          label="Undo the last swipe"
          size={56}
          disabled={!last}
          onPress={undo}
        />
      </View>
    </View>
  );
}

function RoundButton({
  icon,
  label,
  size,
  disabled,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  size: number;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      style={{
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 999,
        width: size,
        height: size,
        backgroundColor: STAGE_SOFT,
        borderWidth: 1,
        borderColor: STAGE_LINE,
        opacity: disabled ? 0.4 : 1,
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
    >
      <Ionicons name={icon} size={24} color="#ffffff" />
    </PressableScale>
  );
}

function DeckMessage({
  icon,
  title,
  body,
  action,
  onAction,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <View
      className="flex-1 items-center justify-center rounded-[30px] px-8"
      style={{ borderWidth: 1, borderColor: STAGE_LINE, backgroundColor: "rgba(255,255,255,0.04)" }}
    >
      <Ionicons name={icon} size={34} color={LIME} />
      <Text className="mt-4 text-center text-ask font-sans-bold text-white">{title}</Text>
      <Text className="mt-2 text-center text-body" style={{ color: STAGE_TEXT_2 }}>
        {body}
      </Text>
      <Pressable
        onPress={onAction}
        className="mt-6 rounded-full px-4 py-4 active:opacity-80"
        style={{ backgroundColor: LIME }}
        accessibilityRole="button"
      >
        <Text className="text-body font-sans-bold" style={{ color: LIME_INK }}>
          {action}
        </Text>
      </Pressable>
    </View>
  );
}

function DeckHeader({
  location,
  onPickLocation,
}: {
  location: string;
  onPickLocation: () => void;
}) {
  const { user, status } = useAuth();
  const [unread, setUnread] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (status !== "authed") {
        setUnread(0);
        return;
      }
      let on = true;
      notificationsService
        .unreadCount()
        .then((r) => on && setUnread(r.unread))
        .catch(() => {});
      return () => {
        on = false;
      };
    }, [status]),
  );

  return (
    <View className="flex-row items-center gap-4 px-4" style={{ height: 48 }}>
      <Pressable
        onPress={() => {
          tapLight();
          router.push(
            (user?.role === "AGENT"
              ? "/(agent-tabs)/profile"
              : user?.role === "VENDOR"
                ? "/(vendor-tabs)/profile"
                : "/(tabs)/account") as Href,
          );
        }}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Open your profile"
      >
        <PLAvatar
          initials={
            (user?.name ?? "PL")
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => w[0])
              .join("")
              .toUpperCase() || "PL"
          }
          uri={user?.avatarUrl}
          size={44}
          tone="primary"
        />
      </Pressable>
      <Pressable
        onPress={() => {
          tapLight();
          onPickLocation();
        }}
        hitSlop={6}
        className="flex-1 active:opacity-70"
        accessibilityRole="button"
        accessibilityLabel={`Current location, ${location}. Tap to change.`}
      >
        <Text className="text-row font-sans-bold text-white" numberOfLines={1}>
          Hello, {firstName(user?.name)}
        </Text>
        <View className="mt-1 flex-row items-center gap-1">
          <Ionicons name="location-outline" size={13} color={LIME} />
          <Text className="text-body font-sans-medium" style={{ color: STAGE_TEXT_2 }}>
            {location}
          </Text>
          <Ionicons name="chevron-down" size={12} color={STAGE_TEXT_2} />
        </View>
      </Pressable>
      <Pressable
        onPress={() => {
          tapLight();
          router.push("/search-results?focus=1" as Href);
        }}
        className="h-12 w-12 items-center justify-center rounded-full active:opacity-70"
        style={{ backgroundColor: STAGE_SOFT }}
        accessibilityRole="search"
        accessibilityLabel="Search properties by city or area"
      >
        <Ionicons name="search" size={19} color="#ffffff" />
      </Pressable>
      <NotificationBell
        count={unread}
        onPress={() => {
          tapLight();
          router.push("/notifications" as Href);
        }}
        size={44}
        iconColor="#ffffff"
        bgColor={STAGE_SOFT}
        badgeBorderColor={STAGE}
      />
    </View>
  );
}

/** Saved homes as a row of circles, filling up as the deck is swiped. */
function SavedRow() {
  const homes = useSavedHomes();
  return (
    <SideScrollView
      showsHorizontalScrollIndicator={false}
      style={{ height: 72, marginTop: 16, flexGrow: 0 }}
      contentContainerStyle={{ paddingHorizontal: 16, gap: 16, alignItems: "center" }}
    >
      <Pressable
        onPress={() => {
          tapLight();
          router.push("/(tabs)/saved" as Href);
        }}
        className="items-center justify-center rounded-full active:opacity-70"
        style={{ width: 56, height: 56, backgroundColor: STAGE_SOFT }}
        accessibilityRole="button"
        accessibilityLabel={`Your saved homes, ${homes.length}`}
      >
        <Ionicons name="heart" size={19} color={LIME} />
        <Text className="text-note font-sans-semibold text-white">{homes.length}</Text>
      </Pressable>
      {homes.length ? (
        homes.slice(0, 12).map((h) => (
          <Pressable
            key={h.id}
            onPress={() => {
              tapLight();
              router.push(`/property/${h.id}` as Href);
            }}
            className="active:opacity-80"
            style={{ borderRadius: 30, borderWidth: 2, borderColor: LIME, padding: 4 }}
            accessibilityRole="button"
            accessibilityLabel={`Saved: ${h.title}`}
          >
            <Image
              source={h.coverImage}
              style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: "#16321f" }}
              contentFit="cover"
              transition={160}
            />
          </Pressable>
        ))
      ) : (
        <Text className="text-body" style={{ color: STAGE_TEXT_2 }}>
          Swipe right on a home you like{"\n"}and it lands here.
        </Text>
      )}
    </SideScrollView>
  );
}
