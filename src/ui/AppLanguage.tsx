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
      <label className="field">
        <span style={{ fontWeight: 700 }}>{t('setup.language')}</span>
        <select value={choice ?? 'auto'} onChange={(e) => updateSettings({ appLanguage: e.target.value })}>
          <option value="auto">{t('setup.language.auto', { language: phone })}</option>
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code} lang={l.code}>
              {l.name}
            </option>
          ))}
        </select>
      </label>
      <Hint>{t('setup.language.help')}</Hint>
      {lang !== 'en' && <div className="muted small">{t('setup.language.improve', { email: TRANSLATION_EMAIL })}</div>}
    </div>
  );
}
