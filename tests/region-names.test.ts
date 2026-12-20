import { describe, expect, it } from 'vitest';
import data from '../src/core/regionNames.json';
import { regionLabel, searchRegions, type RegionData } from '../src/core/regionNames';

const regions = data as unknown as RegionData;
const names = new Intl.DisplayNames(['en'], { type: 'region' });
const country = (code: string) => names.of(code) ?? code;
const codes = (q: string) => searchRegions(regions, q, country).map((h) => h.code);

describe('offline region names', () => {
  it('finds an area by the start of its name', () => {
    expect(codes('auckl')).toContain('NZ-AUK');
    expect(searchRegions(regions, 'auckl', country)[0]).toEqual({ code: 'NZ-AUK', label: 'Auckland, New Zealand' });
  });
  it('finds a country by name, ahead of its areas', () => {
    expect(codes('new zealand')[0]).toBe('NZ');
  });
  it('ignores accents and case', () => {
    expect(codes('manawatu')).toContain('NZ-MWT');
    expect(codes('SAO PAULO')).toContain('BR-SP');
  });
  it('takes a code too', () => {
    expect(codes('nz-auk')[0]).toBe('NZ-AUK');
    expect(codes('US-C')).toContain('US-CA');
    expect(codes('nz')[0]).toBe('NZ');
  });
  it('narrows a common name with its country', () => {
    expect(codes('victoria australia')[0]).toBe('AU-VIC');
  });
  it('lists only the four nations of the United Kingdom', () => {
    expect(regions.GB.map(([a]) => a)).toEqual(['ENG', 'NIR', 'SCT', 'WLS']);
    expect(codes('england')).toContain('GB-ENG');
  });
  it('needs two letters', () => {
    expect(codes('a')).toEqual([]);
  });
  it('labels a stored code', () => {
    expect(regionLabel(regions, 'NZ-AUK', country)).toBe('Auckland, New Zealand');
    expect(regionLabel(regions, 'NZ', country)).toBe('New Zealand');
    expect(regionLabel(regions, 'NZ-XXX', country)).toBeUndefined();
  });
});
