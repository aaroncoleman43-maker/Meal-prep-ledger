"use client";
import { addDays, daysBetween, shortDate, shortWeekday } from "@/lib/dates";
import { fmt, lbToKg, showWeight } from "@/lib/format";
import { trendPoints } from "@/lib/adaptive";
import type { WeighInData } from "@/lib/types";

/** Calories for the last 7 days, each day's own target as a dashed line. */
export function CalorieHistory({ days, vals, goals }: { days: string[]; vals: number[]; goals: number[] }) {
  const max = Math.max(Math.max(...goals) * 1.25, ...vals) || 1;
  const W = 700, H = 190, pl = 44, pb = 26, pt = 10, ch = H - pb - pt, bw = (W - pl) / 7;
  const y = (v: number) => pt + ch - (v / max) * ch;
  const step = max > 4000 ? 1000 : 500;
  const grid: number[] = [];
  for (let v = 0; v <= max; v += step) grid.push(v);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Calories for the last 7 days">
        {grid.map((v) => (
          <g key={v}>
            <line className="grid" x1={pl} x2={W} y1={y(v)} y2={y(v)} />
            <text x={pl - 6} y={y(v) + 4} textAnchor="end">{v >= 1000 ? `${v / 1000}k` : v}</text>
          </g>
        ))}
        {vals.map((v, i) => {
          const x = pl + i * bw + bw * 0.2;
          const h = Math.max(v ? 2 : 0, (v / max) * ch);
          return (
            <g key={days[i]}>
              <rect className={`bar${v > goals[i]! * 1.05 ? " over" : ""}`} x={x} y={pt + ch - h} width={bw * 0.6} height={h} rx={3}><title>{`${fmt(v)} kcal`}</title></rect>
              <line className="goal" x1={pl + i * bw + 4} x2={pl + (i + 1) * bw - 4} y1={y(goals[i]!)} y2={y(goals[i]!)} />
              <text x={x + bw * 0.3} y={H - 8} textAnchor="middle">{i === 6 ? "Today" : shortWeekday(days[i]!)}</text>
            </g>
          );
        })}
      </svg>
      {vals.some((v) => v > 0) ? null : <p className="note" style={{ margin: "6px 0 0" }}>Bars appear as you log meals each day.</p>}
    </div>
  );
}

/** Body weight, last 30 days: dots for weigh-ins, a line for the 7-day average. */
export function WeightChart({ weighIns, today, unit }: { weighIns: WeighInData[]; today: string; unit: "lb" | "kg" }) {
  const from = addDays(today, -29);
  const pts = weighIns.filter((x) => x.date >= from && x.date <= today);
  if (!pts.length)
    return <div className="empty">Log your weight each morning. The trend line uses a 7-day average so daily water swings don&apos;t mislead you.</div>;
  const tr = trendPoints(weighIns, from, today);
  const conv = (v: number) => (unit === "kg" ? lbToKg(v) : v);
  const vals = pts.map((p) => conv(p.weightLb)).concat(tr.map((p) => conv(p.v)));
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < 4) { const m = (hi + lo) / 2; lo = m - 2; hi = m + 2; }
  lo = Math.floor(lo); hi = Math.ceil(hi);
  const W = 700, H = 200, pl = 44, pr = 10, pt = 10, pb = 24, cw = W - pl - pr, ch = H - pt - pb;
  const x = (k: string) => pl + (daysBetween(from, k) / 29) * cw;
  const y = (v: number) => pt + (1 - (v - lo) / (hi - lo)) * ch;
  const step = hi - lo > 12 ? 4 : hi - lo > 6 ? 2 : 1;
  const grid: number[] = [];
  for (let v = lo; v <= hi; v += step) grid.push(v);
  const lt = tr[tr.length - 1];
  const last = weighIns[weighIns.length - 1];
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Body weight, last 30 days">
        {grid.map((v) => (
          <g key={v}>
            <line className="grid" x1={pl} x2={W - pr} y1={y(v)} y2={y(v)} />
            <text x={pl - 6} y={y(v) + 4} textAnchor="end">{v}</text>
          </g>
        ))}
        {pts.map((p) => (
          <circle key={p.date} className="pt" cx={x(p.date)} cy={y(conv(p.weightLb))} r={3.5}><title>{`${shortDate(p.date)}: ${showWeight(p.weightLb, unit)}`}</title></circle>
        ))}
        {tr.length > 1 && <path className="avg" d={tr.map((p, i) => `${i ? "L" : "M"}${x(p.date).toFixed(1)},${y(conv(p.v)).toFixed(1)}`).join("")} />}
        {lt && <circle className="last" cx={x(lt.date)} cy={y(conv(lt.v))} r={5} />}
        <text x={pl} y={H - 6}>{shortDate(from)}</text>
        <text x={W - pr} y={H - 6} textAnchor="end">Today</text>
      </svg>
      <p className="note" style={{ margin: "4px 0 0" }}>
        Dots are weigh-ins; the line is your 7-day average.{last ? ` Last: ${showWeight(last.weightLb, unit)} on ${shortDate(last.date)}.` : ""}
      </p>
    </div>
  );
}
