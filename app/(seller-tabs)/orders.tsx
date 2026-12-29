import { View } from "react-native";
import { Appear, stagger } from "@/components/anim";
import { OpenStore, OrderRow, Waiting } from "@/components/seller/parts";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { EmptyScene } from "@/components/ui/EmptyScene";
import { useSeller } from "@/hooks/useSeller";
import { shareStore } from "@/lib/seller";

export default function SellerOrders() {
  const { seller, failed, reload } = useSeller();
  const store = seller?.store;
  return (
    <Stage
      title="Orders"
      big="Your *orders*"
      body={seller?.orders.length ? "Everything people have paid for, newest first." : undefined}
      noBack
    >
      <StageScroll contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
        {!seller ? (
          <Waiting failed={failed} onRetry={reload} />
        ) : seller.orders.length > 0 ? (
          <View style={{ gap: 8 }}>
            {seller.orders.map((o, i) => (
              <Appear key={o.id} delay={stagger(Math.min(i, 8))}>
                <OrderRow order={o} />
              </Appear>
            ))}
          </View>
        ) : !store ? (
          <OpenStore />
        ) : (
          <EmptyScene
            icon="receipt-outline"
            title="Your first order"
            body="When someone buys, you’ll see what they bought, where it goes and their phone number."
            action="Share my store"
            onAction={() => shareStore(store)}
          />
        )}
      </StageScroll>
    </Stage>
  );
}
