"use client";
import { useEffect, useState } from "react";

/** In-page confirmation: the first tap arms the button, the second does it. Resets after 4 seconds. */
export function ConfirmButton({ label, confirmLabel, onConfirm, className = "btn danger", style }: { label: string; confirmLabel: string; onConfirm: () => void; className?: string; style?: React.CSSProperties }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button type="button" className={className} style={style} aria-live="polite" onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}>
      {armed ? confirmLabel : label}
    </button>
  );
}
