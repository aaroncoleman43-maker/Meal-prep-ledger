import { addDays } from "./dates";
import { num, r2 } from "./format";

export interface Batch {
  remaining: number;
  made: number;
  cookedOn: string;
}

export const cookBatch = (servings: number, today: string): Batch => ({ remaining: servings, made: servings, cookedOn: today });

/** Take min(remaining, servings) from the batch. */
export function takeFromBatch(batch: Batch | null, servings: number): { batch: Batch | null; fromBatch: number } {
  if (!batch || batch.remaining <= 0) return { batch, fromBatch: 0 };
  const fromBatch = r2(Math.min(batch.remaining, num(servings)));
  return { batch: { ...batch, remaining: r2(batch.remaining - fromBatch) }, fromBatch };
}

/** Removing an entry puts its servings back. */
export function restoreToBatch(batch: Batch | null, fromBatch: number): Batch | null {
  if (!batch || !fromBatch) return batch;
  return { ...batch, remaining: r2(batch.remaining + fromBatch) };
}

export function eatBy(cookedOn: string, fridgeDays: number | null | undefined): string | null {
  return fridgeDays ? addDays(cookedOn, fridgeDays) : null;
}

export const isPastEatBy = (eatByKey: string | null, today: string) => !!eatByKey && eatByKey < today;
