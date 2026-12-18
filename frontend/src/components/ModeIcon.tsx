import { CircuitBoard, Gem, Terminal, Zap } from 'lucide-react';
import type { WorldMode } from '../types/curriculum';

const icons = { classic: Zap, sapper: CircuitBoard, terminal: Terminal, treasure: Gem };
export function ModeIcon({ mode }: { mode: WorldMode }) {
  const Icon = icons[mode];
  return (
    <span className="mode-icon" data-mode={mode}>
      <Icon size={19} strokeWidth={1.8} aria-hidden="true" />
    </span>
  );
}
