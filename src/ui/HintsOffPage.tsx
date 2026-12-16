import { useI18n } from '../i18n';

export function HintsOffPage({ onTurnOff, onSetup, onKeep }: { onTurnOff: () => void; onSetup: () => void; onKeep: () => void }) {
  const { t } = useI18n();
  return (
    <section className="card stack" aria-labelledby="hints-off-title">
      <h2 id="hints-off-title" style={{ margin: 0 }}>{t('hintsOff.title')}</h2>
      <p style={{ margin: 0 }}>{t('hintsOff.text')}</p>
      <button className="btn primary" onClick={onTurnOff}>{t('hintsOff.turnOff')}</button>
      <button className="btn" onClick={onSetup}>{t('hintsOff.goSetup')}</button>
      <button className="btn" onClick={onKeep}>{t('hintsOff.keep')}</button>
      <p className="muted small" style={{ margin: 0 }}>{t('hintsOff.note')}</p>
    </section>
  );
}
