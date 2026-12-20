import { useEffect, useState } from 'react';
import { addCode, cleanRegionCode } from '../core/home';
import { RegionPicker } from './RegionPicker';
import { useI18n } from '../i18n';

/**
 * A list of region codes shown as chips, with the eBird picker (needs the key) and a field for typing a code.
 * A typed code counts even before Add: it is added when the field is left, and `onPending` tells the parent about it
 * so a save button can include it.
 */
export function RegionList({ codes, onChange, onPending }: { codes: string[]; onChange: (codes: string[]) => void; onPending?: (code: string | undefined) => void }) {
  const { t } = useI18n();
  const [typed, setTyped] = useState('');
  const typedCode = cleanRegionCode(typed);
  const add = (code: string) => onChange(addCode(codes, code));
  useEffect(() => onPending?.(typedCode), [typedCode, onPending]);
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
          onBlur={() => {
            if (typedCode) (add(typedCode), setTyped(''));
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && typedCode) (add(typedCode), setTyped(''));
          }}
        />
        <button className="btn small" disabled={!typedCode} onClick={() => (add(typedCode!), setTyped(''))}>
          {t('common.add')}
        </button>
      </div>
    </div>
  );
}
