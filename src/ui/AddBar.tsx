import { useRef, useState } from 'react';
import { isAmbiguous } from '../core/taxonomy';
import { useTaxonomy, useSettings } from './hooks';
import { displayNames } from '../core/taxonomy';
import { useLife } from './useLife';
import { useRegion } from './useRegion';
import { useLargeText } from './textScale';
import { foldedLabel, useSpeciesSearch } from './useSpeciesSearch';
import { rich, useI18n } from '../i18n';
import { TabLink } from './TabLink';

/**
 * The always-visible "add a bird" field. Tap → type 2–3 letters → tap a result = saved.
 * Enter saves the top result, so a keyboard user can add a bird without touching the list.
 */
export function AddBar({ recent, regional, onPick }: { recent: string[]; regional?: string[]; onPick: (code: string) => void }) {
  const { info } = useTaxonomy();
  const settings = useSettings();
  const { t } = useI18n();
  const region = useRegion();
  const { codes: life } = useLife();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const [chose, setChose] = useState(false); // used the arrow keys: Enter then means that row
  const inputRef = useRef<HTMLInputElement>(null);
  const large = useLargeText();
  const { hits, main, hidden, showFolded } = useSpeciesSearch(q, 12, { recent, regional, life });
  const locales = settings?.displayLocales ?? ['en'];
  const unsure = isAmbiguous(main) && !chose;

  const pick = (code: string) => {
    onPick(code);
    setQ('');
    setSel(0);
    setChose(false);
    inputRef.current?.blur();
  };

  return (
    <div className="addbar">
      <div className="addbar-inner">
        {q.trim() && (
          <div className="results" role="listbox" aria-label={t('add.results')}>
            {hits.length === 0 && (
              <div className="result">
                <span className="name">{info ? t('add.noMatch') : rich(t, 'add.needNames', { setup: <TabLink tab="offline">{t('tabs.offline')}</TabLink> })}</span>
                {info && <span className="meta">{t('add.tryAgain')}</span>}
              </div>
            )}
            {unsure && (
              <div className="result">
                <span className="meta">{t('add.several')}</span>
              </div>
            )}
            {hits.map((h, i) => {
              const alt = displayNames(h.taxon, locales).others.join(' · ');
              return (
                <button
                  key={h.taxon.code}
                  role="option"
                  aria-selected={i === sel && !unsure}
                  className={`result ${i === sel && !unsure ? 'sel' : ''} ${region.unusual(h.taxon.code) ? 'unusual' : ''}`}
                  onClick={() => pick(h.taxon.code)}
                >
                  <span className="name">{h.taxon.en}</span>
                  <span className="meta">
                    {[region.unusual(h.taxon.code) ? t('sighting.unusualHere') : '', alt, h.taxon.sci, h.taxon.category !== 'species' ? h.taxon.category : ''].filter(Boolean).join(' · ')}
                  </span>
                </button>
              );
            })}
            {hidden > 0 && (
              <button className="result" onClick={showFolded}>
                <span className="meta">{foldedLabel(hidden, t)}</span>
              </button>
            )}
          </div>
        )}
        <input
          ref={inputRef}
          type="search"
          inputMode="search"
          enterKeyHint="done"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-label={t('add.label')}
          placeholder={large ? t('add.placeholderShort') : t('add.placeholder')}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setSel(0);
            setChose(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setChose(true);
              setSel((s) => Math.min(s + 1, hits.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setChose(true);
              setSel((s) => Math.max(s - 1, 0));
            } else if (e.key === 'Enter' && !e.nativeEvent.isComposing && hits[sel]) {
              e.preventDefault();
              if (!unsure) pick(hits[sel].taxon.code);
            } else if (e.key === 'Escape') setQ('');
          }}
        />
      </div>
    </div>
  );
}
