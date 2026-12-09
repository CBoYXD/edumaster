import { useCallback, useEffect, useState } from 'react';
import { ALL_FORMULAS } from '../data/formulas';
import { calculateOnlineRatingDelta, type SessionStats } from '../engine/scoring';
import { fetchAccount, logoutAccount, recordOfflineSession, updateAccount } from '../services/api';
import {
  createDefaultProfile,
  hydrateFromIndexedDb,
  loadProfileSync,
  loadSyncQueue,
  saveProfile,
  saveSyncQueue,
} from '../services/storage';
import type {
  OfflineStats,
  OfflineSyncItem,
  PlayerAccount,
  PlayerProfile,
  SessionType,
  SrsMap,
  WorldMode,
} from '../types/curriculum';
import { useLatest } from './useLatest';

const MASTERED_THRESHOLD = 80;
const MIN_ONLINE_RATING = 100;

function offlineStatsPatch(stats: OfflineStats): Partial<PlayerProfile> {
  return {
    offlineTotalScore: stats.totalScore,
    offlineBestScore: stats.bestScore,
    offlineGamesPlayed: stats.gamesPlayed,
    offlineTotalCorrect: stats.totalCorrect,
    offlineTotalAnswered: stats.totalAnswered,
    offlineBestStreak: stats.bestStreak,
  };
}

function accountPatch(account: PlayerAccount): Partial<PlayerProfile> {
  return {
    id: account.uid,
    uid: account.uid,
    username: account.username,
    callsign: account.callsign,
    isAuthenticated: true,
    ...offlineStatsPatch(account.offline),
    onlineRatingPoints: account.online.ratingPoints,
    onlineTotalScore: account.online.totalOnlineScore,
    onlineWins: account.online.wins,
    onlineMatchesPlayed: account.online.matchesPlayed,
  };
}

export interface SoloSessionResult extends SessionStats {
  totalScore: number;
  world: WorldMode;
  sessionType: SessionType;
}

interface Options {
  srs: SrsMap;
  preferredWorld: WorldMode;
}

/**
 * Owns the player profile (guest or signed-in account), the offline sync queue
 * and everything that moves results between local storage and the API.
 */
export function usePlayerProfile({ srs, preferredWorld }: Options) {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfileSync());
  const [syncQueue, setSyncQueue] = useState<OfflineSyncItem[]>(() => loadSyncQueue());

  const latest = useLatest({ srs, preferredWorld, profile });

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  useEffect(() => {
    saveSyncQueue(syncQueue);
  }, [syncQueue]);

  useEffect(() => {
    void hydrateFromIndexedDb().then(({ syncQueue: stored }) => {
      if (!stored) return;
      setSyncQueue((current) => (stored.length > current.length ? stored : current));
    });
  }, []);

  const patchProfile = useCallback((patch: Partial<PlayerProfile>) => {
    setProfile((prev) => ({ ...prev, ...patch }));
  }, []);

  const applyAccount = useCallback((account: PlayerAccount) => {
    setProfile((prev) => ({ ...prev, ...accountPatch(account) }));
  }, []);

  // Restore the session cookie's account on load; fall back to a guest profile.
  useEffect(() => {
    fetchAccount()
      .then((account) => {
        if (account) {
          applyAccount(account);
        } else {
          setProfile((prev) => (prev.isAuthenticated ? createDefaultProfile() : prev));
        }
      })
      .catch(() => {
        // API unreachable: keep the locally stored profile.
      });
  }, [applyAccount]);

  /** Pulls fresh ratings from the server (e.g. after a ranked match). */
  const refreshAccount = useCallback(async () => {
    try {
      const account = await fetchAccount();
      if (account) applyAccount(account);
    } catch {
      // Offline: the next load will catch up.
    }
  }, [applyAccount]);

  /** Called after a successful login/registration. */
  const signIn = useCallback(
    (account: PlayerAccount) => {
      applyAccount(account);
      const { srs: currentSrs, preferredWorld: world } = latest.current;
      void updateAccount({
        preferredWorld: world,
        studiedCount: Object.keys(currentSrs).length,
        masteredCount: ALL_FORMULAS.filter(
          (f) => (currentSrs[f.id]?.mastery ?? 0) >= MASTERED_THRESHOLD,
        ).length,
      }).catch(() => {});
    },
    [applyAccount, latest],
  );

  const signOut = useCallback(async () => {
    try {
      await logoutAccount();
    } catch {
      // Even if the request fails, drop the local signed-in state.
    }
    setProfile(createDefaultProfile());
  }, []);

  const flushOfflineQueue = useCallback(async () => {
    const { profile: current } = latest.current;
    if (!current.isAuthenticated || !navigator.onLine) return;

    const pending = loadSyncQueue().filter((item) => !item.synced);
    if (!pending.length) return;

    let lastStats: OfflineStats | null = null;
    for (const item of pending) {
      try {
        lastStats = await recordOfflineSession({
          sessionScore: item.score,
          correctCount: item.correctCount,
          answeredCount: item.totalCount,
          bestStreak: item.bestStreak,
        });
      } catch {
        return;
      }
    }

    setSyncQueue((queue) => queue.map((item) => ({ ...item, synced: true })));
    if (lastStats) patchProfile(offlineStatsPatch(lastStats));
  }, [latest, patchProfile]);

  // Push queued sessions as soon as the player is signed in.
  const isAuthenticated = profile.isAuthenticated;
  useEffect(() => {
    if (isAuthenticated) void flushOfflineQueue();
  }, [isAuthenticated, flushOfflineQueue]);

  const recordSoloSession = useCallback(
    (result: SoloSessionResult) => {
      const { totalScore, correctCount, answeredCount, bestStreak, world, sessionType } = result;

      setProfile((prev) => ({
        ...prev,
        offlineTotalScore: prev.offlineTotalScore + totalScore,
        offlineBestScore: Math.max(prev.offlineBestScore, totalScore),
        offlineGamesPlayed: prev.offlineGamesPlayed + 1,
        offlineTotalCorrect: prev.offlineTotalCorrect + correctCount,
        offlineTotalAnswered: prev.offlineTotalAnswered + answeredCount,
        offlineBestStreak: Math.max(prev.offlineBestStreak, bestStreak),
      }));

      const enqueue = () => {
        const item: OfflineSyncItem = {
          id: `sync-${Date.now()}`,
          timestamp: Date.now(),
          score: totalScore,
          correctCount,
          totalCount: answeredCount,
          bestStreak,
          world,
          sessionType,
          synced: false,
        };
        setSyncQueue((queue) => [...queue, item]);
      };

      if (latest.current.profile.isAuthenticated && navigator.onLine) {
        recordOfflineSession({
          sessionScore: totalScore,
          correctCount,
          answeredCount,
          bestStreak,
        })
          .then((stats) => patchProfile(offlineStatsPatch(stats)))
          .catch(enqueue);
      } else if (totalScore > 0) {
        enqueue();
      }
    },
    [latest, patchProfile],
  );

  /** Local-only rating preview for a guest who finished a ranked team match. */
  const recordGuestTeamResult = useCallback((totalScore: number, won: boolean, isDraw: boolean) => {
    const delta = calculateOnlineRatingDelta(won, isDraw);
    setProfile((prev) => ({
      ...prev,
      onlineRatingPoints: Math.max(MIN_ONLINE_RATING, prev.onlineRatingPoints + delta),
      onlineTotalScore: prev.onlineTotalScore + totalScore,
      onlineWins: prev.onlineWins + (won ? 1 : 0),
      onlineMatchesPlayed: prev.onlineMatchesPlayed + 1,
    }));
  }, []);

  return {
    profile,
    setProfile,
    syncQueue,
    flushOfflineQueue,
    refreshAccount,
    signIn,
    signOut,
    recordSoloSession,
    recordGuestTeamResult,
  };
}
