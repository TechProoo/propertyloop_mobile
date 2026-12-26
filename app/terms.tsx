import { Text, View } from "react-native";
import { Stack } from "expo-router";
import { Stage, StageScroll } from "@/components/stage/Stage";


const SECTIONS: { h: string; b: string[] }[] = [
  {
    h: "1. Who we are",
    b: [
      'PropertyLoop ("we", "our") operates the PropertyLoop mobile and web platform connecting buyers, renters, agents and service vendors across Nigeria.',
      "Registered in Lagos, Nigeria. RC9151459. Office: 36 Lekki-Epe Expressway, Wing A, 2nd Floor, Lekki Swiss Mall.",
    ],
  },
  {
    h: "2. Using the service",
    b: [
      "You must be at least 18 years old to create an account. By signing up you confirm the information you provide is accurate, and you accept these Terms.",
      "Listings, vendor profiles and price data are submitted by third parties. PropertyLoop verifies identity and licence where indicated by a verified badge, but we are not the seller, landlord or vendor.",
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
    h: "4. Service Loop & escrow",
    b: [
      "When you book a vendor through Service Loop, payment is held in escrow by PropertyLoop. Funds are released to the vendor only after you confirm the work is complete.",
      "If you raise a dispute before release, our team will review evidence from both sides. Refunds and partial releases are at PropertyLoop's reasonable discretion based on that evidence.",
    ],
  },
  {
    h: "5. Fees",
    b: [
      "Buyers, renters and shortlet guests pay the price listed by the agent or vendor. PropertyLoop adds no mark-up to what you pay, and payments are processed securely through Paystack.",
      "For Service Loop bookings, PropertyLoop charges the vendor a 10% commission, deducted from the job price when escrow is released. The vendor receives the remaining 90%, and the price the customer pays is unchanged.",
      "Agent access costs ₦5,000 per month and renews automatically through Paystack until you turn off renewal. You keep access through the end of your paid period.",
    ],
  },
  {
    h: "6. Acceptable use & zero tolerance for abuse",
    b: [
      "Do not post false listings, impersonate another person, scrape data, attempt unauthorised access, or use the service for unlawful purposes.",
      "PropertyLoop has zero tolerance for objectionable content or abusive behaviour of any kind — this includes harassment, hate speech, threats, sexual content, and content that is discriminatory, defamatory, or intended to harm or intimidate another user.",
      "Every listing, message, profile and review is subject to our content filters and can be reported directly in the app. We review reports and act — including removing the offending content and suspending or permanently ejecting the responsible account — within 24 hours.",
      "You can block another user at any time from a conversation or their profile. Blocking immediately hides that user's messages and listings from you, prevents them from contacting you again, and notifies our team so we can review their account.",
      "We may suspend or terminate accounts that breach these Terms, with or without prior notice depending on severity.",
    ],
  },
  {
    h: "7. Limitation of liability",
    b: [
      "To the maximum extent permitted by Nigerian law, PropertyLoop's aggregate liability arising out of your use of the service is limited to the fees you paid us in the preceding 12 months.",
      "We are not liable for indirect or consequential losses, including loss of profit, reputation or expected gains from a property transaction.",
    ],
  },
  {
    h: "8. Changes",
    b: [
      "We may update these Terms. If a change is material, we will notify you in-app or by email at least 14 days before it takes effect.",
    ],
  },
  {
    h: "9. Governing law",
    b: [
      "These Terms are governed by the laws of the Federal Republic of Nigeria. Disputes will be resolved in the courts of Lagos State.",
    ],
  },
  {
    h: "10. Contact",
    b: ["Questions about these Terms: support.propertyloop@propertyloop.ng."],
  },
];

export default function TermsScreen() {
  return (
    <Stage
      title="Terms of service"
      big="Terms of *service*"
      body="Last updated · 22 Jul 2026 · v3.5"
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StageScroll
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        <Text className="text-[13px] text-ink-2 mt-3 leading-5">
          Please read these Terms carefully, as they govern your use of the
          PropertyLoop platform. By signing up or continuing to use the app, you
          agree to be bound by them.
        </Text>

        {SECTIONS.map((s) => (
          <View key={s.h} className="mt-6">
            <Text className="text-[14px] font-sans-bold text-ink">{s.h}</Text>
            {s.b.map((p, i) => (
              <Text key={i} className="text-[12.5px] text-ink-2 mt-2 leading-5">
                {p}
              </Text>
            ))}
          </View>
        ))}

        <Text className="text-[11px] text-ink-3 mt-8 text-center leading-4">
          © 2026 PropertyLoop. All rights reserved.
        </Text>
      </StageScroll>
    </Stage>
  );
}
