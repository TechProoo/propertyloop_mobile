import axios from "axios";
import { tokenStore } from "./tokenStore";
import { resolveApiBaseUrl } from "./endpoint";

// EXPO_PUBLIC_* env vars are baked into the JS bundle at build time and
// readable on the device. Set EXPO_PUBLIC_API_URL in .env at project root.
const baseURL = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);

const api = axios.create({
  baseURL,
  // 90s default — Railway free-tier cold starts can take 30-60s on the
  // first request after idle.
  timeout: 90_000,
  headers: {
    "Content-Type": "application/json",
    // Tells the backend to return the refresh token in the JSON body (React
    // Native has no cookie jar). See auth.controller attachRefreshCookie.
    "X-Client-Platform": "mobile",
    // Without this the server never stops a buyer or seller who hasn't paid.
    "X-Membership": "1",
  },
});

// ─── Request: attach the access token ───────────────────────────────────────

api.interceptors.request.use((config) => {
  const token = tokenStore.getAccess();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ─── Single-flight refresh ──────────────────────────────────────────────────
//
// On a 401 we mint a new access token from the stored refresh token. All
// concurrent 401s share one in-flight refresh so the rotating refresh token
// isn't replayed (which the backend would flag as reuse).

let onSessionExpired: (() => void) | null = null;
let onAgentSubscriptionRequired: (() => void) | null = null;

export function setOnAgentSubscriptionRequired(cb: (() => void) | null) {
  onAgentSubscriptionRequired = cb;
}

let onMembershipRequired: ((tried: boolean) => void) | null = null;

/** `tried` is true when the person was doing something, not just looking. */
export function setOnMembershipRequired(cb: ((tried: boolean) => void) | null) {
  onMembershipRequired = cb;
}

/** Let the auth context react when the session can no longer be refreshed. */
export function setOnSessionExpired(cb: (() => void) | null) {
  onSessionExpired = cb;
}

let refreshPromise: Promise<string | null> | null = null;

async function doRefresh(): Promise<string | null> {
  const rt = await tokenStore.getRefresh();
  if (!rt) return null;
  try {
    // Bare axios (not `api`) so we don't recurse through this interceptor.
    const { data } = await axios.post(
      `${baseURL}/auth/refresh`,
      { refreshToken: rt },
      { headers: { "X-Client-Platform": "mobile" } },
    );
    await tokenStore.setSession(data.accessToken, data.refreshToken ?? rt);
    return data.accessToken as string;
  } catch {
    await tokenStore.clear();
    return null;
  }
}

export function refreshSession(): Promise<string | null> {
  if (!refreshPromise) {
    const p = doRefresh();
    refreshPromise = p;
    const clear = () => {
      if (refreshPromise === p) refreshPromise = null;
    };
    p.then(clear, clear);
  }
  return refreshPromise;
}

// ─── Response: refresh once on 401, then retry ──────────────────────────────

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config as
      | (typeof error.config & { _retry?: boolean })
      | undefined;
    const status = error.response?.status;
    if (status === 402 && error.response?.data?.code === "AGENT_SUBSCRIPTION_REQUIRED") {
      error.response.data.message = "Your agent account isn’t active yet.";
      onAgentSubscriptionRequired?.();
    }
    if (status === 402 && error.response?.data?.code === "MEMBERSHIP_REQUIRED") {
      // The server's own words mention paying, which iPhone may not.
      error.response.data.message = "Your account isn’t active yet.";
      onMembershipRequired?.((original?.method ?? "get").toLowerCase() !== "get");
    }
    const url = original?.url || "";
    const isAuthCall =
      url.includes("/auth/refresh") ||
      url.includes("/auth/login") ||
      url.includes("/auth/signup");

    if (status === 401 && original && !original._retry && !isAuthCall) {
      original._retry = true;

      // Was there ever a session to lose? A guest browsing without signing in
      // has no refresh token, and still touches authed endpoints incidentally
      // (the notification bell on Home, unread message counts). Treating those
      // 401s as an expired session would bounce them to /login the moment the
      // home screen mounted, which is exactly what guest browsing must not do
      // (App Store guideline 5.1.1). Let the caller's own catch handle it.
      const hadSession = !!(await tokenStore.getRefresh());
      if (!hadSession) {
        return Promise.reject(error);
      }

      const newToken = await refreshSession();
      if (newToken) {
        original.headers = {
          ...original.headers,
          Authorization: `Bearer ${newToken}`,
        };
        return api(original);
      }
      // Refresh failed on a real session — it's gone. Let the app log out.
      onSessionExpired?.();
    }
    return Promise.reject(error);
  },
);

export default api;
