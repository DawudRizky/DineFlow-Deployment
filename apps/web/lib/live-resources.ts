// One connection and one fallback clock per document, irrespective of hook count.
import type { Socket } from "socket.io-client";
const listeners = new Set<() => Promise<void>>();
let socket: Socket | undefined;
let timer: ReturnType<typeof setInterval> | undefined;
let queued: ReturnType<typeof setTimeout> | undefined;
let refreshing = false;
function refresh() {
  if (document.visibilityState !== "visible" || queued || refreshing) return;
  queued = setTimeout(async () => {
    queued = undefined;
    refreshing = true;
    try {
      const pending = [...listeners];
      for (let i = 0; i < pending.length && document.visibilityState === "visible"; i += 2)
        await Promise.allSettled(pending.slice(i, i + 2).filter(listener => listeners.has(listener)).map(listener => listener()));
    } finally { refreshing = false; }
  }, 150);
}
export function subscribeLive(listener: () => Promise<void>) {
  listeners.add(listener);
  if (listeners.size === 1) {
    void import("socket.io-client").then(({ io }) => {
      if (!listeners.size || socket) return;
      socket = io({ path: "/socket.io", transports: ["polling", "websocket"] });
      let connectedBefore = false;
      socket.on("change", refresh);
      socket.on("connect", () => {
        // Initial reads and the fallback clock already cover the first connection.
        if (connectedBefore) refresh();
        connectedBefore = true;
      });
    });
    timer = setInterval(refresh, 8000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      socket?.disconnect();
      socket = undefined;
      clearInterval(timer);
      clearTimeout(queued);
      queued = undefined;
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    }
  };
}
