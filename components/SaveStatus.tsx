"use client";
import { createContext, useCallback, useContext, useEffect, useState, useTransition } from "react";
import { useToast } from "./Toast";

type Status = "saved" | "saving" | "error" | "offline";
interface Result { ok: boolean; message?: string; error?: string; id?: string }
type Run = <R extends Result>(p: () => Promise<R>, opts?: { quiet?: boolean; onOk?: (r: R) => void }) => Promise<R | null>;

const Ctx = createContext<{ status: Status; run: Run; pending: boolean }>({ status: "saved", run: async () => null, pending: false });

/** Runs server actions, shows toasts, and drives the "saved" pill in the header. */
export function SaveStatusProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>("saved");
  const [pending, start] = useTransition();
  const toast = useToast();
  useEffect(() => {
    const off = () => setStatus("offline");
    const on = () => setStatus("saved");
    if (!navigator.onLine) off();
    window.addEventListener("offline", off);
    window.addEventListener("online", on);
    return () => { window.removeEventListener("offline", off); window.removeEventListener("online", on); };
  }, []);
  const run: Run = useCallback(async (p, opts) => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      toast("You're offline. Reconnect to save changes.", true);
      return null;
    }
    setStatus("saving");
    try {
      const r = await p();
      if (r.ok) {
        setStatus("saved");
        if (r.message && !opts?.quiet) toast(r.message);
        if (opts?.onOk) start(() => opts.onOk!(r));
      } else {
        setStatus("saved");
        toast(r.error ?? "That didn't work. Try again.", true);
      }
      return r;
    } catch {
      setStatus("error");
      toast("That change couldn't be saved. Check your connection and try again.", true);
      return null;
    }
  }, [toast]);
  return <Ctx.Provider value={{ status, run, pending }}>{children}</Ctx.Provider>;
}

export const useSave = () => useContext(Ctx);

export function SyncPill() {
  const { status } = useSave();
  const text = { saved: "Saved to your account", saving: "Saving…", error: "Couldn't save. Check your connection", offline: "Offline. Changes won't save" }[status];
  const cls = status === "saved" ? "ok" : status === "saving" ? "busy" : "warn";
  return (
    <span className={`sync ${cls}`} role="status" aria-live="polite" data-testid="sync">
      <i aria-hidden="true" />
      <span>{text}</span>
    </span>
  );
}
