import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { CurriculumView } from './components/CurriculumView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameSessionView } from './components/GameSessionView';
import { LeaderboardView } from './components/LeaderboardView';
import { ProfileModal } from './components/ProfileModal';
import { PwaInstallBanner } from './components/PwaInstallBanner';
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
import { useTeamRoom } from './hooks/useTeamRoom';
import { soundEngine } from './services/sound';
import { loadPrefs, savePrefs } from './services/storage';
import {
  isWorldMode,
  type GameTask,
  type SessionType,
  type TaskAnswerEvent,
  type TeamRoomState,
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
    recordGuestTeamResult,
  } = usePlayerProfile({ srs, preferredWorld: selectedWorld });

  const flushQueueQuietly = useCallback(() => void flushOfflineQueue(), [flushOfflineQueue]);
  const isOnline = useOnlineStatus(flushQueueQuietly);

  const startTeamSession = useCallback((room: TeamRoomState) => {
    setActiveSession((current) => {
      if (current?.sessionType === 'team' && current.seed === room.seed) return current;
      return {
        world: room.world,
        sessionType: 'team',
        topicIds: room.topicIds,
        seed: room.seed,
        tasks: generateSessionTasks({
          world: room.world,
          sessionType: 'team',
          topicIds: room.topicIds,
          srs: {},
          seed: room.seed,
          count: room.questionCount,
        }),
      };
    });
  }, []);

  const finishTeamMatch = useCallback(
    (room: TeamRoomState) => {
      if (room.rankedEligible && profile.isAuthenticated) void refreshAccount();
    },
    [profile.isAuthenticated, refreshAccount],
  );

  const team = useTeamRoom({
    profile,
    onMatchPlaying: startTeamSession,
    onMatchFinished: finishTeamMatch,
  });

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

      if (activeSession.sessionType === 'team') {
        // Signed-in players are ranked by the server; guests only get a local preview.
        const room = team.room;
        if (room?.rankedEligible && !profile.isAuthenticated) {
          const me = room.players.find((p) => p.id === profile.id);
          const isDraw = room.winnerTeamId === null;
          const won = Boolean(!isDraw && me && room.winnerTeamId === me.teamId);
          recordGuestTeamResult(totalScore, won, isDraw);
        }
        return;
      }

      recordSoloSession({
        ...summarizeAnswerEvents(events),
        totalScore,
        world: activeSession.world,
        sessionType: activeSession.sessionType,
      });
    },
    [
      activeSession,
      profile.id,
      profile.isAuthenticated,
      recordGuestTeamResult,
      recordSoloSession,
      team.room,
    ],
  );

  const leaveSession = useCallback(() => {
    if (activeSession?.sessionType === 'team') team.leaveRoom();
    setActiveSession(null);
  }, [activeSession, team]);

  const overallMastery = useMemo(() => getOverallMastery(ALL_FORMULAS, srs).percent, [srs]);
  const openSignIn = useCallback(() => setAuthOpen(true), []);

  const renderBody = () => {
    if (activeSession) {
      return (
        <GameSessionView
          key={`${activeSession.world}-${activeSession.seed}`}
          world={activeSession.world}
          sessionType={activeSession.sessionType}
          tasks={activeSession.tasks}
          seed={activeSession.seed}
          playerId={profile.id}
          teamRoom={activeSession.sessionType === 'team' ? team.room : null}
          onRecordFormulaResult={recordFormulaResult}
          onTeamAnswer={team.reportAnswer}
          onTeamModeAction={team.reportModeAction}
          onTeamPlayerFinished={team.reportFinished}
          onHostEndTeamMatch={team.endMatch}
          onSessionComplete={handleSessionComplete}
          onExit={leaveSession}
          onPlayAgain={() =>
            launchSession(activeSession.world, activeSession.sessionType, activeSession.topicIds)
          }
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
            selectedWorld={selectedWorld}
            onSelectWorld={setSelectedWorld}
            waitingRoom={team.room?.status === 'waiting' ? team.room : null}
            teamError={team.error}
            onSignIn={openSignIn}
            onCreateTeamRoom={team.createRoom}
            onJoinTeamRoom={team.joinRoom}
            onSwitchTeam={team.switchTeam}
            onStartTeamMatch={team.startMatch}
            onLeaveTeamRoom={team.leaveRoom}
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
      data-area={getUiArea(activeSession?.sessionType, activeTab, ratingBoard)}
      className="flex min-h-screen flex-col bg-page text-ink selection:bg-mark selection:text-on-mark"
    >
      <TopNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          leaveSession();
          // The ratings screen opens on the offline board every time it is entered.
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

      {renderBody()}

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
