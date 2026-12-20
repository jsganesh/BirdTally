import { useState } from 'react';
import { addCode, cleanRegionCode } from '../core/home';
import { RegionPicker } from './RegionPicker';
import { useI18n } from '../i18n';

/** A list of region codes shown as chips, with the eBird picker (needs the key) and a field for typing a code. */
export function RegionList({ codes, onChange }: { codes: string[]; onChange: (codes: string[]) => void }) {
  const { t } = useI18n();
  const [typed, setTyped] = useState('');
  const typedCode = cleanRegionCode(typed);
  const add = (code: string) => onChange(addCode(codes, code));
  return (
    <div className="stack">
      {codes.length > 0 && (
        <div className="row wrap" style={{ gap: 8 }}>
          {codes.map((c) => (
            <button key={c} className="chip" aria-label={t('regions.remove', { code: c })} onClick={() => onChange(codes.filter((x) => x !== c))}>
              {c} ✕
            </button>
          ))}
        </div>
      )}
      <RegionPicker onAdd={add} />
      <div className="row">
        <input
          className="text grow"
          autoCapitalize="characters"
          autoCorrect="off"
          aria-label={t('regions.typeCode')}
          placeholder={t('regions.typeCode.placeholder')}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && typedCode) (add(typedCode), setTyped(''));
          }}
        />
        <button className="btn small" disabled={!typedCode} onClick={() => (add(typedCode!), setTyped(''))}>
          {t('common.add')}
        </button>
      </div>
    </div>
  );
}
