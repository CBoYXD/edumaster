import React, { useCallback, useEffect, useState } from 'react';
import { LogIn, Medal, RefreshCw, Swords, UserCheck } from 'lucide-react';
import type { OnlineLeaderboardEntry, PlayerProfile } from '../types/curriculum';
import { fetchOnlineLeaderboard } from '../services/api';
import { getRatingTier } from '../engine/scoring';

interface LeaderboardViewProps {
  profile: PlayerProfile;
  onSignIn: () => void;
}

interface RatingRow {
  uid: string;
  callsign: string;
  isCurrentUser?: boolean;
  values: Array<string | number>;
}

const COLUMNS = ['Ліга', 'Матчів / Перемог', 'Очки дуелей', 'Рейтинг'];
const MEDAL_COUNT = 3;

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
    {place <= MEDAL_COUNT && <Medal className="h-4 w-4 shrink-0 text-mark" aria-hidden="true" />}
  </span>
);

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({ profile, onSignIn }) => {
  const [onlineRows, setOnlineRows] = useState<OnlineLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadRatings = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const rows = await fetchOnlineLeaderboard();
      setOnlineRows(rows.map((row) => ({ ...row, isCurrentUser: row.uid === profile.uid })));
    } catch {
      setErrorMsg('Не вдалося завантажити рейтинг дуелей. Спробуйте оновити сторінку.');
    } finally {
      setLoading(false);
    }
  }, [profile.uid]);

  useEffect(() => {
    void loadRatings();
  }, [loadRatings]);

  const rows = onlineRows.map(toOnlineRow);
  const emptyText = loading
    ? 'Завантаження рейтингу дуелей...'
    : 'Рейтинг дуелей поки порожній. Зіграйте першу дуель (1 на 1 або 2 на 2), щоб очолити лігу!';

  return (
    <main className="ui-sheet">
      <div className="flex flex-col gap-3 border-b border-hair pb-4 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="ui-label flex items-center gap-1.5 !text-mark">
            <Swords className="h-3.5 w-3.5" aria-hidden="true" />
            Спільна ліга для всіх 6 режимів
          </span>
          <h1 className="ui-title mt-1 text-2xl sm:text-3xl lg:text-4xl">Рейтинг дуелей</h1>
          <p className="mt-1 max-w-[62ch] text-sm text-ink-2">
            Єдина таблиця гравців за результатами онлайн-дуелей 1 на 1 та командних матчів 2 на 2.
            Вивчення формул у розділі «Навчання» не впливає на рейтинг.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-3">
          {!profile.isAuthenticated && (
            <button type="button" onClick={onSignIn} className="ui-btn ui-btn-gold">
              <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
              Увійти, щоб змагатися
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

      {errorMsg && (
        <div role="alert" className="ui-alert mt-4 p-4 text-sm font-bold">
          {errorMsg}
        </div>
      )}

      <section className="ui-panel mt-5 overflow-hidden">
        {rows.length === 0 ? (
          <p role="status" className="px-4 py-12 text-center text-sm text-ink-2">
            {emptyText}
          </p>
        ) : (
          <>
            <table className="hidden w-full text-left text-sm md:table">
              <thead className="ui-label border-b border-line bg-sheet-2">
                <tr>
                  <th scope="col" className="w-16 px-4 py-3">
                    #
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Гравець
                  </th>
                  {COLUMNS.map((column, i) => (
                    <th
                      key={column}
                      scope="col"
                      className={`px-3 py-3 ${i === 0 ? '' : 'text-right'}`}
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
                        key={COLUMNS[i]}
                        className={`px-3 py-3 font-mono tabular-nums ${
                          i === 0 ? 'font-bold text-ink' : 'text-right'
                        } ${i === row.values.length - 1 ? 'text-base font-extrabold text-mark' : 'text-[13px]'}`}
                      >
                        {value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Mobile stacked cards */}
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
                      <div key={COLUMNS[i]}>
                        <dt className="ui-label !text-[11px]">{COLUMNS[i]}</dt>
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
          <UserCheck className="h-4 w-4 shrink-0 text-good" aria-hidden="true" />
          <span>
            Ви увійшли як <strong className="text-ink">{profile.callsign}</strong>. Кожна завершена
            дуель автоматично оновлює ваш позиційний рейтинг.
          </span>
        </div>
      )}
    </main>
  );
};
