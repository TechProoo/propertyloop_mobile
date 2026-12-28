// The shortlets this person has asked to stay in.
import { router, type Href } from "expo-router";
import { MyRequests } from "@/components/property/MyRequests";
import { StayCard } from "@/components/property/StayCard";
import shortletsService from "@/api/services/shortlets";
import { stayRange } from "@/lib/stay";

export default function StaysScreen() {
  return (
    <MyRequests
      title="Your stays"
      big="Your *stays*"
      icon="bed-outline"
      emptyText="Ask for dates at a shortlet and you can follow the host’s answer here."
      failedText="Couldn’t load your stays."
      list={shortletsService.listMine}
      end={{
        title: "Cancel this stay?",
        body: (s) => `${stayRange(s)}. The host will be told.`,
        action: "Cancel stay",
        run: shortletsService.cancel,
      }}
      render={(s, { busy, onEnd }) => (
        <StayCard
          stay={s}
          busy={busy}
          onDecline={onEnd}
          onOpen={() => router.push(`/shortlet/${s.listingId}` as Href)}
        />
      )}
    />
  );
}
