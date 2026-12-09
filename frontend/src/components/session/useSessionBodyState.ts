import { useEffect } from 'react';

/** Mirrors the session state to body dataset for state-machine inspection. */
export function useSessionBodyState(finished: boolean): void {
  useEffect(() => {
    document.body.dataset.state = finished ? 'gameover' : 'playing';
    return () => {
      document.body.dataset.state = 'title';
    };
  }, [finished]);
}
