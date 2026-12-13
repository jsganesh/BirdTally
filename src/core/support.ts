/**
 * "Support birds" screen content. The app never handles money: it only opens a web page in the
 * system browser, where the user gives (or not) directly to the organisation behind it.
 * SUPPORT_URL stays null until the organisation has agreed to be linked; while it is null the
 * screen shows the wording without a link. Do not name an organisation here before that.
 */
export const SUPPORT_URL: string | null = null;

export const SUPPORT_TITLE = 'Support birds';
export const SUPPORT_LINES: readonly string[] = [
  'BirdTally is free, and it will stay free.',
  'If it helps you enjoy birds, consider giving to bird conservation instead. Many organisations protect birds and their habitats.',
  'Giving is optional and happens on the organisation’s own website, in your browser. BirdTally never takes payments and never sees what you give.'
];

/** The link to show, or null. Only a plain https address is ever opened. */
export function supportLink(url: string | null = SUPPORT_URL): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}
