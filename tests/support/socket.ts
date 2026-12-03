import type { Socket } from "socket.io-client";

export function connectSocket(socket: Socket, timeoutMs = 5000) {
  return new Promise<void>((resolve, reject) => {
    function cleanup() {
      clearTimeout(timer);
      socket.off("connect", connected);
      socket.off("connect_error", failed);
    }
    function connected() {
      cleanup();
      resolve();
    }
    function failed(error: Error) {
      cleanup();
      reject(error);
    }
    const timer = setTimeout(
      () => failed(new Error("Socket connect timeout")),
      timeoutMs,
    );
    socket.once("connect", connected);
    socket.once("connect_error", failed);
    socket.connect();
  });
}

export async function waitUntil(predicate: () => boolean, timeoutMs: number) {
  const deadline = Date.now() + timeoutMs;
  while (!predicate()) {
    if (Date.now() >= deadline) throw new Error("Timed out waiting for event");
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
