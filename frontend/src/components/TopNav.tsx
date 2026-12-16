import React from 'react';
import {
  BookOpen,
  LogIn,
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
        className="ui-tab min-w-0 !px-2 !text-xs sm:!px-3 lg:!px-4 lg:!text-sm"
      >
        <Icon className="hidden h-4 w-4 shrink-0 sm:block" />
        {label}
      </button>
    ));

  return (
    <header className="ui-bar top-0 z-30 lg:sticky">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 sm:px-6 md:gap-3">
        <button type="button" onClick={() => onSelectTab('curriculum')} className="ui-brand my-2.5">
          <span className="ui-brand-mark" aria-hidden="true">
            Σ
          </span>
          Формуларіум
        </button>

        <nav aria-label="Головна навігація" className="hidden gap-1 self-end lg:flex">
          {tabs(true)}
        </nav>

        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          {isOffline && (
            <span
              title="Офлайн-режим: навчання працює локально"
              data-testid="offline-badge"
              className="ui-tag min-h-8 shrink-0 !px-1.5 sm:!px-2"
            >
              <WifiOff className="hidden h-3.5 w-3.5 sm:block" aria-hidden="true" />
              Офлайн
            </span>
          )}

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Вимкнути звук' : 'Увімкнути звук'}
            className="ui-icon-btn"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          {!profile.isAuthenticated && (
            <button
              type="button"
              onClick={onSignIn}
              className="ui-btn ui-btn-secondary hidden shrink-0 !px-3 sm:inline-flex"
            >
              <LogIn className="h-4 w-4" />
              <span className="md:sr-only lg:not-sr-only">Увійти</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Відкрити профіль гравця"
            className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-[var(--ui-radius)] border border-line bg-sheet px-2.5 py-1 text-left transition-colors hover:border-ink-2 sm:px-3"
          >
            <User className="hidden h-4 w-4 shrink-0 text-ink-2 sm:block" aria-hidden="true" />
            <span className="block min-w-0 leading-tight">
              <span className="block max-w-[6.5rem] text-xs font-extrabold [overflow-wrap:anywhere] sm:max-w-[11rem] md:max-w-[8rem] lg:max-w-[11rem]">
                {profile.callsign}
              </span>
              <span className="mt-0.5 block font-mono text-[11px] font-semibold text-ink-2 tabular-nums">
                {profile.isAuthenticated
                  ? `${tier.name} · ${profile.onlineRatingPoints}`
                  : 'Гість · Без рейтингу'}
              </span>
            </span>
          </button>
        </div>
      </div>

      <nav
        aria-label="Мобільна навігація"
        className="grid grid-cols-3 gap-1 px-2 lg:hidden"
      >
        {tabs(false)}
      </nav>
    </header>
  );
};
