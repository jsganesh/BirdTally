import type { CountMode } from './types';

/**
 * The count after a quick − / + / +10 tap. Present (X) counts as one bird, so the first + on a
 * bird you just saved means "two of them" and becomes an exact count. About stays About.
 * The count never goes below one; − on Present (X) changes nothing.
 */
export function steppedCount(cur: { countMode: CountMode; count?: number }, delta: number): { countMode: CountMode; count?: number } {
  if (cur.countMode === 'present') return delta > 0 ? { countMode: 'exact', count: 1 + delta } : cur;
  return { countMode: cur.countMode, count: Math.max(1, (cur.count ?? 1) + delta) };
}

/** A typed count: a positive whole number makes the count exact (About stays About), anything else is ignored. */
export function typedCount(cur: { countMode: CountMode; count?: number }, text: string): { countMode: CountMode; count?: number } {
  const v = Number(text.trim());
  if (!Number.isInteger(v) || v < 1) return cur;
  return { countMode: cur.countMode === 'estimate' ? 'estimate' : 'exact', count: v };
}
