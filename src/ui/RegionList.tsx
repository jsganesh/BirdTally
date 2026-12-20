import { useEffect, useState } from 'react';
import { addCode, cleanRegionCode } from '../core/home';
import { regionLabel, searchRegions } from '../core/regionNames';
import { RegionPicker } from './RegionPicker';
import { useRegionNames } from './useRegionNames';
import { useI18n } from '../i18n';

/**
 * A list of regions shown as chips, with a search by name or code that works offline, and the eBird picker (needs
 * the key). Something typed counts even before it is added: `onPending` tells the parent about an exact code or a
 * single match, so a save button can include it. (Adding it when the field loses focus would move the save button
 * under the finger as the chip appears.)
 */
export function RegionList({ codes, onChange, onPending }: { codes: string[]; onChange: (codes: string[]) => void; onPending?: (code: string | undefined) => void }) {
  const { t } = useI18n();
  const { data, country } = useRegionNames();
  const [typed, setTyped] = useState('');
  const typedCode = /^[A-Za-z]{2}(-[A-Za-z0-9]{1,3})?$/.test(typed.trim()) ? cleanRegionCode(typed) : undefined;
  const hits = data ? searchRegions(data, typed, country, 6).filter((h) => !codes.includes(h.code)) : [];
  const known = typedCode && data ? regionLabel(data, typedCode, country) : undefined;
  // An exact code the list knows, a code it doesn't (eBird has a few of its own), or the only match.
  const best = known ? typedCode : hits.length > 0 ? hits[0].code : typedCode;
  const pending = typedCode ?? (hits.length === 1 ? hits[0].code : undefined);
  const add = (code: string) => {
    onChange(addCode(codes, code));
    setTyped('');
  };
  useEffect(() => onPending?.(pending), [pending, onPending]);
  const label = (code: string) => (data && regionLabel(data, code, country)) || code;

  return (
    <div className="stack">
      {codes.length > 0 && (
        <div className="row wrap" style={{ gap: 8 }}>
          {codes.map((c) => (
            <button key={c} className="chip" aria-label={t('regions.remove', { code: label(c) })} onClick={() => onChange(codes.filter((x) => x !== c))}>
              {label(c) === c ? c : `${label(c).split(', ')[0]} (${c})`} ✕
            </button>
          ))}
        </div>
      )}
      <div>
        <div className="row">
          <input
            className="text grow"
            autoCapitalize="words"
            autoCorrect="off"
            spellCheck={false}
            aria-label={t('regions.typeCode')}
            placeholder={t('regions.typeCode.placeholder')}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && best) {
                e.preventDefault();
                add(best);
              } else if (e.key === 'Escape') setTyped('');
            }}
          />
          <button className="btn small" disabled={!best} onClick={() => best && add(best)}>
            {t('common.add')}
          </button>
        </div>
        {typed.trim().length >= 2 && hits.length > 0 && (
          <div className="results" role="listbox" aria-label={t('regions.typeCode')}>
            {hits.map((h) => (
              <button key={h.code} type="button" role="option" aria-selected={h.code === best} className={`result ${h.code === best ? 'sel' : ''}`} onClick={() => add(h.code)}>
                <span className="name">{h.label}</span>
                <span className="meta">{h.code}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <RegionPicker onAdd={(code) => onChange(addCode(codes, code))} />
    </div>
  );
}
