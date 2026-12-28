import api from "../client";

export interface CreateRentalPayload {
  listingId: string;
  leaseDuration: string;
  /** Calendar day, "2026-12-29". */
  startDate: string;
  applicantPhone?: string;
}

export interface RentalApplication {
  id: string;
  listingId: string;
  applicantName: string;
  applicantPhone: string;
  leaseDuration: string;
  startDate: string;
  /** ACTIVE is accepted. */
  status: "PENDING" | "DEPOSIT_PAID" | "AGREEMENT_SIGNED" | "ACTIVE" | "COMPLETED" | "CANCELLED";
  listing?: {
    title?: string;
    location?: string;
    agent?: { id: string; name: string; phone?: string | null };
  };
}

type Page = { items: RentalApplication[] };

const act = (id: string, action: string): Promise<RentalApplication> =>
  api.post(`/rental-applications/${id}/${action}`).then((r) => r.data);

const rentalsService = {
  create(payload: CreateRentalPayload): Promise<RentalApplication> {
    return api.post("/rental-applications", payload).then((r) => r.data);
  },
  /** Homes this person applied for. */
  listMine(): Promise<Page> {
    return api.get("/rental-applications", { params: { limit: 50 } }).then((r) => r.data);
  },
  cancel: (id: string) => act(id, "cancel"),
  /** Applications for this person's own listings. */
  listReceived(): Promise<Page> {
    return api.get("/rental-applications/received", { params: { limit: 100 } }).then((r) => r.data);
  },
  accept: (id: string) => act(id, "accept"),
  decline: (id: string) => act(id, "decline"),
};

export default rentalsService;
