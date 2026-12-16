import React from 'react';
import {
  BookOpen,
  LogIn,
  Moon,
  Sun,
  Swords,
  Trophy,
  User,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import type { PlayerProfile } from '../types/curriculum';
import { ratingTier } from './battle/battlePresenter';

export type ActiveTab = 'curriculum' | 'duels' | 'leaderboard';

interface TopNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  profile: PlayerProfile;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenProfile: () => void;
  onSignIn: () => void;
  isOffline: boolean;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'curriculum', label: 'Навчання', icon: BookOpen },
  { id: 'duels', label: 'Дуелі', icon: Swords },
  { id: 'leaderboard', label: 'Рейтинг', icon: Trophy },
];

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  onSelectTab,
  profile,
  theme,
  onToggleTheme,
  soundEnabled,
  onToggleSound,
  onOpenProfile,
  onSignIn,
  isOffline,
}) => {
  const tier = ratingTier(profile.onlineRatingPoints);

  const tabs = (testIds: boolean) =>
    NAV_ITEMS.map(({ id, label, icon: Icon }) => (
      <button
        key={id}
        type="button"
        data-testid={testIds ? `nav-tab-${id}` : undefined}
        onClick={() => onSelectTab(id)}
        aria-current={activeTab === id ? 'page' : undefined}
        className="ui-tab min-w-0 !px-2.5 !text-xs lg:!px-3.5"
      >
        <Icon className="hidden h-3.5 w-3.5 shrink-0 sm:block" />
        {label}
      </button>
    ));

  return (
    <header className="ui-bar top-0 z-30 lg:sticky">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <button type="button" onClick={() => onSelectTab('curriculum')} className="ui-brand">
          <span className="ui-brand-mark" aria-hidden="true">
            Σ
          </span>
          <span>Формуларіум</span>
        </button>

        <nav
          aria-label="Головна навігація"
          className="hidden items-center gap-0.5 rounded-lg border border-hair bg-sheet p-1 lg:inline-flex"
        >
          {tabs(true)}
        </nav>

        <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
          {isOffline && (
            <span
              title="Офлайн-режим: навчання працює локально"
              data-testid="offline-badge"
              className="ui-tag min-h-7 shrink-0 !px-2 text-ink-2"
            >
              <WifiOff className="hidden h-3 w-3 sm:block" aria-hidden="true" />
              Офлайн
            </span>
          )}

          <button
            type="button"
            data-testid="theme-toggle-btn"
            onClick={onToggleTheme}
            aria-pressed={theme === 'light'}
            aria-label={theme === 'light' ? 'Увімкнути темну тему' : 'Увімкнути світлу тему'}
            title={theme === 'light' ? 'Темна тема' : 'Світла тема'}
            className="ui-icon-btn !border-transparent !bg-transparent hover:!bg-sheet-2"
          >
            {theme === 'light' ? (
              <Moon className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Sun className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Вимкнути звук' : 'Увімкнути звук'}
            title={soundEnabled ? 'Вимкнути звук' : 'Увімкнути звук'}
            className="ui-icon-btn !border-transparent !bg-transparent hover:!bg-sheet-2"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          {!profile.isAuthenticated && (
            <button
              type="button"
              onClick={onSignIn}
              className="ui-btn ui-btn-secondary hidden shrink-0 !min-h-8 !px-3 !text-xs sm:inline-flex"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span className="md:sr-only lg:not-sr-only">Увійти</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Відкрити профіль гравця"
            className="flex min-h-9 min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-transparent px-2 py-1 text-left transition-colors hover:border-hair hover:bg-sheet sm:px-2.5"
          >
            <User className="hidden h-3.5 w-3.5 shrink-0 text-ink-2 sm:block" aria-hidden="true" />
            <span className="block min-w-0 leading-tight">
              <span className="block max-w-[6.5rem] text-xs font-semibold [overflow-wrap:anywhere] sm:max-w-[11rem] md:max-w-[8rem] lg:max-w-[11rem]">
                {profile.callsign}
              </span>
              <span className="mt-0.5 block font-mono text-[11px] text-ink-2 tabular-nums">
                {profile.isAuthenticated ? (
                  <>
                    {tier.name} · <span className="text-mark">{profile.onlineRatingPoints}</span>
                  </>
                ) : (
                  'Гість · Без рейтингу'
                )}
              </span>
            </span>
          </button>
        </div>
      </div>

      <nav
        aria-label="Мобільна навігація"
        className="grid grid-cols-3 gap-1 border-t border-hair px-2 py-1.5 lg:hidden"
      >
        {tabs(false)}
      </nav>
    </header>
  );
};
