export type PlayerLifecycleState =
  | 'idle'
  | 'loading'
  | 'seeking'
  | 'playing'
  | 'buffering'
  | 'paused'
  | 'stopped'
  | 'finished'
  | 'error';

export type AccessKind = 'stream' | 'perpetual-personal';

export type DownloadLifecycleState =
  | 'idle'
  | 'downloading'
  | 'retrying'
  | 'unavailable'
  | 'paused'
  | 'complete';

export type OfflineVerifyState =
  | 'ready'
  | 'no_licence'
  | 'invalid_licence'
  | 'temporary_access'
  | 'incomplete'
  | 'missing_key'
  | 'storage_error';

export interface PlayerStatus {
  seq: number;
  state: PlayerLifecycleState;
  track_key: string | null;
  position_frames: number;
  total_frames: number;
  sample_rate: number;
  volume: number;
  source: 'offline' | 'streaming' | null;
  output_active: boolean;
  error: string | null;
  audio_output?: {
    underruns: number;
    frames_played?: number;
    chunks_verified?: number;
  };
}

export interface AppStateResponse {
  show_artist_studio?: boolean;
  player: PlayerStatus;
  queue: string[];
  connection?: { phase: string; dnas: Record<string, string> };
  online: boolean;
  status: string;
  agent: string | null;
}

export interface AppSettings {
  show_artist_studio?: boolean;
  bootstrap_url: string;
  relay_url: string;
  run_local_bootstrap: boolean;
  bootstrap_poll_max_ms?: number;
  allow_lan: boolean;
  host_enabled: boolean;
  host_bind: string;
  host_advertise_ip: string | null;
  host_max_rate?: number;
  audio_backend: string;
  audio_device?: string;
}

export interface IdentityResponse {
  agent: string | null;
  online: boolean;
  status: string;
  listener_x25519: string;
  artist_ed25519: string;
  host: {
    url: string;
    fingerprint: string;
  } | null;
  settings: AppSettings;
}

export type DownloadProgress =
  | { state: 'complete'; available_chunks?: number; total_chunks?: number }
  | { state: Exclude<DownloadLifecycleState, 'complete'>; available_chunks: number; total_chunks: number };

export interface LibraryTrack {
  rental_note?: string | null;
  purchase_receipt?: { product: string; price: string; unit: string; reference: string } | null;
  file_id: string;
  track_key: string;
  title: string;
  artist_name: string;
  artist_agent: string;
  album_title: string | null;
  album_id: string | null;
  duration_ms: number;
  track_number: number;
  disc_number?: number;
  format_label?: string;
  grant_kind: AccessKind | null;
  requested: AccessKind | null;
  request_queued: boolean;
  complete: boolean;
  playable: boolean;
  grant_expires_at: number | null;
  offline_ready: boolean;
  download: DownloadProgress | null;
}

export interface CatalogueTrack {
  key: string;
  file_id: string;
  track_id: string;
  title: string;
  artist_name: string;
  artist_agent: string;
  album_id: string | null;
  album_title: string | null;
  duration_ms: number;
  track_number: number;
  disc_number?: number;
  format_label?: string;
  published_at?: number;
}

export interface ArtistSummary {
  agent: string;
  display_name: string;
  biography: string;
  genre?: string;
  location?: string;
  avatar_album_id?: string | null;
}

export interface AlbumSummary {
  album_id: string;
  title: string;
  release_date: string | null;
  local_artwork?: boolean;
  artist_name?: string;
  artist_agent?: string;
  genre?: string;
}

export interface ArtistDetailResponse {
  profile: ArtistSummary | null;
  albums: AlbumSummary[];
  tracks: CatalogueTrack[];
}

export interface Playlist {
  id: string;
  name: string;
  tracks: string[];
}

export interface HistoryEntry {
  key: string;
  title: string;
  artist_name: string;
  played_at?: number;
}

export interface OfflineStorageStats {
  encrypted_bytes: number;
  encrypted_objects: number;
  library_metadata_bytes: number;
  accounted_bytes: number;
  quota_bytes?: number;
}

export interface OfflineVerifyResult {
  state: OfflineVerifyState;
  message: string;
}

export interface OfflineRemoveResult {
  removed_bytes: number;
  shared_objects_preserved: number;
}

export interface ArtistTrackRelease {
  file_id: string;
  track_id: string;
  title: string;
  album_id: string | null;
  album_title?: string | null;
  duration_ms: number;
  track_number: number;
  published_at: number;
  rights_basis?: string;
}

export interface AccessRequestItem {
  request_hash: string;
  track_title: string;
  file_id: string;
  listener_agent: string;
  kind: AccessKind;
  note: string;
  granted: boolean;
  granted_kind?: AccessKind;
  requested_at?: number;
  received_at?: number;
}

export type ViewId =
  | 'home'
  | 'browse'
  | 'search'
  | 'artists'
  | 'artist'
  | 'album'
  | 'library'
  | 'playlists'
  | 'history'
  | 'queue'
  | 'studio'
  | 'publish'
  | 'requests'
  | 'mytracks'
  | 'settings';

export interface RouteEntry {
  view: ViewId;
  arg: string | null;
}

export type LibraryTab = 'purchased' | 'albums' | 'tracks' | 'artists' | 'playlists' | 'offline';

export type LibraryFilterScope =
  | 'all'
  | 'offline_verified'
  | 'perpetual'
  | 'stream'
  | 'requests';

export type TrackSortKey = 'default' | 'title' | 'artist' | 'album' | 'duration' | 'status';
export type SortDirection = 'asc' | 'desc';

export type AppearanceMode =
  | 'ocean-dark'
  | 'obsidian'
  | 'amethyst-night'
  | 'daylight';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'error';
}

export interface CreateAlbumResult {
  album_id: string;
  local_artwork: boolean;
}

export interface PublishTrackResult {
  track_id: string;
  file_id: string;
  duration_ms: number;
  manifest_sha256?: string;
  sample_rate?: number;
  channels?: number;
  frames?: number;
}
