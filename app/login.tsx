import { useRef, useState } from "react";
import { Pressable, Text, type TextInput, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { ARTISAN_CORNER } from "@/config/features";
import { useAuth, roleHome } from "@/context/auth";
import vendorsService from "@/api/services/vendors";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { Appear, PressableScale, stagger } from "@/components/anim";
import { Problem } from "@/components/form/Controls";
import { Doorway } from "@/components/form/Doorway";
import { LiveField } from "@/components/form/LiveField";
import { SubmitButton } from "@/components/form/SubmitButton";
import { tapLight, tapMedium, tapSuccess } from "@/lib/haptics";

const EMAIL_RULE = /^\S+@\S+\.\S+$/;
// How long the door takes to swing open.
const DOOR_MS = 620;

export default function LoginScreen() {
  const { signIn, signOut } = useAuth();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? "");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [inside, setInside] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Go up each time a try fails, so the field and the door shake again.
  const [emailNudge, setEmailNudge] = useState(0);
  const [passwordNudge, setPasswordNudge] = useState(0);
  const passwordRef = useRef<TextInput>(null);

  const emailOk = EMAIL_RULE.test(email.trim());
  const ready = emailOk && password.length > 0;

  const handleSignIn = async () => {
    if (submitting) return;
    if (!ready) {
      tapMedium();
      if (!emailOk) setEmailNudge((n) => n + 1);
      if (!password) setPasswordNudge((n) => n + 1);
      setError(
        emailOk
          ? "Enter your password."
          : password
            ? "Enter the email you signed up with."
            : "Enter your email and password.",
      );
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const user = await signIn({ email: email.trim().toLowerCase(), password });
      // Gate: an unverified email can't enter. Drop the session we just
      // established and route to the verification screen with a resend option.
      if (!user.emailVerifiedAt) {
        await signOut();
        router.replace({
          pathname: "/verify-email-sent",
          params: { email: user.email, from: "login" },
        });
        return;
      }
      tapSuccess();
      setInside(true);
      // A verified vendor who hasn't finished the setup wizard yet (no bio on
      // their trade profile) resumes onboarding; everyone else goes straight to
      // their role's home.
      const [setup] = await Promise.all([
        ARTISAN_CORNER && user.role === "VENDOR" ? vendorsService.needsOnboarding() : false,
        new Promise((done) => setTimeout(done, DOOR_MS)),
      ]);
      router.replace((setup ? "/vendor-setup" : roleHome(user.role)) as Href);
    } catch (e: any) {
      const msg = e?.response
        ? (e.response.data?.message ?? "Couldn't sign you in. Check your details and try again.")
        : "We couldn't reach PropertyLoop. Check your internet and try again.";
      setInside(false);
      setSubmitting(false);
      setError(Array.isArray(msg) ? msg.join(", ") : msg);
      if (e?.response) setPasswordNudge((n) => n + 1);
    }
  };

  return (
    <Stage
      title="Sign in"
      big={inside ? "Come *in*" : "Welcome *back*"}
      body={inside ? "Good to see you again." : "Sign in to pick up where you left off."}
      aside={
        <Doorway
          lamp={emailOk}
          door={inside ? "open" : ready ? "ajar" : "shut"}
          rattle={passwordNudge}
        />
      }
      right={
        <Pressable onPress={() => router.push("/help" as Href)} hitSlop={12} accessibilityRole="button">
          <Text className="text-[13px] font-sans-bold text-white/70">Help</Text>
        </Pressable>
      }
      bottom
    >
      <Stack.Screen options={{ headerShown: false }} />
      {/* The gap above the keyboard leaves room for the button. */}
      <StageScroll
        keyboardOffset={136}
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: 26, paddingBottom: 20 }}
      >
        <View style={{ gap: 12 }}>
          <Appear delay={stagger(0, 140)}>
            <LiveField
              label="Email"
              icon="mail"
              value={email}
              valid={emailOk}
              nudge={emailNudge}
              onChangeText={(t) => {
                setEmail(t);
                setError(null);
              }}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
          </Appear>
          <Appear delay={stagger(1, 140)}>
            <LiveField
              ref={passwordRef}
              label="Password"
              icon="lock-closed"
              value={password}
              valid={inside}
              nudge={passwordNudge}
              onChangeText={(t) => {
                setPassword(t);
                setError(null);
              }}
              secure
              autoCapitalize="none"
              autoComplete="password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={handleSignIn}
            />
          </Appear>
          <Problem text={error} />
        </View>

        <Animated.View layout={LinearTransition.springify().damping(20).stiffness(180)} style={{ flexGrow: 1 }}>
          <Appear delay={stagger(2, 140)} style={{ marginTop: 18 }}>
            <SubmitButton
              label="Sign in"
              busyLabel="Signing you in"
              ready={ready}
              busy={submitting}
              onPress={handleSignIn}
            />
          </Appear>
          <Appear delay={stagger(3, 140)}>
            <Pressable
              onPress={() => {
                tapLight();
                router.push({ pathname: "/forgot-password", params: { email: email.trim() } });
              }}
              accessibilityRole="button"
              className="items-center justify-center self-center px-5 active:opacity-60"
              style={{ height: 52 }}
            >
              <Text className="font-sans-bold text-[15px] text-primary">Forgot your password?</Text>
            </Pressable>
          </Appear>

          <View style={{ flex: 1, minHeight: 24 }} />

          <Appear delay={stagger(5, 140)}>
            <PressableScale
              onPress={() => {
                tapLight();
                router.push("/role-select" as Href);
              }}
              accessibilityRole="button"
              accessibilityLabel="New here? Create an account"
            >
              <View
                className="flex-row items-center rounded-[26px] bg-tile"
                style={{ paddingLeft: 20, paddingRight: 14, paddingVertical: 15 }}
              >
                <View className="flex-1">
                  <Text className="font-serif text-section text-ink">New here?</Text>
                  <Text className="mt-0.5 text-[14px] text-ink-2">Create an account in a minute.</Text>
                </View>
                <View className="h-11 w-11 items-center justify-center rounded-full bg-white">
                  <Ionicons name="arrow-forward" size={19} color="#1f6f43" />
                </View>
              </View>
            </PressableScale>
          </Appear>
        </Animated.View>
      </StageScroll>
    </Stage>
  );
}
