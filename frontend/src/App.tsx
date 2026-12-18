import './arena.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { CurriculumView } from './components/CurriculumView';
import { DuelsHub } from './components/DuelsHub';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameSessionView } from './components/GameSessionView';
import { LeaderboardView } from './components/LeaderboardView';
import { ModeTutorialView } from './components/ModeTutorialView';
import { ProfileModal } from './components/ProfileModal';
import { PwaInstallBanner } from './components/PwaInstallBanner';
import { BattleView } from './components/battle/BattleView';
import { TopNav, type ActiveTab } from './components/TopNav';
import { getUiArea } from './components/uiArea';
import { generateSessionTasks } from './engine/taskGenerator';
import { useBattleSocket } from './hooks/useBattleSocket';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePlayerProfile } from './hooks/usePlayerProfile';
import { useSrsProgress } from './hooks/useSrsProgress';
import { soundEngine } from './services/sound';
import { loadPrefs, savePrefs } from './services/storage';
import { isWorldMode, type GameTask, type SessionType, type WorldMode } from './types/curriculum';

interface ActiveSession {
  world: WorldMode;
  sessionType: SessionType;
  topicIds: string[];
  tasks: GameTask[];
  playMode: boolean;
  seed: number;
}

const DEFAULT_WORLD: WorldMode = 'sapper';
const RANDOM_SEED_RANGE = 1_000_000_000;
const THEME_KEY = 'formulariumTheme';
const LEGACY_PAPER_KEY = 'formulariumBookPaper';

function loadTheme(): 'dark' | 'light' {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    return window.localStorage.getItem(LEGACY_PAPER_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function MogformulasApp() {
  const initialPrefs = useMemo(() => loadPrefs(), []);
  const [activeTab, setActiveTab] = useState<ActiveTab>('curriculum');
  const [theme, setTheme] = useState<'dark' | 'light'>(loadTheme);
  const [selectedWorld, setSelectedWorld] = useState<WorldMode>(initialPrefs.world);
  const [selectedTopicIds, setSelectedTopicIds] = useState<string[]>(initialPrefs.selectedTopicIds);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(initialPrefs.soundEnabled);
  const [profileOpen, setProfileOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [tutorialWorld, setTutorialWorld] = useState<WorldMode | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore private-storage quota errors.
    }
  }, [theme]);

  const { srs, recordResult: recordFormulaResult, reset: resetSrs } = useSrsProgress();
  const { profile, setProfile, flushOfflineQueue, refreshAccount, signIn, signOut } =
    usePlayerProfile({ srs, preferredWorld: selectedWorld });

  const flushQueueQuietly = useCallback(() => void flushOfflineQueue(), [flushOfflineQueue]);
  const isOnline = useOnlineStatus(flushQueueQuietly);

  // Online duels: the server owns every state change. Signed-out visitors get no socket at all.
  const battleSocket = useBattleSocket(profile.isAuthenticated);
  const { battle } = battleSocket;
  const refreshedBattleRef = useRef<string | null>(null);

  // A live duel is shown on the duels tab. When a new match appears, bring the player there.
  const battleRoomCode = battle?.roomCode ?? null;
  const [shownBattleRoom, setShownBattleRoom] = useState<string | null>(null);
  if (battleRoomCode !== shownBattleRoom) {
    setShownBattleRoom(battleRoomCode);
    if (battleRoomCode !== null) setActiveTab('duels');
  }

  // Refresh account rating once per finished duel.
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
    (world: WorldMode, sessionType: SessionType, customTopicIds?: string[], playMode = false) => {
      const topicIds = customTopicIds ?? selectedTopicIds;
      const seed = Math.floor(Math.random() * RANDOM_SEED_RANGE) + 1;
      const tasks = generateSessionTasks({ world, sessionType, topicIds, srs, seed });
      setActiveSession({
        world,
        sessionType,
        topicIds,
        tasks: playMode ? tasks.slice(0, 8) : tasks,
        seed,
        playMode,
      });
    },
    [selectedTopicIds, srs],
  );

  // `?autostart=1&world=...` opens the interactive tutorial for that mode.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') !== '1') return;
    const requested = params.get('world');
    const world = isWorldMode(requested) ? requested : DEFAULT_WORLD;
    setSelectedWorld(world);
    setTutorialWorld(world);
    // Runs once on mount, deliberately with the initial state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab, tutorialWorld, activeSession, battleRoomCode]);

  const noopComplete = useCallback(() => {}, []);
  const leaveSession = useCallback(() => setActiveSession(null), []);
  const openDuels = useCallback(() => {
    setActiveSession(null);
    setActiveTab('duels');
  }, []);
  const openSignIn = useCallback(() => setAuthOpen(true), []);

  const renderBody = () => {
    if (battle && activeTab === 'duels') {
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

    if (tutorialWorld) {
      return (
        <ModeTutorialView
          initialWorld={tutorialWorld}
          onPlay={(world) => {
            setSelectedWorld(world);
            setActiveTab('curriculum');
            setTutorialWorld(null);
            launchSession(world, 'training', selectedTopicIds, true);
          }}
          onClose={() => setTutorialWorld(null)}
          onGoToDuel={(world) => {
            setSelectedWorld(world);
            setTutorialWorld(null);
            setActiveTab('duels');
          }}
        />
      );
    }

    switch (activeTab) {
      case 'curriculum':
        return (
          <CurriculumView
            selectedTopicIds={selectedTopicIds}
            onChangeSelectedTopics={setSelectedTopicIds}
            onStartWithTopics={(topicIds, type) => {
              setSelectedTopicIds(topicIds);
              launchSession(selectedWorld, type, topicIds);
            }}
            onOpenDuels={() => setActiveTab('duels')}
            onOpenTutorial={(w) => setTutorialWorld(w ?? selectedWorld)}
            srs={srs}
            onFlashcardReview={(formulaId, known) => recordFormulaResult(formulaId, known, 3500)}
            selectedWorld={selectedWorld}
          />
        );
      case 'duels':
        return (
          <DuelsHub
            selectedWorld={selectedWorld}
            onSelectWorld={(world) => {
              soundEngine.playClick();
              setSelectedWorld(world);
            }}
            onOpenTutorial={(world) => setTutorialWorld(world)}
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
        return <LeaderboardView profile={profile} onSignIn={openSignIn} />;
    }
  };

  return (
    <div
      data-theme={theme}
      data-area={getUiArea(
        battle && activeTab === 'duels' ? undefined : activeSession?.sessionType,
        activeTab,
      )}
      className="flex min-h-screen flex-col bg-page text-ink selection:bg-mark selection:text-on-mark"
    >
      <TopNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (tab !== 'duels' || !battle) leaveSession();
          window.scrollTo(0, 0);
          setTutorialWorld(null);
          setActiveTab(tab);
        }}
        profile={profile}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((enabled) => !enabled)}
        onOpenProfile={() => setProfileOpen(true)}
        onSignIn={openSignIn}
        isOffline={!isOnline}
      />

      {!activeSession && <PwaInstallBanner />}

      {activeSession && (
        <div hidden={Boolean(battle && activeTab === 'duels')}>
          {battle && (
            <div
              role="status"
              className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <span>Матч знайдено. Кімната очікує на вас.</span>
              <button
                type="button"
                className="ui-btn ui-btn-gold"
                onClick={() => setActiveTab('duels')}
              >
                Перейти до дуелі
              </button>
            </div>
          )}
          <GameSessionView
            key={`study-${activeSession.world}-${activeSession.seed}`}
            paused={Boolean(battle && activeTab === 'duels')}
            world={activeSession.world}
            sessionType={activeSession.sessionType}
            tasks={activeSession.tasks}
            modeSeed={activeSession.playMode ? activeSession.seed : undefined}
            onRecordFormulaResult={recordFormulaResult}
            onSessionComplete={noopComplete}
            onExit={leaveSession}
            onOpenDuels={openDuels}
            onPlayAgain={() =>
              launchSession(
                activeSession.world,
                activeSession.sessionType,
                activeSession.topicIds,
                activeSession.playMode,
              )
            }
          />
        </div>
      )}
      {activeSession && battle && activeTab === 'duels' && (
        <div className="mx-auto max-w-3xl px-4 pt-4">
          <button
            type="button"
            className="ui-btn ui-btn-secondary"
            onClick={() => setActiveTab('curriculum')}
          >
            Повернутися до навчання
          </button>
        </div>
      )}
      {(!activeSession || (battle && activeTab === 'duels')) && renderBody()}

      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} onAuthenticated={signIn} />}

      {profileOpen && (
        <ProfileModal
          profile={profile}
          selectedWorld={selectedWorld}
          srs={srs}
          onClose={() => setProfileOpen(false)}
          onUpdateProfile={setProfile}
          onSignIn={() => {
            setProfileOpen(false);
            setAuthOpen(true);
          }}
          onSignOut={signOut}
          onResetProgress={resetSrs}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MogformulasApp />
    </ErrorBoundary>
  );
}
