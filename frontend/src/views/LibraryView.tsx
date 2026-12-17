import { runtime, supports } from '../api/capabilities';
import { useMemo, useState } from 'react';
import {
  Check,
  ChevronRight,
  HardDrive,
  LayoutGrid,
  List,
  Play,
} from 'lucide-react';
import type {
  LibraryTab,
  LibraryTrack,
  OfflineStorageStats,
  OfflineVerifyResult,
  PlayerStatus,
  Playlist,
} from '../types/api';
import {
  formatBytes,
  getTrackAccessSummary,
  groupTracksIntoAlbums,
  type PendingSeek,
} from '../utils/musicLogic';
import { Artwork } from '../components/Artwork';
import { PlaylistCollage } from '../components/PlaylistCollage';
import { LibrarySkeleton } from '../components/Skeletons';
import type { TrackMenuActions } from '../components/TrackActionMenu';
import { TrackRow } from '../components/TrackRow';

interface LibraryViewProps {
  tracks: LibraryTrack[];
  playlists: Playlist[];
  libraryById: ReadonlyMap<string, LibraryTrack>;
  loading: boolean;
  online: boolean;
  storageStats: OfflineStorageStats | null;
  verifiedMap: ReadonlyMap<string, OfflineVerifyResult>;
  player: PlayerStatus | null;
  pendingSeek: PendingSeek | null;
  menuActions: TrackMenuActions;
  onPlay: (fileId: string) => void;
  onPlayAlbum: (albumId: string) => void;
  onSeekFrame: (frame: number) => void;
  onOpenArtist: (agent: string) => void;
  onOpenAlbum: (albumId: string) => void;
  onOpenPlaylist: (playlistId: string) => void;
  onOpenStorageModal: () => void;
  onBrowseCatalogue: () => void;
  onSyncGrants: () => void;
}

const LIBRARY_TABS: Array<{ id: LibraryTab; label: string }> = [
  { id: 'albums', label: 'Albums' },
  { id: 'tracks', label: 'Tracks' },
  { id: 'purchased', label: 'Purchased' },
  { id: 'artists', label: 'Artists' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'offline', label: 'Offline' },
];

export function LibraryView({
  tracks,
  playlists,
  libraryById,
  loading,
  online,
  storageStats,
  verifiedMap,
  player,
  pendingSeek,
  menuActions,
  onPlay,
  onPlayAlbum,
  onSeekFrame,
  onOpenArtist,
  onOpenAlbum,
  onOpenPlaylist,
  onOpenStorageModal,
  onBrowseCatalogue,
  onSyncGrants,
}: LibraryViewProps) {
  const [activeTab, setActiveTab] = useState<LibraryTab>('albums');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [query, setQuery] = useState('');

  const q = query.trim().toLocaleLowerCase();

  const filteredTracks = useMemo(() => {
    const base =
      activeTab === 'purchased' ? tracks.filter(t => t.grant_kind === 'perpetual-personal' && t.purchase_receipt) :
      activeTab === 'offline' ? tracks.filter((t) => t.offline_ready) : tracks;
    if (!q) return base;
    return base.filter((t) =>
      [t.title, t.artist_name, t.album_title].some((f) =>
        String(f || '').toLocaleLowerCase().includes(q),
      ),
    );
  }, [tracks, activeTab, q]);

  const albums = useMemo(() => {
    const grouped = groupTracksIntoAlbums(
      activeTab === 'offline' ? tracks.filter((t) => t.offline_ready) : tracks,
    );
    if (!q) return grouped;
    return grouped.filter(
      (a) =>
        a.albumTitle.toLocaleLowerCase().includes(q) ||
        a.artistName.toLocaleLowerCase().includes(q),
    );
  }, [tracks, activeTab, q]);

  const libraryArtists = useMemo(() => {
    const byAgent = new Map<
      string,
      { agent: string; name: string; albumId: string | null; trackCount: number }
    >();
    for (const t of tracks) {
      const existing = byAgent.get(t.artist_agent);
      if (!existing) {
        byAgent.set(t.artist_agent, {
          agent: t.artist_agent,
          name: t.artist_name,
          albumId: t.album_id,
          trackCount: 1,
        });
      } else {
        existing.trackCount += 1;
      }
    }
    const list = Array.from(byAgent.values());
    if (!q) return list;
    return list.filter((a) => a.name.toLocaleLowerCase().includes(q));
  }, [tracks, q]);

  const filteredPlaylists = useMemo(() => {
    if (!q) return playlists;
    return playlists.filter((p) => p.name.toLocaleLowerCase().includes(q));
  }, [playlists, q]);

  const offlineTrackCount = useMemo(
    () => tracks.filter((t) => t.offline_ready).length,
    [tracks],
  );

  return (
    <section className="hm-library-page">
      <div className="hm-page-header">
        <div>
          <h1 className="hm-page-title">Your Library</h1>
          <p className="hm-page-subtitle">
            {supports('offlineDownload') ? 'Your saved releases, permanent access tracks, and music stored on this device.' : 'Tracks you can play using this browser identity.'}
          </p>
        </div>
      </div>

      {loading && tracks.length === 0 ? (
        <LibrarySkeleton />
      ) : (
        <>
          <div className="hm-library-toolbar">
            <div className="hm-pill-tabs" role="tablist" aria-label="Library categories">
              {LIBRARY_TABS.filter(tab => (tab.id !== 'purchased' || runtime.kind === 'native') && (tab.id !== 'offline' || supports('offlineDownload')) &&
                (tab.id !== 'playlists' || supports('playlists'))).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  className={`hm-pill-tab${activeTab === tab.id ? ' is-active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="hm-library-controls">
              <label htmlFor="hm-lib-filter" className="sr-only">
                Filter your library
              </label>
              <input
                id="hm-lib-filter"
                type="search"
                className="hm-input hm-lib-filter-input"
                placeholder="Filter library…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />

              {(activeTab === 'albums' || activeTab === 'tracks' || activeTab === 'offline') && (
                <div className="hm-view-toggle" role="group" aria-label="Layout mode">
                  <button
                    type="button"
                    className={`hm-icon-btn is-sm${viewMode === 'grid' ? ' is-active-icon' : ''}`}
                    onClick={() => setViewMode('grid')}
                    aria-label="Grid view"
                    aria-pressed={viewMode === 'grid'}
                  >
                    <LayoutGrid size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={`hm-icon-btn is-sm${viewMode === 'list' ? ' is-active-icon' : ''}`}
                    onClick={() => setViewMode('list')}
                    aria-label="List view"
                    aria-pressed={viewMode === 'list'}
                  >
                    <List size={15} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ALBUMS TAB */}
          {activeTab === 'albums' && (
            albums.length === 0 ? (
              <div className="hm-empty">
                <p className="hm-empty-title">No Albums in Your Library</p>
                <p className="hm-empty-body">
                  Discover independent artists or check for access updates to build your collection.
                </p>
                <div className="hm-empty-actions">
                  <button type="button" className="hm-btn is-primary" onClick={onBrowseCatalogue}>
                    Discover Music
                  </button>
                  <button type="button" className="hm-btn" onClick={onSyncGrants} disabled={!online}>
                    Check for access updates
                  </button>
                </div>
              </div>
            ) : viewMode === 'grid' ? (
              <div className="hm-album-grid">
                {albums.map((album) => {
                  const allOffline = album.tracks.every((t) => t.offline_ready);
                  const hasPermanent = album.tracks.some(
                    (t) => t.grant_kind === 'perpetual-personal',
                  );
                  const hasPlayable = album.tracks.some((t) => t.playable);
                  const caption = allOffline
                    ? 'Available offline'
                    : hasPermanent
                      ? 'Permanent access'
                      : 'Streaming access';

                  return (
                    <article key={album.albumId} className="hm-album-card">
                      <div className="hm-card-cover-wrap">
                        <button
                          type="button"
                          className="hm-card-cover-btn"
                          onClick={() => onOpenAlbum(album.albumId)}
                          aria-label={`Open ${album.albumTitle}`}
                        >
                          <Artwork
                            albumId={album.albumId}
                            alt={album.albumTitle}
                            size="square"
                          />
                        </button>
                        {hasPlayable && (
                          <button
                            type="button"
                            className="hm-card-play-fab"
                            onClick={() => onPlayAlbum(album.albumId)}
                            aria-label={`Play ${album.albumTitle}`}
                          >
                            <Play size={17} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        className="hm-card-title-btn"
                        onClick={() => onOpenAlbum(album.albumId)}
                      >
                        {album.albumTitle}
                      </button>
                      <button
                        type="button"
                        className="hm-card-sub-btn"
                        onClick={() => onOpenArtist(album.artistAgent)}
                      >
                        {album.artistName}
                      </button>
                      <span className={`hm-card-access-caption${allOffline ? ' is-offline' : ''}`}>
                        {(allOffline || hasPermanent) && <Check size={11} aria-hidden="true" />}
                        <span>{caption}</span>
                      </span>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="hm-track-list" role="list">
                {filteredTracks.map((track, idx) => (
                  <TrackRow
                    key={track.file_id}
                    menuId={`lib:${track.file_id}`}
                    indexLabel={idx + 1}
                    fileId={track.file_id}
                    title={track.title}
                    artistName={track.artist_name}
                    artistAgent={track.artist_agent}
                    albumId={track.album_id}
                    albumTitle={track.album_title}
                    durationMs={track.duration_ms}
                    trackKey={track.track_key}
                    libTrack={track}
                    verifiedMap={verifiedMap}
                    player={player}
                    pendingSeek={pendingSeek}
                    menuActions={menuActions}
                    showAlbum
                    onPlay={onPlay}
                    onSeekFrame={onSeekFrame}
                    onOpenArtist={onOpenArtist}
                    onOpenAlbum={onOpenAlbum}
                  />
                ))}
              </div>
            )
          )}

          {activeTab === 'purchased' && <div className="hm-panel hm-commerce">
            <h2 className="hm-section-heading">Artist-confirmed purchases</h2>
            <p>Album tracks share one total. Check settlement in Unyt history.</p>
            {filteredTracks.map(t => {
              const receipt = t.purchase_receipt!;
              return <details key={t.file_id}>
                <summary>{t.title} · {receipt.price} {receipt.unit}</summary>
                <p>Memo · {receipt.product} {receipt.reference}</p>
              </details>;
            })}
          </div>}
          {(activeTab === 'tracks' || activeTab === 'purchased' || activeTab === 'offline') && (
            filteredTracks.length === 0 ? (
              <div className="hm-empty">
                <p className="hm-empty-title">
                  {activeTab === 'offline' ? 'No Offline Music Yet' : 'No Matching Tracks'}
                </p>
                <p className="hm-empty-body">
                  {activeTab === 'offline'
                    ? 'Save any permanent-access track for offline listening from its ⋯ menu.'
                    : 'Clear your filter or discover new independent releases.'}
                </p>
                <div className="hm-empty-actions">
                  {query.trim() && (
                    <button type="button" className="hm-btn" onClick={() => setQuery('')}>
                      Clear Filter
                    </button>
                  )}
                  <button type="button" className="hm-btn is-primary" onClick={onBrowseCatalogue}>
                    Discover Music
                  </button>
                </div>
              </div>
            ) : viewMode === 'grid' && activeTab === 'offline' ? (
              <div className="hm-album-grid">
                {filteredTracks.map((track) => {
                  const status = getTrackAccessSummary(track, verifiedMap);
                  return (
                    <article key={track.file_id} className="hm-album-card">
                      <div className="hm-card-cover-wrap">
                        <button
                          type="button"
                          className="hm-card-cover-btn"
                          onClick={() => onPlay(track.file_id)}
                          aria-label={`Play ${track.title}`}
                        >
                          <Artwork albumId={track.album_id} alt={track.title} size="square" />
                        </button>
                        <button
                          type="button"
                          className="hm-card-play-fab"
                          onClick={() => onPlay(track.file_id)}
                          aria-label={`Play ${track.title}`}
                        >
                          <Play size={17} aria-hidden="true" />
                        </button>
                      </div>
                      <button
                        type="button"
                        className="hm-card-title-btn"
                        onClick={() => onPlay(track.file_id)}
                      >
                        {track.title}
                      </button>
                      <button
                        type="button"
                        className="hm-card-sub-btn"
                        onClick={() => onOpenArtist(track.artist_agent)}
                      >
                        {track.artist_name}
                      </button>
                      <span className="hm-card-access-caption is-offline">
                        <Check size={11} aria-hidden="true" />
                        <span>{status.shortLabel}</span>
                      </span>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="hm-track-list" role="list">
                {filteredTracks.map((track, idx) => (
                  <TrackRow
                    key={track.file_id}
                    menuId={`lib:${activeTab}:${track.file_id}`}
                    indexLabel={idx + 1}
                    fileId={track.file_id}
                    title={track.title}
                    artistName={track.artist_name}
                    artistAgent={track.artist_agent}
                    albumId={track.album_id}
                    albumTitle={track.album_title}
                    durationMs={track.duration_ms}
                    trackKey={track.track_key}
                    libTrack={track}
                    verifiedMap={verifiedMap}
                    player={player}
                    pendingSeek={pendingSeek}
                    menuActions={menuActions}
                    showAlbum
                    onPlay={onPlay}
                    onSeekFrame={onSeekFrame}
                    onOpenArtist={onOpenArtist}
                    onOpenAlbum={onOpenAlbum}
                  />
                ))}
              </div>
            )
          )}

          {/* ARTISTS TAB */}
          {activeTab === 'artists' && (
            libraryArtists.length === 0 ? (
              <div className="hm-empty">No artists in your library yet.</div>
            ) : (
              <div className="hm-artist-rail is-grid">
                {libraryArtists.map((artist) => (
                  <button
                    key={artist.agent}
                    type="button"
                    className="hm-artist-circle-card"
                    onClick={() => onOpenArtist(artist.agent)}
                  >
                    <Artwork
                      albumId={artist.albumId}
                      alt={artist.name}
                      size="lg"
                      shape="circle"
                    />
                    <span className="hm-artist-circle-name">{artist.name}</span>
                    <span className="hm-artist-circle-sub">
                      {artist.trackCount} {artist.trackCount === 1 ? 'track' : 'tracks'}
                    </span>
                  </button>
                ))}
              </div>
            )
          )}

          {/* PLAYLISTS TAB */}
          {activeTab === 'playlists' && (
            filteredPlaylists.length === 0 ? (
              <div className="hm-empty">No playlists yet.</div>
            ) : (
              <div className="hm-album-grid">
                {filteredPlaylists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    className="hm-album-card is-button-card"
                    onClick={() => onOpenPlaylist(pl.id)}
                  >
                    <PlaylistCollage
                      trackIds={pl.tracks}
                      libraryById={libraryById}
                      name={pl.name}
                      size="md"
                    />
                    <span className="hm-card-title-btn">{pl.name}</span>
                    <span className="hm-card-sub-static">
                      {pl.tracks.length} {pl.tracks.length === 1 ? 'track' : 'tracks'}
                    </span>
                  </button>
                ))}
              </div>
            )
          )}

          {/* Clean clickable Offline Storage Summary Row at Bottom */}
          <button
              hidden={!supports('offlineDownload')}
            type="button"
            className="hm-storage-summary-row"
            onClick={onOpenStorageModal}
          >
            <div className="hm-storage-summary-left">
              <span className="hm-storage-summary-icon" aria-hidden="true">
                <HardDrive size={18} />
              </span>
              <div className="hm-storage-summary-text">
                <span className="hm-storage-summary-title">Music stored on this device</span>
                <span className="hm-meta-line hm-tabular">
                  {storageStats
                    ? `${formatBytes(storageStats.accounted_bytes)} used · ${offlineTrackCount} ${offlineTrackCount === 1 ? 'track' : 'tracks'} offline`
                    : `${offlineTrackCount} tracks offline`}
                </span>
              </div>
            </div>
            <span className="hm-storage-summary-action">
              <span>Manage</span>
              <ChevronRight size={16} aria-hidden="true" />
            </span>
          </button>
        </>
      )}
    </section>
  );
}
