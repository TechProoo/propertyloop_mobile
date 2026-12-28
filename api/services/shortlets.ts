import api from "../client";
import type { TakenStay } from "@/lib/stay";

export interface CreateShortletPayload {
  listingId: string;
  guests: number;
  /** Calendar days, "2026-12-29". */
  checkIn: string;
  checkOut: string;
  guestName?: string;
  guestPhone?: string;
}

export type StayStatus =
  | "PENDING"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "COMPLETED"
  | "CANCELLED";

export interface StayBooking {
  id: string;
  listingId: string;
  guestName: string;
  guestPhone: string;
  guests: number;
  checkIn: string;
  checkOut: string;
  nights: number;
  total: number;
  status: StayStatus;
  listing?: {
    title?: string;
    coverImage?: string;
    location?: string;
    agent?: { id: string; name: string; phone?: string | null };
  };
}

type Page = { items: StayBooking[] };

const shortletsService = {
  create(payload: CreateShortletPayload): Promise<StayBooking> {
    return api.post("/shortlet-bookings", payload).then((r) => r.data);
  },
  /** Nights already promised to other guests. */
  taken(listingId: string): Promise<TakenStay[]> {
    return api.get(`/shortlet-bookings/taken/${listingId}`).then((r) => r.data);
  },
  /** Stays this person asked for. */
  listMine(): Promise<Page> {
    return api.get("/shortlet-bookings", { params: { limit: 50 } }).then((r) => r.data);
  },
  cancel(id: string): Promise<StayBooking> {
    return api.post(`/shortlet-bookings/${id}/cancel`).then((r) => r.data);
  },
  /** Stays other people asked for in this person's homes. */
  listForHost(): Promise<Page> {
    return api.get("/shortlet-bookings/host", { params: { limit: 100 } }).then((r) => r.data);
  },
  accept(id: string): Promise<StayBooking> {
    return api.post(`/shortlet-bookings/${id}/accept`).then((r) => r.data);
  },
  decline(id: string): Promise<StayBooking> {
    return api.post(`/shortlet-bookings/${id}/decline`).then((r) => r.data);
  },
};

export default shortletsService;
