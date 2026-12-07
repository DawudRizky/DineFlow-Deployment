"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { api } from "./api";
export function useResource<T>(path: string | null, live = false) {
  const [snapshot, setSnapshot] = useState<{
    path: string | null;
    data: T | null;
    error: string;
  } | null>(null);
  const sequence = useRef(0);
  const reload = useCallback(async () => {
    const request = ++sequence.current;
    if (!path) {
      setSnapshot({ path, data: null, error: "" });
      return;
    }
    try {
      const data = await api<T>(path);
      if (request === sequence.current) setSnapshot({ path, data, error: "" });
    } catch (e) {
      if (request === sequence.current)
        setSnapshot({
          path,
          data: null,
          error: e instanceof Error ? e.message : "Tidak dapat memuat data",
        });
    }
  }, [path]);
  useEffect(() => {
    void reload();
    const socket = live
      ? io({ path: "/socket.io", transports: ["polling", "websocket"] })
      : null;
    socket?.on("connect", reload);
    socket?.on("change", reload);
    const timer = live ? setInterval(reload, 8000) : undefined;
    return () => {
      sequence.current++;
      socket?.disconnect();
      clearInterval(timer);
    };
  }, [reload, live]);
  const current = snapshot?.path === path ? snapshot : null;
  return {
    data: current?.data ?? null,
    error: current?.error ?? "",
    loading: !!path && !current,
    reload,
  };
}

export function useAction(reload?: () => Promise<void>) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    setBusy(true);
    setError("");
    try {
      const value = await fn();
      await reload?.();
      return value;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Permintaan gagal");
      return undefined;
    } finally {
      setBusy(false);
    }
  }
  return { error, busy, run };
}
