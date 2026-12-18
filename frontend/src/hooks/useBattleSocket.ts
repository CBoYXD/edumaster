import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ConnectionState } from '../components/battle/battlePresenter';
import type {
  BattleFormat,
  BattleQueue,
  BattleTeamId,
  BattleView,
  ClientFrame,
  DuelTopic,
  ServerFrame,
} from '../types/battle';
import type { ModeDifficulty, WorldMode } from '../types/curriculum';

const CONNECTION_ERROR = 'Не вдалося підключитися до сервера. Перевірте з’єднання.';
const SESSION_ENDED_MESSAGE = 'Сесію завершено. Увійдіть знову, щоб продовжити.';
const RESUME_KEY = 'formulariumBattleResume';
/**
 * Reconnect backoff. The delay grows to the last entry and stays there: while the page is signed in the socket keeps
 * retrying, so a battle held on the server is picked up again after an outage instead of being left stale.
 */
const RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000];
/** Close code the server uses for a refused session (see api/src/team/ws.py). */
const CLOSE_SESSION_REFUSED = 1008;
/** Close code for a socket superseded by a newer one for the same account. Reconnecting would only supersede it back. */
const CLOSE_REPLACED = 4000;
const REPLACED_MESSAGE = 'Гра відкрита в іншій вкладці. Оновіть сторінку, щоб продовжити тут.';

/** Why a search for an opponent ended without the player cancelling it. */
export type QueueNotice = 'expired' | 'interrupted';

interface ResumeTicket {
  roomCode: string;
  seed: number;
}

// A cancelled battle is over and is not resumed. A finished battle stays resumable until its participant leaves, so a
// reload or an API restart shows the stored result again (the server returns it only to the seats that played).
const TERMINAL_STATUSES = new Set<BattleView['status']>(['cancelled']);

function socketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws/team`;
}

function readResume(): ResumeTicket | null {
  try {
    const raw = window.sessionStorage.getItem(RESUME_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ResumeTicket>;
    if (typeof parsed.roomCode !== 'string' || typeof parsed.seed !== 'number') return null;
    return { roomCode: parsed.roomCode, seed: parsed.seed };
  } catch {
    return null;
  }
}

function writeResume(battle: BattleView | null): void {
  try {
    if (battle && !TERMINAL_STATUSES.has(battle.status)) {
      window.sessionStorage.setItem(
        RESUME_KEY,
        JSON.stringify({ roomCode: battle.roomCode, seed: battle.seed }),
      );
    } else {
      window.sessionStorage.removeItem(RESUME_KEY);
    }
  } catch {
    // Storage can be unavailable (private mode); reconnect then simply starts clean.
  }
}

function parseFrame(raw: unknown): ServerFrame | null {
  if (typeof raw !== 'string') return null;
  try {
    const frame = JSON.parse(raw) as unknown;
    if (!frame || typeof frame !== 'object' || !('type' in frame)) return null;
    return frame as ServerFrame;
  } catch {
    return null;
  }
}

export interface BattleActions {
  queueJoin: (
    format: BattleFormat,
    mode?: WorldMode,
    topic?: DuelTopic,
    difficulty?: ModeDifficulty,
  ) => void;
  queueLeave: () => void;
  createRoom: (
    format: BattleFormat,
    mode?: WorldMode,
    topic?: DuelTopic,
    difficulty?: ModeDifficulty,
  ) => void;
  joinRoom: (roomCode: string) => void;
  switchTeam: (team: BattleTeamId) => void;
  setReady: (ready: boolean) => void;
  leaveRoom: () => void;
  requestHint: (roundId: string) => void;
  submitAnswer: (roundId: string, choiceId: string) => void;
  retrySettlement: () => void;
}

export interface BattleSocket {
  battle: BattleView | null;
  queue: BattleQueue | null;
  queueNotice: QueueNotice | null;
  connection: ConnectionState;
  error: string | null;
  /** Client time (ms) when the latest battle or queue frame arrived; with the server's deadlines it gives countdowns. */
  syncedAt: number;
  actions: BattleActions;
}

/**
 * The battle socket for a signed-in player. The server owns every state change; this hook keeps the latest view,
 * reconnects with a capped backoff, and resumes an open battle after a reconnect. Frames from a superseded socket are
 * ignored, so a stale connection cannot overwrite the current view.
 */
export function useBattleSocket(enabled: boolean): BattleSocket {
  const [battle, setBattle] = useState<BattleView | null>(null);
  const [queue, setQueue] = useState<BattleQueue | null>(null);
  const [queueNotice, setQueueNotice] = useState<QueueNotice | null>(null);
  const [connection, setConnection] = useState<ConnectionState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [syncedAt, setSyncedAt] = useState(0);

  const socketRef = useRef<WebSocket | null>(null);
  const generationRef = useRef(0);
  const attemptRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const wantedRef = useRef(false);
  const helloPendingRef = useRef(false);
  // A leave pressed while no socket was open. It is sent on the next hello, before any state is shown again.
  const pendingLeaveRef = useRef(false);
  const battleRef = useRef<BattleView | null>(null);
  const queueRef = useRef<BattleQueue | null>(null);
  const connectRef = useRef<() => void>(() => undefined);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  /** Sends a frame if the socket is open. Returns false when nothing was sent, so the caller can say so. */
  const send = useCallback((frame: ClientFrame): boolean => {
    const socket = socketRef.current;
    if (socket?.readyState !== WebSocket.OPEN) return false;
    socket.send(JSON.stringify(frame));
    return true;
  }, []);

  const applyBattle = useCallback((next: BattleView | null) => {
    battleRef.current = next;
    setBattle(next);
    writeResume(next);
    setSyncedAt(Date.now());
    setError(null);
  }, []);

  const applyQueue = useCallback((next: BattleQueue | null) => {
    queueRef.current = next;
    setQueue(next);
  }, []);

  /** Clears the held battle and search on this device. Used by Leave, which must work even without a connection. */
  const dropLocal = useCallback(() => {
    battleRef.current = null;
    setBattle(null);
    applyQueue(null);
    setQueueNotice(null);
    writeResume(null);
  }, [applyQueue]);

  const handleFrame = useCallback(
    (frame: ServerFrame) => {
      if (frame.type === 'welcome') return;
      if (frame.type === 'error') {
        setError(frame.message);
        return;
      }

      // The first state frame after a hello tells us whether the server still holds this player's battle.
      const firstAfterHello = helloPendingRef.current;
      helloPendingRef.current = false;

      if (firstAfterHello && pendingLeaveRef.current) {
        pendingLeaveRef.current = false;
        send({ type: 'leave_room' });
        return;
      }

      if (frame.type === 'queue') {
        applyQueue(frame.queue);
        if (frame.queue !== null) setQueueNotice(null);
        else if (frame.reason === 'expired') setQueueNotice('expired');
        setSyncedAt(Date.now());
        setError(null);
        return;
      }

      if (frame.battle === null && firstAfterHello) {
        const ticket = readResume();
        if (ticket) {
          send({ type: 'resume', roomCode: ticket.roomCode, seed: ticket.seed });
          return;
        }
      }
      if (frame.battle !== null) {
        applyQueue(null);
        setQueueNotice(null);
      }
      applyBattle(frame.battle);
    },
    [applyBattle, applyQueue, send],
  );

  const connect = useCallback(() => {
    clearTimer();
    generationRef.current += 1;
    const generation = generationRef.current;
    const current = () => generation === generationRef.current;
    setConnection(attemptRef.current > 0 ? 'reconnecting' : 'connecting');

    const socket = new WebSocket(socketUrl());
    socketRef.current = socket;

    socket.onopen = () => {
      if (!current()) return;
      attemptRef.current = 0;
      helloPendingRef.current = true;
      setConnection('open');
      setError(null);
      socket.send(JSON.stringify({ type: 'hello' } satisfies ClientFrame));
    };

    socket.onmessage = (event: MessageEvent) => {
      if (!current()) return;
      const frame = parseFrame(event.data);
      if (frame) handleFrame(frame);
    };

    socket.onerror = () => {
      if (current()) setError(CONNECTION_ERROR);
    };

    socket.onclose = (event: CloseEvent) => {
      if (!current()) return;
      socketRef.current = null;
      if (!wantedRef.current) {
        setConnection('closed');
        return;
      }
      if (queueRef.current !== null) {
        // The server drops a search when its socket closes, so the search is over; say so instead of going quiet.
        applyQueue(null);
        setQueueNotice('interrupted');
      }
      if (event.code === CLOSE_SESSION_REFUSED) {
        // The session is gone: reconnecting would only be refused again.
        wantedRef.current = false;
        setConnection('closed');
        setError(SESSION_ENDED_MESSAGE);
        return;
      }
      if (event.code === CLOSE_REPLACED) {
        // Another tab took over this account. Reconnecting would take it back and the two tabs would loop.
        wantedRef.current = false;
        setConnection('closed');
        setError(REPLACED_MESSAGE);
        return;
      }
      const delay =
        RECONNECT_DELAYS_MS[Math.min(attemptRef.current, RECONNECT_DELAYS_MS.length - 1)] ?? 1000;
      attemptRef.current += 1;
      setConnection('reconnecting');
      timerRef.current = window.setTimeout(() => connectRef.current(), delay);
    };
  }, [applyQueue, clearTimer, handleFrame]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  useEffect(() => {
    if (!enabled) {
      wantedRef.current = false;
      pendingLeaveRef.current = false;
      clearTimer();
      generationRef.current += 1;
      socketRef.current?.close();
      socketRef.current = null;
      battleRef.current = null;
      setBattle(null);
      applyQueue(null);
      setQueueNotice(null);
      setConnection('idle');
      setError(null);
      writeResume(null);
      return;
    }
    wantedRef.current = true;
    attemptRef.current = 0;
    connect();
    return () => {
      wantedRef.current = false;
      clearTimer();
      generationRef.current += 1;
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [enabled, connect, clearTimer, applyQueue]);

  const actions = useMemo<BattleActions>(() => {
    /** A command that needs the server. Without an open socket it is refused visibly, never dropped silently. */
    const command = (frame: ClientFrame) => {
      if (!send(frame)) setError(CONNECTION_ERROR);
    };
    return {
      queueJoin: (format, mode, topic, difficulty) => {
        setQueueNotice(null);
        command({
          type: 'queue_join',
          format,
          ...(mode ? { mode } : {}),
          ...(topic ? { topic } : {}),
          ...(difficulty ? { difficulty } : {}),
        });
      },
      queueLeave: () => {
        // Local first: the search is cancelled on this device at once, and the server hears about it when it can.
        applyQueue(null);
        setQueueNotice(null);
        if (!send({ type: 'queue_leave' })) pendingLeaveRef.current = true;
      },
      createRoom: (format, mode, topic, difficulty) =>
        command({
          type: 'create_room',
          format,
          ...(mode ? { mode } : {}),
          ...(topic ? { topic } : {}),
          ...(difficulty ? { difficulty } : {}),
        }),
      joinRoom: (roomCode) => command({ type: 'join_room', roomCode }),
      switchTeam: (team) => command({ type: 'switch_team', team }),
      setReady: (ready) => command({ type: 'set_ready', ready }),
      leaveRoom: () => {
        dropLocal();
        if (!send({ type: 'leave_room' })) pendingLeaveRef.current = true;
      },
      requestHint: (roundId) => command({ type: 'use_hint', roundId }),
      submitAnswer: (roundId, choiceId) => command({ type: 'submit_answer', roundId, choiceId }),
      retrySettlement: () => command({ type: 'retry_settlement' }),
    };
  }, [applyQueue, dropLocal, send]);

  return { battle, queue, queueNotice, connection, error, syncedAt, actions };
}
