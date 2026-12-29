import { useEffect, useState } from "react";
import marketplaceService, { type CartQuote } from "@/api/services/marketplace";
import { errText } from "@/lib/errText";
import { useCart } from "@/lib/storeCart";

/**
 * Prices the cart on the server, so what is shown and what is charged can't
 * disagree about delivery, discounts or fees. While a change is being priced
 * `quote` is null.
 */
export function useCartQuote(discountCode: string) {
  const lines = useCart();
  const [again, setAgain] = useState(0);
  const cart = JSON.stringify(lines.map((l) => ({ productId: l.productId, quantity: l.quantity })));
  const key = `${cart}|${discountCode}|${again}`;
  const [done, setDone] = useState<{ key: string; quote: CartQuote | null; error: string }>();

  useEffect(() => {
    if (cart === "[]") return;
    let on = true;
    // Waits out a run of taps on plus or minus.
    const wait = setTimeout(() => {
      marketplaceService
        .quote(JSON.parse(cart), discountCode || undefined)
        .then((quote) => on && setDone({ key, quote, error: "" }))
        .catch((e) => on && setDone({ key, quote: null, error: errText(e) }));
    }, 250);
    return () => {
      on = false;
      clearTimeout(wait);
    };
  }, [cart, discountCode, key]);

  const now = done?.key === key ? done : undefined;
  return {
    quote: now?.quote ?? null,
    error: now?.error ?? "",
    retry: () => setAgain((n) => n + 1),
  };
}
