import { View } from "react-native";
import { Redirect, type Href } from "expo-router";
import { SwipeTabs } from "@/components/tabs/SwipeTabs";
import { useUnreadMessages } from "@/hooks/useUnreadMessages";
import { useAuth } from "@/context/auth";

// Store · Products · Orders · Earnings · Inbox. Order here is the swipe order.
export default function SellerTabLayout() {
  const { status, user } = useAuth();
  const unread = useUnreadMessages();

  if (status === "guest") return <Redirect href={"/welcome" as Href} />;
  if (status !== "authed") return null; // session still resolving; BootGate covers the screen
  if (user?.role !== "VENDOR") return <Redirect href={"/(tabs)" as Href} />;

  return (
    <View style={{ flex: 1 }}>
      <SwipeTabs>
        <SwipeTabs.Screen
          name="index"
          options={{ title: "Store", icon: { off: "storefront-outline", on: "storefront" } }}
        />
        <SwipeTabs.Screen
          name="products"
          options={{ title: "Products", icon: { off: "cube-outline", on: "cube" } }}
        />
        <SwipeTabs.Screen
          name="orders"
          options={{ title: "Orders", icon: { off: "receipt-outline", on: "receipt" } }}
        />
        <SwipeTabs.Screen
          name="earnings"
          options={{ title: "Earnings", icon: { off: "wallet-outline", on: "wallet" } }}
        />
        <SwipeTabs.Screen
          name="inbox"
          options={{ title: "Inbox", icon: { off: "chatbubble-outline", on: "chatbubble" }, badge: unread }}
        />
      </SwipeTabs>
    </View>
  );
}
