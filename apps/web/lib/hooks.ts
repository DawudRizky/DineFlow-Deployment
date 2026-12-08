"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, resourceCache } from "./api";
import { subscribeLive } from "./live-resources";
import { CacheInvalidatedError } from "./resource-cache";
export function useResource<T>(path: string | null, live = false) {
  const [snapshot, setSnapshot] = useState<{
    path: string | null;
    data: T | null;
    error: string;
    status?: number;
  } | null>(null);
  const sequence = useRef(0);
  const load = useCallback(async (fresh = false) => {
    const request = ++sequence.current;
    if (!path) {
      setSnapshot({ path, data: null, error: "" });
      return;
    }
    try {
      const data = await api<T>(path, { fresh });
      if (request === sequence.current) setSnapshot({ path, data, error: "" });
    } catch (e) {
      if (e instanceof CacheInvalidatedError) return;
      if (request === sequence.current)
        setSnapshot({
          path,
          data: null,
          error: e instanceof Error ? e.message : "Tidak dapat memuat data",
          status: e instanceof ApiError ? e.status : undefined,
        });
    }
  }, [path]);
  const reload = useCallback(() => load(true), [load]);
  useEffect(() => {
    void load();
    const unsubscribe = resourceCache.subscribe((refresh, hide) => {
      if (!hide && path === "/auth/me") return;
      sequence.current++;
      if (hide) setSnapshot(null);
      // Ordinary writes refresh readers without discarding form state.
      if (refresh) void load();
    });
    const stopLive = live ? subscribeLive(reload) : undefined;
    return () => {
      sequence.current++;
      unsubscribe();
      stopLive?.();
    };
  }, [load, reload, live]);
  const current = snapshot?.path === path ? snapshot : null;
  return {
    data: current?.data ?? null,
    error: current?.error ?? "",
    errorStatus: current?.status,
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
