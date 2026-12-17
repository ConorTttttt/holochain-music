import { useMemo, useState } from 'react';
import { KeyRound, Play, Upload } from 'lucide-react';
import type {
  CatalogueTrack,
  LibraryTrack,
  OfflineVerifyResult,
  PlayerStatus,
  SortDirection,
  TrackSortKey,
} from '../types/api';
import {
  groupTracksIntoAlbums,
  sortTracks,
  type PendingSeek,
} from '../utils/musicLogic';
import { Artwork } from '../components/Artwork';
import { BrowseSkeleton } from '../components/Skeletons';
import type { TrackMenuActions } from '../components/TrackActionMenu';
import { TrackRow } from '../components/TrackRow';

interface BrowseViewProps {
  online: boolean;
  tracks: CatalogueTrack[];
  loading: boolean;
  libraryById: ReadonlyMap<string, LibraryTrack>;
  verifiedMap: ReadonlyMap<string, OfflineVerifyResult>;
  player: PlayerStatus | null;
  pendingSeek: PendingSeek | null;
  selfAgent: string | null;
  menuActions: TrackMenuActions;
  onPlay: (fileId: string) => void;
  onPlayAlbum: (albumId: string) => void;
  onSeekFrame: (frame: number) => void;
  onOpenRequestAccess: (track: CatalogueTrack) => void;
  onOpenArtist: (agent: string) => void;
  onOpenAlbum: (albumId: string) => void;
  onGoLibrary: () => void;
  onGoPublish?: () => void;
  onSyncGrants: () => void;
}

export function BrowseView({
  online,
  tracks,
  loading,
  libraryById,
  verifiedMap,
  player,
  pendingSeek,
  selfAgent,
  menuActions,
  onPlay,
  onPlayAlbum,
  onSeekFrame,
  onOpenRequestAccess,
  onOpenArtist,
  onOpenAlbum,
  onGoLibrary,
  onGoPublish,
  onSyncGrants,
}: BrowseViewProps) {
  const [sortBy, setSortBy] = useState<TrackSortKey>('default');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');

  const albums = useMemo(() => groupTracksIntoAlbums(tracks), [tracks]);
  const sortedTracks = useMemo(
    () => sortTracks(tracks, sortBy, sortDir, libraryById, verifiedMap),
    [tracks, sortBy, sortDir, libraryById, verifiedMap],
  );

  if (!online) {
    return (
      <section>
        <div className="hm-page-header">
          <div>
            <h1 className="hm-page-title">Discover</h1>
            <p className="hm-page-subtitle">
              Connect to browse new releases. Music stored on this device remains ready in Your Library.
            </p>
          </div>
        </div>
        <div className="hm-empty">
          <p className="hm-empty-title">You&apos;re Offline</p>
          <p className="hm-empty-body">
            Open Your Library to listen to tracks saved on this device.
          </p>
          <div className="hm-empty-actions">
            <button type="button" className="hm-btn is-primary" onClick={onGoLibrary}>
              Open Your Library
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section>
      <div className="hm-page-header">
        <div>
          <h1 className="hm-page-title">Discover</h1>
          <p className="hm-page-subtitle">
            Lossless albums and singles shared directly by independent artists.
          </p>
        </div>
        <span className="hm-meta-line hm-tabular">
          {albums.length} releases · {tracks.length} tracks
        </span>
      </div>

      {loading && tracks.length === 0 ? (
        <BrowseSkeleton />
      ) : tracks.length === 0 ? (
        <div className="hm-empty">
          <p className="hm-empty-title">No Releases Yet</p>
          <p className="hm-empty-body">
            {onGoPublish ? 'Check for access updates or publish your own lossless release from Artist Studio.' : 'Check for access updates or reconnect to discover music.'}
          </p>
          <div className="hm-empty-actions">
            <button type="button" className="hm-btn is-primary" onClick={onGoPublish} hidden={!onGoPublish}>
              <Upload size={14} aria-hidden="true" />
              <span>Publish a release</span>
            </button>
            <button type="button" className="hm-btn" onClick={onSyncGrants}>
              Check for access updates
            </button>
          </div>
        </div>
      ) : (
        <>
          {albums.length > 0 && (
            <div className="hm-home-section">
              <div className="hm-section-head">
                <h2 className="hm-section-heading">Featured Releases</h2>
              </div>
              <div className="hm-album-grid">
                {albums.map((album) => {
                  const hasPlayable = album.tracks.some((t) => libraryById.get(t.file_id)?.playable);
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
                            alt={`${album.albumTitle} album cover`}
                            size="square"
                          />
                        </button>
                        {hasPlayable ? (
                          <button
                            type="button"
                            className="hm-card-play-fab"
                            aria-label={`Play ${album.albumTitle}`}
                            onClick={() => onPlayAlbum(album.albumId)}
                          >
                            <Play size={17} aria-hidden="true" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="hm-card-play-fab is-subtle"
                            aria-label={`Request access to ${album.albumTitle}`}
                            onClick={() => onOpenRequestAccess(album.tracks[0])}
                          >
                            <KeyRound size={15} aria-hidden="true" />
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
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          <div className="hm-home-section">
            <div className="hm-section-head">
              <h2 className="hm-section-heading">All Tracks</h2>
              <div className="hm-inline-sort">
                <label htmlFor="hm-discover-sort" className="sr-only">
                  Sort tracks
                </label>
                <select
                  id="hm-discover-sort"
                  className="hm-select is-compact"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value as TrackSortKey);
                    setSortDir('asc');
                  }}
                >
                  <option value="default">Featured order</option>
                  <option value="title">Title (A–Z)</option>
                  <option value="artist">Artist (A–Z)</option>
                  <option value="album">Album (A–Z)</option>
                  <option value="status">Access</option>
                  <option value="duration">Duration</option>
                </select>
              </div>
            </div>

            <div className="hm-track-list" role="list" aria-label="Discover tracks">
              {sortedTracks.map((track, idx) => (
                <TrackRow
                  key={track.file_id}
                  menuId={`discover:${track.file_id}`}
                  indexLabel={idx + 1}
                  fileId={track.file_id}
                  title={track.title}
                  artistName={track.artist_name}
                  artistAgent={track.artist_agent}
                  albumId={track.album_id}
                  albumTitle={track.album_title}
                  durationMs={track.duration_ms}
                  trackKey={track.key}
                  libTrack={libraryById.get(track.file_id)}
                  catalogueTrack={track}
                  verifiedMap={verifiedMap}
                  player={player}
                  pendingSeek={pendingSeek}
                  selfAgent={selfAgent}
                  menuActions={menuActions}
                  showAlbum
                  onPlay={onPlay}
                  onSeekFrame={onSeekFrame}
                  onOpenRequestAccess={onOpenRequestAccess}
                  onOpenArtist={onOpenArtist}
                  onOpenAlbum={onOpenAlbum}
                />
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
