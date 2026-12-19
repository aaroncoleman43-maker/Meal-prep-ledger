import { describe, expect, it } from "vitest";
import { adaptive, avgWindow, shiftTargets, trendPoints } from "@/lib/adaptive";
import { addDays } from "@/lib/dates";
import type { DayStat } from "@/lib/scorecard";

const today = "2026-12-19";
const flat = Array.from({ length: 21 }, (_, i) => ({ date: addDays(today, -i), weightLb: 185 }));
const onTarget: DayStat = { t: { kcal: 2200, p: 180, c: 220, f: 70 }, T: { kcal: 2200, p: 180, c: 220, f: 70 }, on: true };
const offTarget: DayStat = { ...onTarget, on: false };

describe("weight trend", () => {
  it("averages the 7 days ending on a date", () => {
    const h = [{ date: today, weightLb: 180 }, { date: addDays(today, -6), weightLb: 182 }, { date: addDays(today, -7), weightLb: 200 }];
    expect(avgWindow(h, today)).toEqual({ avg: 181, n: 2 });
  });
  it("builds one point per day once data exists", () => {
    const pts = trendPoints([{ date: addDays(today, -2), weightLb: 180 }], addDays(today, -5), today);
    expect(pts.map((p) => p.date)).toEqual([addDays(today, -2), addDays(today, -1), today]);
  });
});

describe("adaptive targets", () => {
  it("suggests −150 kcal on a flat cut with 14 on-target days, giving 2,050 / 180 / 194 / 65", () => {
    const a = adaptive(flat, today, "cut", () => onTarget);
    expect(a.ready).toBe(true);
    if (!a.ready) return;
    expect(a.adj).toBe(-150);
    expect(a.adherent).toBe(true);
    expect(a.onDays).toBe(14);
    expect(shiftTargets({ kcal: 2200, p: 180, c: 220, f: 70 }, a.adj)).toEqual({ kcal: 2050, p: 180, c: 194, f: 65 });
  });
  it("needs 8 on-target days before suggesting", () => {
    let i = 0;
    const a = adaptive(flat, today, "cut", () => (i++ % 2 ? onTarget : offTarget));
    expect(a.ready && a.adherent).toBe(false);
  });
  it("needs 3 weigh-ins in both windows", () => {
    const a = adaptive(flat.slice(0, 7), today, "cut", () => onTarget);
    expect(a).toEqual({ ready: false, recent: 7 });
  });
  it("adds food when losing too fast", () => {
    const h = Array.from({ length: 21 }, (_, i) => ({ date: addDays(today, -i), weightLb: 200 + i * 0.6 }));
    const a = adaptive(h, today, "cut", () => onTarget);
    expect(a.ready && a.adj).toBe(150);
  });
  it("handles gain and maintain", () => {
    expect(adaptive(flat, today, "gain", () => onTarget)).toMatchObject({ adj: 150 });
    expect(adaptive(flat, today, "maint", () => onTarget)).toMatchObject({ adj: 0 });
    const up = Array.from({ length: 21 }, (_, i) => ({ date: addDays(today, -i), weightLb: 180 - i * 0.2 }));
    expect(adaptive(up, today, "gain", () => onTarget)).toMatchObject({ adj: -100 });
    expect(adaptive(up, today, "maint", () => onTarget)).toMatchObject({ adj: -150 });
  });
});
