import { useEffect, useMemo, useState } from 'react';
import { Check, KeyRound, Play, Shuffle, Sparkles } from 'lucide-react';
import { getArtworkObjectUrl } from '../api/apiClient';
import type {
  CatalogueTrack,
  LibraryTrack,
  OfflineVerifyResult,
  PlayerStatus,
} from '../types/api';
import {
  formatTotalDurationMs,
  sortAlbumTracks,
  type PendingSeek,
} from '../utils/musicLogic';
import {
  extractAmbientThemeFromBlobUrl,
  type AmbientThemeClass,
} from '../utils/waveformAndTheme';
import { Artwork } from '../components/Artwork';
import type { TrackMenuActions } from '../components/TrackActionMenu';
import { TrackRow } from '../components/TrackRow';

interface AlbumDetailViewProps {
  albumId: string;
  catalogueTracks: CatalogueTrack[];
  library: LibraryTrack[];
  libraryById: ReadonlyMap<string, LibraryTrack>;
  verifiedMap: ReadonlyMap<string, OfflineVerifyResult>;
  player: PlayerStatus | null;
  pendingSeek: PendingSeek | null;
  selfAgent: string | null;
  menuActions: TrackMenuActions;
  onPlay: (fileId: string) => void;
  onPlayTracks: (fileIds: string[], shuffle?: boolean) => void;
  onSeekFrame: (frame: number) => void;
  onOpenRequestAccess: (track: CatalogueTrack) => void;
  onOpenArtist: (agent: string) => void;
  onBackToDiscover: () => void;
}

export function AlbumDetailView({
  albumId,
  catalogueTracks,
  library,
  libraryById,
  verifiedMap,
  player,
  pendingSeek,
  selfAgent,
  menuActions,
  onPlay,
  onPlayTracks,
  onSeekFrame,
  onOpenRequestAccess,
  onOpenArtist,
  onBackToDiscover,
}: AlbumDetailViewProps) {
  const [heroTheme, setHeroTheme] = useState<AmbientThemeClass>('theme-ocean');

  useEffect(() => {
    let active = true;
    void getArtworkObjectUrl(albumId)
      .then((blobUrl) => extractAmbientThemeFromBlobUrl(blobUrl))
      .then((theme) => {
        if (active) setHeroTheme(theme);
      });
    return () => {
      active = false;
    };
  }, [albumId]);

  const tracks = useMemo(() => {
    const fromCatalogue = catalogueTracks.filter((t) => t.album_id === albumId);
    if (fromCatalogue.length > 0) return sortAlbumTracks(fromCatalogue);
    const fromLib: CatalogueTrack[] = library
      .filter((t) => t.album_id === albumId)
      .map((t) => ({
        key: t.track_key,
        file_id: t.file_id,
        track_id: t.file_id,
        title: t.title,
        artist_name: t.artist_name,
        artist_agent: t.artist_agent,
        album_id: t.album_id,
        album_title: t.album_title,
        duration_ms: t.duration_ms,
        track_number: t.track_number,
        disc_number: t.disc_number,
        format_label: t.format_label,
      }));
    return sortAlbumTracks(fromLib);
  }, [albumId, catalogueTracks, library]);

  if (tracks.length === 0) {
    return (
      <section>
        <div className="hm-empty">
          <p className="hm-empty-title">Release Not Found</p>
          <p className="hm-empty-body">
            This album is not currently available in your catalogue.
          </p>
          <div className="hm-empty-actions">
            <button type="button" className="hm-btn is-primary" onClick={onBackToDiscover}>
              Back to Discover
            </button>
          </div>
        </div>
      </section>
    );
  }

  const first = tracks[0];
  const totalDurationMs = tracks.reduce((sum, t) => sum + (t.duration_ms || 0), 0);
  const playableIds = tracks
    .filter((t) => libraryById.get(t.file_id)?.playable)
    .map((t) => t.file_id);
  const offlineCount = tracks.filter((t) => libraryById.get(t.file_id)?.offline_ready).length;
  const permanentCount = tracks.filter(
    (t) => libraryById.get(t.file_id)?.grant_kind === 'perpetual-personal',
  ).length;
  const formatLabel = tracks.find((t) => t.format_label)?.format_label || 'Lossless PCM';
  const lockedTrack = tracks.find((t) => !libraryById.get(t.file_id)?.playable);

  return (
    <section className="hm-album-page">
      <header className={`hm-album-hero ${heroTheme}`}>
        <div className="hm-album-hero-art">
          <Artwork
            albumId={albumId}
            alt={first.album_title || 'Album cover'}
            size="hero"
          />
        </div>

        <div className="hm-album-hero-body">
          <span className="hm-hero-kicker">Album</span>
          <h1 className="hm-hero-title">{first.album_title || 'Untitled Album'}</h1>
          <div className="hm-hero-sub">
            <button
              type="button"
              className="hm-link-bright"
              onClick={() => onOpenArtist(first.artist_agent)}
            >
              {first.artist_name}
            </button>
            <span aria-hidden="true">·</span>
            <span>
              {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatTotalDurationMs(totalDurationMs)}</span>
          </div>

          <div className="hm-hero-actions">
            {playableIds.length > 0 ? (
              <>
                <button
                  type="button"
                  className="hm-btn is-primary is-pill"
                  onClick={() => onPlayTracks(playableIds, false)}
                >
                  <Play size={15} aria-hidden="true" />
                  <span>Play</span>
                </button>
                {playableIds.length > 1 && (
                  <button
                    type="button"
                    className="hm-btn is-pill"
                    onClick={() => onPlayTracks(playableIds, true)}
                  >
                    <Shuffle size={15} aria-hidden="true" />
                    <span>Shuffle</span>
                  </button>
                )}
              </>
            ) : lockedTrack && lockedTrack.artist_agent !== selfAgent ? (
              <button
                type="button"
                className="hm-btn is-primary is-pill"
                onClick={() => onOpenRequestAccess(lockedTrack)}
              >
                <KeyRound size={15} aria-hidden="true" />
                <span>Request access</span>
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <div className="hm-track-list" role="list" aria-label={`${first.album_title || 'Album'} tracklist`}>
        {tracks.map((track) => (
          <TrackRow
            key={track.file_id}
            menuId={`album:${track.file_id}`}
            indexLabel={
              track.disc_number && track.disc_number > 1
                ? `${track.disc_number}-${track.track_number}`
                : track.track_number
            }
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
            showArtwork={false}
            onPlay={onPlay}
            onSeekFrame={onSeekFrame}
            onOpenRequestAccess={onOpenRequestAccess}
            onOpenArtist={onOpenArtist}
          />
        ))}
      </div>

      <footer className="hm-release-footnote">
        <div className="hm-release-footnote-row">
          <span className="hm-lossless-badge is-compact">
            <Sparkles size={11} aria-hidden="true" />
            <span>{formatLabel}</span>
          </span>

          {offlineCount === tracks.length ? (
            <span className="hm-footnote-status is-verified">
              <Check size={13} aria-hidden="true" />
              <span>All tracks available offline</span>
            </span>
          ) : permanentCount > 0 ? (
            <span className="hm-footnote-status">
              <Check size={13} aria-hidden="true" />
              <span>
                Permanent access to {permanentCount} of {tracks.length} tracks
              </span>
            </span>
          ) : (
            <span className="hm-meta-line">Direct artist release</span>
          )}
        </div>
      </footer>
    </section>
  );
}
