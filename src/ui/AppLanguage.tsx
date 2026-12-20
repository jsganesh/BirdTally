import { useState } from 'react';
import { phoneLanguage, useI18n } from '../i18n';
import { LANGUAGES, TRANSLATION_EMAIL } from '../i18n/languages';
import { updateSettings } from '../store';
import { Hint } from './Hint';

/**
 * Setup's app-language picker: one row showing the current language, which opens the list. Hidden while English is
 * the only language.
 */
export function AppLanguage({ choice }: { choice: string | undefined }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  if (LANGUAGES.length < 2) return null;
  const phone = LANGUAGES.find((l) => l.code === phoneLanguage())?.name ?? 'English';
  const options = [{ code: 'auto', name: t('setup.language.auto', { language: phone }) }, ...LANGUAGES];
  const current = options.find((l) => l.code === (choice ?? 'auto')) ?? options[0];
  if (!open)
    return (
      <div className="stack">
        <span style={{ fontWeight: 700 }}>{t('setup.language')}</span>
        <button type="button" className="btn" style={{ justifyContent: 'space-between' }} aria-expanded={false} onClick={() => setOpen(true)}>
          <span lang={current.code === 'auto' ? undefined : current.code}>{current.name}</span>
          <span aria-hidden>›</span>
        </button>
        <Hint>{t('setup.language.help')}</Hint>
        {lang !== 'en' && <div className="muted small">{t('setup.language.improve', { email: TRANSLATION_EMAIL })}</div>}
      </div>
    );
  return (
    <div className="stack">
      <div className="stack" role="group" aria-label={t('setup.language')}>
        <span style={{ fontWeight: 700 }}>{t('setup.language')}</span>
        {/* Buttons, not a native picker: a phone's picker can get stuck after the page changes language. */}
        <div className="seg" style={{ gridAutoFlow: 'row' }}>
          {options.map((l) => (
            <button
              key={l.code}
              type="button"
              lang={l.code === 'auto' ? undefined : l.code}
              aria-pressed={(choice ?? 'auto') === l.code}
              style={{ borderRight: 0, borderBottom: '1px solid var(--line)', textAlign: 'left', padding: '0 14px' }}
              onClick={() => {
                void updateSettings({ appLanguage: l.code });
                setOpen(false);
              }}
            >
              {l.name}
            </button>
          ))}
        </div>
      </div>
      <Hint>{t('setup.language.help')}</Hint>
      {lang !== 'en' && <div className="muted small">{t('setup.language.improve', { email: TRANSLATION_EMAIL })}</div>}
    </div>
  );
}
