import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ConnectionState } from '../components/battle/battlePresenter';
import type {
  BattleFormat,
  BattleQueue,
  BattleTeamId,
  BattleView,
  ClientFrame,
  ServerFrame,
} from '../types/battle';

const CONNECTION_ERROR = 'Не вдалося підключитися до сервера. Перевірте з’єднання.';
const RESUME_KEY = 'formulariumBattleResume';
/** Bounded reconnect: four attempts, then the socket stays closed until the player retries. */
const RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000];
/** Close code the server uses for a refused session (see api/src/team/ws.py). */
const CLOSE_SESSION_REFUSED = 1008;
/** Close code for a socket superseded by a newer one for the same account. Reconnecting would only supersede it back. */
const CLOSE_REPLACED = 4000;
const REPLACED_MESSAGE = 'Гра відкрита в іншій вкладці. Оновіть сторінку, щоб продовжити тут.';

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
  queueJoin: (format: BattleFormat) => void;
  queueLeave: () => void;
  createRoom: (format: BattleFormat) => void;
  joinRoom: (roomCode: string) => void;
  switchTeam: (team: BattleTeamId) => void;
  setReady: (ready: boolean) => void;
  leaveRoom: () => void;
  submitAnswer: (roundId: string, choiceId: string) => void;
  retrySettlement: () => void;
}

export interface BattleSocket {
  battle: BattleView | null;
  queue: BattleQueue | null;
  connection: ConnectionState;
  error: string | null;
  /** Client time (ms) when the latest battle or queue frame arrived; with the server's deadlines it gives countdowns. */
  syncedAt: number;
  actions: BattleActions;
}

/**
 * The battle socket for a signed-in player. The server owns every state change; this hook keeps the latest view,
 * reconnects with a bounded backoff, and resumes an open battle after a reconnect. Frames from a superseded
 * socket are ignored, so a stale connection cannot overwrite the current view.
 */
export function useBattleSocket(enabled: boolean): BattleSocket {
  const [battle, setBattle] = useState<BattleView | null>(null);
  const [queue, setQueue] = useState<BattleQueue | null>(null);
  const [connection, setConnection] = useState<ConnectionState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [syncedAt, setSyncedAt] = useState(0);

  const socketRef = useRef<WebSocket | null>(null);
  const generationRef = useRef(0);
  const attemptRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const wantedRef = useRef(false);
  const helloPendingRef = useRef(false);
  const battleRef = useRef<BattleView | null>(null);
  const connectRef = useRef<() => void>(() => undefined);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const send = useCallback((frame: ClientFrame) => {
    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(frame));
  }, []);

  const applyBattle = useCallback((next: BattleView | null) => {
    battleRef.current = next;
    setBattle(next);
    writeResume(next);
    setSyncedAt(Date.now());
    setError(null);
  }, []);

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

      if (frame.type === 'queue') {
        setQueue(frame.queue);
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
      if (frame.battle !== null) setQueue(null);
      applyBattle(frame.battle);
    },
    [applyBattle, send],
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
      if (event.code === CLOSE_SESSION_REFUSED) {
        // The session is gone: reconnecting would only be refused again.
        wantedRef.current = false;
        setConnection('closed');
        return;
      }
      if (event.code === CLOSE_REPLACED) {
        // Another tab took over this account. Reconnecting would take it back and the two tabs would loop.
        wantedRef.current = false;
        setConnection('closed');
        setError(REPLACED_MESSAGE);
        return;
      }
      if (attemptRef.current >= RECONNECT_DELAYS_MS.length) {
        setConnection('closed');
        setError(CONNECTION_ERROR);
        return;
      }
      const delay = RECONNECT_DELAYS_MS[attemptRef.current] ?? RECONNECT_DELAYS_MS.at(-1) ?? 1000;
      attemptRef.current += 1;
      setConnection('reconnecting');
      timerRef.current = window.setTimeout(() => connectRef.current(), delay);
    };
  }, [clearTimer, handleFrame]);

  useEffect(() => {
    connectRef.current = connect;
  }, [connect]);

  useEffect(() => {
    if (!enabled) {
      wantedRef.current = false;
      clearTimer();
      generationRef.current += 1;
      socketRef.current?.close();
      socketRef.current = null;
      battleRef.current = null;
      setBattle(null);
      setQueue(null);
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
  }, [enabled, connect, clearTimer]);

  const actions = useMemo<BattleActions>(
    () => ({
      queueJoin: (format) => send({ type: 'queue_join', format }),
      queueLeave: () => send({ type: 'queue_leave' }),
      createRoom: (format) => send({ type: 'create_room', format }),
      joinRoom: (roomCode) => send({ type: 'join_room', roomCode }),
      switchTeam: (team) => send({ type: 'switch_team', team }),
      setReady: (ready) => send({ type: 'set_ready', ready }),
      leaveRoom: () => send({ type: 'leave_room' }),
      submitAnswer: (roundId, choiceId) => send({ type: 'submit_answer', roundId, choiceId }),
      retrySettlement: () => send({ type: 'retry_settlement' }),
    }),
    [send],
  );

  return { battle, queue, connection, error, syncedAt, actions };
}
