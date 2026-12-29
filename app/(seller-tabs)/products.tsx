import { useState } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, type Href } from "expo-router";
import { Appear, PressableScale, stagger } from "@/components/anim";
import { LIME, LIME_INK } from "@/components/deck/theme";
import { MyProduct, OpenStore, Waiting } from "@/components/seller/parts";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { StageTabs } from "@/components/stage/StageTabs";
import { SwipeArea } from "@/components/tabs/SwipeArea";
import { EmptyScene } from "@/components/ui/EmptyScene";
import { useSeller } from "@/hooks/useSeller";
import { tapLight } from "@/lib/haptics";

const TABS = [
  { id: "all", label: "All" },
  { id: "in", label: "In stock" },
  { id: "out", label: "Sold out" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const add = () => router.push("/product-form" as Href);

export default function SellerProducts() {
  const { seller, failed, reload } = useSeller();
  const [tab, setTab] = useState<Tab>("all");
  const products = seller?.products ?? [];
  const inTab = (t: Tab) => products.filter((p) => t === "all" || p.inStock === (t === "in"));
  const shown = inTab(tab);

  return (
    <Stage
      title="Products"
      big="Your *products*"
      noBack
      fixed
      aside={
        seller?.store ? (
          <PressableScale
            onPress={() => {
              tapLight();
              add();
            }}
            activeScale={0.9}
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: LIME,
              alignItems: "center",
              justifyContent: "center",
            }}
            accessibilityRole="button"
            accessibilityLabel="Add a product"
          >
            <Ionicons name="add" size={24} color={LIME_INK} />
          </PressableScale>
        ) : null
      }
      extra={
        products.length > 0 ? (
          <StageTabs tabs={TABS.map((t) => ({ ...t, count: inTab(t.id).length }))} value={tab} onChange={setTab} />
        ) : null
      }
    >
      <StageScroll contentContainerStyle={{ paddingBottom: 24 }}>
        {!seller || !seller.store || products.length === 0 ? (
          <View className="px-4">
            {!seller ? (
              <Waiting failed={failed} onRetry={reload} />
            ) : !seller.store ? (
              <OpenStore />
            ) : (
              <EmptyScene
                icon="cube-outline"
                title="Fill your shelf"
                body="Add a photo, a price and a line about it to start selling."
                action="Add a product"
                onAction={add}
              />
            )}
          </View>
        ) : (
          <SwipeArea
            index={TABS.findIndex((t) => t.id === tab)}
            count={TABS.length}
            onChange={(i) => setTab(TABS[i].id)}
            style={{ minHeight: 464 }}
          >
            <View className="px-4" style={{ gap: 8 }}>
              {shown.map((p, i) => (
                <Appear key={p.id} delay={stagger(Math.min(i, 8))}>
                  <MyProduct product={p} />
                </Appear>
              ))}
              {shown.length === 0 && (
                <EmptyScene
                  icon="cube-outline"
                  title={tab === "out" ? "Nothing has sold out" : "Nothing in stock"}
                  body={tab === "out" ? "Products you mark as sold out show here." : "Open a product to put it back in stock."}
                />
              )}
            </View>
          </SwipeArea>
        )}
      </StageScroll>
    </Stage>
  );
}
