import { phoneLanguage, useI18n } from '../i18n';
import { LANGUAGES, TRANSLATION_EMAIL } from '../i18n/languages';
import { updateSettings } from '../store';
import { Hint } from './Hint';

/** Setup's app-language picker. Hidden while English is the only language. */
export function AppLanguage({ choice }: { choice: string | undefined }) {
  const { t, lang } = useI18n();
  if (LANGUAGES.length < 2) return null;
  const phone = LANGUAGES.find((l) => l.code === phoneLanguage())?.name ?? 'English';
  return (
    <div className="stack">
      <div className="stack" role="group" aria-label={t('setup.language')}>
        <span style={{ fontWeight: 700 }}>{t('setup.language')}</span>
        {/* Buttons, not a native picker: a phone's picker can get stuck after the page changes language. */}
        <div className="seg" style={{ gridAutoFlow: 'row' }}>
          {[{ code: 'auto', name: t('setup.language.auto', { language: phone }) }, ...LANGUAGES].map((l) => (
            <button
              key={l.code}
              type="button"
              lang={l.code === 'auto' ? undefined : l.code}
              aria-pressed={(choice ?? 'auto') === l.code}
              style={{ borderRight: 0, borderBottom: '1px solid var(--line)', textAlign: 'left', padding: '0 14px' }}
              onClick={() => updateSettings({ appLanguage: l.code })}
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
