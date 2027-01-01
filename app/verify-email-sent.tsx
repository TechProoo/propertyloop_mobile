import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import authService from "@/api/services/auth";
import { Stage } from "@/components/stage/Stage";
import { Appear } from "@/components/anim";
import { SELLS_AGENT_PLAN } from "@/config/features";

const INK_3 = "#6b726b";
const PRIMARY = "#2f9e61";

// Server throttles public resends to 3/60s; keep the button quiet in between.
const RESEND_COOLDOWN = 30;

/**
 * Shown after signup (and when an unverified user tries to log in). The
 * verification link is delivered by email and opens on the web; this screen's
 * job is to explain that, let the user resend it, and send them to log in once
 * they've confirmed. See backend POST /auth/resend-verification-public.
 */
export default function VerifyEmailSentScreen() {
  const params = useLocalSearchParams<{ email?: string; from?: string; role?: string }>();
  const email = params.email ?? "your email";
  const fromLogin = params.from === "login";
  // On iPhone an agent's next step comes in a second email.
  const moreMail = params.role === "AGENT" && !SELLS_AGENT_PLAN;

  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  const startCooldown = () => {
    setCooldown(RESEND_COOLDOWN);
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => {
      setCooldown((s) => {
        if (s <= 1) {
          if (timer.current) clearInterval(timer.current);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  };

  const handleResend = async () => {
    if (sending || cooldown > 0 || !params.email) return;
    setSending(true);
    setError(null);
    setNotice(null);
    try {
      await authService.resendVerification(params.email);
      setNotice("Sent — check your inbox (and your spam folder).");
      startCooldown();
    } catch (e: any) {
      if (e?.response?.status === 429) {
        setError("Too many requests — please wait a minute and try again.");
        startCooldown();
      } else {
        setError("Couldn't resend right now. Please try again shortly.");
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <Stage
      title="Verify your email"
      big="Check your *inbox*"
      body={`${
        fromLogin
          ? "Your email isn't verified yet. We've sent a verification link to"
          : "We've sent a verification link to"
      } ${email}. ${
        moreMail
          ? "Open it to confirm your account. We’ll then send a second email with your next step, so keep an eye on your mail."
          : "Open it to confirm your account, then come back and sign in."
      }`}
      bottom
    >
      <Stack.Screen options={{ headerShown: false }} />
      <View className="flex-1 px-6 justify-center">
        <Appear from="fade">
          <View
            className="self-center items-center justify-center rounded-full"
            style={{ width: 136, height: 136, backgroundColor: "#e3efe7" }}
          >
            <Ionicons name="mail-unread" size={56} color={PRIMARY} />
          </View>
        </Appear>

        {notice && (
          <Text className="text-primary text-body text-center mt-4">
            {notice}
          </Text>
        )}
        {error && (
          <Text className="text-red-600 text-body text-center mt-4">
            {error}
          </Text>
        )}

        {/* Primary: head to login once verified */}
        <Pressable
          onPress={() => router.replace("/login" as Href)}
          className="bg-primary rounded-full items-center mt-8 active:opacity-80"
          style={{ paddingVertical: 16 }}
        >
          <Text className="text-white font-sans-bold text-row">
            Go to login
          </Text>
        </Pressable>

        {/* Resend */}
        <View className="flex-row items-center justify-center mt-6">
          <Text className="text-ink-3 text-note">Didn&apos;t get it? </Text>
          {sending ? (
            <ActivityIndicator size="small" color={PRIMARY} />
          ) : (
            <Pressable onPress={handleResend} disabled={cooldown > 0} hitSlop={8}>
              <Text
                className="text-body font-sans-bold"
                style={{ color: cooldown > 0 ? INK_3 : PRIMARY }}
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend email"}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </Stage>
  );
}
