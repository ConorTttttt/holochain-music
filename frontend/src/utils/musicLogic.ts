import type {
  CatalogueTrack,
  LibraryFilterScope,
  LibraryTrack,
  PlayerStatus,
  Playlist,
  SortDirection,
  TrackSortKey,
} from '../types/api';

export interface PendingSeek {
  frame: number;
  sentSeq?: number;
}

export function formatDurationMs(ms: number | null | undefined): string {
  const safeMs = Number.isFinite(ms) ? Math.max(0, Number(ms)) : 0;
  const totalSeconds = Math.floor(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function formatTotalDurationMs(ms: number | null | undefined): string {
  const safeMs = Number.isFinite(ms) ? Math.max(0, Number(ms)) : 0;
  const totalMinutes = Math.round(safeMs / 60_000);
  if (totalMinutes < 1) return safeMs > 0 ? '< 1 min' : '0 min';
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins} min`;
  return mins === 0 ? `${hours} hr` : `${hours} hr ${mins} min`;
}

export function formatFrames(frames: number, sampleRate: number): string {
  if (!Number.isFinite(frames) || !Number.isFinite(sampleRate) || sampleRate <= 0) {
    return '0:00';
  }
  return formatDurationMs((Math.max(0, frames) / sampleRate) * 1000);
}

export function clampSeekFrame(frame: number, totalFrames: number): number {
  if (!Number.isFinite(totalFrames) || totalFrames <= 0) return 0;
  if (!Number.isFinite(frame)) return 0;
  return Math.max(0, Math.min(totalFrames - 1, Math.floor(frame)));
}

export function frameToSliderValue(frame: number, totalFrames: number, scale = 1000): number {
  if (!Number.isFinite(totalFrames) || totalFrames <= 0) return 0;
  const clamped = Math.max(0, Math.min(totalFrames, frame));
  return Math.round((clamped / totalFrames) * scale);
}

export function sliderValueToFrame(value: number, totalFrames: number, scale = 1000): number {
  if (!Number.isFinite(totalFrames) || totalFrames <= 0) return 0;
  return clampSeekFrame((value / scale) * totalFrames, totalFrames);
}

export function shouldApplyPlayerUpdate(
  incoming: PlayerStatus | null | undefined,
  lastSeq: number,
): boolean {
  if (!incoming || typeof incoming.seq !== 'number') return false;
  return incoming.seq >= lastSeq;
}

export function shouldClearPendingSeek(
  incoming: PlayerStatus,
  pendingSeek: PendingSeek | null,
): boolean {
  if (!pendingSeek || pendingSeek.sentSeq === undefined) return false;
  if (incoming.seq <= pendingSeek.sentSeq) return false;
  return (
    incoming.output_active ||
    incoming.state === 'paused' ||
    incoming.state === 'stopped' ||
    incoming.state === 'finished' ||
    incoming.state === 'error'
  );
}

export function resolveDisplayedFrame(
  player: PlayerStatus | null,
  pendingSeek: PendingSeek | null,
): number {
  if (!player) return 0;
  return pendingSeek ? pendingSeek.frame : player.position_frames;
}

export function extractTokenFromHash(hash: string): string | null {
  if (!hash || !hash.startsWith('#')) return null;
  const params = new URLSearchParams(hash.slice(1));
  const token = params.get('token');
  if (!token || !token.trim()) return null;
  return token.trim();
}

export function isValidAlbumId(id: string | null | undefined): id is string {
  return typeof id === 'string' && /^[0-9a-f]{32}$/.test(id);
}

export function formatBytes(bytes: number | null | undefined): string {
  const value = Math.max(0, Number(bytes) || 0);
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KiB`;
  if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(1)} MiB`;
  return `${(value / (1024 * 1024 * 1024)).toFixed(2)} GiB`;
}

export function truncateAgentKey(agent: string | null | undefined, start = 10, end = 8): string {
  if (!agent) return 'Not initialized';
  if (agent.length <= start + end + 3) return agent;
  return `${agent.slice(0, start)}…${agent.slice(-end)}`;
}

export function reorderList<T>(items: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function moveItemToEdge<T>(
  items: readonly T[],
  index: number,
  edge: 'top' | 'bottom',
): T[] {
  if (index < 0 || index >= items.length) return [...items];
  return reorderList(items, index, edge === 'top' ? 0 : items.length - 1);
}

export function shuffleList<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const next = [...items];
  if (next.length <= 1) return next;
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = next[i];
    next[i] = next[j];
    next[j] = tmp;
  }
  return next;
}

export function createPlaylistId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)),
    (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function isFavouritesName(name: string): boolean {
  const normalized = name.trim().toLowerCase();
  return normalized === 'favourites' || normalized === 'favorites';
}

export function findFavouritesPlaylist(playlists: readonly Playlist[]): Playlist | undefined {
  return playlists.find((p) => isFavouritesName(p.name));
}

export function toggleTrackInFavourites(
  playlists: readonly Playlist[],
  fileId: string,
): { playlists: Playlist[]; added: boolean } {
  const existing = findFavouritesPlaylist(playlists);
  if (!existing) {
    const created: Playlist = {
      id: createPlaylistId(),
      name: 'Favourites',
      tracks: [fileId],
    };
    return { playlists: [created, ...playlists], added: true };
  }

  const alreadyIn = existing.tracks.includes(fileId);
  const nextTracks = alreadyIn
    ? existing.tracks.filter((id) => id !== fileId)
    : [...existing.tracks, fileId];

  return {
    playlists: playlists.map((p) => (p.id === existing.id ? { ...p, tracks: nextTracks } : p)),
    added: !alreadyIn,
  };
}

export interface AlbumCollection<T> {
  albumId: string;
  albumTitle: string;
  artistName: string;
  artistAgent: string;
  tracks: T[];
  totalDurationMs: number;
  formatLabel: string | null;
}

export function groupTracksIntoAlbums<
  T extends {
    album_id: string | null;
    album_title: string | null;
    artist_name: string;
    artist_agent: string;
    file_id: string;
    title: string;
    duration_ms: number;
    track_number: number;
    disc_number?: number;
    format_label?: string;
  },
>(tracks: readonly T[]): AlbumCollection<T>[] {
  const map = new Map<string, AlbumCollection<T>>();
  for (const track of tracks) {
    if (!track.album_id) continue;
    const existing = map.get(track.album_id);
    if (!existing) {
      map.set(track.album_id, {
        albumId: track.album_id,
        albumTitle: track.album_title || 'Untitled Release',
        artistName: track.artist_name,
        artistAgent: track.artist_agent,
        tracks: [track],
        totalDurationMs: track.duration_ms || 0,
        formatLabel: track.format_label ?? null,
      });
    } else {
      existing.tracks.push(track);
      existing.totalDurationMs += track.duration_ms || 0;
      if (!existing.formatLabel && track.format_label) {
        existing.formatLabel = track.format_label;
      }
    }
  }
  return Array.from(map.values()).map((col) => ({
    ...col,
    tracks: sortAlbumTracks(col.tracks),
  }));
}

export type AccessStatusTone = 'verified' | 'licensed' | 'streaming' | 'pending' | 'expired' | 'none' | 'error';

export interface AccessStatusSummary {
  label: string;
  shortLabel: string;
  tone: AccessStatusTone;
  hasOfflineOrPermanent: boolean;
}

export function getTrackAccessSummary(
  item: LibraryTrack | undefined,
  verifiedMap?: ReadonlyMap<string, { state: string }>,
): AccessStatusSummary {
  if (!item) {
    return {
      label: 'Request access',
      shortLabel: 'Request access',
      tone: 'none',
      hasOfflineOrPermanent: false,
    };
  }
  if (item.download && (item.download.state === 'downloading' || item.download.state === 'retrying')) {
    const pct = Math.round(
      (100 * item.download.available_chunks) / Math.max(1, item.download.total_chunks),
    );
    return {
      label: `Saving offline ${pct}%`,
      shortLabel: `${pct}%`,
      tone: 'pending',
      hasOfflineOrPermanent: item.grant_kind === 'perpetual-personal',
    };
  }
  if (item.download && item.download.state === 'unavailable') {
    return {
      label: 'Host unavailable',
      shortLabel: 'Unavailable',
      tone: 'error',
      hasOfflineOrPermanent: false,
    };
  }
  const verified = verifiedMap?.get(item.file_id)?.state === 'ready';
  if (item.offline_ready && verified) {
    return {
      label: 'Available offline',
      shortLabel: 'Available offline',
      tone: 'verified',
      hasOfflineOrPermanent: true,
    };
  }
  if (item.offline_ready) {
    return {
      label: 'Saved on this device · verification available',
      shortLabel: 'Saved on device',
      tone: 'licensed',
      hasOfflineOrPermanent: true,
    };
  }
  if (item.playable && item.grant_kind === 'perpetual-personal') {
    return {
      label: 'Permanent access',
      shortLabel: 'Permanent access',
      tone: 'licensed',
      hasOfflineOrPermanent: true,
    };
  }
  if (item.playable && item.grant_kind === 'stream') {
    return {
      label: 'Streaming access',
      shortLabel: 'Streaming access',
      tone: 'streaming',
      hasOfflineOrPermanent: false,
    };
  }
  if (item.grant_kind === 'stream') {
    return {
      label: 'Streaming access expired',
      shortLabel: 'Expired',
      tone: 'expired',
      hasOfflineOrPermanent: false,
    };
  }
  if (item.requested) {
    return {
      label: 'Awaiting artist approval',
      shortLabel: 'Awaiting approval',
      tone: 'pending',
      hasOfflineOrPermanent: false,
    };
  }
  return {
    label: 'Request access',
    shortLabel: 'Request access',
    tone: 'none',
    hasOfflineOrPermanent: false,
  };
}

export function filterLibraryTracks(
  tracks: readonly LibraryTrack[],
  scope: LibraryFilterScope,
  query: string,
  verifiedMap?: ReadonlyMap<string, { state: string }>,
): LibraryTrack[] {
  const q = query.trim().toLocaleLowerCase();
  return tracks.filter((track) => {
    const scopeMatch = (() => {
      switch (scope) {
        case 'offline_verified':
          return (
            track.offline_ready &&
            (verifiedMap ? verifiedMap.get(track.file_id)?.state === 'ready' || track.complete : track.complete)
          );
        case 'perpetual':
          return track.grant_kind === 'perpetual-personal';
        case 'stream':
          return track.grant_kind === 'stream';
        case 'requests':
          return Boolean(track.requested) && !track.playable;
        case 'all':
        default:
          return true;
      }
    })();

    if (!scopeMatch) return false;
    if (!q) return true;
    return [track.title, track.artist_name, track.album_title].some((field) =>
      String(field || '')
        .toLocaleLowerCase()
        .includes(q),
    );
  });
}

export function getOwnershipSortRank(
  item: LibraryTrack | undefined,
  verifiedMap?: ReadonlyMap<string, { state: string }>,
): number {
  if (!item) return 7;
  const verified = verifiedMap?.get(item.file_id)?.state === 'ready';
  if (item.offline_ready && verified) return 0;
  if (item.offline_ready) return 1;
  if (item.playable && item.grant_kind === 'perpetual-personal') return 2;
  if (item.playable && item.grant_kind === 'stream') return 3;
  if (item.download && (item.download.state === 'downloading' || item.download.state === 'retrying')) {
    return 4;
  }
  if (item.requested) return 5;
  if (item.grant_kind === 'stream') return 6;
  return 7;
}

export function sortTracks<
  T extends Pick<CatalogueTrack, 'title' | 'artist_name' | 'album_title' | 'duration_ms' | 'file_id'>,
>(
  tracks: readonly T[],
  sortBy: TrackSortKey,
  direction: SortDirection = 'asc',
  libraryById?: ReadonlyMap<string, LibraryTrack>,
  verifiedMap?: ReadonlyMap<string, { state: string }>,
): T[] {
  if (sortBy === 'default') return [...tracks];
  const factor = direction === 'asc' ? 1 : -1;
  return [...tracks].sort((a, b) => {
    switch (sortBy) {
      case 'title':
        return factor * String(a.title || '').localeCompare(String(b.title || ''));
      case 'artist':
        return (
          factor *
          (String(a.artist_name || '').localeCompare(String(b.artist_name || '')) ||
            String(a.title || '').localeCompare(String(b.title || '')))
        );
      case 'album':
        return (
          factor *
          (String(a.album_title || '').localeCompare(String(b.album_title || '')) ||
            String(a.title || '').localeCompare(String(b.title || '')))
        );
      case 'duration':
        return factor * ((a.duration_ms || 0) - (b.duration_ms || 0));
      case 'status': {
        const libA = libraryById ? libraryById.get(a.file_id) : (a as unknown as LibraryTrack);
        const libB = libraryById ? libraryById.get(b.file_id) : (b as unknown as LibraryTrack);
        const rankDiff =
          getOwnershipSortRank(libA, verifiedMap) - getOwnershipSortRank(libB, verifiedMap);
        if (rankDiff !== 0) return factor * rankDiff;
        return String(a.title || '').localeCompare(String(b.title || ''));
      }
      default:
        return 0;
    }
  });
}

export function filterAndSortPlaylistTrackIds(
  trackIds: readonly string[],
  libraryById: ReadonlyMap<string, LibraryTrack>,
  query: string,
  sortBy: TrackSortKey,
  direction: SortDirection,
  verifiedMap?: ReadonlyMap<string, { state: string }>,
): Array<{ fileId: string; originalIndex: number; track: LibraryTrack | undefined }> {
  const q = query.trim().toLocaleLowerCase();
  const mapped = trackIds
    .map((fileId, originalIndex) => ({
      fileId,
      originalIndex,
      track: libraryById.get(fileId),
    }))
    .filter(({ fileId, track }) => {
      if (!q) return true;
      if (!track) return fileId.toLocaleLowerCase().includes(q);
      return [track.title, track.artist_name, track.album_title].some((field) =>
        String(field || '')
          .toLocaleLowerCase()
          .includes(q),
      );
    });

  if (sortBy === 'default') return mapped;

  const factor = direction === 'asc' ? 1 : -1;
  return [...mapped].sort((a, b) => {
    const ta = a.track;
    const tb = b.track;
    if (!ta && !tb) return 0;
    if (!ta) return 1;
    if (!tb) return -1;
    switch (sortBy) {
      case 'title':
        return factor * ta.title.localeCompare(tb.title);
      case 'artist':
        return factor * (ta.artist_name.localeCompare(tb.artist_name) || ta.title.localeCompare(tb.title));
      case 'album':
        return (
          factor *
          (String(ta.album_title || '').localeCompare(String(tb.album_title || '')) ||
            ta.title.localeCompare(tb.title))
        );
      case 'duration':
        return factor * (ta.duration_ms - tb.duration_ms);
      case 'status': {
        const diff = getOwnershipSortRank(ta, verifiedMap) - getOwnershipSortRank(tb, verifiedMap);
        return diff !== 0 ? factor * diff : ta.title.localeCompare(tb.title);
      }
      default:
        return 0;
    }
  });
}

export function sortAlbumTracks<T extends { disc_number?: number; track_number: number; title: string }>(
  tracks: readonly T[],
): T[] {
  return [...tracks].sort((a, b) => {
    const discDiff = (a.disc_number ?? 1) - (b.disc_number ?? 1);
    if (discDiff !== 0) return discDiff;
    const numDiff = (a.track_number ?? 1) - (b.track_number ?? 1);
    if (numDiff !== 0) return numDiff;
    return a.title.localeCompare(b.title);
  });
}

export function getPlayerStateLabel(
  player: PlayerStatus | null,
  hasPendingSeek: boolean,
): { label: string; tone: 'idle' | 'playing' | 'buffering' | 'paused' | 'error' } {
  if (!player) return { label: 'Ready', tone: 'idle' };
  if (player.state === 'error') return { label: 'Error', tone: 'error' };
  if (hasPendingSeek) return { label: 'Seeking', tone: 'buffering' };
  if (
    player.audio_output &&
    player.audio_output.underruns > 0 &&
    (player.state === 'playing' || player.state === 'paused' || player.state === 'buffering')
  ) {
    return { label: `Buffering (${player.audio_output.underruns})`, tone: 'buffering' };
  }
  switch (player.state) {
    case 'playing':
      return { label: player.output_active ? 'Playing' : 'Starting', tone: 'playing' };
    case 'buffering':
      return { label: 'Buffering', tone: 'buffering' };
    case 'loading':
      return { label: 'Loading', tone: 'buffering' };
    case 'seeking':
      return { label: 'Seeking', tone: 'buffering' };
    case 'paused':
      return { label: 'Paused', tone: 'paused' };
    case 'stopped':
      return { label: 'Stopped', tone: 'idle' };
    case 'finished':
      return { label: 'Finished', tone: 'idle' };
    case 'idle':
    default:
      return { label: 'Ready', tone: 'idle' };
  }
}
