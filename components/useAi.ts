"use client";
import { useCallback, useRef, useState } from "react";

/** POST to an /api/ai route with Stop support. Returns parsed JSON or a friendly error. */
export function useAi<T>(path: string) {
  const [loading, setLoading] = useState(false);
  const ctl = useRef<AbortController | null>(null);
  const call = useCallback(
    async (body: unknown): Promise<{ data?: T; error?: string; cancelled?: boolean }> => {
      if (!navigator.onLine) return { error: "You're offline. Reconnect, then try again." };
      ctl.current?.abort();
      const c = new AbortController();
      ctl.current = c;
      setLoading(true);
      try {
        const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: c.signal });
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) return { error: json.error ?? "Something went wrong reaching Claude. Try again." };
        return { data: json as T };
      } catch (e) {
        if (c.signal.aborted || (e instanceof DOMException && e.name === "AbortError")) return { cancelled: true, error: "Stopped." };
        return { error: "Something went wrong reaching Claude. Check your connection and try again." };
      } finally {
        if (ctl.current === c) ctl.current = null;
        setLoading(false);
      }
    },
    [path],
  );
  const stop = useCallback(() => ctl.current?.abort(), []);
  return { call, stop, loading };
}
