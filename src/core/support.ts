/**
 * "Support birds" screen. The app never handles money: it only opens a web page in the system
 * browser, where the user gives (or not) directly to the organisation behind it.
 * The link is shown as one example of nature conservation giving, to everyone. The app makes no
 * claim of affiliation with, or endorsement by, that organisation.
 */
export const SUPPORT_URL: string | null = 'https://www.doc.govt.nz/get-involved/donate-to-nature/';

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
