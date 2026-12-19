export const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
export const r0 = (n: unknown) => Math.round(num(n));
export const r1 = (n: unknown) => Math.round(num(n) * 10) / 10;
export const r2 = (n: unknown) => Math.round(num(n) * 100) / 100;
/** Whole number with thousands separators. */
export const fmt = (n: unknown) => r0(n).toLocaleString("en-US");
export const servLabel = (s: number) => `${r2(s)} serving${r2(s) === 1 ? "" : "s"}`;
export const LB_PER_KG = 1 / 0.453592;
export const lbToKg = (lb: number) => lb * 0.453592;
export const kgToLb = (kg: number) => kg / 0.453592;
export const showWeight = (lb: number, unit: "lb" | "kg") => (unit === "kg" ? `${r1(lbToKg(lb))} kg` : `${r1(lb)} lb`);
