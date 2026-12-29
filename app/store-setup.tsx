// Open a store, or change one. Two short steps, with the store card filling in
// at the top as you go.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, {
  FadeInLeft,
  FadeInRight,
  ZoomIn,
  runOnUI,
  scrollTo,
  useAnimatedRef,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import { Stack, router, type Href } from "expo-router";
import marketplaceService, { type Storefront } from "@/api/services/marketplace";
import { Chip, Group, Note, Problem, Shake } from "@/components/form/Controls";
import { HouseLights } from "@/components/form/HouseLights";
import { LiveArea } from "@/components/form/LiveArea";
import { LiveField } from "@/components/form/LiveField";
import { SubmitButton } from "@/components/form/SubmitButton";
import { DoneButtons, PhotoTile, StorePreview, Waiting } from "@/components/seller/parts";
import { Stage, StageScroll, goBack } from "@/components/stage/Stage";
import { StageDone } from "@/components/stage/StageDone";
import { useAuth } from "@/context/auth";
import { useSeller } from "@/hooks/useSeller";
import { tapSelection, tapSuccess } from "@/lib/haptics";
import { errText, pickPhotos, shareStore } from "@/lib/seller";
import { STORE_CATEGORIES } from "@/lib/storeCategories";

// The first is what the website gives a new store.
const COLOURS = ["#2b4e3b", "#1f6f43", "#0b1d13", "#1d3557", "#7a2e2e", "#8a5a2b", "#4a3b6b"];
const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const leave = () => goBack("/(seller-tabs)" as Href);

export default function StoreSetupScreen() {
  const { seller, failed, reload } = useSeller();
  if (!seller) {
    return (
      <Stage title="Your store" close>
        <Stack.Screen options={{ headerShown: false }} />
        <View className="p-4">
          <Waiting failed={failed} onRetry={reload} />
        </View>
      </Stage>
    );
  }
  return <StoreForm saved={seller.store} onChanged={reload} />;
}

function StoreForm({ saved, onChanged }: { saved: Storefront | null; onChanged: () => Promise<void> }) {
  const { user } = useAuth();
  // Saving refreshes the seller, so keep hold of how this visit began.
  const [store] = useState(saved);
  const [form, setForm] = useState({
    name: store?.name ?? "",
    tagline: store?.tagline ?? "",
    // The website copies the tagline here when it is left blank.
    bio: store && store.bio !== store.tagline ? store.bio : "",
    logo: store?.logo ?? "",
    banner: store?.banner ?? "",
    accent: store?.accent ?? COLOURS[0],
    category: store?.category ?? "",
    location: store?.location ?? "",
    phone: store?.phone ?? user?.phone ?? "",
    email: store?.email ?? user?.email ?? "",
    areas: (store?.deliveryAreas ?? []).join(", "),
  });
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const [step, setStep] = useState<0 | 1>(0);
  const [forward, setForward] = useState(true);
  const [tries, setTries] = useState(0);
  const [sending, setSending] = useState("");
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState<Storefront | null>(null);
  const scroller = useAnimatedRef<Animated.ScrollView>();

  const missing = {
    banner: !form.banner,
    logo: !form.logo,
    name: !form.name.trim(),
    category: !form.category,
    tagline: !form.tagline.trim(),
    phone: form.phone.replace(/\D/g, "").length < 10,
    email: !EMAIL_RULE.test(form.email.trim()),
  };
  const looksOk = !missing.banner && !missing.logo;
  const sellsOk = !missing.name && !missing.category && !missing.tagline;
  const reachOk = !missing.phone && !missing.email;
  const ready = step === 0 ? looksOk && sellsOk : looksOk && sellsOk && reachOk;
  const nudge = (field: keyof typeof missing) => (missing[field] ? tries : 0);
  const wrong = (field: keyof typeof missing) => tries > 0 && missing[field];

  const slideTo = (y: number, animated: boolean) =>
    runOnUI(() => {
      "worklet";
      scrollTo(scroller, 0, y, animated);
    })();
  const show = (to: 0 | 1) => {
    setForward(to > step);
    setTries(0);
    setProblem("");
    setStep(to);
    slideTo(0, false);
  };

  const pick = async (which: "logo" | "banner") => {
    const [uri] = await pickPhotos(which === "logo" ? { aspect: [1, 1] } : {});
    if (uri) set({ [which]: uri });
  };

  const save = async () => {
    setProblem("");
    const at = { banner: form.banner, logo: form.logo };
    try {
      for (const which of ["banner", "logo"] as const) {
        if (at[which].startsWith("http")) continue;
        setSending(which === "banner" ? "Sending your banner" : "Sending your logo");
        at[which] = await marketplaceService.uploadPhoto(at[which]);
        // Remembered, so trying again doesn't send it twice.
        set({ [which]: at[which] });
      }
      setSending(store ? "Saving your store" : "Opening your store");
      const next = await marketplaceService.saveMyStore({
        name: form.name.trim(),
        tagline: form.tagline.trim(),
        bio: form.bio.trim() || form.tagline.trim(),
        ...at,
        accent: form.accent,
        category: form.category,
        location: form.location.trim() || "Lagos",
        phone: form.phone.trim(),
        email: form.email.trim(),
        deliveryAreas: form.areas
          .split(",")
          .map((a) => a.trim())
          .filter(Boolean),
      });
      await onChanged();
      tapSuccess();
      setDone(next);
    } catch (e) {
      setProblem(errText(e));
    } finally {
      setSending("");
    }
  };

  const onNext = () => {
    if (!ready) {
      setTries((n) => n + 1);
      if (step === 0) slideTo(looksOk ? 640 : 240, true);
      return;
    }
    if (step === 0) show(1);
    else void save();
  };

  if (done) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
        <StageDone
          photo={done.banner}
          title={store ? "Changes *saved*" : "Your store is *open*"}
          body={
            store
              ? "Buyers see the new details now."
              : `${done.name} is in the marketplace. Add a product so people have something to buy.`
          }
        >
          {store ? (
            <DoneButtons main="Done" onMain={leave} other="Share my store" onOther={() => shareStore(done)} />
          ) : (
            <DoneButtons
              main="Add my first product"
              onMain={() => router.replace("/product-form" as Href)}
              other="Later"
              onOther={leave}
            />
          )}
        </StageDone>
      </>
    );
  }

  const categories =
    form.category && !STORE_CATEGORIES.includes(form.category)
      ? [form.category, ...STORE_CATEGORIES]
      : STORE_CATEGORIES;
  const colours = COLOURS.includes(form.accent) ? COLOURS : [form.accent, ...COLOURS];

  return (
    <Stage
      title={store ? "Edit store" : "Open your store"}
      big={step === 1 ? "How buyers *reach* you" : store ? "Edit your *store*" : "Open your *store*"}
      body={step === 1 ? "We show these on your store page." : "This is how buyers will know you."}
      step={[step + 1, 2]}
      aside={<HouseLights lit={[looksOk, sellsOk, reachOk]} />}
      close={step === 0}
      onBack={() => (step === 0 ? leave() : show(0))}
      bottom
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StageScroll
        scroller={scroller}
        keyboardOffset={28}
        keyboardDismissMode="interactive"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
      >
        <View style={{ marginBottom: 32 }}>
          <StorePreview draft={form} />
        </View>
        <Animated.View
          key={step}
          entering={(forward ? FadeInRight : FadeInLeft).springify().damping(20).stiffness(150)}
        >
          {step === 0 ? (
            <>
              <Group title="How it looks">
                <View>
                  <PhotoTile
                    label="Banner"
                    hint="A wide photo of your work or shop"
                    uri={form.banner}
                    nudge={nudge("banner")}
                    wrong={wrong("banner")}
                    onPress={() => pick("banner")}
                  />
                  <Note bad text={wrong("banner") && "Add a banner"} />
                </View>
                <View>
                  <PhotoTile
                    round
                    label="Logo"
                    hint="Square is best"
                    uri={form.logo}
                    nudge={nudge("logo")}
                    wrong={wrong("logo")}
                    onPress={() => pick("logo")}
                  />
                  <Note bad text={wrong("logo") && "Add a logo"} />
                </View>
                <View>
                  <Text className="font-sans-semibold text-row text-ink-2">Store colour</Text>
                  <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                    {colours.map((c) => (
                      <Pressable
                        key={c}
                        onPress={() => {
                          tapSelection();
                          set({ accent: c });
                        }}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: c === form.accent }}
                        accessibilityLabel={`Colour ${c}`}
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 20,
                          backgroundColor: c,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {c === form.accent && (
                          <Animated.View entering={ZoomIn.springify().damping(11).stiffness(230)}>
                            <Ionicons name="checkmark" size={20} color="#ffffff" />
                          </Animated.View>
                        )}
                      </Pressable>
                    ))}
                  </View>
                </View>
              </Group>
              <Group title="What you sell" at={1}>
                <View>
                  <LiveField
                    label="Store name"
                    icon="storefront-outline"
                    value={form.name}
                    valid={!missing.name}
                    nudge={nudge("name")}
                    onChangeText={(name) => set({ name })}
                    placeholder="Casa Nova Interiors"
                    autoCapitalize="words"
                    maxLength={80}
                  />
                  <Note bad text={wrong("name") && "Name your store"} />
                </View>
                <View>
                  <LiveField
                    label="One line about it"
                    icon="chatbox-ellipses-outline"
                    value={form.tagline}
                    valid={!missing.tagline}
                    nudge={nudge("tagline")}
                    onChangeText={(tagline) => set({ tagline })}
                    placeholder="Handmade furniture for small homes"
                    autoCapitalize="sentences"
                    maxLength={160}
                  />
                  <Note bad text={wrong("tagline") && "Write one line about your store"} />
                </View>
                <View>
                  <Shake nudge={nudge("category")}>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                      {categories.map((c) => (
                        <Chip key={c} label={c} on={form.category === c} onPress={() => set({ category: c })} />
                      ))}
                    </View>
                  </Shake>
                  <Note bad text={wrong("category") && "Pick what you mostly sell"} />
                </View>
              </Group>
            </>
          ) : (
            <>
              <Group title="Your contacts">
                <View>
                  <LiveField
                    label="Phone"
                    icon="call-outline"
                    value={form.phone}
                    valid={!missing.phone}
                    nudge={nudge("phone")}
                    onChangeText={(phone) => set({ phone })}
                    placeholder="0803 123 4567"
                    keyboardType="phone-pad"
                    autoComplete="tel"
                    maxLength={40}
                  />
                  <Note bad text={wrong("phone") && "Enter a phone number buyers can call"} />
                </View>
                <View>
                  <LiveField
                    label="Email"
                    icon="mail-outline"
                    value={form.email}
                    valid={!missing.email}
                    nudge={nudge("email")}
                    onChangeText={(email) => set({ email })}
                    placeholder="orders@yourstore.ng"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    maxLength={160}
                  />
                  <Note bad text={wrong("email") && "Enter an email buyers can write to"} />
                </View>
              </Group>
              <Group title="Where you are" at={1}>
                <LiveField
                  label="Location (optional)"
                  icon="location-outline"
                  value={form.location}
                  valid={!!form.location.trim()}
                  onChangeText={(location) => set({ location })}
                  placeholder="Lekki Phase 1, Lagos"
                  autoCapitalize="words"
                  maxLength={120}
                />
                <View>
                  <LiveField
                    label="Where you deliver (optional)"
                    icon="car-outline"
                    value={form.areas}
                    valid={!!form.areas.trim()}
                    onChangeText={(areas) => set({ areas })}
                    placeholder="Lekki, Ikoyi, Nationwide"
                    autoCapitalize="words"
                  />
                  <Note text={!!form.areas.trim() && "Put a comma between places"} />
                </View>
              </Group>
              <Group title="Your story" at={2}>
                <LiveArea
                  label="About your store (optional)"
                  icon="book-outline"
                  value={form.bio}
                  onChangeText={(bio) => set({ bio })}
                  placeholder="Who you are, what you sell and how you deliver."
                  maxLength={2000}
                />
              </Group>
            </>
          )}
        </Animated.View>
        <View style={{ gap: 16 }}>
          <Problem text={problem} />
          <SubmitButton
            label={step === 0 ? "Continue" : store ? "Save changes" : "Open my store"}
            busyLabel={sending}
            ready={ready}
            busy={!!sending}
            onPress={onNext}
          />
        </View>
      </StageScroll>
    </Stage>
  );
}
