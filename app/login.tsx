import { useState } from "react";
import { ARTISAN_CORNER } from '@/config/features';
import { KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Stack, router, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, roleHome } from "@/context/auth";
import vendorsService from "@/api/services/vendors";
import { Stage, StageScroll } from "@/components/stage/Stage";

const INK = "#1a2120";
const INK_3 = "#7f857f";

export default function LoginScreen() {
  const { signIn, signOut } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    if (!email.trim() || password.length < 1) {
      setError("Enter your email and password to sign in.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const user = await signIn({
        email: email.trim().toLowerCase(),
        password,
      });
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
      // A verified vendor who hasn't finished the setup wizard yet (no bio on
      // their trade profile) resumes onboarding; everyone else goes straight to
      // their role's home.
      if (ARTISAN_CORNER && user.role === "VENDOR" && (await vendorsService.needsOnboarding())) {
        router.replace("/vendor-setup" as Href);
        return;
      }
      router.replace(roleHome(user.role) as Href);
    } catch (e: any) {
      const msg =
        e?.response?.data?.message ??
        "Couldn't sign you in. Check your details and try again.";
      setError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Stage
      title="Sign in"
      big="Welcome *back*"
      body="Sign in to pick up where you left off."
      right={<Pressable onPress={() => router.push("/help" as Href)} hitSlop={8}>
            <Text className="text-[13px] font-sans-bold text-white/70">Help</Text>
          </Pressable>}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <StageScroll
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingTop: 36,
            paddingBottom: 24,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Email */}
          <Text className="text-xs font-sans-bold text-ink-2 mt-7">Email</Text>
          <View
            className="mt-2 bg-tile rounded-2xl px-3.5 flex-row items-center"
            style={{ height: 52 }}
          >
            <Ionicons name="mail-outline" size={18} color={INK_3} />
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={INK_3}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              className="flex-1 text-ink ml-2.5"
              style={{ fontFamily: "Inter_600SemiBold", fontSize: 15 }}
            />
          </View>

          {/* Password */}
          <View
            className="flex-row items-center justify-between"
            style={{ marginTop: 18 }}
          >
            <Text className="text-xs font-sans-bold text-ink-2">Password</Text>
            <Pressable
              onPress={() => router.push("/forgot-password" as Href)}
              hitSlop={6}
            >
              <Text className="text-xs font-sans-bold text-primary">Forgot?</Text>
            </Pressable>
          </View>
          <View
            className="mt-2 bg-white rounded-2xl px-3.5 flex-row items-center gap-2.5"
            style={{ borderWidth: 1.5, borderColor: INK, height: 54 }}
          >
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Enter password"
              placeholderTextColor={INK_3}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete="password"
              textContentType="password"
              onSubmitEditing={handleSignIn}
              returnKeyType="go"
              className="flex-1 text-ink"
              style={{
                fontFamily: "Inter_600SemiBold",
                fontSize: 16,
                paddingVertical: 0,
              }}
            />
            <Pressable
              onPress={() => setShowPassword((v) => !v)}
              className="w-7 h-7 items-center justify-center"
              hitSlop={6}
            >
              <Ionicons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={18}
                color={INK_3}
              />
            </Pressable>
          </View>

          {error && (
            <Text className="text-red-600 text-xs mt-3">{error}</Text>
          )}

          {/* Sign in CTA */}
          <Pressable
            onPress={handleSignIn}
            disabled={submitting}
            className="bg-primary rounded-full items-center mt-5 active:opacity-80 disabled:opacity-60"
            style={{ paddingVertical: 17 }}
          >
            <Text className="text-white font-sans-bold text-[15px]">
              {submitting ? "Signing in…" : "Sign in"}
            </Text>
          </Pressable>
        </StageScroll>

        {/* Footer */}
        <View className="px-6 pb-8 flex-row items-center justify-center">
          <Text className="text-[13px] text-ink-3">New here? </Text>
          <Pressable
            onPress={() => router.push("/role-select" as Href)}
            hitSlop={8}
          >
            <Text className="text-[13px] font-sans-bold text-primary">
              Create an account
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Stage>
  );
}
