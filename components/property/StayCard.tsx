// One shortlet booking, for the host who answers it and the guest who asked.
import { DOT, RequestCard } from "@/components/property/RequestCard";
import type { StayBooking } from "@/api/services/shortlets";
import { isOver, nightsLabel, stayRange } from "@/lib/stay";

const naira = (n: number) => `₦${Math.round(n).toLocaleString("en-NG")}`;

function statusOf(stay: StayBooking, host: boolean): { label: string; dot: string } {
  switch (stay.status) {
    case "PENDING":
      if (isOver(stay)) return { label: "Not answered", dot: DOT.past };
      return { label: host ? "Needs your answer" : "Waiting for the host", dot: DOT.waiting };
    case "CONFIRMED":
      return { label: "Confirmed", dot: DOT.yes };
    case "CHECKED_IN":
      return { label: "Checked in", dot: DOT.yes };
    case "COMPLETED":
      return { label: "Completed", dot: DOT.past };
    case "CANCELLED":
      return { label: "Not going ahead", dot: DOT.no };
  }
}

export function StayCard({
  stay,
  host = false,
  busy,
  onAccept,
  onDecline,
  onOpen,
}: {
  stay: StayBooking;
  host?: boolean;
  busy?: boolean;
  onAccept?: () => void;
  /** Declines or cancels, whichever fits. */
  onDecline?: () => void;
  onOpen?: () => void;
}) {
  const live = !isOver(stay);
  const canAccept = host && live && stay.status === "PENDING";
  const canEnd = live && (stay.status === "PENDING" || stay.status === "CONFIRMED");
  const phone = host ? stay.guestPhone : stay.status === "CONFIRMED" ? stay.listing?.agent?.phone : null;

  return (
    <RequestCard
      icon="bed-outline"
      tag={`Stay · ${stay.listing?.title ?? "Shortlet"}`}
      status={statusOf(stay, host)}
      headline={stayRange(stay)}
      name={host ? stay.guestName : undefined}
      detail={`${nightsLabel(stay.nights)} · ${stay.guests} guest${stay.guests === 1 ? "" : "s"} · ${naira(stay.total)}`}
      contact={host ? stay.guestPhone : undefined}
      phone={live && stay.status !== "CANCELLED" ? phone : null}
      busy={busy}
      onAccept={canAccept ? onAccept : undefined}
      onEnd={canEnd ? onDecline : undefined}
      endLabel={canAccept ? "Decline" : "Cancel stay"}
      onOpen={onOpen}
    />
  );
}
