import api from "../client";
import type { UpdateProfilePayload } from "./users";

export interface AgentStats {
  profile: {
    rating: number;
    listingsCount: number;
    soldRentedCount: number;
    verified: boolean;
    yearsExperience: number;
  };
  listings: {
    total: number;
    active: number;
    pendingReview: number;
    totalViews: number;
  };
  leads: {
    total: number;
    new: number;
    converted: number;
    conversionRate: number;
  };
  viewings: {
    total: number;
    upcoming: number;
  };
}

export interface PublicAgent {
  id: string;
  name: string;
  avatarUrl?: string | null;
  rating?: number;
  listingsCount?: number;
  location?: string | null;
  specialties?: string[];
  verified?: boolean;
}

export interface UpdateAgentPayload extends UpdateProfilePayload {
  agencyName?: string;
  businessAddress?: string;
  licenseNumber?: string;
  yearsExperience?: number;
  specialty?: string[];
}

const agentsService = {
  /** Public agents marketplace list. */
  list(params?: {
    sort?: "top_rated" | "most_listings" | "most_deals" | "top_performers" | "newest";
    search?: string;
    location?: string;
    limit?: number;
    page?: number;
  }): Promise<{ items: PublicAgent[]; total: number; pages: number }> {
    return api.get("/agents", { params: params ?? {} }).then((r) => r.data);
  },
  getMe(): Promise<any> {
    return api.get("/agents/me").then((r) => r.data);
  },
  updateMe(payload: UpdateAgentPayload): Promise<any> {
    return api.patch("/agents/me", payload).then((r) => r.data);
  },
  getPublic(agentId: string): Promise<any> {
    return api.get(`/agents/${agentId}`).then((r) => r.data);
  },
  getStats(): Promise<AgentStats> {
    return api.get<AgentStats>("/agents/me/stats").then((r) => r.data);
  },
  getSubscription(): Promise<AgentSubscription> {
    return api.get<AgentSubscription>("/agents/me/subscription").then((r) => r.data);
  },
  initCheckout(): Promise<{ paymentUrl: string | null; reference: string }> {
    return api
      .post("/agents/me/subscription/checkout", {
        mobile: true,
      })
      .then((r) => r.data);
  },
  /**
   * Actively confirm a subscription charge with Paystack (verify-on-return).
   * Activates the plan server-side without waiting on the webhook.
   */
  verifySubscription(reference: string): Promise<{
    paymentStatus: string;
    accessUntil: string | null;
  }> {
    return api
      .get(`/payments/subscription/verify/${encodeURIComponent(reference)}`)
      .then((r) => r.data);
  },
  /** Emails an agent without access their next step again. */
  resendAccessEmail(): Promise<{ sent: boolean }> {
    return api.post<{ sent: boolean }>("/auth/agent-access-email", {}).then((r) => r.data);
  },
  cancelSubscription(): Promise<{ success: boolean }> {
    return api.post("/agents/me/subscription/cancel", {}).then((r) => r.data);
  },
};

export interface AgentSubscription {
  status: "ACTIVE" | "LAPSED" | "CANCELLED" | null;
  accessUntil: string | null;
  amountKobo: number;
  paystackSubscriptionCode: string | null;
  pendingReference: string | null;
}

export default agentsService;
