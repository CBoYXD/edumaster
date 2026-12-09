import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlayerProfile, TeamId, TeamRoomState, WorldMode } from '../types/curriculum';
import { useLatest } from './useLatest';

const CONNECTION_ERROR = 'Не вдалося підключитися до сервера командної гри. Перевірте з’єднання.';
const ROOM_ERROR = 'Помилка командної кімнати.';

interface CreateRoomParams {
  world: WorldMode;
  topicIds: string[];
  teamCount: number;
  questionCount: number;
}

type ClientMessage =
  | { type: 'hello'; playerId: string; uid: string | null; callsign: string }
  | ({ type: 'create_team_room' } & CreateRoomParams)
  | { type: 'join_team_room'; roomCode: string }
  | { type: 'switch_team'; teamId: TeamId }
  | { type: 'start_team_match' }
  | { type: 'team_answer'; correct: boolean; points: number }
  | { type: 'team_mode_action'; bonusPoints: number; progressDelta: number; summaryText: string }
  | { type: 'player_finished' }
  | { type: 'end_team_match' }
  | { type: 'leave_team_room' };

type ServerMessage =
  | { type: 'error'; message?: string }
  | { type: 'room_state'; room: TeamRoomState }
  | { type: 'welcome' };

interface Options {
  profile: PlayerProfile;
  /** Called every time the server reports the match is running. */
  onMatchPlaying: (room: TeamRoomState) => void;
  /** Called once per match with its final state (the server has already stored the ranking). */
  onMatchFinished: (room: TeamRoomState) => void;
}

function socketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws/team`;
}

function parseServerMessage(raw: unknown): ServerMessage | null {
  try {
    const msg = JSON.parse(String(raw)) as ServerMessage;
    return msg && typeof msg === 'object' ? msg : null;
  } catch {
    return null;
  }
}

/** WebSocket connection to the team-game server plus ranked-match persistence. */
export function useTeamRoom({ profile, onMatchPlaying, onMatchFinished }: Options) {
  const [room, setRoom] = useState<TeamRoomState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const recordedMatchesRef = useRef(new Set<string>());
  const latest = useLatest({ profile, onMatchPlaying, onMatchFinished });

  const send = useCallback((message: ClientMessage) => {
    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  }, []);

  const handleFinished = useCallback(
    (finished: TeamRoomState) => {
      // The server records ranked results itself; the client only needs to know once per match.
      const matchKey = `${finished.roomCode}-${finished.seed}`;
      if (recordedMatchesRef.current.has(matchKey)) return;
      recordedMatchesRef.current.add(matchKey);
      latest.current.onMatchFinished(finished);
    },
    [latest],
  );

  const handleMessage = useCallback(
    (event: MessageEvent) => {
      const msg = parseServerMessage(event.data);
      if (!msg) return;

      if (msg.type === 'error') {
        setError(msg.message || ROOM_ERROR);
      } else if (msg.type === 'room_state') {
        setRoom(msg.room);
        setError(null);
        if (msg.room.status === 'playing') latest.current.onMatchPlaying(msg.room);
        else if (msg.room.status === 'finished') handleFinished(msg.room);
      }
    },
    [latest, handleFinished],
  );

  const sayHello = useCallback(() => {
    const { id, uid, callsign } = latest.current.profile;
    send({ type: 'hello', playerId: id, uid: uid ?? null, callsign });
  }, [latest, send]);

  const connect = useCallback((): Promise<void> => {
    const existing = socketRef.current;
    if (existing?.readyState === WebSocket.OPEN) {
      sayHello();
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      const socket = new WebSocket(socketUrl());
      socketRef.current = socket;
      socket.onopen = () => {
        sayHello();
        resolve();
      };
      socket.onerror = () => {
        setError(CONNECTION_ERROR);
        reject(new Error('Team socket error'));
      };
      socket.onmessage = handleMessage;
      socket.onclose = () => {
        if (socketRef.current === socket) socketRef.current = null;
      };
    });
  }, [handleMessage, sayHello]);

  useEffect(() => () => socketRef.current?.close(), []);

  const connectAndSend = useCallback(
    async (message: ClientMessage) => {
      setError(null);
      try {
        await connect();
        send(message);
      } catch {
        // The error message is already set by the socket's onerror handler.
      }
    },
    [connect, send],
  );

  return {
    room,
    error,
    createRoom: (params: CreateRoomParams) =>
      connectAndSend({ type: 'create_team_room', ...params }),
    joinRoom: (roomCode: string) => connectAndSend({ type: 'join_team_room', roomCode }),
    switchTeam: (teamId: TeamId) => send({ type: 'switch_team', teamId }),
    startMatch: () => send({ type: 'start_team_match' }),
    endMatch: () => send({ type: 'end_team_match' }),
    reportAnswer: (correct: boolean, points: number) =>
      send({ type: 'team_answer', correct, points }),
    reportModeAction: (bonusPoints: number, progressDelta: number, summaryText: string) =>
      send({ type: 'team_mode_action', bonusPoints, progressDelta, summaryText }),
    reportFinished: () => send({ type: 'player_finished' }),
    leaveRoom: () => {
      send({ type: 'leave_team_room' });
      setRoom(null);
    },
  };
}
