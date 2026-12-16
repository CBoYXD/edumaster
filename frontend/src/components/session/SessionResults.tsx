import React from 'react';
import { ArrowLeft, CheckCircle2, RotateCcw, Swords } from 'lucide-react';
import type { BombHardwareState } from '../../engine/modeActions';
import type { WorldConfig } from '../../data/topics';
import type { WorldMode } from '../../types/curriculum';
import type { WorldTheme } from './worldThemes';

interface SessionResultsProps {
  world: WorldMode;
  worldCfg: WorldConfig;
  theme: WorldTheme;
  sessionKind: 'study' | 'sandbox';
  correctCount: number;
  answeredCount: number;
  bestStreak: number;
  bombState: BombHardwareState;
  towerFloorCount: number;
  treasureBank: number;
  modeActionsDone: number;
  onExit: () => void;
  onOpenDuels: () => void;
  onPlayAgain: () => void;
}

export const SessionResults: React.FC<SessionResultsProps> = ({
  world,
  worldCfg,
  theme,
  sessionKind,
  correctCount,
  answeredCount,
  bestStreak,
  bombState,
  towerFloorCount,
  treasureBank,
  modeActionsDone,
  onExit,
  onOpenDuels,
  onPlayAgain,
}) => {
  const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
  const bombDetonated =
    sessionKind === 'sandbox' &&
    world === 'sapper' &&
    (bombState.strikes >= bombState.maxStrikes || bombState.bombTimerSec <= 0);

  const title =
    sessionKind === 'study'
      ? 'Самоперевірку завершено'
      : bombDetonated
        ? 'Бомба здетонувала!'
        : 'Пробний раунд завершено';

  const goalValue =
    world === 'tower'
      ? `${Math.max(0, towerFloorCount - 1)} пов.`
      : world === 'treasure'
        ? `${treasureBank}`
        : world === 'sapper'
          ? `${bombState.modulesDefused}`
          : `${modeActionsDone}`;

  const stats = [
    { label: `Точність (${correctCount}/${answeredCount})`, value: `${accuracy}%` },
    { label: 'Найкраща серія', value: `${bestStreak}` },
    ...(sessionKind === 'sandbox'
      ? [{ label: worldCfg.teamGoalLabel, value: goalValue }]
      : [{ label: 'Оновлено карток SRS', value: `${answeredCount}` }]),
  ];

  return (
    <div className={theme.pageBg}>
      <div className="mx-auto max-w-2xl">
        <div className={`p-4 sm:p-7 ${theme.cardBg}`}>
          <div className="flex items-center justify-between gap-3">
            <span className={theme.badgeBg}>
              {sessionKind === 'study'
                ? 'Самоперевірка SRS · без очок'
                : `${worldCfg.name} · Пробний раунд`}
            </span>
            <CheckCircle2 className="h-6 w-6 shrink-0 text-good" aria-hidden="true" />
          </div>

          <h1 className="ui-title mt-3 text-2xl sm:text-3xl">{title}</h1>
          <p className="mt-1.5 text-sm text-ink-2">
            {sessionKind === 'study'
              ? 'Ваш прогрес засвоєння формул (SRS) оновлено. Готові перевірити себе проти суперника?'
              : 'Це був тренувальний запуск без рейтингових очок. У справжній дуелі результат йде в лігу.'}
          </p>

          <dl className="ui-board mt-5">
            {stats.map((stat) => (
              <div key={stat.label} className="!basis-32">
                <dt>{stat.label}</dt>
                <dd className="!text-2xl">{stat.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="ui-btn ui-btn-primary flex-1"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Ще раз
            </button>
            <button
              type="button"
              onClick={onOpenDuels}
              className="ui-btn ui-btn-gold flex-1"
            >
              <Swords className="h-4 w-4" aria-hidden="true" />
              До дуелей
            </button>
            <button type="button" onClick={onExit} className="ui-btn ui-btn-secondary">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Назад
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
