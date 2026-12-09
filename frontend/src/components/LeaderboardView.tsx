import React, { useCallback, useEffect, useState } from 'react';
import { Globe, LogIn, Medal, RefreshCw, Trophy, UserCheck } from 'lucide-react';
import type {
  OfflineLeaderboardEntry,
  OnlineLeaderboardEntry,
  PlayerProfile,
} from '../types/curriculum';
import { fetchOfflineLeaderboard, fetchOnlineLeaderboard } from '../services/api';
import { getRatingTier } from '../engine/scoring';

interface LeaderboardViewProps {
  profile: PlayerProfile;
  onSignIn: () => void;
}

type RatingBoard = 'offline' | 'online';

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({ profile, onSignIn }) => {
  const [board, setBoard] = useState<RatingBoard>('offline');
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

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
      <div className="flex flex-col gap-4 border-b border-stone-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-stone-500">
            Спільний рейтинг для всіх 6 режимів
          </span>
          <h1 className="mt-1 font-serif text-3xl font-bold text-stone-900">
            Єдині рейтинги гравців
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Дві загальні таблиці без поділу на режими: один рейтинг для всіх офлайн-ігор і другий
            рейтинг для командних онлайн-матчів.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
          {!profile.isAuthenticated && (
            <button
              type="button"
              onClick={onSignIn}
              className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800"
            >
              <LogIn className="h-3.5 w-3.5 shrink-0" />
              Увійти, щоб потрапити в рейтинг
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadRatings()}
            className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100"
          >
            <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${loading ? 'animate-spin' : ''}`} />
            Оновити
          </button>
        </div>
      </div>

      {/* EXACTLY 2 UNIFIED RATING TABS (NO MODE-SPECIFIC BOARDS OR TITLES) */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div
          className="inline-flex rounded-xl border border-stone-200 bg-white p-1"
          role="tablist"
          aria-label="Перемикач рейтингів"
        >
          <button
            type="button"
            role="tab"
            data-testid="tab-offline-rating"
            aria-selected={board === 'offline'}
            onClick={() => setBoard('offline')}
            className={`flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-bold transition-colors ${
              board === 'offline'
                ? 'bg-stone-900 text-white'
                : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
            }`}
          >
            <Trophy className="h-4 w-4" />
            1. Офлайн-рейтинг
          </button>
          <button
            type="button"
            role="tab"
            data-testid="tab-online-rating"
            aria-selected={board === 'online'}
            onClick={() => setBoard('online')}
            className={`flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-bold transition-colors ${
              board === 'online'
                ? 'bg-stone-900 text-white'
                : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
            }`}
          >
            <Globe className="h-4 w-4" />
            2. Онлайн-рейтинг
          </button>
        </div>

        <div className="text-xs font-medium text-stone-500">
          {board === 'offline'
            ? 'Усі одиночні ігри (Сапер, Термінал, Скарбничка, Вежа, Бюро, Алхімік)'
            : 'Усі командні онлайн-матчі по всіх режимах'}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800"
        >
          {errorMsg}
        </div>
      )}

      {/* Rating Table */}
      <section className="mt-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xs">
        {board === 'offline' ? (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 font-mono text-xs uppercase text-stone-500">
              <tr>
                <th className="w-14 px-4 py-3">#</th>
                <th className="px-4 py-3">Гравець</th>
                <th className="px-4 py-3 text-right">Ігор</th>
                <th className="px-4 py-3 text-right">Точність</th>
                <th className="px-4 py-3 text-right">Найкращий забіг</th>
                <th className="px-4 py-3 text-right">Загальний рахунок</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {offlineRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-stone-500">
                    {loading
                      ? 'Завантаження офлайн-рейтингу ...'
                      : 'Офлайн-рейтинг поки порожній. Увійдіть та зіграйте першу сесію, щоб очолити таблицю!'}
                  </td>
                </tr>
              ) : (
                offlineRows.map((entry, idx) => {
                  const acc =
                    entry.totalAnswered > 0
                      ? Math.round((entry.totalCorrect / entry.totalAnswered) * 100)
                      : 0;
                  return (
                    <tr
                      key={entry.uid}
                      className={
                        entry.isCurrentUser
                          ? 'bg-amber-50/90 font-semibold'
                          : 'hover:bg-stone-50/80'
                      }
                    >
                      <td className="px-4 py-3.5 font-mono text-xs font-bold text-stone-500">
                        {idx === 0 ? (
                          <Medal className="h-4 w-4 text-amber-500" />
                        ) : idx === 1 ? (
                          <Medal className="h-4 w-4 text-slate-400" />
                        ) : idx === 2 ? (
                          <Medal className="h-4 w-4 text-amber-700" />
                        ) : (
                          idx + 1
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-stone-900">{entry.callsign}</span>
                          {entry.isCurrentUser && (
                            <span className="rounded bg-stone-900 px-1.5 py-0.5 font-mono text-[10px] text-amber-400">
                              ВИ
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-stone-600 tabular-nums">
                        {entry.gamesPlayed}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-stone-700 tabular-nums">
                        {acc}%
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-stone-700 tabular-nums">
                        {entry.bestScore.toLocaleString('uk-UA')}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-base font-bold text-stone-950 tabular-nums">
                        {entry.totalScore.toLocaleString('uk-UA')}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-stone-50 font-mono text-xs uppercase text-stone-500">
              <tr>
                <th className="w-14 px-4 py-3">#</th>
                <th className="px-4 py-3">Гравець</th>
                <th className="px-4 py-3">Рівень</th>
                <th className="px-4 py-3 text-right">Матчів / Перемог</th>
                <th className="px-4 py-3 text-right">Командні очки</th>
                <th className="px-4 py-3 text-right">Онлайн-рейтинг</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {onlineRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-stone-500">
                    {loading
                      ? 'Завантаження онлайн-рейтингу ...'
                      : 'Онлайн-рейтинг поки порожній. Зіграйте командний матч (від 2 гравців), щоб потрапити сюди!'}
                  </td>
                </tr>
              ) : (
                onlineRows.map((entry, idx) => {
                  const tier = getRatingTier(entry.ratingPoints);
                  return (
                    <tr
                      key={entry.uid}
                      className={
                        entry.isCurrentUser
                          ? 'bg-amber-50/90 font-semibold'
                          : 'hover:bg-stone-50/80'
                      }
                    >
                      <td className="px-4 py-3.5 font-mono text-xs font-bold text-stone-500">
                        {idx === 0 ? (
                          <Medal className="h-4 w-4 text-amber-500" />
                        ) : idx === 1 ? (
                          <Medal className="h-4 w-4 text-slate-400" />
                        ) : idx === 2 ? (
                          <Medal className="h-4 w-4 text-amber-700" />
                        ) : (
                          idx + 1
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-stone-900">{entry.callsign}</span>
                          {entry.isCurrentUser && (
                            <span className="rounded bg-stone-900 px-1.5 py-0.5 font-mono text-[10px] text-amber-400">
                              ВИ
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-bold" style={{ color: tier.accent }}>
                        {tier.name}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-stone-700 tabular-nums">
                        {entry.matchesPlayed} / {entry.wins}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs text-stone-600 tabular-nums">
                        {entry.totalOnlineScore.toLocaleString('uk-UA')}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-base font-bold text-stone-950 tabular-nums">
                        {entry.ratingPoints.toLocaleString('uk-UA')}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </section>

      {profile.isAuthenticated && (
        <div className="mt-4 flex items-center gap-2 text-xs text-stone-500">
          <UserCheck className="h-4 w-4 text-emerald-600" />
          <span>
            Ви увійшли як <strong>{profile.callsign}</strong>. Усі завершені ігри автоматично
            зберігаються у відповідний єдиний рейтинг на сервері.
          </span>
        </div>
      )}
    </main>
  );
};
