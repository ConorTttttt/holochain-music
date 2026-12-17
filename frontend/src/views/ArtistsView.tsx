import { splitProfile } from '../utils/offers';
import { ArtistOffers } from '../components/Commerce';
import { useState } from 'react';
import { Check, ChevronRight, Copy, KeyRound, Play, Upload } from 'lucide-react';
import type {
  ArtistDetailResponse,
  ArtistSummary,
  CatalogueTrack,
  LibraryTrack,
  OfflineVerifyResult,
  PlayerStatus,
} from '../types/api';
import {
  sortAlbumTracks,
  truncateAgentKey,
  type PendingSeek,
} from '../utils/musicLogic';
import { Artwork } from '../components/Artwork';
import { ArtistDetailSkeleton, ArtistsSkeleton } from '../components/Skeletons';
import type { TrackMenuActions } from '../components/TrackActionMenu';
import { TrackRow } from '../components/TrackRow';

interface ArtistsGridViewProps {
  artists: ArtistSummary[];
  loading: boolean;
  onSelectArtist: (agent: string) => void;
  onGoPublish?: () => void;
}

export function ArtistsGridView({
  artists,
  loading,
  onSelectArtist,
  onGoPublish,
}: ArtistsGridViewProps) {
  return (
    <section>
      <div className="hm-page-header">
        <div>
          <h1 className="hm-page-title">Independent Artists</h1>
          <p className="hm-page-subtitle">
            Creators publishing lossless music directly to listeners.
          </p>
        </div>
        <span className="hm-meta-line hm-tabular">{artists.length} artists</span>
      </div>

      {loading && artists.length === 0 ? (
        <ArtistsSkeleton />
      ) : artists.length === 0 ? (
        <div className="hm-empty">
          <p className="hm-empty-title">No Artists Yet</p>
          <p className="hm-empty-body">
            {onGoPublish ? 'Publish your artist profile and first release from Artist Studio.' : 'Artists will appear here when their profiles are available.'}
          </p>
          <div className="hm-empty-actions">
            <button type="button" className="hm-btn is-primary" onClick={onGoPublish} hidden={!onGoPublish}>
              <Upload size={14} aria-hidden="true" />
              <span>Open Artist Studio</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="hm-artist-grid">
          {artists.map((artist) => (
            <button
              key={artist.agent}
              type="button"
              className="hm-artist-card"
              onClick={() => onSelectArtist(artist.agent)}
            >
              <div className="hm-artist-card-head">
                <Artwork
                  albumId={artist.avatar_album_id}
                  alt={artist.display_name}
                  size="md"
                  shape="circle"
                />
                <div className="hm-track-row-info">
                  <span className="hm-track-row-title">{artist.display_name}</span>
                  <span className="hm-meta-line">
                    {artist.genre || 'Independent Artist'}
                  </span>
                </div>
              </div>
              <p className="hm-artist-bio">
                {artist.biography || 'Independent artist publishing lossless releases on Holochain Music.'}
              </p>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

interface ArtistDetailViewProps {
  refresh: () => Promise<void>;
  canOrder: boolean;
  agent: string;
  detail: ArtistDetailResponse | null;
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
  onOpenAlbum: (albumId: string) => void;
  onBrowseCatalogue: () => void;
  onCopyText: (label: string, value: string) => void;
}

export function ArtistDetailView({
  refresh, canOrder, agent,
  detail,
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
  onOpenAlbum,
  onBrowseCatalogue,
  onCopyText,
}: ArtistDetailViewProps) {
  const [copiedAgent, setCopiedAgent] = useState(false);

  const handleCopyAgent = () => {
    onCopyText('Artist identity', agent);
    setCopiedAgent(true);
    setTimeout(() => setCopiedAgent(false), 1800);
  };

  if (loading && !detail) {
    return <ArtistDetailSkeleton />;
  }

  const profile = detail?.profile;
  const albums = detail?.albums ?? [];
  const tracks = detail?.tracks ?? [];
  const heroAlbumId = profile?.avatar_album_id ?? albums[0]?.album_id ?? null;
  const featuredAlbum = albums[0] ?? null;
  const featuredAlbumTracks = featuredAlbum
    ? sortAlbumTracks(tracks.filter((t) => t.album_id === featuredAlbum.album_id))
    : [];

  return (
    <section className="hm-artist-page">
      <header className="hm-artist-banner">
        <Artwork
          albumId={heroAlbumId}
          alt={profile?.display_name || 'Artist avatar'}
          size="lg"
          shape="circle"
        />

        <div className="hm-artist-banner-body">
          <div className="hm-meta-line">
            <span>Artist</span>
            {profile?.genre && (
              <>
                <span aria-hidden="true">·</span>
                <span>{profile.genre}</span>
              </>
            )}
            {profile?.location && (
              <>
                <span aria-hidden="true">·</span>
                <span>{profile.location}</span>
              </>
            )}
          </div>

          <h1 className="hm-hero-title">{profile?.display_name || 'Unknown Artist'}</h1>
          {profile?.biography && <p className="hm-artist-lead-bio">{splitProfile(profile.biography).text}</p>}

          <div className="hm-identity-pill-row">
            <div className="hm-identity-pill" title={agent}>
              <span className="hm-identity-pill-label">Artist identity</span>
              <code className="hm-identity-pill-key hm-mono">{truncateAgentKey(agent, 9, 6)}</code>
              <button
                type="button"
                className="hm-identity-copy-btn"
                onClick={handleCopyAgent}
                aria-label="Copy artist identity"
              >
                {copiedAgent ? (
                  <>
                    <Check size={12} aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy size={12} aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </header>
      {canOrder && selfAgent && selfAgent !== agent && profile?.agent === agent && tracks.every(t => t.artist_agent === agent) &&
        <ArtistOffers key={agent + profile.biography} bio={profile.biography} tracks={tracks}
          library={libraryById} refresh={refresh} />}

      {/* Featured Release */}
      {featuredAlbum && (
        <div className="hm-home-section">
          <div className="hm-section-head">
            <h2 className="hm-section-heading">Featured Release</h2>
          </div>

          <article className="hm-artist-featured-card">
            <button
              type="button"
              className="hm-artist-featured-art"
              onClick={() => onOpenAlbum(featuredAlbum.album_id)}
              aria-label={`Open ${featuredAlbum.title}`}
            >
              <Artwork albumId={featuredAlbum.album_id} alt={featuredAlbum.title} size="lg" />
            </button>
            <div className="hm-artist-featured-info">
              <span className="hm-meta-line">
                {featuredAlbum.release_date || 'Release'} · {featuredAlbumTracks.length}{' '}
                {featuredAlbumTracks.length === 1 ? 'track' : 'tracks'}
              </span>
              <h3 className="hm-artist-featured-title">{featuredAlbum.title}</h3>
              <div className="hm-hero-actions">
                <button
                  type="button"
                  className="hm-btn is-primary is-sm is-pill"
                  onClick={() => onOpenAlbum(featuredAlbum.album_id)}
                >
                  <span>Explore release</span>
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
                {featuredAlbumTracks.some((t) => libraryById.get(t.file_id)?.playable) && (
                  <button
                    type="button"
                    className="hm-btn is-sm is-pill"
                    onClick={() => onPlayAlbum(featuredAlbum.album_id)}
                  >
                    <Play size={13} aria-hidden="true" />
                    <span>Play</span>
                  </button>
                )}
              </div>
            </div>
          </article>
        </div>
      )}

      {/* Discography */}
      {albums.length > 0 && (
        <div className="hm-home-section">
          <div className="hm-section-head">
            <h2 className="hm-section-heading">Discography</h2>
            <span className="hm-meta-line hm-tabular">
              {albums.length} {albums.length === 1 ? 'release' : 'releases'}
            </span>
          </div>

          <div className="hm-album-grid">
            {albums.map((album) => {
              const albumTracks = tracks.filter((t) => t.album_id === album.album_id);
              const hasPlayable = albumTracks.some((t) => libraryById.get(t.file_id)?.playable);
              return (
                <article key={album.album_id} className="hm-album-card">
                  <div className="hm-card-cover-wrap">
                    <button
                      type="button"
                      className="hm-card-cover-btn"
                      onClick={() => onOpenAlbum(album.album_id)}
                      aria-label={`Open ${album.title}`}
                    >
                      <Artwork albumId={album.album_id} alt={album.title} size="square" />
                    </button>
                    {hasPlayable ? (
                      <button
                        type="button"
                        className="hm-card-play-fab"
                        aria-label={`Play ${album.title}`}
                        onClick={() => onPlayAlbum(album.album_id)}
                      >
                        <Play size={17} aria-hidden="true" />
                      </button>
                    ) : albumTracks[0] ? (
                      <button
                        type="button"
                        className="hm-card-play-fab is-subtle"
                        aria-label={`Request access to ${album.title}`}
                        onClick={() => onOpenRequestAccess(albumTracks[0])}
                      >
                        <KeyRound size={15} aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="hm-card-title-btn"
                    onClick={() => onOpenAlbum(album.album_id)}
                  >
                    {album.title}
                  </button>
                  <span className="hm-card-sub-static">
                    {album.release_date || 'Album'} · {albumTracks.length}{' '}
                    {albumTracks.length === 1 ? 'track' : 'tracks'}
                  </span>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* Tracks */}
      {tracks.length > 0 && (
        <div className="hm-home-section">
          <div className="hm-section-head">
            <h2 className="hm-section-heading">Tracks</h2>
          </div>

          <div className="hm-track-list" role="list" aria-label="Artist tracks">
            {tracks.map((track, idx) => (
              <TrackRow
                key={track.file_id}
                menuId={`artist:${track.file_id}`}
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
                menuActions={{ ...menuActions, onOpenArtist: undefined }}
                showAlbum
                onPlay={onPlay}
                onSeekFrame={onSeekFrame}
                onOpenRequestAccess={onOpenRequestAccess}
                onOpenAlbum={onOpenAlbum}
              />
            ))}
          </div>
        </div>
      )}

      {albums.length === 0 && tracks.length === 0 && (
        <div className="hm-empty">
          <p className="hm-empty-title">No Published Releases Yet</p>
          <p className="hm-empty-body">This artist hasn&apos;t published any tracks yet.</p>
          <div className="hm-empty-actions">
            <button type="button" className="hm-btn is-primary" onClick={onBrowseCatalogue}>
              Discover Music
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
