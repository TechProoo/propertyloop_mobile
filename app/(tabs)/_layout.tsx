import { View } from "react-native";
import { SwipeTabs } from "@/components/tabs/SwipeTabs";
import { useUnreadMessages } from "@/hooks/useUnreadMessages";
import { GuestLeadPrompt } from "@/components/GuestLeadPrompt";

// Home · Saved · Inbox · Account in the bar, with Explore (search) as its own
// circle beside it. Order here is the order you swipe through.
export default function TabLayout() {
  const unread = useUnreadMessages();

  return (
    <View style={{ flex: 1 }}>
      <SwipeTabs separateLast>
        <SwipeTabs.Screen
          name="index"
          options={{ title: "Home", icon: { off: "home-outline", on: "home" } }}
        />
        <SwipeTabs.Screen
          name="saved"
          options={{ title: "Saved", icon: { off: "heart-outline", on: "heart" } }}
        />
        <SwipeTabs.Screen
          name="inbox"
          options={{ title: "Inbox", icon: { off: "chatbubble-outline", on: "chatbubble" }, badge: unread }}
        />
        <SwipeTabs.Screen
          name="account"
          options={{ title: "Account", icon: { off: "person-outline", on: "person" } }}
        />
        <SwipeTabs.Screen
          name="explore"
          options={{ title: "Explore", icon: { off: "search-outline", on: "search" } }}
        />
      </SwipeTabs>

      {/* Asks a guest for their details 15s in. No-ops for signed-in buyers,
          who share these tabs. */}
      <GuestLeadPrompt />
    </View>
  );
}
