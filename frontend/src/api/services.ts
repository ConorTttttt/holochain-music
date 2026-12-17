import type {
  AccessKind, AccessRequestItem, AlbumSummary, AppSettings, AppStateResponse,
  ArtistDetailResponse, ArtistSummary, ArtistTrackRelease, CatalogueTrack,
  CreateAlbumResult, DownloadProgress, HistoryEntry, IdentityResponse,
  LibraryTrack, OfflineRemoveResult, OfflineStorageStats, OfflineVerifyResult,
  PlayerStatus, Playlist, PublishTrackResult,
} from '../types/api';

export interface Earnings {
  status: string;
  pending: { product: string; title: string }[];
  sales: { product: string; title: string; price: string; symbol: string; state: string; settled: number }[];
}

export interface RuntimeService {
  getEarnings?(): Promise<Earnings>;
  getState(): Promise<AppStateResponse>;
  getIdentity(): Promise<IdentityResponse>;
  connect?(): Promise<void>;
}

export interface CatalogueService {
  browseCatalogue(): Promise<{ tracks: CatalogueTrack[] }>;
  searchCatalogue(query: string): Promise<{ tracks: CatalogueTrack[] }>;
  getArtists(): Promise<{ artists: ArtistSummary[] }>;
  getArtist(agent: string): Promise<ArtistDetailResponse>;
}

export interface PlaybackService {
  play(fileId: string, startFrame?: number): Promise<PlayerStatus>;
  pause(): Promise<PlayerStatus>;
  resume(): Promise<PlayerStatus>;
  stop(): Promise<PlayerStatus>;
  seek(frame: number): Promise<PlayerStatus>;
  setVolume(volume: number): Promise<PlayerStatus>;
  setQueue(items: string[]): Promise<{ queue: string[] }>;
  nextTrack(): Promise<PlayerStatus>;
}

export interface LibraryService {
  getLibrary(): Promise<{ tracks: LibraryTrack[] }>;
  getHistory(): Promise<{ history: HistoryEntry[] }>;
  getPlaylists(): Promise<{ playlists: Playlist[] }>;
  savePlaylists(playlists: Playlist[]): Promise<{ playlists: Playlist[] }>;
}

export interface AccessService {
  requestAccess(trackKey: string, kind: AccessKind, note?: string):
    Promise<{ requested: boolean; file_id: string; queued?: boolean }>;
  syncGrants(): Promise<{ new_grants: number }>;
}

export interface ArtistService {
  saveArtistProfile(displayName: string, biography?: string): Promise<{ action_hash: string | null }>;
  createAlbum(input: { title: string; release_date?: string; artwork_path?: string }): Promise<CreateAlbumResult>;
  getArtistAlbums(): Promise<{ albums: AlbumSummary[] }>;
  publishTrack(input: {
    path: string; title: string; album_id?: string; track_number?: number; rights_basis?: string;
  }): Promise<PublishTrackResult>;
  getArtistTracks(): Promise<{ tracks: ArtistTrackRelease[] }>;
  getArtistRequests(): Promise<{ requests: AccessRequestItem[] }>;
  grantArtistRequest(requestHash: string, kind: AccessKind): Promise<{ granted: boolean; queued?: boolean }>;
}

export interface StorageService {
  getOfflineStorage(): Promise<OfflineStorageStats>;
  download(fileId: string): Promise<DownloadProgress>;
  verifyOffline(fileId: string): Promise<OfflineVerifyResult>;
  removeOffline(fileId: string): Promise<OfflineRemoveResult>;
  exportWav(fileId: string, path: string): Promise<{ exported: string }>;
}

export interface SettingsService {
  saveSettings(changes: Partial<AppSettings>): Promise<{ settings: AppSettings; restart_required: boolean }>;
  shutdown(): Promise<{ stopping: boolean }>;
}

export interface MusicServices extends RuntimeService, CatalogueService, PlaybackService,
  LibraryService, AccessService, ArtistService, StorageService, SettingsService {}
