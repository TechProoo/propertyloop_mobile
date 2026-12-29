// Put a product on the shelf, or change one (?id=).
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { runOnUI, scrollTo, useAnimatedRef } from "react-native-reanimated";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import marketplaceService, {
  type ProductPayload,
  type ProductWithStore,
} from "@/api/services/marketplace";
import { AddTile, Chip, Group, Note, Problem } from "@/components/form/Controls";
import { HouseLights } from "@/components/form/HouseLights";
import { LiveArea } from "@/components/form/LiveArea";
import { LiveField } from "@/components/form/LiveField";
import { PhotoPicker } from "@/components/form/PhotoPicker";
import { SubmitButton } from "@/components/form/SubmitButton";
import { BADGES, DoneButtons, OpenStore, ProductPreview, Waiting } from "@/components/seller/parts";
import { Stage, StageScroll, goBack } from "@/components/stage/Stage";
import { StageDone } from "@/components/stage/StageDone";
import { EmptyScene } from "@/components/ui/EmptyScene";
import { useSeller } from "@/hooks/useSeller";
import { Alert } from "@/lib/dialog";
import { errText } from "@/lib/errText";
import { tapSuccess } from "@/lib/haptics";
import { nairaWords, withCommas } from "@/lib/naira";
import { pickPhotos, takePhoto } from "@/lib/seller";

const MAX_PHOTOS = 6;
const leave = () => goBack("/(seller-tabs)/products" as Href);
const digits = (t: string) => t.replace(/\D/g, "").replace(/^0+(?=\d)/, "");

export default function ProductFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { seller, failed, reload } = useSeller();
  // Goes up for "Add another", which starts a clean form.
  const [round, setRound] = useState(0);
  const product = id ? seller?.products.find((p) => p.id === id) : undefined;

  // Once open, the form keeps its place even if the refresh behind it changes.
  const [opened, setOpened] = useState(false);
  const canOpen = !!seller?.store && (!id || !!product);
  if (canOpen && !opened) setOpened(true);

  if (!opened) {
    return (
      <Stage title={id ? "Edit product" : "New product"} close onBack={leave}>
        <Stack.Screen options={{ headerShown: false }} />
        <View className="p-4">
          {!seller ? (
            <Waiting failed={failed} onRetry={reload} />
          ) : !seller.store ? (
            <OpenStore />
          ) : (
            <EmptyScene
              icon="cube-outline"
              title="This product is gone"
              body="It may have been removed from your store."
              action="See my products"
              onAction={() => router.replace("/(seller-tabs)/products" as Href)}
            />
          )}
        </View>
      </Stage>
    );
  }
  return (
    <ProductForm
      key={round}
      saved={product}
      store={seller?.store?.category ?? ""}
      used={seller?.products.map((p) => p.category) ?? []}
      onAnother={() => setRound((n) => n + 1)}
      onChanged={reload}
    />
  );
}

function ProductForm({
  saved,
  store,
  used,
  onAnother,
  onChanged,
}: {
  saved?: ProductWithStore;
  /** What the store sells, offered as the first category. */
  store: string;
  used: string[];
  onAnother: () => void;
  /** Brings the seller's other screens up to date. */
  onChanged: () => Promise<void>;
}) {
  const [product] = useState(saved);
  const [photos, setPhotos] = useState<string[]>(
    product ? [...new Set([product.image, ...(product.gallery ?? [])])] : [],
  );
  const [form, setForm] = useState({
    name: product?.name ?? "",
    category: product?.category ?? (store === "Other" ? "" : store),
    price: product ? String(product.priceNaira) : "",
    oldPrice: product?.compareAtNaira ? String(product.compareAtNaira) : "",
    description: product?.description ?? "",
    stock: product?.stockQty !== undefined ? String(product.stockQty) : "",
    tag: product?.tag as ProductPayload["tag"],
    inStock: product?.inStock ?? true,
    bulk: product?.bulkEligible ?? false,
  });
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const [tries, setTries] = useState(0);
  const [sending, setSending] = useState("");
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState<ProductWithStore | null>(null);
  const scroller = useAnimatedRef<Animated.ScrollView>();

  const price = Number(form.price) || 0;
  const oldPrice = Number(form.oldPrice) || 0;
  const missing = {
    photos: !photos.length,
    name: !form.name.trim(),
    category: !form.category.trim(),
    price: price < 1,
    oldPrice: !!oldPrice && oldPrice <= price,
    description: !form.description.trim(),
  };
  const ready = !Object.values(missing).some(Boolean);
  const nudge = (field: keyof typeof missing) => (missing[field] ? tries : 0);
  const wrong = (field: keyof typeof missing) => tries > 0 && missing[field];
  const categories = useMemo(() => [...new Set([store, ...used])].filter((c) => c && c !== "Other"), [store, used]);

  const add = (more: string[]) => setPhotos((p) => [...new Set([...p, ...more])].slice(0, MAX_PHOTOS));

  const save = async () => {
    if (!ready) {
      setTries((n) => n + 1);
      const y = missing.photos || missing.name || missing.category ? (missing.photos ? 240 : 560) : 880;
      runOnUI(() => {
        "worklet";
        scrollTo(scroller, 0, y, true);
      })();
      return;
    }
    setProblem("");
    try {
      const urls = [...photos];
      for (const [i, uri] of photos.entries()) {
        if (uri.startsWith("http")) continue;
        setSending(photos.length === 1 ? "Sending your photo" : `Sending photo ${i + 1} of ${photos.length}`);
        urls[i] = await marketplaceService.uploadPhoto(uri);
        // Remembered, so trying again doesn't send it twice.
        setPhotos([...urls]);
      }
      setSending(product ? "Saving your changes" : "Putting it on the shelf");
      // On an edit, null clears what was there. A new product just leaves it out.
      const none = product ? null : undefined;
      const payload: ProductPayload = {
        name: form.name.trim(),
        description: form.description.trim(),
        priceNaira: price,
        category: form.category.trim(),
        coverImage: urls[0],
        gallery: urls.slice(1),
        inStock: form.inStock,
        bulkEligible: form.bulk,
        compareAtNaira: oldPrice || none,
        stockQty: form.stock ? Number(form.stock) : none,
        tag: form.tag ?? none,
      };
      const next = product
        ? await marketplaceService.updateProduct(product.id, payload)
        : await marketplaceService.createProduct(payload);
      // Or opening it again straight away would show, and could save, the old one.
      await onChanged();
      tapSuccess();
      setDone(next);
    } catch (e) {
      setProblem(errText(e));
    } finally {
      setSending("");
    }
  };

  const remove = () =>
    Alert.alert("Remove this product?", `${product!.name} will leave your store. Past orders keep it.`, [
      { text: "Keep it", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          setSending("Removing it");
          try {
            await marketplaceService.removeProduct(product!.id);
            await onChanged();
            leave();
          } catch (e) {
            setProblem(errText(e));
          } finally {
            setSending("");
          }
        },
      },
    ]);

  if (done) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
        <StageDone
          photo={done.image}
          title={product ? "Changes *saved*" : "It’s on the *shelf*"}
          body={product ? "Buyers see the new details now." : `Buyers can find ${done.name} in the marketplace now.`}
        >
          {product ? (
            <DoneButtons main="Done" onMain={leave} />
          ) : (
            <DoneButtons
              main="Add another"
              onMain={onAnother}
              other="See my products"
              onOther={() => router.replace("/(seller-tabs)/products" as Href)}
            />
          )}
        </StageDone>
      </>
    );
  }

  return (
    <Stage
      title={product ? "Edit product" : "New product"}
      big={product ? "Edit your *product*" : "What are you *selling*?"}
      body={product ? "Changes show as soon as you save." : "Clear photos on a plain background sell best."}
      aside={
        <HouseLights
          lit={[!missing.photos, !missing.name && !missing.category, !missing.price && !missing.oldPrice, !missing.description]}
        />
      }
      close
      onBack={leave}
      bottom
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StageScroll
        scroller={scroller}
        keyboardOffset={28}
        keyboardDismissMode="interactive"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
      >
        <View style={{ marginBottom: 32 }}>
          <ProductPreview
            draft={{
              photo: photos[0],
              name: form.name,
              category: form.category,
              price,
              oldPrice,
              badge: form.tag ? BADGES[form.tag] : undefined,
              inStock: form.inStock,
            }}
          />
        </View>
        <Group title="Photos" hint="The first one is the cover.">
          <View>
            <PhotoPicker
              photos={photos}
              max={MAX_PHOTOS}
              nudge={nudge("photos")}
              wrong={wrong("photos")}
              onAdd={async () => add(await pickPhotos({ limit: MAX_PHOTOS - photos.length }))}
              onChange={setPhotos}
            />
            {photos.length ? (
              <Note text={`${photos.length} of ${MAX_PHOTOS} added`} />
            ) : (
              <Note bad text={wrong("photos") && "Add at least one photo"} />
            )}
          </View>
          {photos.length < MAX_PHOTOS && (
            <AddTile
              icon="camera-outline"
              label="Take a photo"
              hint="Use your camera now"
              onPress={async () => add(await takePhoto())}
            />
          )}
        </Group>
        <Group title="What is it?" at={1}>
          <View>
            <LiveField
              label="Product name"
              icon="cube-outline"
              value={form.name}
              valid={!missing.name}
              nudge={nudge("name")}
              onChangeText={(name) => set({ name })}
              placeholder="Oak coffee table"
              autoCapitalize="sentences"
              maxLength={140}
            />
            <Note bad text={wrong("name") && "Name your product"} />
          </View>
          <View>
            <LiveField
              label="Category"
              icon="albums-outline"
              value={form.category}
              valid={!missing.category}
              nudge={nudge("category")}
              onChangeText={(category) => set({ category })}
              placeholder="Living room"
              autoCapitalize="sentences"
              maxLength={80}
            />
            <Note bad text={wrong("category") && "Say what kind of product it is"} />
          </View>
          {categories.length > 0 && (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {categories.map((c) => (
                <Chip key={c} label={c} on={form.category === c} onPress={() => set({ category: c })} />
              ))}
            </View>
          )}
        </Group>
        <Group title="How much?" at={2}>
          <View>
            <LiveField
              label="Price (₦)"
              icon="cash-outline"
              value={withCommas(form.price)}
              valid={!missing.price}
              nudge={nudge("price")}
              onChangeText={(t) => set({ price: digits(t).slice(0, 10) })}
              placeholder="85,000"
              keyboardType="number-pad"
            />
            {price ? <Note text={nairaWords(price)} /> : <Note bad text={wrong("price") && "Enter the price"} />}
          </View>
          <View>
            <LiveField
              label="Old price (optional)"
              icon="pricetag-outline"
              value={withCommas(form.oldPrice)}
              valid={oldPrice > price}
              nudge={nudge("oldPrice")}
              onChangeText={(t) => set({ oldPrice: digits(t).slice(0, 10) })}
              placeholder="100,000"
              keyboardType="number-pad"
            />
            {missing.oldPrice ? (
              <Note bad text="It should be more than the price now" />
            ) : (
              <Note
                text={
                  oldPrice > 0 &&
                  price > 0 &&
                  `Buyers see it crossed out, ${Math.round((1 - price / oldPrice) * 100)}% off`
                }
              />
            )}
          </View>
        </Group>
        <Group title="Describe it" at={3}>
          <View>
            <LiveArea
              label="Description"
              icon="reader-outline"
              value={form.description}
              onChangeText={(description) => set({ description })}
              placeholder="Size, material, colour, and what comes in the box."
              maxLength={4000}
            />
            <Note bad text={wrong("description") && "Describe it in a line or two"} />
          </View>
        </Group>
        <Group title="On the shelf" at={4}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Chip label="In stock" on={form.inStock} onPress={() => set({ inStock: !form.inStock })} />
            <Chip label="I can supply in bulk" on={form.bulk} onPress={() => set({ bulk: !form.bulk })} />
          </View>
          <View>
            <LiveField
              label="How many you have (optional)"
              icon="layers-outline"
              value={form.stock}
              valid={!!form.stock}
              onChangeText={(t) => {
                const stock = digits(t).slice(0, 6);
                // Typing a count says whether there is any left.
                set(stock ? { stock, inStock: Number(stock) > 0 } : { stock });
              }}
              placeholder="12"
              keyboardType="number-pad"
            />
            <Note text={!!form.stock && "It goes down as people buy. At 0 the product shows as sold out."} />
          </View>
          <View>
            <Text className="font-sans-semibold text-row text-ink-2">Badge (optional)</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
              {(Object.keys(BADGES) as (keyof typeof BADGES)[]).map((t) => (
                <Chip
                  key={t}
                  label={BADGES[t]}
                  on={form.tag === t}
                  onPress={() => set({ tag: form.tag === t ? undefined : t })}
                />
              ))}
            </View>
          </View>
        </Group>
        <View style={{ gap: 16 }}>
          <Problem text={problem} />
          <SubmitButton
            label={product ? "Save changes" : "Put it on the shelf"}
            busyLabel={sending}
            ready={ready}
            busy={!!sending}
            onPress={save}
          />
          {product && !sending ? (
            <Pressable onPress={remove} accessibilityRole="button" className="h-12 items-center justify-center active:opacity-60">
              <Text className="font-sans-bold text-row" style={{ color: "#b3261e" }}>
                Remove from my store
              </Text>
            </Pressable>
          ) : null}
        </View>
      </StageScroll>
    </Stage>
  );
}
