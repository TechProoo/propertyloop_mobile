// The homes this person has applied to rent.
import { router, type Href } from "expo-router";
import { MyRequests } from "@/components/property/MyRequests";
import { RentalCard } from "@/components/property/RentalCard";
import rentalsService from "@/api/services/rentals";

export default function ApplicationsScreen() {
  return (
    <MyRequests
      title="Your applications"
      big="Your *applications*"
      icon="key-outline"
      emptyText="Apply to rent a home and you can follow the agent’s answer here."
      failedText="Couldn’t load your applications."
      list={rentalsService.listMine}
      end={{
        title: "Withdraw this application?",
        body: (a) => `${a.listing?.title ?? "This home"}. The agent will be told.`,
        action: "Withdraw",
        run: rentalsService.cancel,
      }}
      render={(a, { busy, onEnd }) => (
        <RentalCard
          application={a}
          busy={busy}
          onEnd={onEnd}
          onOpen={() => router.push(`/property/${a.listingId}` as Href)}
        />
      )}
    />
  );
}
