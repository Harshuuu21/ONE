import { Prisma } from '@prisma/client';

type Numeric = Prisma.Decimal | number | string | null | undefined;

/** Converts a database decimal to a number; null and undefined become 0. */
export const num = (value: Numeric): number => (value == null ? 0 : Number(value));

/** Rounds to paise. */
export const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export const sum = (values: number[]): number => round2(values.reduce((a, b) => a + b, 0));

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/** Formats rupees the Indian way, e.g. ₹1,25,000. */
export const inr = (value: number): string => inrFormatter.format(Math.round(value));

/**
 * Splits `total` across `weights` in proportion, to the paisa.
 * The last share absorbs the rounding remainder so the parts always add up to the total.
 */
export function splitProportionally(total: number, weights: number[]): number[] {
  const totalPaise = Math.round(total * 100);
  const weightSum = weights.reduce((a, b) => a + b, 0);
  if (weightSum <= 0) return weights.map(() => 0);
  let allocated = 0;
  return weights.map((w, i) => {
    const share =
      i === weights.length - 1 ? totalPaise - allocated : Math.floor((totalPaise * w) / weightSum);
    allocated += share;
    return share / 100;
  });
}
