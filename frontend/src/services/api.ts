import type {
  OfflineLeaderboardEntry,
  OnlineLeaderboardEntry,
  OpenRoomSummary,
  PlayerAccount,
  OfflineStats,
  WorldMode,
} from '../types/curriculum';

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const GENERIC_ERROR = 'Щось пішло не так. Спробуйте ще раз.';

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined) headers.set('Content-Type', 'application/json');

  const response = await fetch(`/api${path}`, { ...init, headers, credentials: 'same-origin' });
  if (!response.ok) {
    let message = GENERIC_ERROR;
    try {
      const body = (await response.json()) as { error?: unknown };
      const text = body.error;
      if (typeof text === 'string' && text) message = text;
    } catch {
      // Non-JSON error body: keep the generic message.
    }
    throw new ApiRequestError(message, response.status);
  }
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) });

// --- Account ---------------------------------------------------------------

export interface Credentials {
  username: string;
  password: string;
}

export const registerAccount = (data: Credentials & { callsign: string }) =>
  post<PlayerAccount>('/auth/register', data);

export const loginAccount = (data: Credentials) => post<PlayerAccount>('/auth/login', data);

export const logoutAccount = () => post<void>('/auth/logout');

/** The signed-in account, or null for guests / expired sessions. */
export async function fetchAccount(): Promise<PlayerAccount | null> {
  try {
    return await request<PlayerAccount>('/auth/me');
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 401) return null;
    throw error;
  }
}

export interface ProfileUpdate {
  callsign?: string;
  preferredWorld?: WorldMode;
  studiedCount?: number;
  masteredCount?: number;
}

export const updateAccount = (data: ProfileUpdate) =>
  request<PlayerAccount>('/users/me', { method: 'PUT', body: JSON.stringify(data) });

// --- Ratings ---------------------------------------------------------------

export interface OfflineSessionResult {
  sessionScore: number;
  correctCount: number;
  answeredCount: number;
  bestStreak: number;
}

export const recordOfflineSession = (data: OfflineSessionResult) =>
  post<OfflineStats>('/ratings/offline', data);

export async function fetchOfflineLeaderboard(): Promise<OfflineLeaderboardEntry[]> {
  const data = await request<{ entries: OfflineLeaderboardEntry[] }>('/leaderboards/offline');
  return data.entries;
}

export async function fetchOnlineLeaderboard(): Promise<OnlineLeaderboardEntry[]> {
  const data = await request<{ entries: OnlineLeaderboardEntry[] }>('/leaderboards/online');
  return data.entries;
}

// --- Team rooms ------------------------------------------------------------

export async function fetchOpenTeamRooms(): Promise<OpenRoomSummary[]> {
  try {
    const data = await request<{ rooms: OpenRoomSummary[] }>('/rooms');
    return Array.isArray(data.rooms) ? data.rooms : [];
  } catch {
    return [];
  }
}
