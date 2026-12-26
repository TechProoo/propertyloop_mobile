import { useEffect, useRef, useState, type ReactNode } from "react";
import { ARTISAN_CORNER } from '@/config/features';
import {
  AppState,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  type TextInput,
  View,
} from "react-native";
import Animated, {
  FadeInDown,
  interpolateColor,
  LinearTransition,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import {
  Stack,
  router,
  useLocalSearchParams,
  type Href,
} from "expo-router";
import { useAuth } from "@/context/auth";
import { capturePartialSignup } from "@/api/services/partialSignups";
import { clearGuestLead, getGuestPrefill } from "@/lib/guestLead";
import { type SignupPayload } from "@/api/services/auth";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { LIME, STAGE_SOFT } from "@/components/deck/theme";
import { Appear, stagger } from "@/components/anim";
import { HouseLights } from "@/components/form/HouseLights";
import { LiveField } from "@/components/form/LiveField";
import { PasswordRules, passwordOk } from "@/components/form/PasswordRules";
import { SubmitButton } from "@/components/form/SubmitButton";
import { tapLight, tapSuccess } from "@/lib/haptics";

type Role = "BUYER" | "AGENT" | "VENDOR";

const ROLE_LABEL: Record<Role, string> = {
  BUYER: "Buyer / Renter",
  AGENT: "Real estate professional",
  VENDOR: "Building services vendor",
};

const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// A person's name is letters, spaces and the occasional hyphen/apostrophe/period
// (e.g. "Mary-Jane O'Connor") — never digits or other symbols. Strip anything
// else as the user types so numbers can't be entered at all. \p{L}/\p{M} keep
// accented and non-Latin letters intact.
const sanitizeName = (text: string) => text.replace(/[^\p{L}\p{M}\s'.-]/gu, "");

export default function SignupScreen() {
  // Phone, agency and search preferences are asked for later, from the profile
  // (see lib/profileGaps). Only what the account needs is asked for here.
  const params = useLocalSearchParams<{ role?: string }>();
  const role: Role =
    params.role === "AGENT" || (ARTISAN_CORNER && params.role === "VENDOR") ? params.role : "BUYER";
  // Common
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Vendor-specific
  const [serviceCategory, setServiceCategory] = useState("");
  const [yearsExperience, setYearsExperience] = useState("");
  const [serviceArea, setServiceArea] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Required, unticked by default — App Store guideline 1.2 expects an
  // affirmative agreement to terms (which state the zero-tolerance policy for
  // abusive/objectionable content) before an account is created, not just a
  // passive link in the footer.
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const { signUp, signOut } = useAuth();

  const parts = {
    name: !!name.trim(),
    email: EMAIL_RULE.test(email.trim()),
    password: passwordOk(password),
    terms: agreedToTerms,
  };
  const trade = {
    category: !!serviceCategory.trim(),
    years: !!yearsExperience.trim(),
    area: !!serviceArea.trim(),
  };
  const lit = Object.values(parts);
  const ready = lit.every(Boolean) && (role !== "VENDOR" || Object.values(trade).every(Boolean));

  // How many times the button was pressed with something missing. Each press
  // shakes whatever is still missing.
  const [tries, setTries] = useState(0);
  const nudge = (ok: boolean) => (ok ? 0 : tries);

  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const [passwordFocused, setPasswordFocused] = useState(false);

  // The title greets them once the name is in, not on every letter.
  const [greeting, setGreeting] = useState<string | null>(null);
  const greet = () => {
    const first = name.trim().split(/\s+/)[0];
    setGreeting(first && first.length <= 11 ? `Welcome, *${first}*` : null);
  };

  const validate = (): string | null => {
    if (!parts.name) return "Please enter your full name.";
    if (!parts.email) return "Please enter a valid email address.";
    if (!parts.password) return "Your password still needs a few things.";
    if (role === "VENDOR" && !Object.values(trade).every(Boolean)) {
      return "Service category, years of experience, and service area are required.";
    }
    if (!parts.terms) return "Please agree to the Terms of Service to continue.";
    return null;
  };

  // Prefill from the guest prompt, if they left their details while browsing
  // within the last two days. Only fills blanks — anything already typed, or
  // carried in from an earlier screen, wins.
  useEffect(() => {
    let cancelled = false;
    getGuestPrefill().then((lead) => {
      if (!lead || cancelled) return;
      setName((cur) => cur || lead.name);
      setEmail((cur) => cur || lead.email);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // ─── Abandoned-signup capture ─────────────────────────────────────────────
  //
  // Nothing reaches the server until the button below is pressed, so anyone
  // who leaves this screen takes their email with them. Send it as soon as
  // it's usable instead, on field blur. There is no unload event on a phone —
  // the OS can background or kill the app with no warning — so blur, plus the
  // AppState backstop below, is as close to "before they exit" as exists.
  //
  // Never the password: only the fields listed here are sent, and the backend
  // DTO rejects anything outside that list.
  const lastCaptured = useRef("");

  const captureProgress = () => {
    const trimmed = email.trim().toLowerCase();
    if (!EMAIL_RULE.test(trimmed)) return;
    const payload = {
      email: trimmed,
      name: name.trim() || undefined,
      role,
      step: "signup",
    };
    // Blur fires on every field change; only send when something changed.
    const signature = JSON.stringify(payload);
    if (signature === lastCaptured.current) return;
    lastCaptured.current = signature;
    capturePartialSignup(payload);
  };

  // Backstop for an edit made after the last blur — leaving the app still
  // runs this synchronously before the process is suspended.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      if (next !== "active") captureProgress();
    });
    return () => sub.remove();
  });

  const handleSignup = async () => {
    if (validate()) {
      setError(null);
      setTries((n) => n + 1);
      return;
    }
    setError(null);
    setSubmitting(true);

    const payload: SignupPayload = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      role,
      ...(role === "VENDOR"
        ? {
            vendor: {
              serviceCategory: serviceCategory.trim(),
              yearsExperience: yearsExperience.trim(),
              serviceArea: serviceArea.trim(),
            },
          }
        : {}),
    };

    try {
      await signUp(payload);
      tapSuccess();
      // The guest details have done their job — drop them so a later signup
      // on this device starts clean.
      void clearGuestLead();
      // Signup creates the account unverified and the backend emails a
      // verification link. Everyone, agents included, must verify their email
      // before entering: we drop the just-created session and send them to
      // "Check your inbox". After verifying and logging back in, vendors are
      // routed into the setup wizard (see login.tsx / SessionRedirect in
      // _layout.tsx).
      //
      // Agents used to be kept signed in here to complete an ID/licence/
      // headshot verification step. That step is gone, so the app no longer
      // asks for a national ID number, a licence document, or a photo of the
      // agent's face.
      await signOut();
      router.replace({
        pathname: "/verify-email-sent",
        params: { email: payload.email },
      });
    } catch (e: any) {
      const msg = e?.response?.data?.message ?? "Signup failed. Please try again.";
      setError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSubmitting(false);
    }
  };

  // Follows the form once they have tried, so it clears as things are fixed.
  const problem = (tries > 0 ? validate() : null) ?? error;

  return (
    <Stage
      title="Create account"
      big={greeting ?? "Let’s get you *started*"}
      aside={<HouseLights lit={lit} />}
      step={role === "VENDOR" ? undefined : [2, 2]}
      right={
        <Pressable hitSlop={12} onPress={() => router.push("/help" as Href)} accessibilityRole="button">
          <Text className="text-[13px] font-sans-bold text-white/70">Help</Text>
        </Pressable>
      }
      extra={
        <Pressable
          onPress={() => router.replace("/role-select" as Href)}
          accessibilityRole="button"
          accessibilityLabel={`Signing up as ${ROLE_LABEL[role]}. Change`}
          className="flex-row items-center self-start rounded-full px-4 active:opacity-80"
          style={{ height: 40, backgroundColor: STAGE_SOFT }}
        >
          <Text className="text-[13px] font-sans-semibold text-white">{ROLE_LABEL[role]}</Text>
          <Text className="ml-2 text-[13px] font-sans-bold" style={{ color: LIME }}>
            Change
          </Text>
        </Pressable>
      }
      bottom
    >
      <Stack.Screen options={{ headerShown: false }} />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <StageScroll contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingBottom: 24 }}>
            {role === "AGENT" && (
              <Text className="mt-3 text-sm leading-5 text-ink-2">
                Agent access costs ₦5,000 per month. Subscribe after verifying your email.
              </Text>
            )}

            {/* Core fields */}
            <View className="mt-3" style={{ gap: 12 }}>
              <Appear delay={stagger(0, 140)}>
                <LiveField
                  label="Full name"
                  icon="person"
                  value={name}
                  valid={parts.name}
                  nudge={nudge(parts.name)}
                  onChangeText={(t) => setName(sanitizeName(t))}
                  placeholder="Ada Obi"
                  autoCapitalize="words"
                  autoComplete="name"
                  textContentType="name"
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => emailRef.current?.focus()}
                  onBlur={() => {
                    greet();
                    captureProgress();
                  }}
                />
              </Appear>
              <Appear delay={stagger(1, 140)}>
                <LiveField
                  ref={emailRef}
                  label="Email"
                  icon="mail"
                  value={email}
                  valid={parts.email}
                  nudge={nudge(parts.email)}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => passwordRef.current?.focus()}
                  onBlur={captureProgress}
                />
              </Appear>
              <Appear delay={stagger(2, 140)}>
                <LiveField
                  ref={passwordRef}
                  label="Password"
                  icon="lock-closed"
                  value={password}
                  valid={parts.password}
                  nudge={nudge(parts.password)}
                  onChangeText={setPassword}
                  secure
                  autoCapitalize="none"
                  autoComplete="new-password"
                  textContentType="newPassword"
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => setPasswordFocused(false)}
                />
                {!parts.password && (passwordFocused || password.length > 0) && (
                  <PasswordRules password={password} />
                )}
              </Appear>

              {role === "VENDOR" && (
                <>
                  <LiveField
                    label="Service category"
                    icon="construct"
                    value={serviceCategory}
                    valid={trade.category}
                    nudge={nudge(trade.category)}
                    onChangeText={setServiceCategory}
                    placeholder="Plumbing, electrical, cleaning"
                    autoCapitalize="words"
                  />
                  <LiveField
                    label="Years of experience"
                    icon="time"
                    value={yearsExperience}
                    valid={trade.years}
                    nudge={nudge(trade.years)}
                    onChangeText={setYearsExperience}
                    placeholder="5"
                    keyboardType="number-pad"
                  />
                  <LiveField
                    label="Service area"
                    icon="location"
                    value={serviceArea}
                    valid={trade.area}
                    nudge={nudge(trade.area)}
                    onChangeText={setServiceArea}
                    placeholder="Lekki, Ajah, VI"
                    autoCapitalize="words"
                  />
                </>
              )}
            </View>

            <Animated.View layout={LinearTransition.springify().damping(20).stiffness(180)}>
            {/* Required agreement — must be ticked before an account can be
                created. Terms includes the zero-tolerance policy for abusive
                or objectionable content (App Store guideline 1.2). */}
            <Appear delay={stagger(3, 140)}>
              <AgreeRow
                agreed={agreedToTerms}
                nudge={nudge(parts.terms)}
                onToggle={() => {
                  tapLight();
                  setAgreedToTerms((v) => !v);
                }}
              >
                I agree to the{" "}
                <Text
                  className="text-primary font-sans-semibold"
                  onPress={() => router.push("/terms" as Href)}
                >
                  Terms of Service
                </Text>
                , including the zero-tolerance policy for abusive or
                objectionable content, and the{" "}
                <Text
                  className="text-primary font-sans-semibold"
                  onPress={() => router.push("/privacy" as Href)}
                >
                  Privacy Policy
                </Text>
                .
              </AgreeRow>
            </Appear>

            {problem && (
              <Animated.View
                key={problem}
                entering={FadeInDown.springify().damping(16).stiffness(200)}
                accessibilityLiveRegion="polite"
                style={{
                  marginTop: 12,
                  borderRadius: 18,
                  backgroundColor: "#fdecec",
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  flexDirection: "row",
                  gap: 10,
                }}
              >
                <Ionicons name="alert-circle" size={18} color="#c23b3b" />
                <Text className="flex-1 font-sans-medium text-[13px] leading-[18px]" style={{ color: "#8f2626" }}>
                  {problem}
                </Text>
              </Animated.View>
            )}

            <Appear delay={stagger(4, 140)} style={{ marginTop: 18 }}>
              <SubmitButton
                label="Create account"
                busyLabel="Creating your account"
                ready={ready}
                busy={submitting}
                onPress={handleSignup}
              />
            </Appear>

            <View className="flex-row justify-center mt-5">
              <Text className="text-ink-2 text-sm">
                Already have an account?{" "}
              </Text>
              <Pressable onPress={() => router.push("/login" as Href)}>
                <Text className="text-primary font-sans-semibold text-sm">
                  Log in
                </Text>
              </Pressable>
            </View>
            </Animated.View>
          </StageScroll>
        </KeyboardAvoidingView>
    </Stage>
  );
}

function AgreeRow({
  agreed,
  nudge,
  onToggle,
  children,
}: {
  agreed: boolean;
  nudge: number;
  onToggle: () => void;
  children: ReactNode;
}) {
  const on = useDerivedValue(
    () => withSpring(agreed ? 1 : 0, { damping: 11, stiffness: 230, mass: 0.7 }),
    [agreed],
  );
  const shake = useSharedValue(0);
  useEffect(() => {
    if (!nudge) return;
    shake.value = withSequence(
      withTiming(-9, { duration: 55 }),
      withTiming(8, { duration: 70 }),
      withTiming(-5, { duration: 65 }),
      withSpring(0, { damping: 9, stiffness: 300 }),
    );
  }, [nudge, shake]);
  const row = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], ["#f1f4ee", "#dcf5c4"]),
    transform: [{ translateX: shake.value }],
  }));
  const box = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], ["#ffffff", "#1f6f43"]),
    transform: [{ scale: 1 + Math.sin(Math.min(1, on.value) * Math.PI) * 0.18 }],
  }));
  const tick = useAnimatedStyle(() => ({ transform: [{ scale: on.value }] }));
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: agreed }}
      style={{ marginTop: 12 }}
    >
      <Animated.View
        style={[{ flexDirection: "row", gap: 12, borderRadius: 24, padding: 14 }, row]}
      >
        <Animated.View
          style={[
            { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
            box,
          ]}
        >
          <Animated.View style={tick}>
            <Ionicons name="checkmark" size={18} color="#ffffff" />
          </Animated.View>
        </Animated.View>
        <Text className="flex-1 text-ink-2 text-[12.5px] leading-[18px]">{children}</Text>
      </Animated.View>
    </Pressable>
  );
}
