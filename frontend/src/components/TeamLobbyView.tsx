import React, { useEffect, useState } from 'react';
import { Copy, KeyRound, LogIn, Play, RefreshCw, Shield, WifiOff } from 'lucide-react';
import { WORLD_CONFIGS, ALL_TOPIC_IDS, TOPICS, WORLD_MAP } from '../data/topics';
import type {
  OpenRoomSummary,
  PlayerProfile,
  TeamId,
  TeamRoomState,
  WorldMode,
} from '../types/curriculum';
import { fetchOpenTeamRooms } from '../services/api';

const TEAM_CRESTS: Record<TeamId, string> = { alpha: 'А', omega: 'Ω', sigma: 'Σ', delta: 'Δ' };

const TEAM_GRID_COLUMNS: Record<number, string> = {
  2: 'sm:grid-cols-2',
  3: 'md:grid-cols-3',
  4: 'sm:grid-cols-2 lg:grid-cols-4',
};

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
    <main className="ui-sheet">
      {!waitingRoom && (
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-6">
          <div>
            <h1 className="ui-title text-2xl sm:text-4xl lg:text-5xl">Командна гра онлайн</h1>
            <p className="mt-1 max-w-[70ch] text-sm text-ink-2">
              Створіть кімнату на 2–4 команди в будь-якому з 6 режимів, поділіться кодом із друзями
              та змагайтеся наживо за єдиний Онлайн-рейтинг.
            </p>
            <span className="ui-label mt-1 block">
              Реальна мережева гра через WebSocket · Без ботів
            </span>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <div className="border-l-[6px] border-accent py-0.5 pl-3">
              <div className="ui-label">Онлайн-рейтинг</div>
              <div className="font-mono text-lg font-bold tabular-nums">
                {profile.onlineRatingPoints} · {profile.onlineWins} перемог
              </div>
            </div>
            {!profile.isAuthenticated && (
              <button type="button" onClick={onSignIn} className="ui-btn ui-btn-secondary">
                <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
                Увійти
              </button>
            )}
          </div>
        </div>
      )}

      {teamError && (
        <div role="alert" className="ui-alert mt-4 px-4 py-3 text-sm font-bold">
          {teamError}
        </div>
      )}

      {/* ACTIVE WAITING ROOM LOBBY */}
      {waitingRoom ? (
        <section data-testid="team-waiting-room" aria-labelledby="waiting-room-title">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 id="waiting-room-title" className="ui-title text-2xl sm:text-4xl lg:text-5xl">
                Кімната очікування
              </h1>
              <p className="mt-1 text-sm text-ink-2">
                Режим «{WORLD_MAP[waitingRoom.world].name}» · {waitingRoom.questionCount} завдань
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="bg-accent px-4 py-1 text-on-accent">
                <span className="block text-[11px] font-extrabold uppercase tracking-widest">
                  Код кімнати
                </span>
                <span
                  data-testid="room-code-display"
                  className="block font-mono text-3xl font-extrabold tracking-[0.18em]"
                >
                  {waitingRoom.roomCode}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleCopyCode(waitingRoom.roomCode)}
                className="ui-btn ui-btn-secondary"
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                {copied ? 'Скопійовано!' : 'Скопіювати код'}
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3 border-y-2 border-hair py-3">
            {isHost ? (
              <button
                type="button"
                data-testid="start-team-match-btn"
                onClick={onStartTeamMatch}
                className="ui-btn ui-btn-primary min-h-14 flex-1 !text-base sm:flex-none"
              >
                <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                {isRankedReady ? 'Почати рейтингову командну гру' : 'Запустити кімнату'}
              </button>
            ) : (
              <p role="status" className="flex-1 text-sm font-bold sm:flex-none">
                Очікуємо, коли організатор запустить гру...
              </p>
            )}
            <button type="button" onClick={onLeaveTeamRoom} className="ui-btn ui-btn-secondary">
              Вийти з кімнати
            </button>
          </div>

          {!isRankedReady && (
            <div className="ui-notice mt-3 px-4 py-3 text-[13px]">
              Запросіть друзів за кодом <strong>{waitingRoom.roomCode}</strong> (або відкрийте другу
              вкладку браузера). Онлайн-рейтинг зараховується, коли змагаються щонайменше 2 гравці в
              різних командах.
            </div>
          )}

          {/* Teams Grid with Live Team Switching */}
          <div
            className={`mt-4 grid gap-3 ${TEAM_GRID_COLUMNS[waitingRoom.teams.length] ?? 'sm:grid-cols-2'}`}
          >
            {waitingRoom.teams.map((team) => {
              const members = waitingRoom.players.filter((p) => p.teamId === team.id);
              const myMembership = members.some((p) => p.id === profile.id);
              return (
                <div
                  key={team.id}
                  className={`ui-card ui-team-${team.id} flex min-w-0 flex-col !border-t-[6px] !border-t-[var(--team)] ${
                    myMembership ? '!border-x-2 !border-b-2 !border-x-ink !border-b-ink' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 px-3 py-2.5">
                    <span className="ui-crest" aria-hidden="true">
                      {TEAM_CRESTS[team.id]}
                    </span>
                    <h2 className="ui-heading min-w-0 flex-1 text-base">{team.name}</h2>
                    <span className="shrink-0 font-mono text-xs text-ink-2">
                      {members.length} грав.
                    </span>
                  </div>

                  <ul className="border-t border-hair">
                    {members.length === 0 ? (
                      <li className="px-3 py-3 text-[13px] text-ink-2">Поки порожньо</li>
                    ) : (
                      members.map((m) => (
                        <li
                          key={m.id}
                          className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-hair px-3 py-2.5 last:border-b-0"
                        >
                          <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                            <span className="text-[15px] font-extrabold [overflow-wrap:anywhere]">
                              {m.callsign}
                            </span>
                            {m.id === profile.id && <span className="ui-tag ui-tag-solid">Ви</span>}
                            {m.id === waitingRoom.hostId && <span className="ui-tag">Хост</span>}
                          </span>
                          {!m.connected && (
                            <span className="ui-tag text-bad">
                              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                              Немає зв’язку
                            </span>
                          )}
                        </li>
                      ))
                    )}
                  </ul>

                  {!myMembership && (
                    <div className="mt-auto p-2.5">
                      <button
                        type="button"
                        onClick={() => onSwitchTeam(team.id)}
                        className="ui-btn ui-btn-secondary w-full"
                      >
                        Перейти в цю команду
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        /* JOIN / OPEN ROOMS / CREATE */
        <>
          <section
            aria-labelledby="join-title"
            className="mt-4 border-y-2 border-accent bg-sheet px-3 py-3 sm:px-4"
          >
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-6">
              <div className="lg:max-w-sm">
                <h2 id="join-title" className="ui-heading text-lg">
                  Приєднатися до команди
                </h2>
                <p className="text-xs text-ink-2">
                  Введіть 6-значний код від організатора або приєднайтеся до відкритої живої кімнати
                  нижче.
                </p>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (joinCode.trim().length >= 4) {
                    onJoinTeamRoom(joinCode.trim().toUpperCase());
                  }
                }}
                className="flex min-w-0 flex-1 gap-3"
              >
                <div className="relative min-w-0 flex-1">
                  <KeyRound
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="КОД КІМНАТИ"
                    aria-label="Код командної кімнати"
                    className="ui-input min-h-12 !pl-9 font-mono !text-lg font-bold uppercase tracking-widest text-accent placeholder:font-sans placeholder:!text-sm placeholder:font-normal placeholder:tracking-normal"
                  />
                </div>
                <button
                  type="submit"
                  disabled={joinCode.trim().length < 4}
                  className="ui-btn ui-btn-primary shrink-0"
                >
                  Увійти
                </button>
              </form>
            </div>
          </section>

          <div className="mt-5 grid items-start gap-5 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <section aria-labelledby="open-rooms-title" className="min-w-0">
              <div className="mb-2 flex items-center justify-between gap-3">
                <h2 id="open-rooms-title" className="ui-heading text-lg">
                  Відкриті кімнати зараз ({openRooms.length})
                </h2>
                <button
                  type="button"
                  onClick={() => void loadRooms()}
                  aria-label="Оновити список кімнат"
                  className="ui-icon-btn"
                >
                  <RefreshCw className={`h-4 w-4 ${loadingRooms ? 'animate-spin' : ''}`} />
                </button>
              </div>
              {openRooms.length === 0 ? (
                <p className="ui-notice p-5 text-center text-[13px]">
                  Зараз немає відкритих кімнат. Створіть власну кімнату та запросіть команду!
                </p>
              ) : (
                <ul className="space-y-2">
                  {openRooms.map((r) => (
                    <li key={r.roomCode} className="ui-card flex items-stretch gap-3">
                      <img
                        src={WORLD_MAP[r.world].image}
                        alt=""
                        className="w-12 shrink-0 object-cover sm:w-20"
                      />
                      <div className="min-w-0 flex-1 py-2.5">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <span className="text-[15px] font-extrabold [overflow-wrap:anywhere]">
                            {r.hostCallsign}
                          </span>
                          <span className="font-mono text-xs font-bold text-accent">
                            #{r.roomCode}
                          </span>
                        </div>
                        <div className="text-xs text-ink-2">
                          {WORLD_MAP[r.world].name} · {r.playerCount} грав. · {r.teamCount} команди
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onJoinTeamRoom(r.roomCode)}
                        aria-label={`Увійти до кімнати ${r.roomCode}`}
                        className="ui-btn ui-btn-secondary mr-2 shrink-0 self-center !px-3"
                      >
                        Увійти
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="create-room-title" className="ui-panel min-w-0 p-3.5 sm:p-4">
              <h2 id="create-room-title" className="ui-heading text-lg">
                Створити командну кімнату
              </h2>

              {/* Mode Selector (All 6 interactive modes) */}
              <div role="group" aria-labelledby="create-mode-label" className="mt-3">
                <div id="create-mode-label" className="ui-label mb-1.5">
                  1. Оберіть інтерактивний режим
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3">
                  {WORLD_CONFIGS.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      aria-pressed={selectedWorld === w.id}
                      onClick={() => onSelectWorld(w.id)}
                      className="ui-choice flex-col !gap-0"
                    >
                      <span>{w.name}</span>
                      <span className="text-[11px] font-semibold normal-case">{w.actionVerb}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Team Count + Questions */}
              <div role="group" aria-labelledby="create-teams-label" className="mt-3.5">
                <div id="create-teams-label" className="ui-label mb-1.5">
                  2. Кількість команд
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[2, 3, 4].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      aria-pressed={teamCount === cnt}
                      onClick={() => setTeamCount(cnt)}
                      className="ui-choice"
                    >
                      {cnt} команди
                    </button>
                  ))}
                </div>
              </div>

              <div role="group" aria-labelledby="create-rounds-label" className="mt-3.5">
                <div id="create-rounds-label" className="ui-label mb-1.5">
                  3. Кількість раундів
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[8, 10, 12].map((q) => (
                    <button
                      key={q}
                      type="button"
                      aria-pressed={questionCount === q}
                      onClick={() => setQuestionCount(q)}
                      className="ui-choice"
                    >
                      {q} завдань
                    </button>
                  ))}
                </div>
              </div>

              {/* Scope */}
              <div role="group" aria-labelledby="create-scope-label" className="mt-3.5">
                <div id="create-scope-label" className="ui-label mb-1.5">
                  4. Охоплення курсу
                </div>
                <div className="grid grid-cols-3 gap-1.5">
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
                      aria-pressed={scope === item.id}
                      onClick={() => setScope(item.id)}
                      className="ui-choice !px-1"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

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
                className="ui-btn ui-btn-secondary mt-4 min-h-12 w-full !border-accent text-accent"
              >
                <Shield className="h-5 w-5 shrink-0" aria-hidden="true" />
                Створити командну кімнату
              </button>
            </section>
          </div>
        </>
      )}
    </main>
  );
};
