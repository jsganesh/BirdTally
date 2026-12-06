import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import type { Tag } from '../core/tags';
import { db } from '../db';
import { stepCount } from '../store';
import { TagRow } from './TagRow';

export interface ToastState {
  id: string;
  text: string;
  /** The entry was just removed: no Undo, Details or marks. */
  removed?: boolean;
  /** The count field is being typed in: the toast stays until it is done. */
  hold?: boolean;
}

/** The quick marks; the rest are one tap away under More. */
const QUICK: readonly Tag[] = ['photo', 'video', 'phoneVideo', 'audio', 'lifer', 'checkId'];

/** "Saved" toast with Undo, Details, the count and the quick notebook marks. `onKeep` restarts its timer. */
export function SavedToast({ toast, onUndo, onDetails, onKeep, onHold }: { toast: ToastState; onUndo: () => void; onDetails: () => void; onKeep: () => void; onHold: (on: boolean) => void }) {
  const s = useLiveQuery(() => db.sightings.get(toast.id), [toast.id]);
  const tags = s?.tags;

  return (
    <div className="toast" role="status" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
      <div className="row" style={{ gap: 8 }}>
        <span className="grow">{toast.text}</span>
        {!toast.removed && <button onClick={onUndo}>Undo</button>}
      </div>
      {!toast.removed && s?.speciesCode && <CountRow key={toast.id} id={toast.id} mode={s.countMode} count={s.count} onKeep={onKeep} onHold={onHold} />}
      {!toast.removed && (
        <div className="row wrap" style={{ gap: 6 }}>
          <TagRow id={toast.id} tags={tags} only={QUICK} onTap={onKeep} />
          <button onClick={onDetails}>More…</button>
        </div>
      )}
    </div>
  );
}

/** − count + +10 for a flock, right after saving. Present (X) shows as X; the first + makes it 2. */
function CountRow({ id, mode, count, onKeep, onHold }: { id: string; mode: string; count?: number; onKeep: () => void; onHold: (on: boolean) => void }) {
  const [typing, setTyping] = useState<string>();
  const cancel = useRef(false);
  const shown = mode === 'present' ? 'X' : `${mode === 'estimate' ? '~' : ''}${count ?? 1}`;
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
    <div className="row count-row" role="group" aria-label="How many">
      <span className="muted small">How many</span>
      <button aria-label="One fewer" disabled={mode === 'present' || (count ?? 1) <= 1} onClick={() => step(-1)}>−</button>
      <input
        aria-label="Count"
        inputMode="numeric"
        enterKeyHint="done"
        value={typing ?? shown}
        onFocus={(e) => {
          setTyping(mode === 'present' ? '' : String(count ?? 1));
          onHold(true);
          e.target.select();
        }}
        onChange={(e) => setTyping(e.target.value.replace(/[^0-9]/g, ''))}
        onBlur={done}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          else if (e.key === 'Escape') {
            cancel.current = true;
            e.currentTarget.blur();
          }
        }}
      />
      <button aria-label="One more" onClick={() => step(1)}>+</button>
      <button aria-label="Ten more" onClick={() => step(10)}>+10</button>
    </div>
  );
}
