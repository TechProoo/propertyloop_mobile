import { View } from "react-native";
import { Redirect, type Href } from "expo-router";
import { SwipeTabs } from "@/components/tabs/SwipeTabs";
import { useUnreadMessages } from "@/hooks/useUnreadMessages";
import { useAuth } from "@/context/auth";

// Home · Jobs · Inbox · Earnings · Profile. Order here is the swipe order.
export default function VendorTabLayout() {
  const { status } = useAuth();
  const unread = useUnreadMessages();

  // The vendor area is account-only (unlike the buyer tabs, which allow guest
  // browsing per App Store 5.1.1). A logged-out user must never see the vendor
  // dashboard/jobs/earnings/profile — even with placeholder data — so gate the
  // whole group here and send guests to welcome to log in or create an account.
  // Hooks above run unconditionally to satisfy the rules of hooks.
  if (status === "guest") return <Redirect href={"/welcome" as Href} />;
  if (status !== "authed") return null; // session still resolving; BootGate covers the screen

  return (
    <View style={{ flex: 1 }}>
      <SwipeTabs>
        <SwipeTabs.Screen
          name="index"
          options={{ title: "Home", icon: { off: "grid-outline", on: "grid" } }}
        />
        <SwipeTabs.Screen
          name="jobs"
          options={{ title: "Jobs", icon: { off: "calendar-outline", on: "calendar" } }}
        />
        <SwipeTabs.Screen
          name="inbox"
          options={{ title: "Inbox", icon: { off: "chatbubble-outline", on: "chatbubble" }, badge: unread }}
        />
        <SwipeTabs.Screen
          name="earnings"
          options={{ title: "Earnings", icon: { off: "wallet-outline", on: "wallet" } }}
        />
        <SwipeTabs.Screen
          name="profile"
          options={{ title: "Profile", icon: { off: "person-outline", on: "person" } }}
        />
      </SwipeTabs>
    </View>
  );
}
