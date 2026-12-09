import { useEffect, useState } from 'react';
import { soundEngine } from '../../services/sound';
import type { GameTask } from '../../types/curriculum';
import { BOSS_BANNER_MS } from './constants';

/** Flashes the boss banner when the first task of a boss streak starts. */
export function useBossBanner(tasks: GameTask[], index: number, finished: boolean): boolean {
  const [visible, setVisible] = useState(false);
  const currentTask = tasks[index];

  useEffect(() => {
    if (!currentTask || finished) return;
    if (currentTask.isBoss && (index === 0 || !tasks[index - 1]?.isBoss)) {
      soundEngine.playBossStart();
      setVisible(true);
      const t = setTimeout(() => setVisible(false), BOSS_BANNER_MS);
      return () => clearTimeout(t);
    }
  }, [index, currentTask, finished, tasks]);

  return visible;
}
