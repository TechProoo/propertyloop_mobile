import { useState } from "react";
import { View } from "react-native";
import { Appear, stagger } from "@/components/anim";
import { OpenStore, OrderRow, Waiting, orderState } from "@/components/seller/parts";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { StageTabs } from "@/components/stage/StageTabs";
import { SwipeArea } from "@/components/tabs/SwipeArea";
import { EmptyScene } from "@/components/ui/EmptyScene";
import { useSeller } from "@/hooks/useSeller";
import { shareStore } from "@/lib/seller";

const TABS = [
  { id: "todo", label: "To deliver", empty: "Nothing to deliver", hint: "New orders show here the moment they are paid for." },
  { id: "done", label: "Delivered", empty: "Nothing delivered yet", hint: "Open an order and mark it as delivered once it has arrived." },
  { id: "stopped", label: "Problems", empty: "No problems", hint: "Orders that were refunded, or that a buyer reported, show here." },
] as const;
type Tab = (typeof TABS)[number]["id"];

export default function SellerOrders() {
  const { seller, failed, reload } = useSeller();
  const [tab, setTab] = useState<Tab>("todo");
  const store = seller?.store;
  const orders = seller?.orders ?? [];
  const inTab = (t: Tab) => orders.filter((o) => orderState(o).stage === t);
  const shown = inTab(tab);
  const now = TABS.find((t) => t.id === tab)!;

  return (
    <Stage
      title="Orders"
      big="Your *orders*"
      noBack
      fixed
      extra={
        orders.length > 0 ? (
          <StageTabs
            tabs={TABS.map((t) => ({ id: t.id, label: t.label, count: inTab(t.id).length }))}
            value={tab}
            onChange={setTab}
          />
        ) : null
      }
    >
      <StageScroll contentContainerStyle={{ paddingBottom: 24 }}>
        {orders.length > 0 ? (
          <SwipeArea
            index={TABS.findIndex((t) => t.id === tab)}
            count={TABS.length}
            onChange={(i) => setTab(TABS[i].id)}
            style={{ minHeight: 464 }}
          >
            <View className="px-4" style={{ gap: 8 }}>
              {shown.map((o, i) => (
                <Appear key={o.id} delay={stagger(Math.min(i, 8))}>
                  <OrderRow order={o} />
                </Appear>
              ))}
              {shown.length === 0 && <EmptyScene icon="receipt-outline" title={now.empty} body={now.hint} />}
            </View>
          </SwipeArea>
        ) : (
          <View className="px-4">
            {!seller ? (
              <Waiting failed={failed} onRetry={reload} />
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
          </View>
        )}
      </StageScroll>
    </Stage>
  );
}
