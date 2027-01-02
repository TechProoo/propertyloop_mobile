import api from "../client";

export interface MembershipInfo {
  accessUntil: string | null;
  /** The paid month ends within days, so the next one can be paid now. */
  canPayAhead: boolean;
  pendingReference: string | null;
  amountKobo: number;
}

const membershipService = {
  get(): Promise<MembershipInfo> {
    return api.get<MembershipInfo>("/membership").then((r) => r.data);
  },
  checkout(): Promise<{ paymentUrl: string | null; reference: string }> {
    return api.post("/membership/checkout", { mobile: true }).then((r) => r.data);
  },
  verify(reference: string): Promise<{ paymentStatus: string; accessUntil: string | null }> {
    return api.get(`/membership/verify/${encodeURIComponent(reference)}`).then((r) => r.data);
  },
};

export default membershipService;
