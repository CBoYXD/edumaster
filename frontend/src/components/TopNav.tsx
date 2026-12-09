import React from 'react';
import {
  BookOpen,
  Gamepad2,
  LogIn,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import type { PlayerProfile } from '../types/curriculum';

export type ActiveTab = 'worlds' | 'curriculum' | 'team' | 'leaderboard';

interface TopNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  profile: PlayerProfile;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenProfile: () => void;
  onSignIn: () => void;
  isOffline: boolean;
  overallMastery: number;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'worlds', label: 'Режими', icon: Gamepad2 },
  { id: 'curriculum', label: 'Програма', icon: BookOpen },
  { id: 'team', label: 'Командна гра', icon: Users },
  { id: 'leaderboard', label: 'Рейтинги', icon: Trophy },
];

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  onSelectTab,
  profile,
  soundEnabled,
  onToggleSound,
  onOpenProfile,
  onSignIn,
  isOffline,
  overallMastery,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#F9F7F3]/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => onSelectTab('worlds')}
          className="flex items-center gap-3 rounded-md text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-stone-800"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-stone-900 font-serif text-lg font-bold tracking-tight text-amber-400">
            Σ
          </span>
          <div className="leading-tight">
            <span className="block font-serif text-lg font-bold tracking-tight text-stone-900">
              Формуларіум
            </span>
            <span className="hidden text-[11px] font-medium text-stone-500 sm:block">
              Математика і фізика · 7–11 класи · {overallMastery}% опановано
            </span>
          </div>
        </button>

        <nav aria-label="Головна навігація" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`nav-tab-${id}`}
                onClick={() => onSelectTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-stone-900 text-stone-50'
                    : 'text-stone-600 hover:bg-stone-200/70 hover:text-stone-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {isOffline && (
            <span
              title="Офлайн-режим: прогрес зберігається локально"
              className="flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900"
            >
              <WifiOff className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Офлайн</span>
            </span>
          )}

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Вимкнути звук' : 'Увімкнути звук'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 transition-colors hover:bg-stone-100"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4 text-stone-400" />
            )}
          </button>

          {!profile.isAuthenticated && (
            <button
              type="button"
              onClick={onSignIn}
              className="hidden items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-2 text-xs font-bold text-white hover:bg-stone-800 sm:flex"
            >
              <LogIn className="h-3.5 w-3.5" />
              Увійти
            </button>
          )}

          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Відкрити профіль гравця"
            className="flex items-center gap-2.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-left transition-colors hover:border-stone-400"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded bg-stone-100 text-stone-700">
              <User className="h-3.5 w-3.5" />
            </span>
            <div className="leading-none">
              <span className="block max-w-[96px] truncate text-xs font-bold text-stone-900 sm:max-w-[120px]">
                {profile.callsign}
              </span>
              <span className="mt-0.5 block whitespace-nowrap font-mono text-[11px] font-semibold text-stone-500 tabular-nums">
                {profile.isAuthenticated ? 'Акаунт · ' : 'Гість · '}
                {profile.offlineTotalScore.toLocaleString('uk-UA')} очок
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* Mobile bottom-inline tab bar */}
      <nav
        aria-label="Мобільна навігація"
        className="grid grid-cols-4 border-t border-stone-200/70 bg-white/90 md:hidden"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center gap-1 py-2 text-[11px] font-semibold ${
                active ? 'bg-stone-100/80 text-stone-900' : 'text-stone-500'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
