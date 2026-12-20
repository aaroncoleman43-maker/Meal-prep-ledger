"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useToast } from "./Toast";

interface Timer { id: number; label: string; end: number; done: boolean }
const Ctx = createContext<(label: string, minutes: number) => void>(() => {});

/** Global timer dock. Lives in the app layout, so timers keep running across screens. */
export function TimerProvider({ children }: { children: React.ReactNode }) {
  const [timers, setTimers] = useState<Timer[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const audio = useRef<AudioContext | null>(null);
  const asked = useRef(false);
  const n = useRef(0);
  const toast = useToast();

  const start = useCallback((label: string, minutes: number) => {
    // Audio and notification permission must start from a click.
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audio.current ??= new AC();
      void audio.current.resume();
    } catch { /* no audio */ }
    if (!asked.current && "Notification" in window && Notification.permission === "default") {
      asked.current = true;
      void Notification.requestPermission().catch(() => {});
    }
    setTimers((t) => [...t, { id: ++n.current, label, end: Date.now() + minutes * 60_000, done: false }]);
    setNow(Date.now());
  }, []);

  const running = timers.some((t) => !t.done);
  const timersRef = useRef(timers);
  useEffect(() => { timersRef.current = timers; }, [timers]);

  // Each second: update the clock, and finish any timer that reached zero (beep, toast, notification).
  useEffect(() => {
    if (!running) return;
    const iv = setInterval(() => {
      const t0 = Date.now();
      setNow(t0);
      const due = timersRef.current.filter((t) => !t.done && t0 >= t.end);
      if (!due.length) return;
      const ids = new Set(due.map((d) => d.id));
      setTimers((list) => list.map((t) => (ids.has(t.id) ? { ...t, done: true } : t)));
      for (const t of due) {
        beep(audio.current);
        toast(`Timer done: ${t.label}`);
        try {
          if ("Notification" in window && Notification.permission === "granted") new Notification("Timer done", { body: t.label, tag: `timer-${t.id}` });
        } catch { /* some browsers only allow notifications from a service worker */ }
      }
    }, 1000);
    return () => clearInterval(iv);
  }, [running, toast]);

  return (
    <Ctx.Provider value={start}>
      {children}
      <div className="timers" aria-live="polite" data-testid="timers">
        {timers.map((t) => {
          const s = Math.max(0, Math.ceil((t.end - now) / 1000));
          return (
            <div key={t.id} className={`timer${t.done ? " done" : ""}`}>
              <span className="lbl" title={t.label}>{t.label}</span>
              <b>{t.done ? "Done" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`}</b>
              <button type="button" onClick={() => setTimers((l) => l.filter((x) => x.id !== t.id))}>{t.done ? "Dismiss" : "Cancel"}</button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}

function beep(ctx: AudioContext | null) {
  try {
    if (!ctx) return;
    for (let i = 0; i < 3; i++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      o.connect(g);
      g.connect(ctx.destination);
      const t = ctx.currentTime + i * 0.35;
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      o.start(t);
      o.stop(t + 0.26);
    }
  } catch { /* ignore */ }
}

export const useTimer = () => useContext(Ctx);
