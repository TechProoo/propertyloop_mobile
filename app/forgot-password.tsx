import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, type TextInput, View } from "react-native";
import Animated, { FadeInDown, FadeInLeft, FadeInRight, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Stack, router, useLocalSearchParams } from "expo-router";
import authService from "@/api/services/auth";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import { LIME, LIME_INK, STAGE, STAGE_TEXT_2 } from "@/components/deck/theme";
import { Stage, StageScroll, StageWords } from "@/components/stage/Stage";
import { PressableScale } from "@/components/anim";
import { CodeBoxes } from "@/components/form/CodeBoxes";
import { Note, Problem } from "@/components/form/Controls";
import { Doorway } from "@/components/form/Doorway";
import { LiveField } from "@/components/form/LiveField";
import { PasswordRules, passwordOk } from "@/components/form/PasswordRules";
import { SubmitButton } from "@/components/form/SubmitButton";
import { tapLight, tapMedium, tapSuccess } from "@/lib/haptics";

const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// The server allows three codes a minute.
const RESEND_WAIT = 30;

const STEPS = ["email", "code", "password"] as const;
type Step = (typeof STEPS)[number];

function reason(e: any, fallback: string): string {
  if (!e?.response) return "We couldn't reach PropertyLoop. Check your internet and try again.";
  if (e.response.status === 429) return "Too many tries. Wait a minute, then try again.";
  const msg = e.response.data?.message ?? fallback;
  return Array.isArray(msg) ? msg.join(", ") : msg;
}

export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [step, setStep] = useState<Step>("email");
  const [forward, setForward] = useState(true);
  const [email, setEmail] = useState(params.email ?? "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nudge, setNudge] = useState(0);
  const [wait, setWait] = useState(0);
  const [resent, setResent] = useState(false);
  const codeRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const emailOk = EMAIL_RULE.test(email.trim());

  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  // Ready to type as soon as the step has slid in.
  useEffect(() => {
    if (step === "email") return;
    const t = setTimeout(() => (step === "code" ? codeRef : passwordRef).current?.focus(), 380);
    return () => clearTimeout(t);
  }, [step]);

  const go = (to: Step) => {
    setForward(STEPS.indexOf(to) > STEPS.indexOf(step));
    setError(null);
    setStep(to);
  };
  const refuse = (why: string) => {
    tapMedium();
    setNudge((n) => n + 1);
    setError(why);
  };

  const sendCode = async () => {
    if (busy) return;
    if (!emailOk) return refuse("Enter the email you signed up with.");
    setBusy(true);
    setError(null);
    try {
      // Succeeds for unknown emails too, so nobody can find out who has an account.
      await authService.forgotPassword(email);
      setCode("");
      setVerified(false);
      setResent(false);
      setWait(RESEND_WAIT);
      go("code");
    } catch (e) {
      refuse(reason(e, "Couldn't send the code. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (busy || wait) return;
    tapLight();
    setBusy(true);
    setError(null);
    setResent(false);
    try {
      await authService.forgotPassword(email);
      setCode("");
      setResent(true);
      setWait(RESEND_WAIT);
    } catch (e) {
      setError(reason(e, "Couldn't send a new code. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const checkCode = async (value: string) => {
    if (busy) return;
    if (value.length < 6) return refuse("Enter all 6 numbers from the email.");
    setBusy(true);
    setError(null);
    try {
      await authService.verifyResetCode({ email, code: value });
      tapSuccess();
      setVerified(true);
      // Let the boxes light up before moving on.
      await new Promise((r) => setTimeout(r, 700));
      go("password");
    } catch (e: any) {
      refuse(
        e?.response?.status === 400
          ? "That code is wrong or has expired. Check it, or ask for a new one."
          : reason(e, "Couldn't check that code. Try again."),
      );
      if (e?.response?.status === 400) setCode("");
      setTimeout(() => codeRef.current?.focus(), 50);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (busy) return;
    if (!passwordOk(password)) return refuse("Your password needs everything on the list above.");
    setBusy(true);
    setError(null);
    try {
      await authService.resetPassword({ email, code, password });
      tapSuccess();
      setDone(true);
    } catch (e: any) {
      if (e?.response?.status === 400 && /code/i.test(String(e.response.data?.message))) {
        // It ran out while they were choosing a password.
        setVerified(false);
        setCode("");
        go("code");
        setError("That code has expired. Ask for a new one below.");
      } else refuse(reason(e, "Couldn't save your password. Try again."));
    } finally {
      setBusy(false);
    }
  };

  if (done) return <AllSet email={email.trim()} />;

  const heads: Record<Step, { big: string; body: string }> = {
    email: { big: "Forgot your *password*?", body: "It happens. We’ll email you a code." },
    code: { big: "Check your *email*", body: `If ${email.trim()} has an account, a 6-digit code is on its way.` },
    password: { big: "Pick a *new one*", body: "Make it one you’ll remember." },
  };

  return (
    <Stage
      title="Reset password"
      big={heads[step].big}
      body={heads[step].body}
      step={[STEPS.indexOf(step) + 1, STEPS.length]}
      aside={
        <Doorway
          size={92}
          lamp={step === "email" ? emailOk : true}
          door={verified ? "ajar" : "shut"}
          rattle={nudge}
        />
      }
      close={step === "email"}
      // A used code can't be typed again, so the last step goes back to the start.
      onBack={() => (step === "email" ? router.back() : go("email"))}
      bottom
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StageScroll
        keyboardOffset={step === "password" ? 190 : 136}
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 16, paddingTop: 24, paddingBottom: 24 }}
      >
        <Animated.View
          key={step}
          entering={(forward ? FadeInRight : FadeInLeft).springify().damping(20).stiffness(150)}
          style={{ gap: 16 }}
        >
          {step === "email" && (
            <>
              <LiveField
                label="Email"
                icon="mail"
                value={email}
                valid={emailOk}
                nudge={nudge}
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
                returnKeyType="send"
                onSubmitEditing={sendCode}
              />
              <Problem text={error} />
              <SubmitButton label="Email me a code" busyLabel="Sending your code" ready={emailOk} busy={busy} onPress={sendCode} />
            </>
          )}

          {step === "code" && (
            <>
              <CodeBoxes
                ref={codeRef}
                value={code}
                good={verified}
                bad={!!error && !code}
                nudge={nudge}
                locked={busy}
                onChange={(v) => {
                  setCode(v);
                  if (v) setError(null);
                  // Checks itself once the last number is in.
                  if (v.length === 6 && v !== code) void checkCode(v);
                }}
              />
              <Problem text={error} />
              <Note text={resent && !error && "We sent a new code. The old one no longer works."} />
              <SubmitButton
                label="Continue"
                busyLabel="Checking your code"
                ready={code.length === 6}
                busy={busy}
                onPress={() => checkCode(code)}
              />
              <Pressable
                onPress={resend}
                disabled={!!wait || busy}
                accessibilityRole="button"
                accessibilityState={{ disabled: !!wait || busy }}
                className="items-center justify-center self-center px-4 active:opacity-60"
                style={{ height: 48 }}
              >
                <Text className={`font-sans-bold text-[15px] ${wait ? "text-ink-2" : "text-primary"}`}>
                  {wait ? `Send a new code in ${wait}s` : "Send a new code"}
                </Text>
              </Pressable>
              <Text className="text-center text-[14px] leading-5 text-ink-2">
                Not there? Look in your spam folder. The code works for 15 minutes.
              </Text>
            </>
          )}

          {step === "password" && (
            <>
              <View>
                <LiveField
                  ref={passwordRef}
                  label="New password"
                  icon="lock-closed"
                  value={password}
                  valid={passwordOk(password)}
                  nudge={nudge}
                  onChangeText={(t) => {
                    setPassword(t);
                    setError(null);
                  }}
                  secure
                  autoCapitalize="none"
                  autoComplete="new-password"
                  textContentType="newPassword"
                  returnKeyType="go"
                  onSubmitEditing={save}
                />
                <PasswordRules password={password} />
              </View>
              <Problem text={error} />
              <SubmitButton label="Save new password" busyLabel="Saving your password" ready={passwordOk(password)} busy={busy} onPress={save} />
              <Text className="text-center text-[14px] leading-5 text-ink-2">
                This signs you out on every device, to keep your account safe.
              </Text>
            </>
          )}
        </Animated.View>
      </StageScroll>
    </Stage>
  );
}

function AllSet({ email }: { email: string }) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setOpen(true), 420);
    return () => clearTimeout(t);
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: STAGE }}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      <StageStatusBar />
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          alignItems: "center",
          paddingHorizontal: 24,
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 24,
        }}
      >
        <Animated.View entering={ZoomIn.springify().damping(15).stiffness(130)}>
          <Doorway size={176} lamp door={open ? "open" : "ajar"} />
        </Animated.View>
        <Animated.View entering={FadeInDown.springify().damping(18).delay(380)} style={{ marginTop: 40 }}>
          <Text
            accessibilityRole="header"
            className="text-center font-serif text-white"
            style={{ fontSize: 34, lineHeight: 41, letterSpacing: -0.7 }}
          >
            <StageWords>You’re *all set*</StageWords>
          </Text>
          <Text className="mt-2 text-center text-[15px] leading-[22px]" style={{ color: STAGE_TEXT_2 }}>
            Sign in with your new password.
          </Text>
        </Animated.View>
        <Animated.View
          entering={FadeInDown.springify().damping(18).delay(520)}
          style={{ marginTop: 32, alignSelf: "stretch" }}
        >
          <PressableScale
            accessibilityRole="button"
            onPress={() => {
              tapLight();
              router.dismissTo({ pathname: "/login", params: { email } });
            }}
          >
            <View
              style={{ height: 56, borderRadius: 28, backgroundColor: LIME, alignItems: "center", justifyContent: "center" }}
            >
              <Text className="font-sans-bold text-[16px]" style={{ color: LIME_INK }}>
                Sign in
              </Text>
            </View>
          </PressableScale>
        </Animated.View>
      </ScrollView>
    </View>
  );
}
