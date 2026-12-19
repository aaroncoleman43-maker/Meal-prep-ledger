import { describe, expect, it } from "vitest";
import { cookBatch, eatBy, isPastEatBy, restoreToBatch, takeFromBatch } from "@/lib/leftovers";
import { dayStats, scorecard } from "@/lib/scorecard";
import { addDays, dateKey, isDateKey, weekdayOf } from "@/lib/dates";

describe("leftovers", () => {
  it("counts 6 → 4 after logging 2 servings, and back after removing", () => {
    const b = cookBatch(6, "2026-12-19");
    const { batch, fromBatch } = takeFromBatch(b, 2);
    expect(batch!.remaining).toBe(4);
    expect(fromBatch).toBe(2);
    expect(restoreToBatch(batch, fromBatch)!.remaining).toBe(6);
  });
  it("takes at most what's left", () => {
    const { batch, fromBatch } = takeFromBatch({ remaining: 0.5, made: 6, cookedOn: "2026-12-19" }, 2);
    expect(fromBatch).toBe(0.5);
    expect(batch!.remaining).toBe(0);
    expect(takeFromBatch(batch, 1).fromBatch).toBe(0);
    expect(takeFromBatch(null, 1).fromBatch).toBe(0);
  });
  it("computes eat-by and flags past dates", () => {
    expect(eatBy("2026-12-19", 4)).toBe("2026-12-23");
    expect(eatBy("2026-12-19", 0)).toBeNull();
    expect(isPastEatBy("2026-12-23", "2026-12-24")).toBe(true);
    expect(isPastEatBy("2026-12-23", "2026-12-23")).toBe(false);
  });
});

describe("on target and scorecard", () => {
  const T = { kcal: 2000, p: 150, c: 200, f: 60 };
  it("needs kcal within 10% and protein at 90%", () => {
    expect(dayStats([], T)).toBeNull();
    expect(dayStats([{ kcal: 2190, p: 135, c: 0, f: 0 }], T)!.on).toBe(true);
    expect(dayStats([{ kcal: 2250, p: 150, c: 0, f: 0 }], T)!.on).toBe(false);
    expect(dayStats([{ kcal: 2000, p: 130, c: 0, f: 0 }], T)!.on).toBe(false);
  });
  const today = "2026-12-19";
  const on = { t: T, T, on: true }, off = { t: T, T, on: false };
  it("streak ends yesterday unless today is already on target", () => {
    const stats: Record<string, typeof on> = { [addDays(today, -1)]: on, [addDays(today, -2)]: on, [addDays(today, -3)]: off };
    expect(scorecard(today, (d) => stats[d] ?? null).streak).toBe(2);
    expect(scorecard(today, (d) => (d === today ? on : stats[d] ?? null)).streak).toBe(3);
  });
  it("covers the last 7 days without today", () => {
    const s = scorecard(today, (d) => (d === today ? on : d >= addDays(today, -3) ? on : null));
    expect(s.days[0]).toBe(addDays(today, -7));
    expect(s.days[6]).toBe(addDays(today, -1));
    expect(s.onDays).toBe(3);
    expect(s.loggedDays).toBe(3);
    expect(s.avgKcal).toBe(2000);
  });
});

describe("dates", () => {
  it("uses the user's time zone, not UTC", () => {
    const lateNightNY = new Date("2026-12-20T03:30:00Z");
    expect(dateKey(lateNightNY, "America/New_York")).toBe("2026-12-19");
    expect(dateKey(lateNightNY, "UTC")).toBe("2026-12-20");
  });
  it("adds days across DST and month ends", () => {
    expect(addDays("2026-03-07", 2)).toBe("2026-03-09");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
  it("finds weekdays", () => {
    expect(weekdayOf("2026-12-19")).toBe("Sat");
    expect(weekdayOf("2026-12-21")).toBe("Mon");
  });
  it("validates date keys", () => {
    expect(isDateKey("2026-02-30")).toBe(false);
    expect(isDateKey("2026-02-28")).toBe(true);
  });
});
