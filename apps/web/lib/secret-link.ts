"use client";
import { useEffect, useState, useRef } from "react";
export function useSecretLink() {
  const captured = useRef<string | null>(null);
  const [state, setState] = useState<{ token: string; ready: boolean }>({
    token: "",
    ready: false,
  });
  useEffect(() => {
    const token =
      captured.current ??
      new URLSearchParams(window.location.hash.slice(1)).get("token") ??
      "";
    captured.current = token;
    window.history.replaceState(null, "", window.location.pathname);
    setState({ token, ready: true });
  }, []);
  return state;
}
