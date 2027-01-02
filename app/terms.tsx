import { SELLS_AGENT_PLAN } from "@/config/features";
import { Text, View } from "react-native";
import { Stack } from "expo-router";
import { Stage, StageScroll } from "@/components/stage/Stage";


const SECTIONS: { h: string; b: string[] }[] = [
  {
    h: "1. Who we are",
    b: [
      'PropertyLoop ("we", "our") operates the PropertyLoop mobile and web platform connecting buyers, renters, agents and marketplace sellers across Nigeria.',
      "Registered in Lagos, Nigeria. RC9151459. Office: 36 Lekki-Epe Expressway, Wing A, 2nd Floor, Lekki Swiss Mall.",
    ],
  },
  {
    h: "2. Using the service",
    b: [
      "You must be at least 18 years old to create an account. By signing up you confirm the information you provide is accurate, and you accept these Terms.",
      "Listings, store pages and price data are submitted by third parties. PropertyLoop verifies identity and licence where indicated by a verified badge, but we are not the seller or landlord.",
    ],
  },
  {
    h: "3. Offers, viewings & rentals",
    b: [
      "Offers and viewing requests made through PropertyLoop are non-binding until both parties sign the relevant off-platform contract (e.g. tenancy agreement, sale deed).",
      "PropertyLoop facilitates introductions and coordination but is not party to the underlying property transaction.",
    ],
  },
  {
    h: "4. Fees",
    b: [
      "Buyers, renters and shortlet guests pay the price listed by the agent. PropertyLoop adds no mark-up to what you pay, and payments are processed securely through Paystack.",
      ...(SELLS_AGENT_PLAN
        ? [
            "Browsing without an account is free. Using an account costs ₦5,000 per month for buyers, renters, marketplace sellers and agents. You pay by bank transfer through Paystack, one month at a time, and it does not renew automatically. Agents who subscribed by card renew monthly until they turn off renewal.",
            "When your paid month ends you need to pay again to use your account. You can still see stays and orders you already paid for, and sellers can still deliver and be paid for orders they already have.",
          ]
        : []),
    ],
  },
  {
    h: "5. Acceptable use & zero tolerance for abuse",
    b: [
      "Do not post false listings, impersonate another person, scrape data, attempt unauthorised access, or use the service for unlawful purposes.",
      "PropertyLoop has zero tolerance for objectionable content or abusive behaviour of any kind — this includes harassment, hate speech, threats, sexual content, and content that is discriminatory, defamatory, or intended to harm or intimidate another user.",
      "Every listing, message, profile and review is subject to our content filters and can be reported directly in the app. We review reports and act — including removing the offending content and suspending or permanently ejecting the responsible account — within 24 hours.",
      "You can block another user at any time from a conversation or their profile. Blocking immediately hides that user's messages and listings from you, prevents them from contacting you again, and notifies our team so we can review their account.",
      "We may suspend or terminate accounts that breach these Terms, with or without prior notice depending on severity.",
    ],
  },
  {
    h: "6. Limitation of liability",
    b: [
      "To the maximum extent permitted by Nigerian law, PropertyLoop's aggregate liability arising out of your use of the service is limited to the fees you paid us in the preceding 12 months.",
      "We are not liable for indirect or consequential losses, including loss of profit, reputation or expected gains from a property transaction.",
    ],
  },
  {
    h: "7. Changes",
    b: [
      "We may update these Terms. If a change is material, we will notify you in-app or by email at least 14 days before it takes effect.",
    ],
  },
  {
    h: "8. Governing law",
    b: [
      "These Terms are governed by the laws of the Federal Republic of Nigeria. Disputes will be resolved in the courts of Lagos State.",
    ],
  },
  {
    h: "9. Contact",
    b: ["Questions about these Terms: support.propertyloop@propertyloop.ng."],
  },
];

export default function TermsScreen() {
  return (
    <Stage
      title="Terms of service"
      big="Terms of *service*"
      body="Last updated · 26 Dec 2026 · v3.6"
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StageScroll
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        <Text className="text-body text-ink-2 mt-4">
          Please read these Terms carefully, as they govern your use of the
          PropertyLoop platform. By signing up or continuing to use the app, you
          agree to be bound by them.
        </Text>

        {SECTIONS.map((s) => (
          <View key={s.h} className="mt-6">
            <Text className="text-row font-sans-semibold text-ink">{s.h}</Text>
            {s.b.map((p, i) => (
              <Text key={i} className="text-body text-ink-2 mt-2">
                {p}
              </Text>
            ))}
          </View>
        ))}

        <Text className="text-note text-ink-3 mt-8 text-center">
          © 2026 PropertyLoop. All rights reserved.
        </Text>
      </StageScroll>
    </Stage>
  );
}
