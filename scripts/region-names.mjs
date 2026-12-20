// Makes src/core/regionNames.json: every country (ISO 3166-1) with its first-level areas (ISO 3166-2), the same codes
// eBird uses for countries and most of its "subnational1" regions. Run `npm run regions` after updating iso-3166.
import { writeFileSync } from 'node:fs';
import { iso31661, iso31662 } from 'iso-3166';

// Where eBird's first level differs from ISO's: the United Kingdom is split into its four nations only.
const ONLY = { GB: ['ENG', 'NIR', 'SCT', 'WLS'] };

const out = {};
for (const c of [...iso31661].sort((a, b) => a.alpha2.localeCompare(b.alpha2))) out[c.alpha2] = [];
for (const s of iso31662) {
  if (!/^[A-Z]{2}$/.test(s.parent) || !out[s.parent]) continue;
  const area = s.code.slice(3);
  if (ONLY[s.parent] && !ONLY[s.parent].includes(area)) continue;
  out[s.parent].push([area, s.name]);
}
for (const list of Object.values(out)) list.sort((a, b) => a[0].localeCompare(b[0]));
writeFileSync(new URL('../src/core/regionNames.json', import.meta.url), JSON.stringify(out) + '\n');
console.log(`${Object.keys(out).length} countries, ${Object.values(out).reduce((n, l) => n + l.length, 0)} areas`);
