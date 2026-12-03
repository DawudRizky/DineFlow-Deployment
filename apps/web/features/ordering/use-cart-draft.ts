"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  cartDraftSchema,
  emptyCartDraft,
  type CartDraft,
  type CartLine,
} from "./cart";

interface DraftState {
  storage: string;
  hydrated: boolean;
  draft: CartDraft;
}
export function useCartDraft(storage: string) {
  const [state, setState] = useState<DraftState>({
    storage,
    hydrated: false,
    draft: emptyCartDraft(),
  });
  const current = useRef(state);
  const [storageError, setStorageError] = useState("");
  useEffect(() => {
    let draft = emptyCartDraft();
    try {
      const raw = localStorage.getItem(storage);
      if (raw) draft = cartDraftSchema.parse(JSON.parse(raw));
      setStorageError("");
    } catch {
      setStorageError(
        "Draft tidak dapat dipulihkan dari perangkat ini. Silakan periksa kembali nampanmu.",
      );
    }
    const next = { storage, hydrated: true, draft };
    current.current = next;
    setState(next);
  }, [storage]);
  const commit = useCallback(
    (update: (draft: CartDraft) => CartDraft, clear = false) => {
      const previous = current.current;
      if (previous.storage !== storage || !previous.hydrated) return;
      const next = { ...previous, draft: update(previous.draft) };
      current.current = next;
      setState(next);
      try {
        if (clear) localStorage.removeItem(storage);
        else localStorage.setItem(storage, JSON.stringify(next.draft));
        setStorageError("");
      } catch {
        setStorageError(
          "Draft belum dapat disimpan di perangkat ini. Jangan tutup halaman sebelum pesanan terkonfirmasi.",
        );
      }
    },
    [storage],
  );
  function requestKey() {
    const snapshot = current.current;
    if (snapshot.storage !== storage || !snapshot.hydrated)
      throw new Error("Keranjang belum siap. Coba lagi.");
    const key = snapshot.draft.key ?? crypto.randomUUID();
    // Persist synchronously before starting HTTP: a reload after server commit
    // must retry the same key, even when its response never reaches the browser.
    if (!snapshot.draft.key) commit((draft) => ({ ...draft, key }));
    return key;
  }
  const hydrated = state.storage === storage && state.hydrated;
  return {
    cart: hydrated ? state.draft.cart : [],
    hydrated,
    storageError,
    requestKey,
    requestSession: () => current.current.draft.requestSessionId,
    bindRequestSession: (requestSessionId: string) =>
      commit((draft) => ({ ...draft, requestSessionId })),
    updateCart: (update: CartLine[] | ((cart: CartLine[]) => CartLine[])) =>
      commit((draft) => ({
        cart: typeof update === "function" ? update(draft.cart) : update,
        key: null,
        requestSessionId: undefined,
      })),
    clear: () => commit(emptyCartDraft, true),
  };
}
