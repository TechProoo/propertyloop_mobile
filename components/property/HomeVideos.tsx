// A home's videos as a row of tall clips, the way they were filmed. Nothing
// plays by itself; a tap opens the clip full screen.
import { useEffect, useState } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { PressableScale } from "@/components/anim";
import { VideoViewer } from "@/components/VideoViewer";
import { LIME, LIME_INK } from "@/components/deck/theme";
import { Glass } from "@/components/ui/Glass";
import { tapMedium } from "@/lib/haptics";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function HomeVideos({ videos }: { videos: string[] }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!videos.length) return null;
  const label = (i: number) => (videos.length > 1 ? `Video ${i + 1} of ${videos.length}` : "Video");
  return (
    <View className="mt-8">
      <Text className="mb-4 text-section font-serif text-ink">
        {videos.length > 1 ? "Take a look around" : "Take a look inside"}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        // Runs to the edges of the screen, past the page's own margin.
        style={{ marginHorizontal: -16 }}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 16 }}
      >
        {videos.map((uri, i) => (
          <Clip key={uri} uri={uri} label={label(i)} onOpen={() => setOpen(i)} />
        ))}
      </ScrollView>
      {open === null ? null : (
        <VideoViewer
          uri={videos[open]}
          label={videos.length > 1 ? label(open) : undefined}
          onClose={() => setOpen(null)}
        />
      )}
    </View>
  );
}

/** A still of the video; it only plays in the viewer. */
function Clip({ uri, label, onOpen }: { uri: string; label: string; onOpen: () => void }) {
  const { width: screen } = useWindowDimensions();
  const [wide, setWide] = useState(false);
  const [length, setLength] = useState(0);
  const [failed, setFailed] = useState(false);
  const player = useVideoPlayer(uri, (p) => {
    p.muted = true;
  });

  useEffect(() => {
    const subs = [
      player.addListener("sourceLoad", ({ duration, availableVideoTracks }) => {
        const size = availableVideoTracks[0]?.size;
        if (size && size.width > size.height) setWide(true);
        if (Number.isFinite(duration)) setLength(duration);
      }),
      player.addListener("statusChange", ({ status, error }) => {
        if (status === "error" || error) setFailed(true);
        // Nothing is drawn until a frame is asked for, so step just past zero.
        else if (status === "readyToPlay" && player.currentTime === 0) player.currentTime = 0.1;
      }),
    ];
    return () => subs.forEach((s) => s.remove());
  }, [player]);

  const open = () => {
    if (failed) return;
    tapMedium();
    onOpen();
  };

  return (
    <PressableScale
      onPress={open}
      activeScale={0.98}
      style={{
        width: wide ? Math.min(screen - 48, 400) : 208,
        height: wide ? 240 : 368,
        borderRadius: 28,
        overflow: "hidden",
        backgroundColor: "#16321f",
      }}
      accessibilityRole="button"
      accessibilityLabel={failed ? `${label} can’t be played` : `Play ${label.toLowerCase()}`}
    >
      <View pointerEvents="none" style={{ flex: 1 }}>
        <VideoView
          player={player}
          style={{ flex: 1 }}
          contentFit="cover"
          nativeControls={false}
          allowsPictureInPicture={false}
          // Lets Android round the corners.
          surfaceType="textureView"
        />
      </View>
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(11,29,19,0)", "rgba(11,29,19,0.8)"]}
        style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 120 }}
      />
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: 16,
          right: 16,
          bottom: 16,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        {failed ? (
          <Text className="flex-1 text-note font-sans-semibold text-white">This video can’t be played</Text>
        ) : (
          <>
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: LIME,
              }}
            >
              <Ionicons name="play" size={22} color={LIME_INK} style={{ marginLeft: 2 }} />
            </View>
            {length > 0 ? (
              <View style={{ height: 24, paddingHorizontal: 8, justifyContent: "center" }}>
                <Glass tone="dark" radius={12} small />
                <Text className="text-note font-sans-semibold text-white">{clock(length)}</Text>
              </View>
            ) : null}
          </>
        )}
      </View>
    </PressableScale>
  );
}
