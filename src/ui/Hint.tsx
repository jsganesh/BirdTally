import { createContext, useContext, type ReactNode } from 'react';

export const HintsContext = createContext(true);

/** A short line under a button whose meaning is not obvious. Hidden when the user turns hints off in Setup. */
export function Hint({ children }: { children: ReactNode }) {
  return useContext(HintsContext) ? <p className="muted small" style={{ margin: 0 }}>{children}</p> : null;
}

/** A bulleted list of hints. Hidden together with the other hints. */
export function HintList({ keys, prefix, t }: { keys: number; prefix: string; t: (key: never) => string }) {
  return useContext(HintsContext) ? (
    <ul className="bullets">
      {Array.from({ length: keys }, (_, i) => <li key={i}>{t(`${prefix}${i + 1}` as never)}</li>)}
    </ul>
  ) : null;
}
