import React from 'react';
import { Bomb, Gem, Terminal, Zap } from 'lucide-react';
import type { WorldConfig } from '../data/topics';
import type { WorldMode } from '../types/curriculum';

type IconType = React.ComponentType<{ className?: string; strokeWidth?: number }>;

const WORLD_ICONS: Record<WorldMode, IconType> = {
  classic: Zap,
  sapper: Bomb,
  terminal: Terminal,
  treasure: Gem,
};

// Where each picture is cropped, so the subject stays in the frame on a short banner.
const WORLD_FOCUS: Record<WorldMode, string> = {
  classic: '50% 50%',
  sapper: '72% 42%',
  terminal: '82% 58%',
  treasure: '50% 38%',
};

/** Classic speed-duel backdrop: Swiss coordinate grid and precision timer rings. */
const ClassicArchitecturalBackdrop: React.FC<{ accentHex: string }> = ({ accentHex }) => (
  <svg
    viewBox="0 0 400 160"
    preserveAspectRatio="xMidYMid slice"
    aria-hidden="true"
    className="absolute inset-0 h-full w-full bg-[#0e0e11]"
  >
    <defs>
      <pattern id="classic-grid" width="24" height="24" patternUnits="userSpaceOnUse">
        <path
          d="M 24 0 L 0 0 0 24"
          fill="none"
          stroke="rgba(255,255,255,0.045)"
          strokeWidth="1"
        />
      </pattern>
    </defs>
    <rect width="400" height="160" fill="url(#classic-grid)" />
    <g transform="translate(275 78)">
      <circle r="54" fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="1" />
      <circle
        r="38"
        fill="none"
        stroke={accentHex}
        strokeOpacity="0.28"
        strokeWidth="1.25"
        strokeDasharray="4 6"
      />
      <circle r="20" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
      <line x1="-68" y1="0" x2="68" y2="0" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
      <line x1="0" y1="-68" x2="0" y2="68" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
      <circle cx="0" cy="0" r="3" fill={accentHex} fillOpacity="0.85" />
    </g>
    <text
      x="28"
      y="94"
      fill="rgba(255,255,255,0.07)"
      fontFamily="Georgia, serif"
      fontSize="74"
      fontWeight="700"
    >
      Σ
    </text>
  </svg>
);

/** Mode banner artwork with smooth obsidian scrim and refined glass icon pill. */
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
          className="absolute inset-0 h-full w-full object-cover opacity-85 transition-opacity duration-200 group-hover:opacity-100"
          style={{ objectPosition: WORLD_FOCUS[world.id] }}
        />
      ) : (
        <ClassicArchitecturalBackdrop accentHex={world.accentHex} />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-sheet via-sheet/30 to-transparent"
      />
      <span
        className="absolute top-2.5 left-2.5 inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-black/55 backdrop-blur-sm"
        style={{ color: world.accentHex }}
        aria-hidden="true"
      >
        <Icon className="h-3.5 w-3.5" strokeWidth={2.1} />
      </span>
    </>
  );
};
