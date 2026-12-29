import { Text, View } from "react-native";
import { Appear, CountUp, stagger } from "@/components/anim";
import { STAGE_TEXT_2 } from "@/components/deck/theme";
import { BankNudge, LinkRow, OpenStore, Waiting } from "@/components/seller/parts";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { useSeller } from "@/hooks/useSeller";
import { naira } from "@/lib/money";

export default function SellerEarnings() {
  const { seller, failed, reload } = useSeller();
  const e = seller?.earnings;
  // Money and a bank can outlive a store, so they show whenever they exist.
  const started = !!seller && (!!seller.store || !!e?.orders);
  return (
    <Stage
      title="Earnings"
      big="Your *earnings*"
      noBack
      extra={
        started && e ? (
          <View>
            <CountUp value={e.netNaira} format={naira} className="font-sans-bold text-display text-white" />
            <Text className="mt-1 font-sans-medium text-body" style={{ color: STAGE_TEXT_2 }}>
              Your share after commission
            </Text>
          </View>
        ) : null
      }
    >
      <StageScroll contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
        {!seller || !e ? (
          <Waiting failed={failed} onRetry={reload} />
        ) : !started ? (
          <OpenStore />
        ) : (
          <View style={{ gap: 32 }}>
            <Appear delay={stagger(0, 100)}>
              <Text accessibilityRole="header" className="mb-4 font-serif text-section text-ink">
                How it adds up
              </Text>
              <View className="rounded-3xl bg-tile p-4" style={{ gap: 16 }}>
                <Row label={e.orders === 1 ? "1 order" : `${e.orders} orders`} value={naira(e.grossNaira)} />
                <Row label="PropertyLoop commission" value={`− ${naira(e.commissionNaira)}`} />
                {e.deliveryNaira ? <Row label="Delivery fees" value={`+ ${naira(e.deliveryNaira)}`} /> : null}
                <View className="h-px bg-line" />
                <Row strong label="Your share" value={naira(e.netNaira)} />
              </View>
            </Appear>
            <Appear delay={stagger(1, 100)}>
              <Text accessibilityRole="header" className="mb-4 font-serif text-section text-ink">
                Where we pay you
              </Text>
              {seller.bank ? (
                <LinkRow
                  icon="card-outline"
                  title={seller.bank.bankName}
                  detail={`${seller.bank.accountName}, ending ${seller.bank.accountNumber.slice(-4)}`}
                  href="/payout-bank"
                />
              ) : seller.bank === null ? (
                <BankNudge />
              ) : (
                <LinkRow icon="card-outline" title="Payout bank" detail="See or change your account" href="/payout-bank" />
              )}
            </Appear>
          </View>
        )}
      </StageScroll>
    </Stage>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="flex-row items-center justify-between gap-4">
      <Text className={strong ? "font-sans-bold text-row text-ink" : "flex-1 text-row text-ink-2"}>{label}</Text>
      <Text className={strong ? "font-sans-bold text-ask text-primary" : "font-sans-semibold text-row text-ink"}>
        {value}
      </Text>
    </View>
  );
}
