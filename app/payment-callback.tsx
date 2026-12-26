import { useEffect } from "react";
import { Stack, router } from "expo-router";
import { StageDone } from "@/components/stage/StageDone";


/**
 * Deep-link landing for the in-app Paystack checkout. Paystack redirects to
 * `propertyloopmobile://payment-callback`; without this route the app showed an
 * "Unmatched Route" screen. Verification of the charge happens back on the
 * service-job screen (it self-heals on focus), so this screen just shows a brief
 * branded confirmation and returns the user to where they were.
 */
export default function PaymentCallbackScreen() {
  useEffect(() => {
    const t = setTimeout(() => {
      if (router.canGoBack()) router.back();
      else router.replace("/");
    }, 1100);
    return () => clearTimeout(t);
  }, []);

  return (
    <StageDone
      icon="shield-checkmark"
      title="Payment *received*"
      body="Your money is safe in escrow. Taking you back to your job…"
    >
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
    </StageDone>
  );
}
