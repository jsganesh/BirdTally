/**
 * Region names that work offline: countries and their first-level areas, with the codes eBird uses for them
 * (ISO 3166, from src/core/regionNames.json, made by `npm run regions`). People search by name; the code is stored.
 */

/** Country code → its areas as [area code without the country, name]. */
export type RegionData = Record<string, [string, string][]>;

export interface RegionHit {
  code: string;
  /** "Auckland, New Zealand" or "New Zealand". */
  label: string;
}

/** Lower case, no accents, so "manawatu" finds Manawatū and "sao paulo" finds São Paulo. */
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Every word of the query starts a word of the text (in any order). */
function wordsMatch(text: string, words: string[]): boolean {
  const parts = fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return words.every((w) => parts.some((p) => p.startsWith(w)));
}

/**
 * Countries and areas for what someone typed: a name ("auck", "new zea", "bay of"), a name with its country
 * ("victoria australia") or a code ("NZ-AUK", "nz"). Codes and names that start with the text come first.
 */
export function searchRegions(data: RegionData, query: string, countryName: (code: string) => string, limit = 8): RegionHit[] {
  const q = fold(query.trim());
  if (q.length < 2) return [];
  const words = q.split(/[^\p{L}\p{N}-]+/u).filter(Boolean);
  const code = q.toUpperCase();
  const hits: { hit: RegionHit; rank: number }[] = [];
  for (const [cc, areas] of Object.entries(data)) {
    const country = countryName(cc);
    if (cc === code) hits.push({ hit: { code: cc, label: country }, rank: 0 });
    else if (fold(country).startsWith(q)) hits.push({ hit: { code: cc, label: country }, rank: 1 });
    else if (wordsMatch(country, words)) hits.push({ hit: { code: cc, label: country }, rank: 3 });
    for (const [area, name] of areas) {
      const full = `${cc}-${area}`;
      const label = `${name}, ${country}`;
      if (full === code) hits.push({ hit: { code: full, label }, rank: 0 });
      else if (code.length > 2 && full.startsWith(code)) hits.push({ hit: { code: full, label }, rank: 2 });
      else if (fold(name).startsWith(q)) hits.push({ hit: { code: full, label }, rank: 2 });
      else if (wordsMatch(name, words) || (words.length > 1 && wordsMatch(`${name} ${country}`, words))) hits.push({ hit: { code: full, label }, rank: 4 });
    }
  }
  return hits
    .sort((a, b) => a.rank - b.rank || a.hit.label.localeCompare(b.hit.label))
    .slice(0, limit)
    .map((h) => h.hit);
}

/** "Auckland, New Zealand" for NZ-AUK; undefined for a code not in the list. */
export function regionLabel(data: RegionData, code: string, countryName: (code: string) => string): string | undefined {
  const [cc, area] = code.split('-');
  if (!data[cc]) return undefined;
  if (!area) return countryName(cc);
  const name = data[cc].find(([a]) => a === area)?.[1];
  return name ? `${name}, ${countryName(cc)}` : undefined;
}
