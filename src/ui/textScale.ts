import { useSyncExternalStore } from 'react';

/**
 * Follow the iPhone's text size (Settings › Display & Brightness › Text Size, and Accessibility › Larger Text).
 *
 * Safari and the iOS app's web view report the user's size through the `-apple-system-body` font: 17px at
 * the default size, up to 53px at the largest accessibility size. We turn that into a scale on <html>
 * (`--text-scale`), and every size in styles.css grows from it. Other browsers don't know that font, so
 * they keep 1 and rely on their own zoom.
 */

/** iOS body text at the default ("Large") size. */
const IOS_DEFAULT_BODY_PX = 17;
/** From this scale the layout stacks side-by-side buttons into one column. */
export const LARGE_TEXT_SCALE = 1.5;

/** Scale for a measured -apple-system-body size, kept within what iOS can report (xSmall 14px to AX5 53px). */
export function scaleFromBodyPx(px: number): number {
  if (!Number.isFinite(px) || px <= 0) return 1;
  const s = px / IOS_DEFAULT_BODY_PX;
  return Math.round(Math.min(Math.max(s, 14 / IOS_DEFAULT_BODY_PX), 53 / IOS_DEFAULT_BODY_PX) * 100) / 100;
}

function measure(): number {
  if (typeof CSS === 'undefined' || !CSS.supports('font', '-apple-system-body')) return 1;
  const probe = document.createElement('span');
  probe.style.cssText = 'font:-apple-system-body;position:absolute;visibility:hidden';
  document.body.appendChild(probe);
  const px = parseFloat(getComputedStyle(probe).fontSize);
  probe.remove();
  return scaleFromBodyPx(px);
}

let scale = 1;
const listeners = new Set<() => void>();

function apply() {
  const next = measure();
  if (next === scale && document.documentElement.style.getPropertyValue('--text-scale')) return;
  scale = next;
  const root = document.documentElement;
  root.style.setProperty('--text-scale', String(scale));
  root.dataset.text = scale >= LARGE_TEXT_SCALE ? 'large' : '';
  listeners.forEach((l) => l());
}

/** Measure now, and again whenever the app comes back to the front (the size is changed in Settings). */
export function startTextScale() {
  apply();
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && apply());
  window.addEventListener('focus', apply);
  window.addEventListener('resize', apply);
}

/** True when the text is large enough that long labels should be shortened. */
export function useLargeText(): boolean {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => scale >= LARGE_TEXT_SCALE,
    () => false
  );
}
