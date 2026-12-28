// An old link, or one to a part of the app that is no longer open.
import { Stack as Router, router, type Href } from "expo-router";
import { Stage, StageScroll } from "@/components/stage/Stage";
import { EmptyScene } from "@/components/ui/EmptyScene";

export default function NotFoundScreen() {
  return (
    <Stage title="Page not found" big="This page *has moved*">
      <Router.Screen options={{ headerShown: false }} />
      <StageScroll contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 24, paddingBottom: 40 }}>
        <EmptyScene
          scene="homes"
          icon="compass-outline"
          title="Nothing here any more"
          body="The link you followed is out of date. There are plenty of homes to look at instead."
          action="Go to Home"
          onAction={() => router.replace("/" as Href)}
        />
      </StageScroll>
    </Stage>
  );
}
