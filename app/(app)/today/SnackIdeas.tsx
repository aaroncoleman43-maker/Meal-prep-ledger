"use client";
import { useState } from "react";
import { fmt } from "@/lib/format";
import type { AiSnack } from "@/lib/schemas";
import { logMacrosAction } from "@/server/actions/log";
import { useSave } from "@/components/SaveStatus";
import { useAi } from "@/components/useAi";

export function SnackIdeas({ roomForSnack }: { roomForSnack: boolean }) {
  const { run } = useSave();
  const { call, loading } = useAi<{ snacks: AiSnack[] }>("/api/ai/snacks");
  const [list, setList] = useState<AiSnack[]>([]);
  const [msg, setMsg] = useState<{ text: string; err?: boolean } | null>(null);
  const ask = async () => {
    if (!roomForSnack) return setMsg({ text: "You don't have room for a snack today." });
    setMsg(null);
    const r = await call({});
    if (r.data) setList(r.data.snacks);
    else setMsg({ text: r.error ?? "", err: !r.cancelled });
  };
  return (
    <>
      <div className="row"><button className="btn small" type="button" disabled={loading} onClick={ask}>Ask Claude for snack ideas</button></div>
      <div data-testid="snacks">
        {loading && <p className="status" role="status"><span className="thinking"><i />Finding snacks that fit…</span></p>}
        {msg && <p className={`status${msg.err ? " err" : ""}`} role="status">{msg.text}</p>}
        {!loading && list.length > 0 && (
          <div className="sugg">
            {list.map((x, i) => (
              <div className="sugg-row" key={i}>
                <div>
                  <div className="nm">{x.name}</div>
                  <div className="mac">{x.portion}{x.portion ? " · " : ""}{fmt(x.kcal)} kcal · P {fmt(x.protein)} · C {fmt(x.carbs)} · F {fmt(x.fat)} <span className="muted">(estimate)</span></div>
                </div>
                <button className="btn small" type="button" onClick={() => run(() => logMacrosAction({ name: x.name, kcal: x.kcal, p: x.protein, c: x.carbs, f: x.fat }))}>Log</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
