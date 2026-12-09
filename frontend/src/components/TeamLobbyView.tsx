import React, { useEffect, useState } from 'react';
import { Copy, KeyRound, LogIn, Play, RefreshCw, Shield, Users } from 'lucide-react';
import { WORLD_CONFIGS, ALL_TOPIC_IDS, TOPICS, WORLD_MAP } from '../data/topics';
import type {
  OpenRoomSummary,
  PlayerProfile,
  TeamId,
  TeamRoomState,
  WorldMode,
} from '../types/curriculum';
import { fetchOpenTeamRooms } from '../services/api';

interface TeamLobbyViewProps {
  profile: PlayerProfile;
  selectedWorld: WorldMode;
  onSelectWorld: (w: WorldMode) => void;
  waitingRoom: TeamRoomState | null;
  teamError: string | null;
  onSignIn: () => void;
  onCreateTeamRoom: (params: {
    world: WorldMode;
    topicIds: string[];
    teamCount: number;
    questionCount: number;
  }) => void;
  onJoinTeamRoom: (roomCode: string) => void;
  onSwitchTeam: (teamId: TeamId) => void;
  onStartTeamMatch: () => void;
  onLeaveTeamRoom: () => void;
}

export const TeamLobbyView: React.FC<TeamLobbyViewProps> = ({
  profile,
  selectedWorld,
  onSelectWorld,
  waitingRoom,
  teamError,
  onSignIn,
  onCreateTeamRoom,
  onJoinTeamRoom,
  onSwitchTeam,
  onStartTeamMatch,
  onLeaveTeamRoom,
}) => {
  const [scope, setScope] = useState<'all' | 'math' | 'physics'>('all');
  const [teamCount, setTeamCount] = useState<number>(2);
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [openRooms, setOpenRooms] = useState<OpenRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);

  const loadRooms = async () => {
    setLoadingRooms(true);
    const list = await fetchOpenTeamRooms();
    setOpenRooms(list);
    setLoadingRooms(false);
  };

  useEffect(() => {
    void loadRooms();
    const timer = setInterval(loadRooms, 5000);
    return () => clearInterval(timer);
  }, []);

  const resolvedTopicIds =
    scope === 'all' ? ALL_TOPIC_IDS : TOPICS.filter((t) => t.subject === scope).map((t) => t.id);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const isHost = Boolean(waitingRoom && waitingRoom.hostId === profile.id);
  const activeTeamsWithPlayers = waitingRoom
    ? new Set(waitingRoom.players.map((p) => p.teamId)).size
    : 0;
  const isRankedReady = Boolean(
    waitingRoom && waitingRoom.players.length >= 2 && activeTeamsWithPlayers >= 2,
  );

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
      <div className="flex flex-col gap-4 border-b border-stone-200 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-stone-500">
            Реальна мережева гра через WebSocket · Без ботів
          </span>
          <h1 className="mt-1 font-serif text-3xl font-bold text-stone-900">Командна гра онлайн</h1>
          <p className="mt-1 text-sm text-stone-600">
            Створіть кімнату на 2–4 команди в будь-якому з 6 режимів, поділіться кодом із друзями та
            змагайтеся наживо за єдиний Онлайн-рейтинг.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-4 rounded-xl border border-stone-200 bg-white px-4 py-3 shadow-2xs">
          <div className="whitespace-nowrap">
            <div className="font-mono text-[11px] uppercase text-stone-500">Онлайн-рейтинг</div>
            <div className="font-mono text-lg font-bold text-stone-950 tabular-nums">
              {profile.onlineRatingPoints} · {profile.onlineWins} перемог
            </div>
          </div>
          {!profile.isAuthenticated && (
            <button
              type="button"
              onClick={onSignIn}
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-stone-800"
            >
              <LogIn className="h-3.5 w-3.5 shrink-0" />
              Увійти
            </button>
          )}
        </div>
      </div>

      {teamError && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800"
        >
          {teamError}
        </div>
      )}

      {/* ACTIVE WAITING ROOM LOBBY */}
      {waitingRoom ? (
        <section
          data-testid="team-waiting-room"
          className="mt-6 rounded-2xl border-2 border-stone-900 bg-white p-6 shadow-lg"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-5">
            <div>
              <div className="font-mono text-xs uppercase text-stone-500">
                Кімната очікування · Режим «{WORLD_MAP[waitingRoom.world].name}» ·{' '}
                {waitingRoom.questionCount} завдань
              </div>
              <div className="mt-1 flex items-center gap-3">
                <span
                  data-testid="room-code-display"
                  className="font-mono text-3xl font-extrabold tracking-[0.2em] text-stone-950"
                >
                  {waitingRoom.roomCode}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyCode(waitingRoom.roomCode)}
                  className="flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-stone-800"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copied ? 'Скопійовано!' : 'Скопіювати код'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isHost ? (
                <button
                  type="button"
                  data-testid="start-team-match-btn"
                  onClick={onStartTeamMatch}
                  className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-500"
                >
                  <Play className="h-4 w-4" />
                  {isRankedReady ? 'Почати рейтингову командну гру' : 'Запустити кімнату'}
                </button>
              ) : (
                <span className="rounded-lg border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs font-semibold text-stone-600">
                  Очікуємо, коли організатор запустить гру...
                </span>
              )}
              <button
                type="button"
                onClick={onLeaveTeamRoom}
                className="rounded-xl border border-stone-300 bg-white px-4 py-3 text-xs font-bold text-stone-700 hover:bg-stone-100"
              >
                Вийти з кімнати
              </button>
            </div>
          </div>

          {!isRankedReady && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
              Запросіть друзів за кодом <strong>{waitingRoom.roomCode}</strong> (або відкрийте другу
              вкладку браузера). Онлайн-рейтинг зараховується, коли змагаються щонайменше 2 гравці в
              різних командах.
            </div>
          )}

          {/* Teams Grid with Live Team Switching */}
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {waitingRoom.teams.map((team) => {
              const members = waitingRoom.players.filter((p) => p.teamId === team.id);
              const myMembership = members.some((p) => p.id === profile.id);
              return (
                <div
                  key={team.id}
                  className={`flex flex-col justify-between rounded-xl border-2 p-4 ${
                    myMembership ? 'border-stone-900 bg-stone-50' : 'border-stone-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 font-bold text-stone-900">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: team.colorHex }}
                        />
                        {team.name}
                      </span>
                      <span className="font-mono text-xs text-stone-500">
                        {members.length} грав.
                      </span>
                    </div>

                    <ul className="mt-3 space-y-1.5 text-sm">
                      {members.length === 0 ? (
                        <li className="text-xs italic text-stone-400">Поки порожньо</li>
                      ) : (
                        members.map((m) => (
                          <li
                            key={m.id}
                            className="flex items-center justify-between rounded-md bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-800 shadow-2xs"
                          >
                            <span>
                              {m.callsign} {m.id === profile.id ? '(Ви)' : ''}
                            </span>
                            {m.id === waitingRoom.hostId && (
                              <span className="font-mono text-[10px] font-bold uppercase text-amber-700">
                                ХОСТ
                              </span>
                            )}
                          </li>
                        ))
                      )}
                    </ul>
                  </div>

                  {!myMembership && (
                    <button
                      type="button"
                      onClick={() => onSwitchTeam(team.id)}
                      className="mt-4 w-full rounded-lg border border-stone-300 bg-white py-2 text-xs font-bold text-stone-800 hover:border-stone-900 hover:bg-stone-900 hover:text-white"
                    >
                      Перейти в цю команду
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        /* CREATE / JOIN GRID */
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <section className="space-y-5 lg:col-span-7">
            <div className="rounded-2xl border border-stone-200 bg-white p-6">
              <h2 className="font-serif text-xl font-bold text-stone-900">
                Створити командну кімнату
              </h2>

              {/* Mode Selector (All 6 interactive modes) */}
              <div className="mt-4">
                <div className="mb-2 text-xs font-mono uppercase tracking-wider text-stone-500">
                  1. Оберіть інтерактивний режим
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {WORLD_CONFIGS.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onSelectWorld(w.id)}
                      className={`rounded-lg border px-3 py-2.5 text-left text-xs font-bold transition-colors ${
                        selectedWorld === w.id
                          ? 'border-stone-900 bg-stone-900 text-white'
                          : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
                      }`}
                    >
                      <span
                        className="mb-1 block h-2 w-2 rounded-full"
                        style={{ backgroundColor: w.accentHex }}
                      />
                      <div>{w.name}</div>
                      <div
                        className={`mt-0.5 text-[10px] font-normal ${
                          selectedWorld === w.id ? 'text-stone-300' : 'text-stone-500'
                        }`}
                      >
                        {w.actionVerb}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Team Count + Questions */}
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-2 text-xs font-mono uppercase tracking-wider text-stone-500">
                    2. Кількість команд
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[2, 3, 4].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setTeamCount(cnt)}
                        className={`rounded-lg border py-2 text-xs font-bold ${
                          teamCount === cnt
                            ? 'border-amber-500 bg-amber-500 text-stone-950'
                            : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-400'
                        }`}
                      >
                        {cnt} команди
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-xs font-mono uppercase tracking-wider text-stone-500">
                    3. Кількість раундів
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[8, 10, 12].map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setQuestionCount(q)}
                        className={`rounded-lg border py-2 text-xs font-bold ${
                          questionCount === q
                            ? 'border-amber-500 bg-amber-500 text-stone-950'
                            : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-400'
                        }`}
                      >
                        {q} завдань
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Scope */}
              <div className="mt-5">
                <div className="mb-2 text-xs font-mono uppercase tracking-wider text-stone-500">
                  4. Охоплення курсу
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'all', label: 'Весь курс' },
                      { id: 'math', label: 'Лише математика' },
                      { id: 'physics', label: 'Лише фізика' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setScope(item.id)}
                      className={`rounded-lg border py-2 text-xs font-bold transition-colors ${
                        scope === item.id
                          ? 'border-stone-900 bg-stone-900 text-white'
                          : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-400'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 border-t border-stone-200 pt-5">
                <button
                  type="button"
                  data-testid="create-team-room-btn"
                  onClick={() =>
                    onCreateTeamRoom({
                      world: selectedWorld,
                      topicIds: resolvedTopicIds,
                      teamCount,
                      questionCount,
                    })
                  }
                  className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-stone-900 px-6 py-3.5 text-base font-bold text-white hover:bg-stone-800"
                >
                  <Shield className="h-5 w-5 text-amber-400" />
                  Створити командну кімнату
                </button>
              </div>
            </div>
          </section>

          {/* Right Column: Join Room & Open Rooms */}
          <section className="space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-stone-200 bg-white p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-stone-700" />
                  <h2 className="font-serif text-xl font-bold text-stone-900">
                    Приєднатися до команди
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => void loadRooms()}
                  aria-label="Оновити список кімнат"
                  className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100"
                >
                  <RefreshCw className={`h-4 w-4 ${loadingRooms ? 'animate-spin' : ''}`} />
                </button>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                Введіть 6-значний код від організатора або приєднайтеся до відкритої живої кімнати
                нижче.
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (joinCode.trim().length >= 4) {
                    onJoinTeamRoom(joinCode.trim().toUpperCase());
                  }
                }}
                className="mt-4 flex gap-2"
              >
                <div className="relative flex-1">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="КОД КІМНАТИ"
                    aria-label="Код командної кімнати"
                    className="w-full rounded-lg border border-stone-300 bg-stone-50 py-2.5 pl-9 pr-3 font-mono text-sm font-bold uppercase tracking-widest text-stone-900 placeholder:font-sans placeholder:tracking-normal placeholder:font-normal focus:border-stone-900 focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={joinCode.trim().length < 4}
                  className="rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-stone-950 hover:bg-amber-400 disabled:opacity-40"
                >
                  Увійти
                </button>
              </form>

              <div className="mt-5 border-t border-stone-200 pt-4">
                <div className="mb-2 text-xs font-mono uppercase text-stone-500">
                  Відкриті кімнати зараз ({openRooms.length})
                </div>
                {openRooms.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-stone-200 bg-stone-50 p-4 text-center text-xs text-stone-500">
                    Зараз немає відкритих кімнат. Створіть власну кімнату зліва та запросіть
                    команду!
                  </p>
                ) : (
                  <div className="space-y-2">
                    {openRooms.map((r) => (
                      <div
                        key={r.roomCode}
                        className="flex items-center justify-between rounded-lg border border-stone-200 bg-stone-50 px-3 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-bold text-stone-900">
                            {r.hostCallsign}{' '}
                            <span className="font-mono text-stone-500">#{r.roomCode}</span>
                          </div>
                          <div className="text-[11px] text-stone-600">
                            {WORLD_MAP[r.world].name} · {r.playerCount} грав. · {r.teamCount}{' '}
                            команди
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onJoinTeamRoom(r.roomCode)}
                          className="rounded-md bg-stone-900 px-3 py-1.5 font-bold text-white hover:bg-stone-800"
                        >
                          Увійти
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
};
