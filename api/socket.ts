import { io, type Socket } from "socket.io-client";
import { tokenStore } from "./tokenStore";
import { resolveApiBaseUrl } from "./endpoint";
import { SELLS_MEMBERSHIP } from "@/config/features";

// Same origin as the REST API, minus the trailing /api path. The chat gateway
// lives on the `/chat` namespace and authenticates with the access token
// (handshake query `token`, see ChatGateway.extractToken).
const baseURL = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL);
// `membership` tells the server this app can take the monthly payment.
const query = () => ({
  token: tokenStore.getAccess() ?? "",
  ...(SELLS_MEMBERSHIP ? { membership: "1" } : {}),
});
const origin = baseURL.replace(/\/api\/?$/, "");

let socket: Socket | null = null;

/** Lazily create + connect the shared chat socket. */
export function getChatSocket(): Socket {
  if (socket) return socket;
  socket = io(`${origin}/chat`, {
    transports: ["websocket"],
    query: query(),
    autoConnect: true,
    reconnection: true,
  });
  // Re-send the latest access token on every reconnect attempt.
  socket.io.on("reconnect_attempt", () => {
    if (socket) socket.io.opts.query = query();
  });
  // The gateway hard-disconnects sockets whose JWT is missing/expired — and
  // socket.io does NOT auto-reconnect after an explicit server disconnect
  // ("io server disconnect"). Without this handler one stale token at
  // handshake killed realtime for the whole app session (messages only
  // appeared after leaving and reopening a chat, via the REST reload).
  socket.on("disconnect", (reason) => {
    if (reason === "io server disconnect" && socket) {
      setTimeout(() => {
        if (!socket || socket.connected) return;
        socket.io.opts.query = query();
        socket.connect();
      }, 1500);
    }
  });
  return socket;
}

/** Tear down the socket (on sign-out). */
export function disconnectChatSocket() {
  socket?.disconnect();
  socket = null;
}
