import { Platform } from "react-native";

/** Features that can be switched off without removing their code. */

/**
 * Product Marketplace — branded vendor storefronts selling furniture,
 * materials, décor and more, with an in-app cart and Paystack checkout.
 * Mirrors the website marketplace for buyers; vendors manage their store on
 * the web. Turned on 18 October 2026.
 */
export const PRODUCT_MARKETPLACE = true;

/**
 * Whether the app may show the agent plan's price and take payment for it.
 * Never on iPhone: Apple only allows its own payments for a plan that unlocks
 * features (App Store rule 3.1.1), and the app may not point to another way to
 * pay either. Agents pay on the website; the app just checks for access.
 */
export const SELLS_AGENT_PLAN = Platform.OS !== "ios";
