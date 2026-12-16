import { createContext, useContext, type ReactNode } from 'react';

/** Switches the app to a screen. App provides it; screens use it for links such as "My Birds" inside a hint. */
export const GoContext = createContext<(tab: string) => void>(() => undefined);

export function TabLink({ tab, onGo, children }: { tab: string; onGo?: () => void; children: ReactNode }) {
  const go = useContext(GoContext);
  return (
    <button
      type="button"
      className="link"
      onClick={() => {
        onGo?.();
        go(tab);
      }}
    >
      {children}
    </button>
  );
}
