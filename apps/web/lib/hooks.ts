"use client";
import { useCallback, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { api } from "./api";
export function useResource<T>(path: string | null, live = false) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    if (!path) {
      setLoading(false);
      return;
    }
    try {
      setData(await api<T>(path));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tidak dapat memuat data");
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    void reload();
    if (!live) return;
    const socket = io({
      path: "/socket.io",
      transports: ["polling", "websocket"],
    });
    socket.on("connect", reload);
    socket.on("change", reload);
    const timer = setInterval(reload, 8000);
    return () => {
      socket.disconnect();
      clearInterval(timer);
    };
  }, [reload, live]);
  return { data, error, loading, reload };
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
