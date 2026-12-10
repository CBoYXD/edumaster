import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { CurriculumView } from './components/CurriculumView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameSessionView } from './components/GameSessionView';
import { LeaderboardView } from './components/LeaderboardView';
import { ProfileModal } from './components/ProfileModal';
import { PwaInstallBanner } from './components/PwaInstallBanner';
import { BattleView } from './components/battle/BattleView';
import { TeamLobbyView } from './components/TeamLobbyView';
import { TopNav, type ActiveTab } from './components/TopNav';
import { getUiArea, type RatingBoard } from './components/uiArea';
import { WorldsHub } from './components/WorldsHub';
import { ALL_FORMULAS } from './data/formulas';
import { summarizeAnswerEvents } from './engine/scoring';
import { getOverallMastery } from './engine/srs';
import { generateSessionTasks } from './engine/taskGenerator';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePlayerProfile } from './hooks/usePlayerProfile';
import { useSrsProgress } from './hooks/useSrsProgress';
import { useBattleSocket } from './hooks/useBattleSocket';
import { soundEngine } from './services/sound';
import { loadPrefs, savePrefs } from './services/storage';
import {
  isWorldMode,
  type GameTask,
  type SessionType,
  type TaskAnswerEvent,
  type WorldMode,
} from './types/curriculum';

interface ActiveSession {
  world: WorldMode;
  sessionType: SessionType;
  topicIds: string[];
  tasks: GameTask[];
  seed: number;
}

const DEFAULT_WORLD: WorldMode = 'sapper';
const RANDOM_SEED_RANGE = 1_000_000_000;

function FormulariumApp() {
  const initialPrefs = useMemo(() => loadPrefs(), []);
  const [activeTab, setActiveTab] = useState<ActiveTab>('worlds');
  const [ratingBoard, setRatingBoard] = useState<RatingBoard>('offline');
  const [selectedWorld, setSelectedWorld] = useState<WorldMode>(initialPrefs.world);
  const [selectedTopicIds, setSelectedTopicIds] = useState<string[]>(initialPrefs.selectedTopicIds);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(initialPrefs.soundEnabled);
  const [profileOpen, setProfileOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);

  const { srs, recordResult: recordFormulaResult, reset: resetSrs } = useSrsProgress();
  const {
    profile,
    setProfile,
    syncQueue,
    flushOfflineQueue,
    refreshAccount,
    signIn,
    signOut,
    recordSoloSession,
  } = usePlayerProfile({ srs, preferredWorld: selectedWorld });

  const flushQueueQuietly = useCallback(() => void flushOfflineQueue(), [flushOfflineQueue]);
  const isOnline = useOnlineStatus(flushQueueQuietly);

  // Online battles: the server owns every state change. Signed-out visitors get no socket at all.
  const battleSocket = useBattleSocket(profile.isAuthenticated);
  const { battle } = battleSocket;
  const refreshedBattleRef = useRef<string | null>(null);

  // A battle is shown on the team tab. When a new battle appears (a match formed, a friend room joined, a resume),
  // bring the player there; afterwards the tabs stay free and returning to the team tab restores the battle.
  // Adjusted during render (React's "storing information from previous renders"), so the switch lands in the same pass.
  const battleRoomCode = battle?.roomCode ?? null;
  const [shownBattleRoom, setShownBattleRoom] = useState<string | null>(null);
  if (battleRoomCode !== shownBattleRoom) {
    setShownBattleRoom(battleRoomCode);
    if (battleRoomCode !== null) setActiveTab('team');
  }

  // A finished, rated battle changes the signed-in player's online rating: refresh the account once per match.
  useEffect(() => {
    if (!battle || battle.status !== 'finished' || !battle.result) return;
    const key = `${battle.roomCode}-${battle.seed}`;
    if (refreshedBattleRef.current === key) return;
    refreshedBattleRef.current = key;
    void refreshAccount();
  }, [battle, refreshAccount]);

  useEffect(() => {
    soundEngine.enabled = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    savePrefs({ world: selectedWorld, soundEnabled, selectedTopicIds });
  }, [selectedWorld, soundEnabled, selectedTopicIds]);

  const launchSession = useCallback(
    (world: WorldMode, sessionType: SessionType, customTopicIds?: string[]) => {
      const topicIds = customTopicIds ?? selectedTopicIds;
      const seed = Math.floor(Math.random() * RANDOM_SEED_RANGE) + 1;
      const tasks = generateSessionTasks({ world, sessionType, topicIds, srs, seed });
      setActiveSession({ world, sessionType, topicIds, tasks, seed });
    },
    [selectedTopicIds, srs],
  );

  // `?autostart=1&world=...` jumps straight into a timed session (used for demos and screenshots).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') !== '1') return;
    const requested = params.get('world');
    const world = isWorldMode(requested) ? requested : DEFAULT_WORLD;
    setSelectedWorld(world);
    launchSession(world, 'timed', []);
    // Runs once on mount, deliberately with the initial state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSessionComplete = useCallback(
    (events: TaskAnswerEvent[], totalScore: number) => {
      if (!activeSession) return;

      recordSoloSession({
        ...summarizeAnswerEvents(events),
        totalScore,
        world: activeSession.world,
        sessionType: activeSession.sessionType,
      });
    },
    [activeSession, recordSoloSession],
  );

  const leaveSession = useCallback(() => setActiveSession(null), []);

  const overallMastery = useMemo(() => getOverallMastery(ALL_FORMULAS, srs).percent, [srs]);
  const openSignIn = useCallback(() => setAuthOpen(true), []);

  const renderBody = () => {
    // A live battle is shown on the team tab until it is left; the other tabs render their own content.
    if (battle && activeTab === 'team') {
      return (
        <BattleView
          battle={battle}
          connection={battleSocket.connection}
          syncedAt={battleSocket.syncedAt}
          error={battleSocket.error}
          actions={battleSocket.actions}
        />
      );
    }

    switch (activeTab) {
      case 'worlds':
        return (
          <WorldsHub
            selectedWorld={selectedWorld}
            onSelectWorld={(world) => {
              soundEngine.playClick();
              setSelectedWorld(world);
            }}
            selectedTopicIds={selectedTopicIds}
            onResetToFullCourse={() => setSelectedTopicIds([])}
            onStartSession={(world, type) => launchSession(world, type)}
            onOpenCurriculum={() => setActiveTab('curriculum')}
            onOpenTeamLobby={() => setActiveTab('team')}
            srs={srs}
            overallMastery={overallMastery}
          />
        );
      case 'curriculum':
        return (
          <CurriculumView
            selectedTopicIds={selectedTopicIds}
            onChangeSelectedTopics={setSelectedTopicIds}
            onStartWithTopics={(topicIds, type) => {
              setSelectedTopicIds(topicIds);
              launchSession(selectedWorld, type, topicIds);
            }}
            srs={srs}
            onFlashcardReview={(formulaId, known) => recordFormulaResult(formulaId, known, 3500)}
            selectedWorld={selectedWorld}
          />
        );
      case 'team':
        return (
          <TeamLobbyView
            profile={profile}
            connection={battleSocket.connection}
            queue={battleSocket.queue}
            queueNotice={battleSocket.queueNotice}
            syncedAt={battleSocket.syncedAt}
            error={battleSocket.error}
            actions={battleSocket.actions}
            onSignIn={openSignIn}
          />
        );
      default:
        return (
          <LeaderboardView
            profile={profile}
            onSignIn={openSignIn}
            board={ratingBoard}
            onSelectBoard={setRatingBoard}
          />
        );
    }
  };

  return (
    <div
      data-area={getUiArea(battle && activeTab === 'team' ? undefined : activeSession?.sessionType, activeTab, ratingBoard)}
      className="flex min-h-screen flex-col bg-page text-ink selection:bg-mark selection:text-on-mark"
    >
      <TopNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (tab !== 'team') leaveSession();
          if (tab !== activeTab) setRatingBoard('offline');
          setActiveTab(tab);
        }}
        profile={profile}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((enabled) => !enabled)}
        onOpenProfile={() => setProfileOpen(true)}
        onSignIn={openSignIn}
        isOffline={!isOnline}
      />

      {!activeSession && <PwaInstallBanner />}

      {activeSession && (
        <div hidden={Boolean(battle && activeTab === 'team')}>
          {battle && (
            <div role="status" className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3">
              <span>Матч знайдено. Кімната очікує на вас.</span>
              <button type="button" className="rounded-lg bg-stone-900 px-4 py-2 text-white" onClick={() => setActiveTab('team')}>
                Перейти до матчу
              </button>
            </div>
          )}
          <GameSessionView
            key={`${activeSession.world}-${activeSession.seed}`}
            paused={Boolean(battle && activeTab === 'team')}
            world={activeSession.world}
            sessionType={activeSession.sessionType}
            tasks={activeSession.tasks}
            seed={activeSession.seed}
            onRecordFormulaResult={recordFormulaResult}
            onSessionComplete={handleSessionComplete}
            onExit={leaveSession}
            onPlayAgain={() => launchSession(activeSession.world, activeSession.sessionType, activeSession.topicIds)}
          />
        </div>
      )}
      {activeSession && battle && activeTab === 'team' && (
        <div className="mx-auto max-w-3xl px-4 pt-4">
          <button type="button" className="rounded-lg border border-stone-400 px-4 py-2" onClick={() => setActiveTab('worlds')}>
            Повернутися до тренування
          </button>
        </div>
      )}
      {(!activeSession || (battle && activeTab === 'team')) && renderBody()}

      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} onAuthenticated={signIn} />}

      {profileOpen && (
        <ProfileModal
          profile={profile}
          selectedWorld={selectedWorld}
          srs={srs}
          syncQueue={syncQueue}
          onClose={() => setProfileOpen(false)}
          onUpdateProfile={setProfile}
          onSignIn={() => {
            setProfileOpen(false);
            setAuthOpen(true);
          }}
          onSignOut={signOut}
          onResetProgress={resetSrs}
          onSyncNow={flushOfflineQueue}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FormulariumApp />
    </ErrorBoundary>
  );
}
