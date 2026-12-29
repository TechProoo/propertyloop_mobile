import api from "../client";
import { putFileToUrl } from "@/lib/upload";

/* ─── Marketplace shapes (mirror the backend /marketplace/* payloads) ─────── */

export type StoreProduct = {
  id: string;
  name: string;
  priceNaira: number;
  compareAtNaira?: number;
  image: string;
  gallery?: string[];
  category: string;
  rating: number;
  reviews: number;
  inStock: boolean;
  tag?: "new" | "bestseller" | "sale";
  bulkEligible?: boolean;
  /** Left out when the seller does not count them. */
  stockQty?: number;
  description?: string;
  specs?: { label: string; value: string }[];
  options?: { label: string; values: string[] }[];
};

export type ProductWithStore = StoreProduct & {
  storeSlug: string;
  storeName: string;
  storeAccent: string;
};

export type StoreTeaser = {
  slug: string;
  name: string;
  tagline: string;
  category: string;
  logo: string;
  banner: string;
  accent: string;
  rating: number;
  productsCount: number;
  verified: boolean;
  live: boolean;
};

export type StorePolicy = {
  icon: "shield" | "truck" | "clock" | "tag";
  label: string;
  detail: string;
};

export interface Storefront {
  ownerUserId?: string;
  slug: string;
  name: string;
  tagline: string;
  bio: string;
  logo: string;
  banner: string;
  accent: string;
  category: string;
  location: string;
  phone: string;
  email: string;
  established: string;
  rating: number;
  reviews: number;
  ordersFulfilled: number;
  verified: boolean;
  responseTime: string;
  deliveryAreas: string[];
  policies: StorePolicy[];
  promo?: { title: string; subtitle: string; code: string };
  products: StoreProduct[];
}

export interface ProductDetail extends ProductWithStore {
  store: {
    ownerUserId?: string;
    slug: string;
    name: string;
    logo: string;
    accent: string;
    category: string;
    verified: boolean;
    ordersFulfilled: number;
    policies: StorePolicy[];
    promo?: { title: string; subtitle: string; code: string };
  };
  related: ProductWithStore[];
}

export interface ListProductsParams {
  search?: string;
  category?: string;
  storeSlug?: string;
  sort?: "newest" | "price_asc" | "price_desc" | "top_rated" | "popular";
  page?: number;
  limit?: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface CreateOrderPayload {
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  address: string;
  city: string;
  state: string;
  notes?: string;
  returnUrl?: string;
  items: { productId: string; quantity: number; options?: Record<string, string> }[];
}

export interface InitOrderResult {
  orderNumber: string;
  reference: string;
  paymentUrl: string;
  total: number;
}

export interface MarketplaceOrder {
  id: string;
  orderNumber: string;
  reference: string;
  status:
    | "PENDING"
    | "PAID"
    | "FULFILLED"
    | "CANCELLED"
    | "DISPUTED"
    | "REFUNDED";
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  address: string;
  city: string;
  state: string;
  notes?: string;
  subtotal: number;
  deliveryFee: number;
  platformFee: number;
  total: number;
  paidAt?: string;
  placedAt: string;
  items: {
    productId: string;
    storeId: string;
    storeName: string;
    name: string;
    image: string;
    unitPrice: number;
    quantity: number;
    options?: Record<string, string>;
    lineTotal: number;
    /** On the seller's own order list: the agent who sent this buyer. */
    recommendedBy?: string;
  }[];
}

/* ─── What a seller sends and gets back ───────────────────────────────── */

export interface StorePayload {
  name: string;
  tagline: string;
  bio: string;
  logo: string;
  banner: string;
  accent: string;
  category: string;
  location: string;
  phone: string;
  email: string;
  established?: string;
  deliveryAreas: string[];
}

export interface ProductPayload {
  name: string;
  description: string;
  priceNaira: number;
  category: string;
  coverImage: string;
  gallery: string[];
  inStock: boolean;
  bulkEligible: boolean;
  // On an edit, null clears what was there before.
  compareAtNaira?: number | null;
  stockQty?: number | null;
  tag?: StoreProduct["tag"] | null;
}

export type PayoutBank = { bankName: string; accountNumber: string; accountName: string };

export interface SellerEarnings {
  orders: number;
  lineItems: number;
  grossNaira: number;
  commissionNaira: number;
  /** Delivery fees passed on to the seller, already in netNaira. */
  deliveryNaira?: number;
  netNaira: number;
}

/* ─── Service ──────────────────────────────────────────────────────────── */

const marketplaceService = {
  async listStores(): Promise<StoreTeaser[]> {
    const { data } = await api.get<StoreTeaser[]>("/marketplace/stores");
    return data;
  },

  async getStore(slug: string): Promise<Storefront> {
    const { data } = await api.get<Storefront>(`/marketplace/stores/${slug}`);
    return data;
  },

  async listProducts(
    params: ListProductsParams = {},
  ): Promise<Paginated<ProductWithStore>> {
    const { data } = await api.get<Paginated<ProductWithStore>>(
      "/marketplace/products",
      { params },
    );
    return data;
  },

  async getProduct(id: string): Promise<ProductDetail> {
    const { data } = await api.get<ProductDetail>(
      `/marketplace/products/${id}`,
    );
    return data;
  },

  async createOrder(payload: CreateOrderPayload): Promise<InitOrderResult> {
    const { data } = await api.post<InitOrderResult>(
      "/marketplace/orders",
      payload,
    );
    return data;
  },

  async verifyOrder(reference: string): Promise<MarketplaceOrder> {
    const { data } = await api.get<MarketplaceOrder>(
      `/marketplace/orders/verify/${reference}`,
    );
    return data;
  },

  // Buyer opens a dispute on a paid order, keyed by order number.
  async raiseDispute(
    orderNumber: string,
    payload: { reason: string; details: string },
  ): Promise<{ id: string; status: string }> {
    const { data } = await api.post<{ id: string; status: string }>(
      `/marketplace/orders/${orderNumber}/dispute`,
      payload,
    );
    return data;
  },

  // ─── The signed-in seller's own store ─────────────────────────────────
  async getMyStore(): Promise<Storefront | null> {
    // "No store yet" arrives as an empty body.
    const { data } = await api.get<Storefront | "" | null>("/marketplace/vendor/store");
    return data || null;
  },

  async saveMyStore(payload: StorePayload): Promise<Storefront> {
    const { data } = await api.post<Storefront>("/marketplace/vendor/store", payload);
    return data;
  },

  async myProducts(storeSlug: string): Promise<ProductWithStore[]> {
    const [{ data }, shop] = await Promise.all([
      api.get<ProductWithStore[]>("/marketplace/vendor/products"),
      marketplaceService.getStore(storeSlug).catch(() => null),
    ]);
    // Removed products stay in the seller's list without being marked. The
    // public store page leaves them out, so go by that.
    if (!shop) return data;
    const onShelf = new Set(shop.products.map((p) => p.id));
    return data.filter((p) => onShelf.has(p.id));
  },

  async createProduct(payload: ProductPayload): Promise<ProductWithStore> {
    const { data } = await api.post<ProductWithStore>("/marketplace/vendor/products", payload);
    return data;
  },

  async updateProduct(id: string, payload: ProductPayload): Promise<ProductWithStore> {
    const { data } = await api.patch<ProductWithStore>(`/marketplace/vendor/products/${id}`, payload);
    return data;
  },

  async removeProduct(id: string): Promise<void> {
    await api.delete(`/marketplace/vendor/products/${id}`);
  },

  async sellerOrders(): Promise<MarketplaceOrder[]> {
    const orders: MarketplaceOrder[] = [];
    for (let page = 1, pages = 1; page <= pages; page += 1) {
      const { data } = await api.get<Paginated<MarketplaceOrder>>("/marketplace/vendor/orders", {
        params: { page, limit: 100 },
      });
      orders.push(...data.items);
      pages = data.pages;
    }
    return orders;
  },

  async sellerEarnings(): Promise<SellerEarnings> {
    const { data } = await api.get<SellerEarnings>("/marketplace/vendor/earnings");
    return data;
  },

  /** Null when none is saved; undefined when we could not find out, so nobody is nagged by mistake. */
  async payoutBank(): Promise<PayoutBank | null | undefined> {
    try {
      const { data } = await api.get<PayoutBank | "" | null>("/payments/bank-account");
      return data || null;
    } catch {
      return undefined;
    }
  },

  /** Sends one photo straight to storage, as the website's store forms do. */
  async uploadPhoto(uri: string): Promise<string> {
    const contentType = "image/jpeg";
    const { data } = await api.post<{ uploadUrl: string; fileUrl: string }>("/upload/avatar/presign", {
      filename: `store-${Date.now()}.jpg`,
      contentType,
    });
    await putFileToUrl(data.uploadUrl, uri, contentType);
    return data.fileUrl;
  },
};

export default marketplaceService;
