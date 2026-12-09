import type {
  AccessKind,
  AccessRequestItem,
  AlbumSummary,
  CreateAlbumResult,
  PublishTrackResult,
  AppSettings,
  AppStateResponse,
  ArtistDetailResponse,
  ArtistSummary,
  ArtistTrackRelease,
  CatalogueTrack,
  DownloadProgress,
  HistoryEntry,
  IdentityResponse,
  LibraryTrack,
  OfflineRemoveResult,
  OfflineStorageStats,
  OfflineVerifyResult,
  PlayerStatus,
  Playlist,
} from '../types/api';
import { extractTokenFromHash, isValidAlbumId } from '../utils/musicLogic';
import { createPlaybackLane } from './playback';
import type { MusicServices } from './services';
import { fixtures as mockBackend, runtimeKind, serviceOverride } from '#music-runtime';

const MAX_ARTWORK_BYTES = 768 * 1024;

let sessionToken: string | null = null;
let sessionExpired = false;

function bootstrapSessionToken() {
  const { hash, hostname, pathname, protocol } = window.location;
  const token = extractTokenFromHash(hash);
  if (!token) return;
  window.history.replaceState(null, '', pathname);
  if (protocol !== 'http:' || (hostname !== '127.0.0.1' && hostname !== 'localhost')) return;
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return;
  sessionToken = token;
  sessionExpired = false;
}

if (runtimeKind === 'native' && typeof window !== 'undefined') {
  bootstrapSessionToken();
  window.addEventListener('hashchange', bootstrapSessionToken);
}

const artworkCache = new Map<string, Promise<string | null>>();

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    for (const pending of artworkCache.values()) {
      void pending.then((url) => {
        if (url) URL.revokeObjectURL(url);
      });
    }
    artworkCache.clear();
  });
}

const collectionFields: Record<string, string | undefined> = {
  '/api/library': 'tracks',
  '/api/playlists': 'playlists',
  '/api/history': 'history',
  '/api/catalogue/browse': 'tracks',
  '/api/catalogue/search': 'tracks',
  '/api/catalogue/artists': 'artists',
  '/api/queue': 'queue',
  '/api/artist/albums': 'albums',
  '/api/artist/tracks': 'tracks',
  '/api/artist/requests': 'requests',
};

function isPlayerStatus(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const status = value as Record<string, unknown>;
  return typeof status.state === 'string'
    && (status.track_key === null || typeof status.track_key === 'string')
    && ['seq', 'position_frames', 'total_frames', 'sample_rate', 'volume'].every(
      (field) => typeof status[field] === 'number' && Number.isFinite(status[field]),
    );
}

const runPlayback = createPlaybackLane();
const playbackPaths = new Set([
  '/api/state', '/api/play', '/api/pause', '/api/resume', '/api/stop',
  '/api/seek', '/api/volume', '/api/queue', '/api/next',
]);

function liveRequest<T>(path: string, body?: Record<string, unknown>): Promise<T> {
  const send = () => sendRequest<T>(path, body);
  return playbackPaths.has(path) ? runPlayback(send) : send();
}

async function sendRequest<T>(path: string, body?: Record<string, unknown>): Promise<T> {
  if (!sessionToken) {
    throw new Error(sessionExpired
      ? 'This session has expired. Open Holochain Music from the desktop launcher again.'
      : 'Open Holochain Music from the desktop launcher to connect to your local session.');
  }
  const token = sessionToken;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  const init: RequestInit = {
    method: body === undefined ? 'GET' : 'POST',
    headers,
    cache: 'no-store',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }

  const response = await fetch(path, { ...init, redirect: 'error', mode: 'same-origin',
    signal: AbortSignal.timeout(30_000) });
  if (response.status === 401) {
    if (sessionToken === token) {
      sessionToken = null;
      sessionExpired = true;
    }
    throw new Error('This session has expired. Open Holochain Music from the desktop launcher again.');
  }
  const data: unknown = await response.json().catch(() => null);
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`Invalid response from Music (${response.status})`);
  }
  if (!response.ok) {
    const errMsg = 'error' in data && typeof data.error === 'string' ? data.error : `Request failed (${response.status})`;
    throw new Error(errMsg);
  }
  const record = data as Record<string, unknown>;
  const arrayField = collectionFields[path];
  if (arrayField && !Array.isArray(record[arrayField])) {
    throw new Error('Music returned an invalid collection.');
  }
  if (path === '/api/state' && (
    !isPlayerStatus(record.player) || typeof record.online !== 'boolean'
    || !Array.isArray(record.queue) || !record.queue.every((id) => typeof id === 'string')
  )) throw new Error('Music returned an invalid player snapshot.');
  if (playbackPaths.has(path) && path !== '/api/state' && path !== '/api/queue' && !isPlayerStatus(data)) {
    throw new Error('Music returned invalid playback status.');
  }
  if (path === '/api/artist/album' && (!isValidAlbumId(record.album_id as string) || typeof record.local_artwork !== 'boolean')) {
    throw new Error('Music returned an invalid album creation result.');
  }
  if (path === '/api/artist/publish' && (
    typeof record.track_id !== 'string' || typeof record.file_id !== 'string' || typeof record.duration_ms !== 'number'
  )) throw new Error('Music returned an invalid publication result.');
  for (const key of Object.keys(data)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
      throw new Error('Invalid response from Music.');
    }
  }
  return data as T;
}


export async function getArtworkObjectUrl(albumId: string | null | undefined): Promise<string | null> {
  if (runtimeKind === 'browser' || !isValidAlbumId(albumId)) return null;
  const cached = artworkCache.get(albumId);
  if (cached) return cached;

  const task = (async (): Promise<string | null> => {
    try {
      if (mockBackend) {
        const blob = await mockBackend.getArtworkBlob(albumId);
        return blob ? URL.createObjectURL(blob) : null;
      }
      if (!sessionToken) return null;
      const response = await fetch(`/api/artwork/${albumId}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${sessionToken}` },
        cache: 'no-store', mode: 'same-origin', redirect: 'error',
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok || response.headers.get('Content-Type') !== 'image/png') {
        return null;
      }
      const lenHeader = response.headers.get('Content-Length');
      if (lenHeader && Number(lenHeader) > MAX_ARTWORK_BYTES) {
        return null;
      }
      const blob = await response.blob();
      if (blob.size > MAX_ARTWORK_BYTES || blob.type !== 'image/png') {
        return null;
      }
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  })();

  artworkCache.set(albumId, task);
  return task;
}

export const apiClient: MusicServices = serviceOverride ?? {
  // Read & State
  getState: (): Promise<AppStateResponse> =>
    mockBackend ? Promise.resolve(mockBackend.getState()) : liveRequest<AppStateResponse>('/api/state'),

  getIdentity: (): Promise<IdentityResponse> =>
    mockBackend
      ? Promise.resolve(mockBackend.getIdentity())
      : liveRequest<IdentityResponse>('/api/identity'),

  getLibrary: (): Promise<{ tracks: LibraryTrack[] }> =>
    mockBackend
      ? Promise.resolve(mockBackend.getLibrary())
      : liveRequest<{ tracks: LibraryTrack[] }>('/api/library'),

  getPlaylists: (): Promise<{ playlists: Playlist[] }> =>
    mockBackend
      ? Promise.resolve(mockBackend.getPlaylists())
      : liveRequest<{ playlists: Playlist[] }>('/api/playlists'),

  getHistory: (): Promise<{ history: HistoryEntry[] }> =>
    mockBackend
      ? Promise.resolve(mockBackend.getHistory())
      : liveRequest<{ history: HistoryEntry[] }>('/api/history'),

  getOfflineStorage: (): Promise<OfflineStorageStats> =>
    mockBackend
      ? Promise.resolve(mockBackend.getOfflineStorage())
      : liveRequest<OfflineStorageStats>('/api/offline/storage'),

  // Catalogue & Discovery
  browseCatalogue: (): Promise<{ tracks: CatalogueTrack[] }> =>
    mockBackend
      ? Promise.resolve(mockBackend.browseCatalogue())
      : liveRequest<{ tracks: CatalogueTrack[] }>('/api/catalogue/browse', {}),

  searchCatalogue: (query: string): Promise<{ tracks: CatalogueTrack[] }> =>
    mockBackend
      ? Promise.resolve().then(() => mockBackend.searchCatalogue(query))
      : liveRequest<{ tracks: CatalogueTrack[] }>('/api/catalogue/search', { query }),

  getArtists: (): Promise<{ artists: ArtistSummary[] }> =>
    mockBackend
      ? Promise.resolve(mockBackend.listArtists())
      : liveRequest<{ artists: ArtistSummary[] }>('/api/catalogue/artists', {}),

  getArtist: (agent: string): Promise<ArtistDetailResponse> =>
    mockBackend
      ? Promise.resolve(mockBackend.getArtistDetail(agent))
      : liveRequest<ArtistDetailResponse>('/api/catalogue/artist', { agent }),

  // Playback & Queue
  play: (file_id: string, start_frame?: number): Promise<PlayerStatus> => {
    const body: Record<string, unknown> =
      start_frame !== undefined ? { file_id, start_frame } : { file_id };
    return mockBackend
      ? Promise.resolve().then(() => mockBackend.play(file_id, start_frame))
      : liveRequest<PlayerStatus>('/api/play', body);
  },

  pause: (): Promise<PlayerStatus> =>
    mockBackend ? Promise.resolve(mockBackend.pause()) : liveRequest<PlayerStatus>('/api/pause', {}),

  resume: (): Promise<PlayerStatus> =>
    mockBackend ? Promise.resolve(mockBackend.resume()) : liveRequest<PlayerStatus>('/api/resume', {}),

  stop: (): Promise<PlayerStatus> =>
    mockBackend ? Promise.resolve(mockBackend.stop()) : liveRequest<PlayerStatus>('/api/stop', {}),

  seek: (frame: number): Promise<PlayerStatus> =>
    mockBackend
      ? Promise.resolve().then(() => mockBackend.seek(frame))
      : liveRequest<PlayerStatus>('/api/seek', { frame }),

  setVolume: (volume: number): Promise<PlayerStatus> =>
    mockBackend
      ? Promise.resolve(mockBackend.setVolume(volume))
      : liveRequest<PlayerStatus>('/api/volume', { volume }),

  setQueue: (items: string[]): Promise<{ queue: string[] }> =>
    mockBackend
      ? Promise.resolve(mockBackend.setQueue(items))
      : liveRequest<{ queue: string[] }>('/api/queue', { items }),

  nextTrack: (): Promise<PlayerStatus> =>
    mockBackend
      ? Promise.resolve().then(() => mockBackend.nextTrack())
      : liveRequest<PlayerStatus>('/api/next', {}),

  // Library, Grants & Offline Storage
  savePlaylists: (playlists: Playlist[]): Promise<{ playlists: Playlist[] }> =>
    mockBackend
      ? Promise.resolve(mockBackend.savePlaylists(playlists))
      : liveRequest<{ playlists: Playlist[] }>('/api/playlists', { playlists }),

  requestAccess: (
    track_key: string,
    kind: AccessKind,
    note?: string,
  ): Promise<{ requested: boolean; file_id: string; queued?: boolean }> => {
    const body: Record<string, unknown> = note ? { track_key, kind, note } : { track_key, kind };
    return mockBackend
      ? Promise.resolve().then(() => mockBackend.requestAccess(track_key, kind, note))
      : liveRequest('/api/access/request', body);
  },

  syncGrants: (): Promise<{ new_grants: number }> =>
    mockBackend
      ? Promise.resolve(mockBackend.syncGrants())
      : liveRequest<{ new_grants: number }>('/api/grants/sync', {}),

  download: (file_id: string): Promise<DownloadProgress> =>
    mockBackend
      ? Promise.resolve().then(() => mockBackend.download(file_id))
      : liveRequest<DownloadProgress>('/api/download', { file_id }),

  verifyOffline: (file_id: string): Promise<OfflineVerifyResult> =>
    mockBackend
      ? Promise.resolve().then(() => mockBackend.verifyOffline(file_id))
      : liveRequest<OfflineVerifyResult>('/api/offline/verify', { file_id }),

  removeOffline: (file_id: string): Promise<OfflineRemoveResult> =>
    mockBackend
      ? Promise.resolve().then(() => mockBackend.removeOffline(file_id))
      : liveRequest<OfflineRemoveResult>('/api/offline/remove', { file_id }),

  exportWav: (file_id: string, path: string): Promise<{ exported: string }> =>
    mockBackend
      ? Promise.resolve().then(() => mockBackend.exportWav(file_id, path))
      : liveRequest<{ exported: string }>('/api/export', { file_id, path }),

  // Artist Studio & Settings
  saveArtistProfile: (display_name: string, biography?: string): Promise<ArtistSummary> => {
    const body: Record<string, unknown> =
      biography !== undefined ? { display_name, biography } : { display_name };
    return mockBackend
      ? Promise.resolve().then(() => mockBackend.saveArtistProfile(display_name, biography))
      : liveRequest<ArtistSummary>('/api/artist/profile', body);
  },

  createAlbum: (payload: {
    title: string;
    release_date?: string;
    artwork_path?: string;
  }): Promise<CreateAlbumResult> => {
    const body: Record<string, unknown> = { title: payload.title };
    if (payload.release_date) body.release_date = payload.release_date;
    if (payload.artwork_path) body.artwork_path = payload.artwork_path;
    return mockBackend
      ? Promise.resolve().then(() =>
          ({ album_id: mockBackend.createAlbum(payload.title, payload.release_date, payload.artwork_path).album_id,
            local_artwork: Boolean(payload.artwork_path) }),
        )
      : liveRequest<CreateAlbumResult>('/api/artist/album', body);
  },

  getArtistAlbums: (): Promise<{ albums: AlbumSummary[] }> =>
    mockBackend
      ? Promise.resolve(mockBackend.myAlbums())
      : liveRequest<{ albums: AlbumSummary[] }>('/api/artist/albums', {}),

  publishTrack: (payload: {
    path: string;
    title: string;
    album_id?: string;
    track_number?: number;
    rights_basis?: string;
  }): Promise<PublishTrackResult> => {
    const body: Record<string, unknown> = { path: payload.path, title: payload.title };
    if (payload.album_id) body.album_id = payload.album_id;
    if (payload.track_number !== undefined) body.track_number = payload.track_number;
    if (payload.rights_basis) body.rights_basis = payload.rights_basis;
    return mockBackend
      ? Promise.resolve().then(() => {
          const track = mockBackend.publishTrack(payload);
          return { file_id: track.file_id, track_id: track.track_id, duration_ms: track.duration_ms };
        })
      : liveRequest<PublishTrackResult>('/api/artist/publish', body);
  },

  getArtistTracks: (): Promise<{ tracks: ArtistTrackRelease[] }> =>
    mockBackend
      ? Promise.resolve(mockBackend.myTracks())
      : liveRequest<{ tracks: ArtistTrackRelease[] }>('/api/artist/tracks', {}),

  getArtistRequests: (): Promise<{ requests: AccessRequestItem[] }> =>
    mockBackend
      ? Promise.resolve(mockBackend.artistIncomingRequests())
      : liveRequest<{ requests: AccessRequestItem[] }>('/api/artist/requests', {}),

  grantArtistRequest: (
    request_hash: string,
    kind: AccessKind,
  ): Promise<{ granted: boolean; queued?: boolean }> =>
    mockBackend
      ? Promise.resolve().then(() => mockBackend.grantAccessRequest(request_hash, kind))
      : liveRequest('/api/artist/grant', { request_hash, kind }),

  saveSettings: (
    changes: Partial<AppSettings>,
  ): Promise<{ settings: AppSettings; restart_required: boolean }> =>
    mockBackend
      ? Promise.resolve().then(() => mockBackend.saveSettings(changes))
      : liveRequest('/api/settings', changes as Record<string, unknown>),

  shutdown: (): Promise<{ stopping: boolean }> =>
    mockBackend
      ? Promise.resolve(mockBackend.shutdown())
      : liveRequest<{ stopping: boolean }>('/api/shutdown', {}),
};
