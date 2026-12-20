"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSave } from "@/components/SaveStatus";
import { importLegacyAction, previewLegacyAction } from "@/server/actions/legacy";

export function ImportForm() {
  const [json, setJson] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const { run, pending } = useSave();
  const router = useRouter();

  async function check() {
    setErr(null); setPreview(null);
    const r = await previewLegacyAction({ json });
    if (r.ok) setPreview(r.message ?? "");
    else setErr(r.error);
  }
  async function doImport() {
    const r = await run(() => importLegacyAction({ json }), { onOk: () => router.push("/today") });
    if (r && !r.ok) setErr(r.error);
  }

  return (
    <div className="field" style={{ marginTop: 12 }}>
      <label htmlFor="legacy-json">Old app data (JSON)</label>
      <textarea id="legacy-json" rows={10} value={json} onChange={(e) => { setJson(e.target.value); setPreview(null); }} placeholder='{"goals": {...}, "recipes": {...}, "plan": {...}, "log": {...}, "prefs": {...}}' spellCheck={false} style={{ fontFamily: "var(--f-mono)", fontSize: 13 }} />
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn" type="button" onClick={check} disabled={!json.trim() || pending}>Check it</button>
        {preview && <button className="btn primary" type="button" onClick={doImport} disabled={pending}>{pending ? "Importing…" : "Import it"}</button>}
      </div>
      {preview && <p className="status" role="status">{preview} Tap Import it to bring it in.</p>}
      {err && <p className="status err" role="status">{err}</p>}
    </div>
  );
}
