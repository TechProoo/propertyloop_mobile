import { useCallback, useState, useSyncExternalStore } from "react";
import { useFocusEffect } from "expo-router";
import { useAuth } from "@/context/auth";
import marketplaceService, {
  type MarketplaceOrder,
  type PayoutBank,
  type ProductWithStore,
  type SellerEarnings,
  type Storefront,
} from "@/api/services/marketplace";

export type Seller = {
  /** Null until they open one. */
  store: Storefront | null;
  products: ProductWithStore[];
  orders: MarketplaceOrder[];
  earnings: SellerEarnings;
  /** Null when none is saved, undefined when we could not find out. */
  bank: PayoutBank | null | undefined;
};

// The last answer, shared by every seller screen: swiping to the next tab
// doesn't start blank, and a saved product shows everywhere at once.
let kept: { userId?: string; seller: Seller } | null = null;
const watching = new Set<() => void>();
const watch = (changed: () => void) => {
  watching.add(changed);
  return () => {
    watching.delete(changed);
  };
};
const current = () => kept;

/** Everything the seller's screens show, refreshed each time one is opened. */
export function useSeller() {
  const { user } = useAuth();
  const userId = user?.id;
  const [failed, setFailed] = useState(false);
  const last = useSyncExternalStore(watch, current, current);
  const seller = last && last.userId === userId ? last.seller : null;

  const reload = useCallback(async () => {
    try {
      const store = await marketplaceService.getMyStore();
      const [products, orders, earnings, bank] = await Promise.all([
        store ? marketplaceService.myProducts(store.slug) : [],
        marketplaceService.sellerOrders(),
        marketplaceService.sellerEarnings(),
        marketplaceService.payoutBank(),
      ]);
      kept = { userId, seller: { store, products, orders, earnings, bank } };
      watching.forEach((changed) => changed());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  /** `failed` only when there is nothing older to show instead. */
  return { seller, failed: failed && !seller, reload };
}
