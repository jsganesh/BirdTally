import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { lifeList } from '../core/history';
import { db } from '../db';
import { useTaxonomy } from './hooks';

/** The life list (eBird history plus identified notebook entries), kept current as either changes. */
export function useLife() {
  const { taxa } = useTaxonomy();
  const history = useLiveQuery(() => db.history.toArray(), []);
  const entries = useLiveQuery(() => db.sightings.toArray(), []);
  const list = useMemo(() => lifeList(history ?? [], entries ?? [], taxa), [history, entries, taxa]);
  const codes = useMemo(() => new Set(list.map((e) => e.code)), [list]);
  return { history, entries, list, codes };
}
