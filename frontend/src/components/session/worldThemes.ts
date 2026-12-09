import type { WorldMode } from '../../types/curriculum';

export interface WorldTheme {
  pageBg: string;
  cardBg: string;
  textMuted: string;
  accentBg: string;
  accentText: string;
  optionIdle: string;
  badgeBg: string;
}

export const WORLD_THEMES: Record<WorldMode, WorldTheme> = {
  sapper: {
    pageBg: 'bg-[#141518] text-zinc-100',
    cardBg: 'bg-[#1D1F24] border-zinc-700',
    textMuted: 'text-zinc-400',
    accentBg: 'bg-red-500 text-white hover:bg-red-400',
    accentText: 'text-red-400',
    optionIdle:
      'border-zinc-700 bg-[#181A1F] text-zinc-100 hover:border-amber-400 hover:bg-zinc-800',
    badgeBg: 'bg-red-500/15 text-red-300 border-red-500/30',
  },
  terminal: {
    pageBg: 'bg-[#070D0A] text-emerald-50',
    cardBg: 'bg-[#0D1712] border-emerald-500/30',
    textMuted: 'text-emerald-300/75',
    accentBg: 'bg-emerald-500 text-stone-950 hover:bg-emerald-400',
    accentText: 'text-emerald-400',
    optionIdle:
      'border-emerald-500/25 bg-[#09120E] text-emerald-50 hover:border-emerald-400 hover:bg-emerald-950/50',
    badgeBg: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  treasure: {
    pageBg: 'bg-[#171108] text-amber-50',
    cardBg: 'bg-[#22190B] border-amber-500/35',
    textMuted: 'text-amber-200/75',
    accentBg: 'bg-amber-400 text-stone-950 hover:bg-amber-300',
    accentText: 'text-amber-400',
    optionIdle:
      'border-amber-500/25 bg-[#1A1308] text-amber-50 hover:border-amber-300 hover:bg-amber-950/40',
    badgeBg: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  },
  tower: {
    pageBg: 'bg-[#0C1020] text-indigo-50',
    cardBg: 'bg-[#141A33] border-indigo-400/35',
    textMuted: 'text-indigo-200/75',
    accentBg: 'bg-indigo-500 text-white hover:bg-indigo-400',
    accentText: 'text-indigo-300',
    optionIdle:
      'border-indigo-400/25 bg-[#10152A] text-indigo-50 hover:border-amber-300 hover:bg-indigo-950/60',
    badgeBg: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/35',
  },
  bureau: {
    pageBg: 'bg-[#211B16] text-amber-50',
    cardBg: 'bg-[#F6EFE4] border-[#D6C6AE] text-stone-900',
    textMuted: 'text-stone-600',
    accentBg: 'bg-amber-700 text-white hover:bg-amber-600',
    accentText: 'text-amber-700',
    optionIdle:
      'border-[#D6C6AE] bg-white text-stone-900 hover:border-amber-700 hover:bg-amber-50/70',
    badgeBg: 'bg-amber-900/10 text-amber-900 border-amber-700/30',
  },
  alchemist: {
    pageBg: 'bg-[#0E1513] text-amber-50',
    cardBg: 'bg-[#15201D] border-amber-500/30',
    textMuted: 'text-amber-200/75',
    accentBg: 'bg-amber-400 text-stone-950 hover:bg-amber-300',
    accentText: 'text-amber-400',
    optionIdle:
      'border-amber-500/25 bg-[#101916] text-amber-50 hover:border-amber-400 hover:bg-amber-950/40',
    badgeBg: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
};
