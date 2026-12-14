import { createContext, useContext } from 'react';
import { spell, type Spelling } from '../core/spelling';

export const SpellingContext = createContext<Spelling>('us');

/** Returns a function that shows a US-spelled string in the user's chosen spelling. */
export function useSpell(): (text: string) => string {
  const mode = useContext(SpellingContext);
  return (text) => spell(text, mode);
}
