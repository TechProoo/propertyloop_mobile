import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import maintenance from '@/config/maintenance.json';
import { MaintenanceScreen } from '@/components/brand/MaintenanceScreen';
import { Stack, router, useSegments, useRootNavigationState, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import '../global.css';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { AuthProvider, useAuth, roleHome } from '@/context/auth';
import { AppLaunchScreen } from '@/components/brand/AppLaunchScreen';
import { IndependenceSplash } from '@/components/brand/IndependenceSplash';
import { UpdateScreen } from '@/components/brand/UpdateScreen';
import { useLaunchUpdate } from '@/lib/launchUpdate';
import { useRequiredUpdate } from '@/lib/requiredUpdate';
import { DialogHost } from '@/lib/dialog';
// v0.4 of @expo-google-fonts moved to per-weight subpaths so you only
// bundle the weights you actually use (instead of all 18 variants).
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts } from '@expo-google-fonts/inter/useFonts';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { PlayfairDisplay_400Regular } from '@expo-google-fonts/playfair-display/400Regular';
import { PlayfairDisplay_400Regular_Italic } from '@expo-google-fonts/playfair-display/400Regular_Italic';
import { PlayfairDisplay_600SemiBold } from '@expo-google-fonts/playfair-display/600SemiBold';

import { useColorScheme } from '@/hooks/use-color-scheme';

// Keep the splash visible until fonts have loaded — flashing a system
// font for one frame and then re-rendering in Inter/Playfair is jarring
// enough to undermine the whole design system.
SplashScreen.preventAutoHideAsync().catch(() => {
  /* already hidden — fine */
});
SplashScreen.setOptions({ duration: 260, fade: true });

export const unstable_settings = {
  anchor: 'welcome',
};

const PUSH = Platform.OS === "android" ? "ios_from_right" : "default";
const SHEET = {
  headerShown: false,
  presentation: "modal",
  animation: Platform.OS === "android" ? "slide_from_bottom" : "default",
} as const;
/** Arriving somewhere new, like the home screen after signing in. */
const FADE = { headerShown: false, animation: "fade" } as const;

export default function RootLayout() {
  return maintenance.enabled ? <MaintenanceScreen /> : <ApplicationLayout />;
}

function ApplicationLayout() {
  const colorScheme = useColorScheme();
  const update = useRequiredUpdate();

  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    PlayfairDisplay_400Regular,
    PlayfairDisplay_400Regular_Italic,
    PlayfairDisplay_600SemiBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  // Hold render until fonts resolve (or error out). With expo-splash-screen
  // up, the user sees the splash, not a blank white screen.
  if (!fontsLoaded && !fontError) {
    return null;
  }

  // Too old to keep using: nothing else opens until they update.
  if (update.required) return <UpdateScreen />;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <KeyboardProvider>
      <AuthProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <SessionRedirect />
        <AgentAccessRedirect />
        <MembershipRedirect />
        <Stack
          initialRouteName="welcome"
          screenOptions={{
            // Pushes run the platform's own slide, with the screen behind
            // drifting along; Android gets the iOS one. All native, so they
            // hold their frame rate while the new screen is still loading.
            // Sheets rise from the bottom instead (see SHEET).
            headerShown: false,
            animation: PUSH,
            gestureEnabled: true,
            // Screens underneath stop re-rendering until you come back.
            freezeOnBlur: Platform.OS !== "web",
            contentStyle: { backgroundColor: "#ffffff" },
          }}
        >
        <Stack.Screen name="welcome" options={FADE} />
        <Stack.Screen name="intro" options={{ headerShown: false }} />
        <Stack.Screen name="role-select" options={{ headerShown: false }} />
        <Stack.Screen name="buyer-preferences" options={{ headerShown: false }} />
        <Stack.Screen name="agent-setup" options={{ headerShown: false }} />
        <Stack.Screen name="agent-billing" options={{ headerShown: false }} />
        <Stack.Screen name="membership" options={{ headerShown: false }} />
        <Stack.Screen name="signup" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={FADE} />
        {/* Buyer flow — modal-style sheets pushed from the listing detail */}
        <Stack.Screen name="book-viewing" options={SHEET} />
        <Stack.Screen name="make-offer" options={SHEET} />
        {/* Buyer dashboard tributary screens (B4, B5) */}
        <Stack.Screen name="offers" options={{ headerShown: false }} />
        <Stack.Screen name="purchase-progress" options={{ headerShown: false }} />
        {/* Shortlet + rental flow (B7, B8, B9) */}
        <Stack.Screen name="shortlet/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="shortlet-request" options={SHEET} />
        <Stack.Screen name="rental-application" options={SHEET} />
        {/* Returning user login (R1, R2) */}
        <Stack.Screen name="login" options={{ headerShown: false }} />
        {/* Email verification — "check your inbox" after signup / blocked login */}
        <Stack.Screen name="verify-email-sent" options={{ headerShown: false }} />
        {/* Deep-link landing after Paystack in-app checkout returns to the app */}
        <Stack.Screen name="payment-callback" options={FADE} />
        <Stack.Screen name="forgot-password" options={SHEET} />
        {/* Inbox thread */}
        {/* Community feed — one shared stack for buyers, agents and sellers;
            the list is readable by guests (GET /feed is optional-auth). */}
        <Stack.Screen name="feed/index" options={{ headerShown: false }} />
        <Stack.Screen
          name="feed/compose"
          options={SHEET}
        />
        <Stack.Screen
          name="feed/comments/[postId]"
          options={SHEET}
        />
        <Stack.Screen name="feed/user/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="conversation/[id]" options={{ headerShown: false }} />
        {/* Linked detail screens (X1–X6) */}
        <Stack.Screen name="offer-action" options={SHEET} />
        <Stack.Screen name="logbook-info" options={SHEET} />
        <Stack.Screen name="search-results" options={{ headerShown: false }} />
        <Stack.Screen name="homes/[kind]" options={{ headerShown: false }} />
        <Stack.Screen name="saved-searches" options={{ headerShown: false }} />
        <Stack.Screen name="advertise-info" options={SHEET} />
        <Stack.Screen name="facility-management" options={SHEET} />
        {/* Buyer extras — notifications, filters, settings, payment, logbook, KYC, help */}
        <Stack.Screen name="notifications" options={{ headerShown: false }} />
        <Stack.Screen name="filters" options={SHEET} />
        <Stack.Screen name="settings" options={{ headerShown: false }} />
        <Stack.Screen name="logbook/[propertyId]" options={{ headerShown: false }} />
        <Stack.Screen name="help" options={{ headerShown: false }} />
        {/* Polish-pass screens */}
        <Stack.Screen name="edit-profile" options={{ headerShown: false }} />
        <Stack.Screen name="notification-settings" options={{ headerShown: false }} />
        <Stack.Screen name="comps" options={{ headerShown: false }} />
        <Stack.Screen name="new-message" options={SHEET} />
        <Stack.Screen name="terms" options={{ headerShown: false }} />
        <Stack.Screen name="privacy" options={{ headerShown: false }} />
        <Stack.Screen name="blocked-users" options={{ headerShown: false }} />
        {/* Agent journey */}
        <Stack.Screen name="(agent-tabs)" options={FADE} />
        {/* Marketplace sellers */}
        <Stack.Screen name="(seller-tabs)" options={FADE} />
        <Stack.Screen name="store-setup" options={SHEET} />
        <Stack.Screen name="product-form" options={SHEET} />
        <Stack.Screen name="seller-order/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="agent-offers" options={{ headerShown: false }} />
        <Stack.Screen name="create-listing" options={SHEET} />
        <Stack.Screen name="agent-listing/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="agent-profile/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="top-agents" options={{ headerShown: false }} />
        <Stack.Screen name="reschedule-viewing" options={SHEET} />
        <Stack.Screen name="payout-bank" options={{ headerShown: false }} />
        {/* Product marketplace (config/features.ts) */}
        <Stack.Screen name="marketplace/index" options={{ headerShown: false }} />
        <Stack.Screen name="marketplace/store/[slug]" options={{ headerShown: false }} />
        <Stack.Screen name="marketplace/product/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="marketplace/cart" options={{ headerShown: false }} />
        <Stack.Screen name="marketplace/order/[reference]" options={{ headerShown: false }} />
        </Stack>
        <StatusBar style="auto" />
        <DialogHost />
        <BootGate buildChecked={update.settled} />
      </ThemeProvider>
      </AuthProvider>
    </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Renders the animated PropertyLoop boot overlay on top of the navigator from
 * cold start, then unmounts it once the session has resolved (and the boot
 * animation has played its minimum beat + fade-out). Lives inside AuthProvider
 * so it can read session status.
 */
function BootGate({ buildChecked }: { buildChecked: boolean }) {
  const { status } = useAuth();
  // Holds the launch screen while an over-the-air update is found and fetched,
  // then restarts straight into it — so a release shows on the launch that
  // finds it instead of the one after. Anything slow opens the app normally.
  const launch = useLaunchUpdate();
  const [done, setDone] = useState(false);
  // Once the launch screen is out of the way, the day's greeting (if any) gets
  // its turn — never on top of the boot animation.
  if (done) return <IndependenceSplash />;
  return (
    <AppLaunchScreen
      authReady={status !== 'loading' && launch.settled && buildChecked}
      note={launch.updating ? 'Getting the latest version…' : undefined}
      onDone={() => setDone(true)}
    />
  );
}

/**
 * One-time redirect for a returning, already-authenticated user: once the
 * session resolves on cold start, send them straight to their role's home.
 * Guests stay on the welcome flow; runs once so it never fights onboarding
 * navigation that happens after sign-up/login.
 */
function SessionRedirect() {
  const { status, user } = useAuth();
  const navState = useRootNavigationState();
  const done = useRef(false);

  useEffect(() => {
    if (!navState?.key) return; // navigation tree not mounted yet
    if (status === 'loading' || done.current) return;
    done.current = true;
    if (status === 'authed' && user) {
      router.replace(roleHome(user.role) as Href);
    }
  }, [navState?.key, status, user]);

  return null;
}

/**
 * Shows the payment page to a buyer or seller who hasn't paid this month. A
 * buyer sees it once per launch and can go on browsing. A seller can only reach
 * the orders they still have to deliver, and the money from them.
 */
function MembershipRedirect() {
  const { user, owesMembership } = useAuth();
  const navState = useRootNavigationState();
  const [screen, tab] = useSegments() as string[];
  const askedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!navState?.key || !owesMembership || !user?.emailVerifiedAt) return;
    if (user.role === 'VENDOR') {
      if (screen === '(seller-tabs)' && (tab === 'orders' || tab === 'earnings')) return;
      if (['membership', 'seller-order', 'payout-bank', 'settings', 'edit-profile', 'notification-settings', 'terms', 'privacy', 'help'].includes(screen)) return;
      router.replace('/membership' as Href);
    } else if (screen === '(tabs)' && askedFor.current !== user.id) {
      askedFor.current = user.id;
      router.push('/membership' as Href);
    }
  }, [navState?.key, owesMembership, screen, tab, user]);

  return null;
}

function AgentAccessRedirect() {
  const { user, status } = useAuth();
  const navState = useRootNavigationState();
  const [screen] = useSegments();

  useEffect(() => {
    if (!navState?.key || status !== 'authed' || user?.role !== 'AGENT' || !user.emailVerifiedAt) return;
    if (Date.parse(user.agentAccessUntil ?? '') > Date.now()) return;
    if (['agent-billing', 'settings', 'edit-profile', 'notification-settings', 'terms', 'privacy', 'help'].includes(screen)) return;
    router.replace('/agent-billing' as Href);
  }, [navState?.key, screen, status, user]);

  return null;
}
