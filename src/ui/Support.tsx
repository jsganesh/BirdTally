import { useState } from 'react';
import { SUPPORT_LINES, SUPPORT_TITLE, supportLink } from '../core/support';
import { Dialog } from './Dialog';

/** A card in Setup that opens the "Support birds" screen. */
export function SupportCard() {
  const [open, setOpen] = useState(false);
  const link = supportLink();
  return (
    <section className="card stack">
      <h2>{SUPPORT_TITLE}</h2>
      <p className="small muted">{SUPPORT_LINES[0]}</p>
      <button className="btn" onClick={() => setOpen(true)}>Learn how to help</button>
      {open && (
        <Dialog label={SUPPORT_TITLE} onClose={() => setOpen(false)}>
          <div className="stack">
            <h2>{SUPPORT_TITLE}</h2>
            {SUPPORT_LINES.map((l) => (
              <p key={l}>{l}</p>
            ))}
            {link ? (
              <a className="btn primary" href={link} target="_blank" rel="noopener noreferrer">
                Open donation page in your browser
              </a>
            ) : (
              <p className="small muted">The link is not available yet.</p>
            )}
            <button className="btn" onClick={() => setOpen(false)}>Close</button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
