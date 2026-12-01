// eBird's "Download My Data" file gives the app a life list. It must refuse a spreadsheet-damaged file, and count
// species the way eBird does.
import { describe, expect, it } from 'vitest';
import { buildIndex, searchTaxa } from '../src/core/taxonomy';
import { lifeList, notOnEbird, parseHistory, sameSpecies, SPREADSHEET_DATES, type HistoryRow } from '../src/core/history';
import { newMeta } from '../src/core/records';
import type { Outing, Sighting, Taxon } from '../src/core/types';

const taxon = (code: string, en: string, sci: string, category = 'species', reportAs?: string): Taxon => ({ code, en, sci, category, order: 1, codes: [], reportAs, names: {} });
const list = [
  taxon('houspa', 'House Sparrow', 'Passer domesticus'),
  taxon('houspa1', 'House Sparrow (Indian)', 'Passer domesticus indicus', 'issf', 'houspa'),
  taxon('mallar3', 'Mallard', 'Anas platyrhynchos'),
  taxon('mallar2', 'Mallard (Domestic type)', 'Anas platyrhynchos (Domestic type)', 'domestic'),
  taxon('y00001', 'Mallard/American Black Duck', 'Anas platyrhynchos/rubripes', 'slash')
];
const taxa = new Map(list.map((t) => [t.code, t]));

const HEAD = 'Submission ID,Common Name,Scientific Name,Taxonomic Order,Count,Location,Date,Time';
const file = (...rows: string[]) => [HEAD, ...rows].join('\n');

describe('parseHistory', () => {
  it('matches by scientific name, then common name, and counts unmatched names', () => {
    const r = parseHistory(
      file('S1,House Sparrow,Passer domesticus,1,2,"Lake, east shore",2026-09-12,09:30 AM', 'S2,Mallard,Wrong sci,2,X,Pond,2026-09-13,', 'S3,Lost Bird,Nowhere nowhere,3,1,Pond,2026-09-14,'),
      list
    );
    expect(r).toEqual({
      rows: [
        { code: 'houspa', submissionId: 'S1', date: '2026-09-12', place: 'Lake, east shore' },
        { code: 'mallar3', submissionId: 'S2', date: '2026-09-13', place: 'Pond' }
      ],
      observations: 3,
      unmatched: ['Lost Bird']
    });
  });

  it('finds columns by name, whatever their order', () => {
    const shuffled = 'Date,Scientific Name,Extra,Common Name,Submission ID\n2026-09-12,Passer domesticus,x,House Sparrow,S9';
    expect(parseHistory(shuffled, list)).toMatchObject({ rows: [{ code: 'houspa', submissionId: 'S9', date: '2026-09-12' }] });
  });

  it('names a missing required column and refuses the file', () => {
    expect(parseHistory('Submission ID,Common Name,Date\nS1,House Sparrow,2026-09-12', list)).toEqual({
      error: 'This is not an eBird history file: no Scientific Name column.'
    });
  });

  it('refuses the whole file when one date was rewritten by a spreadsheet', () => {
    const r = parseHistory(file('S1,House Sparrow,Passer domesticus,1,2,Lake,2026-09-12,', 'S2,Mallard,Anas platyrhynchos,2,1,Lake,9/13/2026,'), list);
    expect(r).toEqual({ error: SPREADSHEET_DATES });
  });
});

describe('life list', () => {
  const row = (code: string, date: string, id = 'S1', place?: string): HistoryRow => ({ code, submissionId: id, date, place });
  const entry = (over: Partial<Sighting>): Sighting => ({
    ...newMeta('d', '2026-11-26T01:00:00Z'), observedAt: '2026-11-26T01:00:00Z', tz: 'UTC', utcOffsetMin: 0, positionStatus: 'ok',
    countMode: 'present', detection: 'seen', mediaIds: [], idHistory: [], ...over
  });

  it('counts a subspecies as its species and ignores slashes and domestic types', () => {
    const l = lifeList([row('houspa1', '2025-01-02', 'S1', 'Park'), row('mallar2', '2025-01-03'), row('y00001', '2025-01-04')], [], taxa);
    expect(l).toEqual([{ code: 'houspa', firstDate: '2025-01-02', place: 'Park', checklists: 1 }]);
  });

  it('joins history and notebook entries, keeping the earliest date and place', () => {
    const l = lifeList([row('houspa', '2025-01-02', 'S1', 'Park')], [entry({ speciesCode: 'houspa', place: 'Home' }), entry({ speciesCode: 'mallar3' }), entry({ speciesCode: 'x', deleted: true })], taxa);
    expect(l.find((e) => e.code === 'houspa')).toEqual({ code: 'houspa', firstDate: '2025-01-02', place: 'Park', checklists: 2 });
    expect(l.find((e) => e.code === 'mallar3')?.firstDate).toBe('2026-11-26');
  });

  it('lists the codes that count as one species', () => {
    expect(sameSpecies(taxa, 'houspa1').sort()).toEqual(['houspa', 'houspa1']);
    expect(sameSpecies(taxa, 'y00001')).toEqual([]);
  });

  describe('notOnEbird', () => {
    const outing = (id: string, ebirdChecklistId?: string) => [id, { ...newMeta('d'), id, ebirdChecklistId } as Outing] as const;
    const outings = new Map([outing('o1', 'S555'), outing('o2')]);
    const hist = [row('houspa', '2026-11-26')];

    it('leaves out entries with an S-number or a history row on the same day', () => {
      const entries = [
        entry({ id: 'a', speciesCode: 'mallar3', outingId: 'o1' }), // has S-number
        entry({ id: 'b', speciesCode: 'houspa1', outingId: 'o2' }), // subspecies, same day as history row
        entry({ id: 'c', speciesCode: 'mallar3', outingId: 'o2' }),
        entry({ id: 'd', speciesCode: 'houspa', outingId: 'o2', observedAt: '2026-11-27T01:00:00Z' }), // different day
        entry({ id: 'e', speciesCode: 'mallar3', deleted: true }),
        entry({ id: 'f' }) // not identified
      ];
      expect(notOnEbird(entries, outings, hist, taxa).map((s) => s.id)).toEqual(['c', 'd']);
    });
  });
});

describe('search', () => {
  it('ranks a life-list species above an equal match', () => {
    const t = [taxon('rocspa', 'Rock Sparrow', 'Petronia petronia'), taxon('houspa', 'House Sparrow', 'Passer domesticus')];
    const first = (life?: string[]) => searchTaxa(buildIndex(t, ['en']), 'sparrow', { life: life && new Set(life) })[0].taxon.code;
    expect(first(['houspa'])).toBe('houspa');
    expect(first(['rocspa'])).toBe('rocspa');
  });
});
