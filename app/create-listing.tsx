import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Animated, {
  FadeInDown,
  FadeInLeft,
  FadeInRight,
  SlideInDown,
  ZoomIn,
  runOnUI,
  scrollTo,
  useAnimatedRef,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import { Alert } from "@/lib/dialog";
import { Stack, router, useLocalSearchParams, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { compatibleImageAssets } from "@/lib/imagePickerOptions";
import * as DocumentPicker from "expo-document-picker";
import {
  RichEditor,
  RichToolbar,
  actions,
} from "react-native-pell-rich-editor";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import {
  CREATE_LISTING_AMENITIES,
  CREATE_LISTING_TYPES,
} from "@/mocks/agent";
import agentsService from "@/api/services/agents";
import { useAuth } from "@/context/auth";
import listingsService from "@/api/services/listings";
import type { DocumentType, ListingType } from "@/api/types";
import { Stage, StageScroll, StageWords } from "@/components/stage/Stage";
import { StageStatusBar } from "@/components/deck/StageStatusBar";
import { LIME, LIME_INK, STAGE, STAGE_SOFT, STAGE_TEXT_2 } from "@/components/deck/theme";
import { PressableScale, SPRING } from "@/components/anim";
import { AddTile, Chip, FileRow, Group, Note, Segmented, Shake, Stepper } from "@/components/form/Controls";
import { HouseLights } from "@/components/form/HouseLights";
import { ListingPreview, type Draft } from "@/components/form/ListingPreview";
import { LiveField } from "@/components/form/LiveField";
import { PhotoPicker } from "@/components/form/PhotoPicker";
import { SubmitButton } from "@/components/form/SubmitButton";
import { tapLight, tapSelection, tapSuccess } from "@/lib/haptics";
import { nairaWords, withCommas } from "@/lib/naira";
import { INDEPENDENT_AGENT } from "@/lib/profileGaps";

const TYPE_TO_ID: Record<string, string> = {
  SALE: "sale",
  RENT: "rent",
  SHORTLET: "shortlet",
};

const PRIMARY = "#1f6f43";
const INK = "#1a2120";
const INK_2 = "#4d524f";

const STEPS = ["Basics", "Media", "Details", "Publish"] as const;
type Step = (typeof STEPS)[number];

const TYPE_ICONS: Record<string, "home-outline" | "key-outline" | "moon-outline"> = {
  sale: "home-outline",
  rent: "key-outline",
  shortlet: "moon-outline",
};
const TYPES = CREATE_LISTING_TYPES.map((t) => ({ ...t, icon: TYPE_ICONS[t.id] }));

const MAX_PHOTOS = 8;
const MAX_VIDEOS = 3;
const MAX_DOCS = 6;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // backend video presign cap
const MAX_DOC_BYTES = 10 * 1024 * 1024; // backend doc presign cap

// A local (not-yet-uploaded) or already-hosted video.
type VideoItem = { uri: string; mimeType?: string };

// A title document. `existingId` is set for docs already attached to the
// listing (edit mode) — those are removed via the API, never re-uploaded.
type DocItem = {
  key: string;
  uri: string;
  name: string;
  type: DocumentType;
  mimeType?: string;
  existingId?: string;
};

const DOC_TYPE_ORDER: DocumentType[] = [
  "C_OF_O",
  "SURVEY_PLAN",
  "BUILDING_PERMIT",
  "RECEIPT",
];
const DOC_TYPE_LABELS: Record<DocumentType, string> = {
  C_OF_O: "C of O",
  SURVEY_PLAN: "Survey Plan",
  BUILDING_PERMIT: "Building Permit",
  RECEIPT: "Receipt",
};

// Best-effort initial category from the file name (the agent can change it).
const inferDocType = (name: string): DocumentType => {
  const n = name.toLowerCase();
  if (n.includes("survey")) return "SURVEY_PLAN";
  if (n.includes("permit")) return "BUILDING_PERMIT";
  if (n.includes("receipt")) return "RECEIPT";
  return "C_OF_O";
};

const PROPERTY_TYPES = [
  "Apartment",
  "House",
  "Duplex",
  "Bungalow",
  "Terrace",
  "Penthouse",
  "Studio",
  "Land",
];

const TYPE_MAP: Record<string, ListingType> = {
  sale: "SALE",
  rent: "RENT",
  shortlet: "SHORTLET",
};
const PERIOD_MAP: Record<string, string | undefined> = {
  sale: undefined,
  rent: "/yr",
  shortlet: "/night",
};

export default function CreateListingScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const isEdit = !!id;
  const [loadingEdit, setLoadingEdit] = useState(!!id);
  const { refreshUser } = useAuth();
  // Signup doesn't ask for these, so the first listing does. Which ones are
  // missing is fixed on load, so a field doesn't vanish as it is typed into.
  const [asks, setAsks] = useState({ phone: false, agency: false });
  const [phone, setPhone] = useState("");
  const [agency, setAgency] = useState("");
  const insets = useSafeAreaInsets();

  const [step, setStep] = useState<Step>("Basics");
  const [type, setType] = useState("sale");
  const [title, setTitle] = useState("");
  const [propertyType, setPropertyType] = useState("Apartment");
  const [address, setAddress] = useState("");
  const [area, setArea] = useState("");
  const [submitting, setSubmitting] = useState(false);
  // What is being sent right now, e.g. "Sending photo 2 of 5".
  const [sending, setSending] = useState("");
  const [done, setDone] = useState<{ note: string } | null>(null);
  // Goes up each time Continue is refused, so the fields at fault shake again.
  const [tries, setTries] = useState(0);
  const [forward, setForward] = useState(true);
  const scroller = useAnimatedRef<Animated.ScrollView>();
  const [price, setPrice] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [docs, setDocs] = useState<DocItem[]>([]);
  // Ids of already-attached documents the agent removed while editing.
  const [removedDocIds, setRemovedDocIds] = useState<string[]>([]);
  const [beds, setBeds] = useState("3");
  const [baths, setBaths] = useState("3");
  const [sqm, setSqm] = useState("");
  const [year, setYear] = useState("");
  const [amenities, setAmenities] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  // Rich description editor (HTML in/out — matches the website's Quill).
  const richRef = useRef<RichEditor>(null);

  useEffect(() => {
    if (id) return;
    let active = true;
    agentsService
      .getMe()
      .then((me) => {
        if (active) setAsks({ phone: !me?.phone?.trim(), agency: !me?.agency?.trim() });
      })
      .catch(() => {}); // the server checks the agency again on publish
    return () => {
      active = false;
    };
  }, [id]);

  // Editing: load the real listing and prefill every field.
  useEffect(() => {
    if (!id) return;
    let active = true;
    listingsService
      .getById(id)
      .then((l) => {
        if (!active) return;
        setType(TYPE_TO_ID[l.type] ?? "sale");
        setTitle(l.title);
        setPropertyType(l.propertyType || "Apartment");
        setAddress(l.address ?? "");
        setArea(l.location);
        setPrice(String(l.priceNaira));
        setBeds(String(l.beds));
        setBaths(String(l.baths));
        setSqm(l.sqft ?? "");
        setYear(l.yearBuilt ?? "");
        setAmenities(l.features ?? []);
        setExtras((l.features ?? []).filter((f) => !CREATE_LISTING_AMENITIES.includes(f)));
        setDescription(l.description ?? "");
        setPhotos(l.images?.length ? l.images : l.coverImage ? [l.coverImage] : []);
        setVideos((l.videoUrls ?? []).map((uri) => ({ uri })));
        setDocs(
          (l.documents ?? [])
            .filter((d) => !!d.url)
            .map((d) => ({
              key: d.id,
              uri: d.url as string,
              name: d.name,
              type: d.type,
              existingId: d.id,
            })),
        );
      })
      .catch(() => {})
      .finally(() => active && setLoadingEdit(false));
    return () => {
      active = false;
    };
  }, [id]);

  // Upload only newly-picked (local) photos; keep already-hosted URLs as-is.
  // Sequential, not parallel: mobile radios drop concurrent upload streams
  // (intermittent connection resets), so one-at-a-time is far more reliable.
  const resolvePhotos = async () => {
    const urls: string[] = [];
    for (const [i, u] of photos.entries()) {
      setSending(`Sending photo ${i + 1} of ${photos.length}`);
      urls.push(u.startsWith("http") ? u : await listingsService.uploadPhoto(u));
    }
    return urls;
  };

  // Same sequential strategy as photos — upload only newly-picked videos.
  const resolveVideos = async () => {
    const urls: string[] = [];
    for (const [i, v] of videos.entries()) {
      setSending(`Sending video ${i + 1} of ${videos.length}`);
      urls.push(
        v.uri.startsWith("http")
          ? v.uri
          : await listingsService.uploadVideo(v.uri, { type: v.mimeType }),
      );
    }
    return urls;
  };

  // Documents are attached after the listing exists (they need its id).
  // In edit mode, remove the ones the agent deleted and upload any new ones.
  const syncDocuments = async (listingId: string) => {
    for (const docId of removedDocIds) {
      await listingsService.removeDocument(listingId, docId);
    }
    for (const d of docs) {
      if (d.existingId) continue; // already attached
      const url = await listingsService.uploadDocument(d.uri, {
        name: d.name,
        type: d.mimeType,
      });
      await listingsService.addDocument(listingId, {
        name: d.name,
        type: d.type,
        url,
      });
    }
  };

  const stepIdx = STEPS.indexOf(step);
  const isLand = propertyType === "Land";
  // Features added on the website that are not on the app's list.
  const [extras, setExtras] = useState<string[]>([]);

  const slideTo = (y: number, animated: boolean) =>
    runOnUI(() => {
      "worklet";
      scrollTo(scroller, 0, y, animated);
    })();

  const show = (to: Step) => {
    setForward(STEPS.indexOf(to) > stepIdx);
    setTries(0);
    setStep(to);
    slideTo(0, false);
  };

  const goBack = () => {
    if (stepIdx === 0) {
      router.back();
      return;
    }
    show(STEPS[stepIdx - 1]);
  };
  const goNext = () => {
    if (submitting) return;
    if (!canNext) {
      setTries((n) => n + 1);
      // To the fields that are missing something.
      if (step === "Publish") slideTo(560, true);
      else if (step === "Media" || (step === "Basics" && !title.trim())) slideTo(0, true);
      else if (step === "Basics" && !(address.trim() && area.trim())) slideTo(380, true);
      else scroller.current?.scrollToEnd({ animated: true });
      return;
    }
    if (stepIdx === STEPS.length - 1) {
      if (isEdit) void saveEdit();
      else void publish();
      return;
    }
    show(STEPS[stepIdx + 1]);
  };

  const pickPhotos = async () => {
    const lib = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!lib.granted) {
      Alert.alert("Photo library", "Allow library access in Settings.");
      return;
    }
    const r = await ImagePicker.launchImageLibraryAsync({
      ...compatibleImageAssets,
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photos.length,
      quality: 0.85,
    });
    if (!r.canceled) {
      setPhotos((p) => [...new Set([...p, ...r.assets.map((a) => a.uri)])].slice(0, MAX_PHOTOS));
    }
  };

  const pickVideos = async () => {
    const lib = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!lib.granted) {
      Alert.alert("Photo library", "Allow library access in Settings.");
      return;
    }
    const r = await ImagePicker.launchImageLibraryAsync({
      ...compatibleImageAssets,
      mediaTypes: ["videos"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_VIDEOS - videos.length,
      quality: 1,
    });
    if (r.canceled) return;
    const ok = r.assets.filter((a) => (a.fileSize ?? 0) <= MAX_VIDEO_BYTES);
    if (ok.length < r.assets.length) {
      Alert.alert("Video too large", "Each video must be 50MB or smaller.");
    }
    setVideos((v) =>
      [...v, ...ok.map((a) => ({ uri: a.uri, mimeType: a.mimeType }))].slice(
        0,
        MAX_VIDEOS,
      ),
    );
  };

  const pickDocuments = async () => {
    const r = await DocumentPicker.getDocumentAsync({
      type: ["application/pdf", "image/*"],
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (r.canceled) return;
    const ok = r.assets.filter((a) => (a.size ?? 0) <= MAX_DOC_BYTES);
    if (ok.length < r.assets.length) {
      Alert.alert("File too large", "Each document must be 10MB or smaller.");
    }
    setDocs((d) =>
      [
        ...d,
        ...ok.map((a) => ({
          key: `${a.uri}-${a.lastModified}`,
          uri: a.uri,
          name: a.name,
          type: inferDocType(a.name),
          mimeType: a.mimeType,
        })),
      ].slice(0, MAX_DOCS),
    );
  };

  const removeDoc = (key: string) =>
    setDocs((arr) => {
      const target = arr.find((d) => d.key === key);
      if (target?.existingId) {
        setRemovedDocIds((ids) => [...ids, target.existingId as string]);
      }
      return arr.filter((d) => d.key !== key);
    });

  // Cycle a new doc through the four categories (existing docs aren't editable —
  // the API has no update-document route, only add/remove).
  const cycleDocType = (key: string) =>
    setDocs((arr) =>
      arr.map((d) => {
        if (d.key !== key || d.existingId) return d;
        const next =
          DOC_TYPE_ORDER[
            (DOC_TYPE_ORDER.indexOf(d.type) + 1) % DOC_TYPE_ORDER.length
          ];
        return { ...d, type: next };
      }),
    );

  const toggleAmenity = (v: string) =>
    setAmenities((arr) =>
      arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v],
    );

  // Description must reach a minimum word count so buyers get a real picture
  // of the home — short blurbs hurt match quality and listing trust.
  // The editor produces HTML (same as the website's Quill), so strip markup
  // and entities before counting words.
  const MIN_WORDS = 15;
  const descriptionText = description
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .trim();
  const wordCount = descriptionText ? descriptionText.split(/\s+/).length : 0;

  const canNext =
    step === "Basics"
      ? !!type &&
        !!propertyType &&
        !!title.trim() &&
        !!address.trim() &&
        !!area.trim() &&
        Number(price) > 0
      : step === "Media"
        ? photos.length >= 1
        : step === "Details"
          ? !!beds && !!baths && wordCount >= MIN_WORDS
          : (!asks.phone || phone.replace(/\D/g, "").length >= 10) &&
            (!asks.agency || !!agency.trim());

  const buildPayload = (urls: string[], videoUrls: string[]) => ({
    title: title.trim(),
    type: TYPE_MAP[type] ?? "SALE",
    propertyType,
    priceNaira: Number(price) || 0,
    period: PERIOD_MAP[type],
    address: address.trim(),
    location: area.trim(),
    beds: isLand ? 0 : Number(beds) || 0,
    baths: isLand ? 0 : Number(baths) || 0,
    sqft: sqm.trim() || undefined,
    yearBuilt: year.trim() || undefined,
    description: description.trim(),
    features: amenities,
    coverImage: urls[0],
    images: urls,
    videoUrl: videoUrls[0],
    videoUrls,
  });

  const publish = async () => {
    setSubmitting(true);
    try {
      if (asks.phone || asks.agency) {
        await agentsService.updateMe({
          ...(asks.phone ? { phone: phone.trim() } : {}),
          ...(asks.agency ? { agencyName: agency.trim() } : {}),
        });
        void refreshUser();
      }
      let urls: string[];
      let videoUrls: string[];
      try {
        urls = await resolvePhotos();
        videoUrls = await resolveVideos();
      } catch (e: any) {
        Alert.alert("Media upload failed", errText(e));
        return;
      }
      setSending("Putting it live");
      const created = await listingsService.create(buildPayload(urls, videoUrls));
      // The listing is live even if a document fails — attach them after, and
      // only soften the success message if something didn't go through.
      let docWarning = "";
      try {
        await syncDocuments(created.id);
      } catch (e: any) {
        docWarning = `Some documents did not upload. Add them again from the listing. ${errText(e)}`;
      }
      tapSuccess();
      setDone({ note: docWarning });
    } catch (e: any) {
      Alert.alert("Publish failed", errText(e));
    } finally {
      setSubmitting(false);
      setSending("");
    }
  };

  const saveEdit = async () => {
    if (!id) return;
    setSubmitting(true);
    try {
      let urls: string[];
      let videoUrls: string[];
      try {
        urls = await resolvePhotos();
        videoUrls = await resolveVideos();
      } catch (e: any) {
        Alert.alert("Media upload failed", errText(e));
        return;
      }
      setSending("Saving your changes");
      await listingsService.update(id, buildPayload(urls, videoUrls));
      let docWarning = "";
      try {
        await syncDocuments(id);
      } catch (e: any) {
        docWarning = `Some documents did not update. ${errText(e)}`;
      }
      tapSuccess();
      setDone({ note: docWarning });
    } catch (e: any) {
      Alert.alert("Save failed", errText(e));
    } finally {
      setSubmitting(false);
      setSending("");
    }
  };

  const amount = Number(price) || 0;
  const typeLabel = CREATE_LISTING_TYPES.find((t) => t.id === type)?.label ?? type;
  const phoneOk = phone.replace(/\D/g, "").length >= 10;
  const basicsOk = !!title.trim() && !!address.trim() && !!area.trim() && amount > 0;
  const wrong = (bad: boolean) => (bad ? tries : 0);
  const draft: Draft = {
    photo: photos[0],
    photoCount: photos.length,
    status: typeLabel,
    price: amount,
    per: type === "rent" ? "/ year" : type === "shortlet" ? "/ night" : "",
    title,
    area,
    beds: isLand ? 0 : Number(beds) || 0,
    baths: isLand ? 0 : Number(baths) || 0,
    size: sqm,
  };

  if (loadingEdit) {
    return (
      <Stage title="Edit listing" slim>
        <Stack.Screen options={{ headerShown: false }} />
        <View className="flex-1 items-center justify-center">
          <BouncyLoader color={PRIMARY} />
        </View>
      </Stage>
    );
  }

  if (done) {
    return (
      <Published
        draft={draft}
        note={done.note}
        edited={isEdit}
        onClose={() => {
          if (isEdit) router.back();
          else router.replace("/(agent-tabs)/listings" as Href);
        }}
      />
    );
  }

  const heads: Record<Step, { big: string; body: string }> = {
    Basics: { big: isEdit ? "Edit your *listing*" : "List your *property*", body: "Start with the basics." },
    Media: { big: "Show it *off*", body: "Bright, level photos work best." },
    Details: { big: "The *details*", body: "Help buyers picture living there." },
    Publish: {
      big: isEdit ? "Ready to *save*" : "Ready to *publish*",
      body: "This is what buyers will see.",
    },
  };

  return (
    <Stage
      title={isEdit ? "Edit listing" : "New listing"}
      big={heads[step].big}
      body={heads[step].body}
      step={[stepIdx + 1, STEPS.length]}
      aside={
        <HouseLights
          lit={[basicsOk, photos.length > 0, wordCount >= MIN_WORDS, step === "Publish" && canNext]}
        />
      }
      close={stepIdx === 0}
      onBack={goBack}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <View style={{ flex: 1 }}>
        <StageScroll
          scroller={scroller}
          keyboardOffset={28}
          style={{ flex: 1 }}
          keyboardDismissMode="interactive"
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 28 }}
        >
          {step !== "Publish" && (
            <View style={{ marginBottom: 26 }}>
              <ListingPreview draft={draft} compact />
            </View>
          )}

          <Animated.View
            key={step}
            entering={(forward ? FadeInRight : FadeInLeft).springify().damping(20).stiffness(150)}
          >
            {step === "Basics" && (
              <>
                <Group title="What are you listing?">
                  <Segmented label="Listing type" options={TYPES} value={type} onChange={setType} />
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {PROPERTY_TYPES.map((p) => (
                      <Chip key={p} label={p} on={propertyType === p} onPress={() => setPropertyType(p)} />
                    ))}
                  </View>
                  <View>
                    <LiveField
                      label="Title"
                      icon="create-outline"
                      value={title}
                      valid={!!title.trim()}
                      nudge={wrong(!title.trim())}
                      onChangeText={setTitle}
                      placeholder="Bright 4-bed duplex in Lekki"
                      autoCapitalize="sentences"
                    />
                    <Note bad text={tries > 0 && !title.trim() && "Give it a title buyers will notice"} />
                  </View>
                </Group>
                <Group title="Where is it?" at={1}>
                  <View>
                    <LiveField
                      label="Full address"
                      icon="location-outline"
                      value={address}
                      valid={!!address.trim()}
                      nudge={wrong(!address.trim())}
                      onChangeText={setAddress}
                      placeholder="12 Admiralty Way"
                      autoCapitalize="words"
                    />
                    <Note bad text={tries > 0 && !address.trim() && "Enter the address"} />
                  </View>
                  <View>
                    <LiveField
                      label="Area"
                      icon="navigate-outline"
                      value={area}
                      valid={!!area.trim()}
                      nudge={wrong(!area.trim())}
                      onChangeText={setArea}
                      placeholder="Lekki Phase 1, Lagos"
                      autoCapitalize="words"
                    />
                    <Note bad text={tries > 0 && !area.trim() && "Enter the area buyers will search for"} />
                  </View>
                </Group>
                <Group title="How much?" at={2}>
                  <View>
                    <LiveField
                      label={
                        type === "sale" ? "Price (₦)" : type === "rent" ? "Rent per year (₦)" : "Price per night (₦)"
                      }
                      icon="cash-outline"
                      value={withCommas(price)}
                      valid={amount > 0}
                      nudge={wrong(!amount)}
                      onChangeText={(t) => setPrice(t.replace(/\D/g, "").replace(/^0+/, ""))}
                      placeholder={type === "sale" ? "78,000,000" : type === "rent" ? "4,800,000" : "85,000"}
                      keyboardType="number-pad"
                    />
                    {amount ? (
                      <Note text={nairaWords(amount)} />
                    ) : (
                      <Note bad text={tries > 0 && "Enter the price"} />
                    )}
                  </View>
                </Group>
              </>
            )}

            {step === "Media" && (
              <>
                <Group title="Photos" hint="The first one is the cover.">
                  <View>
                    <PhotoPicker
                      photos={photos}
                      max={MAX_PHOTOS}
                      nudge={wrong(!photos.length)}
                      wrong={tries > 0 && !photos.length}
                      onAdd={pickPhotos}
                      onChange={setPhotos}
                    />
                    {photos.length ? (
                      <Note text={`${photos.length} of ${MAX_PHOTOS} added`} />
                    ) : (
                      <Note bad text={tries > 0 && "Add at least one photo"} />
                    )}
                  </View>
                </Group>
                <Group title="Video (optional)" at={1}>
                  {videos.map((v, i) => (
                    <FileRow
                      key={v.uri}
                      icon="play"
                      name={`Video ${i + 1}`}
                      onRemove={() => setVideos((p) => p.filter((x) => x.uri !== v.uri))}
                    />
                  ))}
                  {videos.length < MAX_VIDEOS && (
                    <AddTile
                      icon="videocam-outline"
                      label="Add a video"
                      hint={`Up to ${MAX_VIDEOS}, 50MB each`}
                      onPress={pickVideos}
                    />
                  )}
                </Group>
                <Group title="Documents (optional)" at={2}>
                  {docs.map((d) => (
                    <FileRow key={d.key} icon="document-text-outline" name={d.name} onRemove={() => removeDoc(d.key)}>
                      <Pressable
                        onPress={() => {
                          tapSelection();
                          cycleDocType(d.key);
                        }}
                        disabled={!!d.existingId}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={`${DOC_TYPE_LABELS[d.type]}. Tap to change`}
                        style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 4, marginTop: 3 }}
                      >
                        <Text className="font-sans-semibold text-[13px] text-primary">{DOC_TYPE_LABELS[d.type]}</Text>
                        {!d.existingId && <Ionicons name="swap-vertical" size={13} color={PRIMARY} />}
                      </Pressable>
                    </FileRow>
                  ))}
                  {docs.length < MAX_DOCS && (
                    <AddTile
                      icon="document-text-outline"
                      label="Add a document"
                      hint="C of O, survey plan, permits, receipts"
                      onPress={pickDocuments}
                    />
                  )}
                  <Note text={docs.some((d) => !d.existingId) && "Tap the green words to change what a document is"} />
                </Group>
              </>
            )}

            {step === "Details" && (
              <>
                <Group title="Size and rooms">
                  {!isLand && (
                    <>
                      <Stepper label="Bedrooms" icon="bed-outline" value={Number(beds) || 0} onChange={(n) => setBeds(String(n))} />
                      <Stepper label="Bathrooms" icon="water-outline" value={Number(baths) || 0} onChange={(n) => setBaths(String(n))} />
                    </>
                  )}
                  <LiveField
                    label="Size in m² (optional)"
                    icon="expand-outline"
                    value={sqm}
                    valid={!!sqm}
                    onChangeText={(t) => setSqm(t.replace(/[^0-9]/g, ""))}
                    placeholder="320"
                    keyboardType="number-pad"
                  />
                  <LiveField
                    label="Year built (optional)"
                    icon="calendar-outline"
                    value={year}
                    valid={year.length === 4}
                    onChangeText={(t) => setYear(t.replace(/[^0-9]/g, "").slice(0, 4))}
                    placeholder="2021"
                    keyboardType="number-pad"
                  />
                </Group>
                <Group title="What does it have?" hint="Tap everything that applies." at={1}>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {[...CREATE_LISTING_AMENITIES, ...extras].map((a) => (
                      <Chip key={a} label={a} on={amenities.includes(a)} onPress={() => toggleAmenity(a)} />
                    ))}
                  </View>
                </Group>
                <Group title="Describe it" hint="The layout, the finish, the street, what is close by." at={2}>
                  <Shake nudge={wrong(wordCount < MIN_WORDS)}>
                    <View
                      style={{
                        borderRadius: 24,
                        overflow: "hidden",
                        borderWidth: 1.5,
                        borderColor:
                          wordCount >= MIN_WORDS ? PRIMARY : tries > 0 ? "#d64545" : "#e2e8de",
                      }}
                    >
                      {/* HTML in and out, the same as the website's editor. */}
                      <RichToolbar
                        editor={richRef}
                        actions={[
                          actions.setBold,
                          actions.setItalic,
                          actions.insertBulletsList,
                          actions.insertOrderedList,
                          actions.undo,
                          actions.redo,
                        ]}
                        iconTint={INK_2}
                        selectedIconTint={PRIMARY}
                        style={{ backgroundColor: "#f1f4ee" }}
                      />
                      <RichEditor
                        ref={richRef}
                        initialContentHTML={description}
                        onChange={setDescription}
                        placeholder="Sunlit living room, all rooms en suite, five minutes from…"
                        initialHeight={150}
                        editorStyle={{
                          backgroundColor: "#ffffff",
                          color: INK,
                          placeholderColor: "#767d76",
                          contentCSSText: "font-size:16px; line-height:1.55; padding:12px 14px;",
                        }}
                      />
                    </View>
                  </Shake>
                  <WordMeter words={wordCount} need={MIN_WORDS} bad={tries > 0} />
                </Group>
              </>
            )}

            {step === "Publish" && (
              <>
                <Animated.View
                  entering={ZoomIn.springify().damping(14).stiffness(140)}
                  style={{ marginBottom: 28 }}
                >
                  <ListingPreview draft={draft} />
                </Animated.View>
                {(asks.phone || asks.agency) && (
                  <Group
                    title="Before your first listing"
                    hint="Buyers see these on your listings. You only add them once."
                    at={1}
                  >
                    {asks.phone && (
                      <View>
                        <LiveField
                          label="Phone number"
                          icon="call-outline"
                          value={phone}
                          valid={phoneOk}
                          nudge={wrong(!phoneOk)}
                          onChangeText={setPhone}
                          placeholder="0803 123 4567"
                          keyboardType="phone-pad"
                          autoComplete="tel"
                        />
                        <Note bad text={tries > 0 && !phoneOk && "Enter your phone number"} />
                      </View>
                    )}
                    {asks.agency && (
                      <View style={{ gap: 10 }}>
                        {agency !== INDEPENDENT_AGENT && (
                          <LiveField
                            label="Agency name"
                            icon="business-outline"
                            value={agency}
                            valid={!!agency.trim()}
                            nudge={wrong(!agency.trim())}
                            onChangeText={setAgency}
                            placeholder="Lekki Premier Realty"
                            autoCapitalize="words"
                          />
                        )}
                        <View style={{ flexDirection: "row" }}>
                          <Chip
                            label="I work independently"
                            on={agency === INDEPENDENT_AGENT}
                            onPress={() => setAgency(agency === INDEPENDENT_AGENT ? "" : INDEPENDENT_AGENT)}
                          />
                        </View>
                        <Note
                          bad
                          text={tries > 0 && !agency.trim() && "Enter your agency name, or tap that you work independently"}
                        />
                      </View>
                    )}
                  </Group>
                )}
                <Group title="Have a last look" hint="Tap a line to go back and change it." at={2}>
                  <View>
                    {(
                      [
                        ["Property", `${propertyType}, ${typeLabel.toLowerCase()}`, "Basics"],
                        ["Address", address, "Basics"],
                        ["Photos", `${photos.length} of ${MAX_PHOTOS}`, "Media"],
                        ["Videos", videos.length ? String(videos.length) : "None", "Media"],
                        ["Documents", docs.length ? String(docs.length) : "None", "Media"],
                        ["Year built", year || "Not added", "Details"],
                        ["Features", amenities.join(", ") || "None", "Details"],
                      ] as [string, string, Step][]
                    ).map(([label, value, to]) => (
                      <Pressable
                        key={label}
                        onPress={() => {
                          tapLight();
                          show(to);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`${label}: ${value}. Change`}
                        className="flex-row items-center active:opacity-60"
                        style={{ minHeight: 48, gap: 12 }}
                      >
                        <Text className="text-[14px] text-ink-2" style={{ width: 88 }}>
                          {label}
                        </Text>
                        <Text numberOfLines={1} className="flex-1 font-sans-semibold text-[15px] text-ink">
                          {value}
                        </Text>
                        <Ionicons name="create-outline" size={17} color="#a3aaa3" />
                      </Pressable>
                    ))}
                  </View>
                </Group>
              </>
            )}
          </Animated.View>
        </StageScroll>

        <View
          style={{
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: Math.max(insets.bottom, 14),
            backgroundColor: "#ffffff",
          }}
        >
          <SubmitButton
            label={step !== "Publish" ? "Continue" : isEdit ? "Save changes" : "Publish listing"}
            busyLabel={sending || "Publishing"}
            ready={canNext}
            busy={submitting}
            onPress={goNext}
          />
          {submitting && sending ? (
            <Text
              accessibilityLiveRegion="polite"
              className="mt-2.5 text-center font-sans-medium text-[13.5px] text-ink-2"
            >
              {sending}
            </Text>
          ) : null}
        </View>
      </View>
    </Stage>
  );
}

/** Fills up to the number of words a description needs. */
function WordMeter({ words, need, bad }: { words: number; need: number; bad: boolean }) {
  const full = words >= need;
  const bar = useAnimatedStyle(
    () => ({ transform: [{ scaleX: withSpring(Math.min(1, words / need), SPRING) }] }),
    [words, need],
  );
  return (
    <View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: "#e8ede4", overflow: "hidden" }}>
        <Animated.View
          style={[
            {
              height: 6,
              borderRadius: 3,
              transformOrigin: "left center",
              backgroundColor: full ? PRIMARY : bad ? "#d64545" : "#8fb39f",
            },
            bar,
          ]}
        />
      </View>
      <Text className="mt-2 pl-1 font-sans-medium text-[13px] text-ink-2">
        {full ? `${words} words` : `${need - words} more ${need - words === 1 ? "word" : "words"} to go`}
      </Text>
    </View>
  );
}

function Published({
  draft,
  note,
  edited,
  onClose,
}: {
  draft: Draft;
  note: string;
  edited: boolean;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: STAGE }}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      <StageStatusBar />
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          paddingHorizontal: 28,
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 24,
        }}
      >
        <Animated.View entering={SlideInDown.springify().damping(14).stiffness(110)}>
          <ListingPreview draft={draft} />
          <Animated.View
            entering={ZoomIn.springify().damping(9).stiffness(180).delay(520)}
            style={{
              position: "absolute",
              right: -12,
              top: -18,
              width: 60,
              height: 60,
              borderRadius: 30,
              backgroundColor: LIME,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="checkmark" size={32} color={LIME_INK} />
          </Animated.View>
        </Animated.View>
        <Animated.View
          entering={FadeInDown.springify().damping(18).delay(420)}
          style={{ marginTop: 34, alignItems: "center" }}
        >
          <Text
            accessibilityRole="header"
            className="text-center font-serif text-white"
            style={{ fontSize: 34, lineHeight: 41, letterSpacing: -0.7 }}
          >
            <StageWords>{edited ? "Changes *saved*" : "Your listing is *live*"}</StageWords>
          </Text>
          <Text className="mt-2 text-center text-[15px] leading-[22px]" style={{ color: STAGE_TEXT_2 }}>
            {edited ? "Buyers see the new details now." : "Buyers can find it now."}
          </Text>
          {note ? (
            <Text
              className="mt-4 rounded-2xl px-4 py-3 text-[14px] leading-5 text-white"
              style={{ backgroundColor: STAGE_SOFT }}
            >
              {note}
            </Text>
          ) : null}
        </Animated.View>
        <Animated.View entering={FadeInDown.springify().damping(18).delay(560)} style={{ marginTop: 28 }}>
          <PressableScale onPress={onClose} accessibilityRole="button">
            <View
              style={{ height: 58, borderRadius: 29, backgroundColor: LIME, alignItems: "center", justifyContent: "center" }}
            >
              <Text className="font-sans-bold text-[16px]" style={{ color: LIME_INK }}>
                {edited ? "Done" : "See my listings"}
              </Text>
            </View>
          </PressableScale>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

// Surface the *actual* failure instead of a vague fallback, so upload/network
// problems are diagnosable: server validation message → HTTP status → the
// transport error ("Network Error", "timeout of 90000ms exceeded").
function errText(e: any): string {
  const m = e?.response?.data?.message;
  if (m) return Array.isArray(m) ? m.join(", ") : String(m);
  if (e?.response?.status) {
    return `Server responded ${e.response.status}. Please try again.`;
  }
  if (e?.message) return `${e.message}. Please try again.`;
  return "Couldn't publish. Please try again.";
}
