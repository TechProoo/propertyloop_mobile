// One rental application, for the agent who answers it and the person who applied.
import { DOT, RequestCard } from "@/components/property/RequestCard";
import type { RentalApplication } from "@/api/services/rentals";
import { dayLabel, fromKey } from "@/lib/stay";

function statusOf(status: RentalApplication["status"], agent: boolean) {
  if (status === "PENDING")
    return { label: agent ? "Needs your answer" : "Waiting for the agent", dot: DOT.waiting };
  if (status === "ACTIVE") return { label: "Accepted", dot: DOT.yes };
  return { label: "Not going ahead", dot: DOT.no };
}

export const moveIn = (a: RentalApplication) => {
  const d = fromKey(a.startDate.slice(0, 10));
  return `${dayLabel(d)} ${d.getFullYear()}`;
};

export function RentalCard({
  application: a,
  agent = false,
  busy,
  onAccept,
  onEnd,
  onOpen,
}: {
  application: RentalApplication;
  agent?: boolean;
  busy?: boolean;
  onAccept?: () => void;
  onEnd?: () => void;
  onOpen?: () => void;
}) {
  const waiting = a.status === "PENDING";
  const open = waiting || a.status === "ACTIVE";
  const phone = agent ? a.applicantPhone : a.status === "ACTIVE" ? a.listing?.agent?.phone : null;

  return (
    <RequestCard
      icon="key-outline"
      tag={agent ? `Application · ${a.listing?.title ?? "Home to rent"}` : `Rent · ${a.listing?.location ?? "Home"}`}
      status={statusOf(a.status, agent)}
      headline={agent ? a.applicantName : (a.listing?.title ?? "Home to rent")}
      detail={`${a.leaseDuration}, moving in ${moveIn(a)}`}
      contact={agent ? a.applicantPhone : undefined}
      phone={open ? phone : null}
      busy={busy}
      onAccept={agent && waiting ? onAccept : undefined}
      onEnd={open ? onEnd : undefined}
      endLabel={agent ? "Decline" : "Withdraw"}
      onOpen={onOpen}
    />
  );
}
