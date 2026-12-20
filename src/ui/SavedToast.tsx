import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import type { Tag } from '../core/tags';
import { db } from '../db';
import { stepCount } from '../store';
import { TagRow } from './TagRow';
import { useI18n } from '../i18n';

export interface ToastState {
  id: string;
  text: string;
  /** The entry was just removed: no Undo, Details or marks. */
  removed?: boolean;
  /** The count field is being typed in: the toast stays until it is done. */
  hold?: boolean;
  /** First bird of the day with Birding mode off: offer to turn it on. */
  offerBirding?: boolean;
}

/** The quick marks; the rest are one tap away under More. */
const QUICK: readonly Tag[] = ['photo', 'video', 'phoneVideo', 'audio', 'lifer', 'checkId'];

/** "Saved" toast with Undo, Details, the count and the quick notebook marks. `onKeep` restarts its timer. */
export function SavedToast({ toast, onUndo, onDetails, onKeep, onHold, onBirding }: { toast: ToastState; onUndo: () => void; onDetails: () => void; onKeep: () => void; onHold: (on: boolean) => void; onBirding: () => void }) {
  const s = useLiveQuery(() => db.sightings.get(toast.id), [toast.id]);
  const tags = s?.tags;
  const { t } = useI18n();

  return (
    <div className="toast" role="status" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
      <div className="row" style={{ gap: 8 }}>
        <span className="grow">{toast.text}</span>
        {!toast.removed && <button onClick={onUndo}>{t('common.undo')}</button>}
      </div>
      {!toast.removed && toast.offerBirding && (
        <div className="row" style={{ gap: 8 }}>
          <span className="grow">{t('toast.birdingOffer')}</span>
          <button onClick={onBirding}>{t('today.turnOn')}</button>
        </div>
      )}
      {!toast.removed && s?.speciesCode && <CountRow key={toast.id} id={toast.id} mode={s.countMode} count={s.count} onKeep={onKeep} onHold={onHold} />}
      {!toast.removed && (
        <div className="row wrap" style={{ gap: 6 }}>
          <TagRow id={toast.id} tags={tags} only={QUICK} onTap={onKeep} />
          <button onClick={onDetails}>{t('toast.more')}</button>
        </div>
      )}
    </div>
  );
}

/** − count + +10 for a flock, right after saving. Present (X) shows an empty box with "?"; the first + makes it 2. */
function CountRow({ id, mode, count, onKeep, onHold }: { id: string; mode: string; count?: number; onKeep: () => void; onHold: (on: boolean) => void }) {
  const [typing, setTyping] = useState<string>();
  const cancel = useRef(false);
  const { t } = useI18n();
  const shown = mode === 'present' ? '' : `${mode === 'estimate' ? '~' : ''}${count ?? 1}`;
  const step = (d: number) => {
    void stepCount(id, d);
    onKeep();
  };
  const done = () => {
    if (typing !== undefined && !cancel.current) void stepCount(id, typing);
    cancel.current = false;
    setTyping(undefined);
    onHold(false);
  };

  return (
    <div className="row count-row" role="group" aria-label={t('count.howMany')}>
      <span className="muted small">{t('count.howMany')}</span>
      <button aria-label={t('count.fewer')} disabled={mode === 'present' || (count ?? 1) <= 1} onClick={() => step(-1)}>−</button>
      <input
        aria-label={t('count.count')}
        inputMode="numeric"
        enterKeyHint="done"
        value={typing ?? shown}
        placeholder="?"
        onFocus={(e) => {
          setTyping(mode === 'present' ? '' : String(count ?? 1));
          onHold(true);
          e.target.select();
        }}
        onChange={(e) => setTyping(e.target.value.replace(/[^0-9]/g, ''))}
        onBlur={done}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur();
          else if (e.key === 'Escape') {
            cancel.current = true;
            e.currentTarget.blur();
          }
        }}
      />
      <button aria-label={t('count.more')} onClick={() => step(1)}>+</button>
      <button aria-label={t('count.tenMore')} onClick={() => step(10)}>+10</button>
    </div>
  );
}
