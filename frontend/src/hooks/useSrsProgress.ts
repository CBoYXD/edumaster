import { useCallback, useEffect, useState } from 'react';
import { updateSrsRecord } from '../engine/srs';
import { hydrateFromIndexedDb, loadSrsSync, saveSrs } from '../services/storage';
import type { SrsMap } from '../types/curriculum';

/** Spaced-repetition progress, persisted to localStorage and IndexedDB. */
export function useSrsProgress() {
  const [srs, setSrs] = useState<SrsMap>(() => loadSrsSync());

  useEffect(() => {
    saveSrs(srs);
  }, [srs]);

  // IndexedDB may hold a longer history than localStorage (e.g. after quota eviction).
  useEffect(() => {
    void hydrateFromIndexedDb().then(({ srs: stored }) => {
      if (!stored) return;
      setSrs((current) =>
        Object.keys(stored).length > Object.keys(current).length ? stored : current,
      );
    });
  }, []);

  const recordResult = useCallback(
    (formulaId: string, correct: boolean, responseTimeMs: number) => {
      setSrs((prev) => ({
        ...prev,
        [formulaId]: updateSrsRecord(prev[formulaId], formulaId, correct, responseTimeMs),
      }));
    },
    [],
  );

  const reset = useCallback(() => setSrs({}), []);

  return { srs, recordResult, reset };
}
