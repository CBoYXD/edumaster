import React, { useCallback, useEffect, useState } from 'react';
import { Globe, LogIn, Medal, RefreshCw, Trophy, UserCheck } from 'lucide-react';
import type {
  OfflineLeaderboardEntry,
  OnlineLeaderboardEntry,
  PlayerProfile,
} from '../types/curriculum';
import { fetchOfflineLeaderboard, fetchOnlineLeaderboard } from '../services/api';
import { getRatingTier } from '../engine/scoring';
import type { RatingBoard } from './uiArea';

interface LeaderboardViewProps {
  profile: PlayerProfile;
  onSignIn: () => void;
  /** Owned by the app shell, which dresses itself to match the open board. */
  board: RatingBoard;
  onSelectBoard: (board: RatingBoard) => void;
}

interface RatingRow {
  uid: string;
  callsign: string;
  isCurrentUser?: boolean;
  /** One value per column after the player's name. */
  values: Array<string | number>;
}

const COLUMNS: Record<RatingBoard, string[]> = {
  offline: ['Ігор', 'Точність', 'Найкращий забіг', 'Загальний рахунок'],
  online: ['Рівень', 'Матчів / Перемог', 'Командні очки', 'Онлайн-рейтинг'],
};

const MEDAL_COUNT = 3;

function toOfflineRow(entry: OfflineLeaderboardEntry): RatingRow {
  const accuracy =
    entry.totalAnswered > 0 ? Math.round((entry.totalCorrect / entry.totalAnswered) * 100) : 0;
  return {
    uid: entry.uid,
    callsign: entry.callsign,
    isCurrentUser: entry.isCurrentUser,
    values: [
      entry.gamesPlayed,
      `${accuracy}%`,
      entry.bestScore.toLocaleString('uk-UA'),
      entry.totalScore.toLocaleString('uk-UA'),
    ],
  };
}

function toOnlineRow(entry: OnlineLeaderboardEntry): RatingRow {
  return {
    uid: entry.uid,
    callsign: entry.callsign,
    isCurrentUser: entry.isCurrentUser,
    values: [
      getRatingTier(entry.ratingPoints).name,
      `${entry.matchesPlayed} / ${entry.wins}`,
      entry.totalOnlineScore.toLocaleString('uk-UA'),
      entry.ratingPoints.toLocaleString('uk-UA'),
    ],
  };
}

const Place: React.FC<{ place: number }> = ({ place }) => (
  <span className="inline-flex items-center gap-1 font-mono font-bold tabular-nums">
    {place}
    {place <= MEDAL_COUNT && <Medal className="h-4 w-4 shrink-0" aria-hidden="true" />}
  </span>
);

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  profile,
  onSignIn,
  board,
  onSelectBoard,
}) => {
  const [offlineRows, setOfflineRows] = useState<OfflineLeaderboardEntry[]>([]);
  const [onlineRows, setOnlineRows] = useState<OnlineLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadRatings = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [off, on] = await Promise.all([fetchOfflineLeaderboard(), fetchOnlineLeaderboard()]);
      const markMe = <T extends { uid: string }>(rows: T[]) =>
        rows.map((row) => ({ ...row, isCurrentUser: row.uid === profile.uid }));
      setOfflineRows(markMe(off));
      setOnlineRows(markMe(on));
    } catch {
      setErrorMsg('Не вдалося завантажити рейтинги . Спробуйте оновити сторінку.');
    } finally {
      setLoading(false);
    }
  }, [profile.uid]);

  useEffect(() => {
    void loadRatings();
  }, [loadRatings]);

  const columns = COLUMNS[board];
  const rows = board === 'offline' ? offlineRows.map(toOfflineRow) : onlineRows.map(toOnlineRow);
  const emptyText =
    board === 'offline'
      ? loading
        ? 'Завантаження офлайн-рейтингу ...'
        : 'Офлайн-рейтинг поки порожній. Увійдіть та зіграйте першу сесію, щоб очолити таблицю!'
      : loading
        ? 'Завантаження онлайн-рейтингу ...'
        : 'Онлайн-рейтинг поки порожній. Зіграйте командний матч (від 2 гравців), щоб потрапити сюди!';

  return (
    <main className="ui-sheet">
      <div className="flex flex-col gap-3 border-b-2 border-ink pb-4 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="ui-label !text-accent">Спільний рейтинг для всіх 6 режимів</span>
          <h1 className="ui-title mt-1 text-2xl sm:text-3xl lg:text-4xl">Єдині рейтинги гравців</h1>
          <p className="mt-1 max-w-[62ch] text-sm text-ink-2">
            Дві загальні таблиці без поділу на режими: один рейтинг для всіх офлайн-ігор і другий
            рейтинг для командних онлайн-матчів.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-3">
          {!profile.isAuthenticated && (
            <button type="button" onClick={onSignIn} className="ui-btn ui-btn-primary">
              <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
              Увійти, щоб потрапити в рейтинг
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadRatings()}
            className="ui-btn ui-btn-secondary"
          >
            <RefreshCw
              className={`h-4 w-4 shrink-0 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Оновити
          </button>
        </div>
      </div>

      {/* EXACTLY 2 UNIFIED RATING TABS (NO MODE-SPECIFIC BOARDS OR TITLES) */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div
          className="grid w-full grid-cols-2 gap-1.5 sm:w-auto"
          role="tablist"
          aria-label="Перемикач рейтингів"
        >
          <button
            type="button"
            role="tab"
            data-testid="tab-offline-rating"
            aria-selected={board === 'offline'}
            onClick={() => onSelectBoard('offline')}
            className="ui-choice sm:!px-5"
          >
            <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
            1. Офлайн-рейтинг
          </button>
          <button
            type="button"
            role="tab"
            data-testid="tab-online-rating"
            aria-selected={board === 'online'}
            onClick={() => onSelectBoard('online')}
            className="ui-choice sm:!px-5"
          >
            <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
            2. Онлайн-рейтинг
          </button>
        </div>

        <div className="text-xs font-medium text-ink-2">
          {board === 'offline'
            ? 'Усі одиночні ігри (Сапер, Термінал, Скарбничка, Вежа, Бюро, Алхімік)'
            : 'Усі командні онлайн-матчі по всіх режимах'}
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="ui-alert mt-4 p-4 text-sm font-bold">
          {errorMsg}
        </div>
      )}

      {/* Rating Table */}
      <section className="ui-panel mt-4">
        {rows.length === 0 ? (
          <p role="status" className="px-4 py-12 text-center text-sm text-ink-2">
            {emptyText}
          </p>
        ) : (
          <>
            <table className="hidden w-full text-left text-sm md:table">
              <thead className="ui-label border-b-2 border-ink">
                <tr>
                  <th scope="col" className="w-16 px-4 py-3">
                    #
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Гравець
                  </th>
                  {columns.map((column, i) => (
                    <th
                      key={column}
                      scope="col"
                      className={`px-3 py-3 ${board === 'online' && i === 0 ? '' : 'text-right'}`}
                    >
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => (
                  <tr
                    key={row.uid}
                    className={`border-b border-hair last:border-b-0 ${row.isCurrentUser ? 'ui-me' : ''}`}
                  >
                    <td className="px-4 py-3">
                      <Place place={idx + 1} />
                    </td>
                    <th scope="row" className="px-3 py-3 font-extrabold">
                      <span className="flex items-center gap-2">
                        <span className="[overflow-wrap:anywhere]">{row.callsign}</span>
                        {row.isCurrentUser && <span className="ui-tag ui-tag-solid">ВИ</span>}
                      </span>
                    </th>
                    {row.values.map((value, i) => (
                      <td
                        key={columns[i]}
                        className={`px-3 py-3 font-mono tabular-nums ${
                          board === 'online' && i === 0 ? 'font-bold' : 'text-right'
                        } ${i === row.values.length - 1 ? 'text-base font-bold' : 'text-[13px]'}`}
                      >
                        {value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Same rows as labelled cards where six columns do not fit. */}
            <ol className="md:hidden">
              {rows.map((row, idx) => (
                <li
                  key={row.uid}
                  className={`border-b border-hair px-3 py-2.5 last:border-b-0 ${row.isCurrentUser ? 'ui-me' : ''}`}
                >
                  <div className="flex items-center gap-3">
                    <span className="w-10 shrink-0">
                      <Place place={idx + 1} />
                    </span>
                    <span className="min-w-0 font-extrabold [overflow-wrap:anywhere]">
                      {row.callsign}
                    </span>
                    {row.isCurrentUser && <span className="ui-tag ui-tag-solid">ВИ</span>}
                  </div>
                  <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 pl-[3.25rem]">
                    {row.values.map((value, i) => (
                      <div key={columns[i]}>
                        <dt className="ui-label !text-[11px] !text-current">{columns[i]}</dt>
                        <dd className="font-mono text-sm font-bold tabular-nums">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </li>
              ))}
            </ol>
          </>
        )}
      </section>

      {profile.isAuthenticated && (
        <div className="mt-3 flex items-start gap-2 text-xs text-ink-2">
          <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Ви увійшли як <strong className="text-ink">{profile.callsign}</strong>. Усі завершені
            ігри автоматично зберігаються у відповідний єдиний рейтинг на сервері.
          </span>
        </div>
      )}
    </main>
  );
};
