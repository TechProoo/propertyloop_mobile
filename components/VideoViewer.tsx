// One video, full screen. The Close button sits in its own bar above the
// picture, so it never fades away or lands on the phone's play controls.
//
// Don't use VideoView's own enterFullscreen for this: when the small preview
// has `nativeControls` off, iPhones open the big one without any controls, and
// there is no way out of it.
//
// Mount it to open, unmount to close; that also stops the sound.
import { useEffect, useState } from "react";
import { Modal, Pressable, StatusBar, Text, View } from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BouncyLoader } from "@/components/brand/BouncyLoader";
import { LIME, STAGE, STAGE_TEXT_2 } from "@/components/deck/theme";
import { tapLight } from "@/lib/haptics";

export function VideoViewer({
  uri,
  label,
  onClose,
}: {
  uri: string;
  /** "Video 1 of 2", shown opposite the Close button. */
  label?: string;
  onClose: () => void;
}) {
  // From the hook, as SafeAreaView measures zero inside a Modal.
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });

  useEffect(() => {
    const sub = player.addListener("statusChange", ({ status, error }) => {
      if (status === "error" || error) setState("failed");
      else if (status === "readyToPlay") setState("ready");
    });
    // Asked for here, once the picture is on the page to receive it.
    player.play();
    return () => sub.remove();
  }, [player]);

  const close = () => {
    tapLight();
    onClose();
  };

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <StatusBar barStyle="light-content" />
      <View style={{ flex: 1, backgroundColor: STAGE, paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom, 16) }}>
        <View className="h-16 flex-row items-center justify-between px-4">
          <Pressable
            onPress={close}
            hitSlop={12}
            className="h-12 flex-row items-center gap-2 rounded-full bg-white pl-4 pr-6 active:opacity-70"
            accessibilityRole="button"
            accessibilityLabel="Close video"
          >
            <Ionicons name="close" size={22} color="#1a2120" />
            <Text className="text-body font-sans-bold text-ink">Close</Text>
          </Pressable>
          {label ? (
            <Text className="text-body font-sans-medium" style={{ color: STAGE_TEXT_2 }}>
              {label}
            </Text>
          ) : null}
        </View>
        <View style={{ flex: 1 }}>
          <VideoView
            player={player}
            style={{ flex: 1 }}
            contentFit="contain"
            nativeControls
            allowsFullscreen={false}
            allowsPictureInPicture={false}
          />
          {state === "ready" ? null : (
            <View
              pointerEvents="none"
              style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}
            >
              {state === "loading" ? (
                <BouncyLoader color={LIME} />
              ) : (
                <Text className="text-body font-sans-medium text-white">This video can’t be played</Text>
              )}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
