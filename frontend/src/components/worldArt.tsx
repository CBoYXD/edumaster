import React from 'react';
import { Bomb, Building2, FlaskConical, Gem, Layers, Terminal, Zap } from 'lucide-react';
import type { WorldConfig } from '../data/topics';
import type { WorldMode } from '../types/curriculum';

type IconType = React.ComponentType<{ className?: string; strokeWidth?: number }>;

const WORLD_ICONS: Record<WorldMode, IconType> = {
  classic: Zap,
  sapper: Bomb,
  terminal: Terminal,
  treasure: Gem,
  tower: Layers,
  bureau: Building2,
  alchemist: FlaskConical,
};

// Where each picture is cropped, so the subject stays in the frame on a short banner.
const WORLD_FOCUS: Record<WorldMode, string> = {
  classic: '50% 50%',
  sapper: '72% 42%',
  terminal: '82% 58%',
  treasure: '50% 38%',
  tower: '40% 40%',
  bureau: '38% 30%',
  alchemist: '80% 55%',
};

/** The picture of a mode and its coloured pictogram; the parent supplies the frame and `--c`. */
export const WorldArt: React.FC<{ world: WorldConfig }> = ({ world }) => {
  const Icon = WORLD_ICONS[world.id];
  return (
    <>
      {world.image ? (
        <img
          src={world.image}
          alt=""
          loading="lazy"
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: WORLD_FOCUS[world.id] }}
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_75%_25%,rgba(56,189,248,0.28),transparent_60%),linear-gradient(135deg,#0f172a_0%,#1e293b_100%)]"
        />
      )}
      <span className="ui-mode-badge">
        <Icon className="h-full w-full" strokeWidth={2.2} />
      </span>
    </>
  );
};
