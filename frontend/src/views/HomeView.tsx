import { useMemo } from 'react';
import { ChevronRight, KeyRound, Play, Sparkles } from 'lucide-react';
import type {
  ArtistSummary,
  CatalogueTrack,
  HistoryEntry,
  LibraryTrack,
} from '../types/api';
import { formatTotalDurationMs, groupTracksIntoAlbums } from '../utils/musicLogic';
import { Artwork } from '../components/Artwork';
import { BrowseSkeleton } from '../components/Skeletons';

interface HomeViewProps {
  online: boolean;
  loading: boolean;
  catalogueTracks: CatalogueTrack[];
  library: LibraryTrack[];
  libraryById: ReadonlyMap<string, LibraryTrack>;
  artists: ArtistSummary[];
  history: HistoryEntry[];
  onPlay: (fileId: string) => void;
  onPlayAlbum: (albumId: string) => void;
  onOpenAlbum: (albumId: string) => void;
  onOpenArtist: (agent: string) => void;
  onOpenRequestAccess: (track: CatalogueTrack) => void;
  onSeeAllRecent: () => void;
  onSeeAllDiscover: () => void;
  onSeeAllArtists: () => void;
  onGoLibrary: () => void;
}

export function HomeView({
  online,
  loading,
  catalogueTracks,
  library,
  libraryById,
  artists,
  history,
  onPlay,
  onPlayAlbum,
  onOpenAlbum,
  onOpenArtist,
  onOpenRequestAccess,
  onSeeAllRecent,
  onSeeAllDiscover,
  onSeeAllArtists,
  onGoLibrary,
}: HomeViewProps) {
  const albums = useMemo(() => {
    if (catalogueTracks.length > 0) return groupTracksIntoAlbums(catalogueTracks);
    return groupTracksIntoAlbums(library);
  }, [catalogueTracks, library]);

  const featuredAlbum = albums[0] ?? null;

  const recentlyPlayedItems = useMemo(() => {
    const seen = new Set<string>();
    const items: Array<{
      fileId: string;
      title: string;
      artistName: string;
      artistAgent: string;
      albumId: string | null;
      playable: boolean;
    }> = [];

    for (const entry of history) {
      if (seen.has(entry.key)) continue;
      const lib = libraryById.get(entry.key);
      seen.add(entry.key);
      items.push({
        fileId: entry.key,
        title: lib?.title ?? entry.title,
        artistName: lib?.artist_name ?? entry.artist_name,
        artistAgent: lib?.artist_agent ?? '',
        albumId: lib?.album_id ?? null,
        playable: Boolean(lib?.playable),
      });
      if (items.length >= 8) break;
    }

    if (items.length < 4) {
      for (const track of library) {
        if (!track.playable || seen.has(track.file_id)) continue;
        seen.add(track.file_id);
        items.push({
          fileId: track.file_id,
          title: track.title,
          artistName: track.artist_name,
          artistAgent: track.artist_agent,
          albumId: track.album_id,
          playable: true,
        });
        if (items.length >= 8) break;
      }
    }

    return items;
  }, [history, library, libraryById]);

  if (loading && albums.length === 0 && library.length === 0) {
    return (
      <section className="hm-home">
        <BrowseSkeleton />
      </section>
    );
  }

  if (!online && library.length === 0) {
    return (
      <section className="hm-home">
        <div className="hm-empty">
          <p className="hm-empty-title">Listening Offline</p>
          <p className="hm-empty-body">
            Open Your Library to play music saved on this device.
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

  const featuredHasPlayable = featuredAlbum
    ? featuredAlbum.tracks.some((t) => libraryById.get(t.file_id)?.playable)
    : false;

  return (
    <section className="hm-home">
      {/* Featured Release Hero */}
      {featuredAlbum && (
        <article className="hm-hero-release">
          <button
            type="button"
            className="hm-hero-art-btn"
            onClick={() => onOpenAlbum(featuredAlbum.albumId)}
            aria-label={`Explore ${featuredAlbum.albumTitle}`}
          >
            <Artwork
              albumId={featuredAlbum.albumId}
              alt={`${featuredAlbum.albumTitle} cover`}
              size="hero"
            />
          </button>

          <div className="hm-hero-body">
            <div className="hm-hero-kicker">
              <Sparkles size={13} aria-hidden="true" />
              <span>Featured Release</span>
            </div>
            <h1 className="hm-hero-title">{featuredAlbum.albumTitle}</h1>
            <div className="hm-hero-sub">
              <button
                type="button"
                className="hm-link-bright"
                onClick={() => onOpenArtist(featuredAlbum.artistAgent)}
              >
                {featuredAlbum.artistName}
              </button>
              <span aria-hidden="true">·</span>
              <span>
                {featuredAlbum.tracks.length}{' '}
                {featuredAlbum.tracks.length === 1 ? 'track' : 'tracks'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatTotalDurationMs(featuredAlbum.totalDurationMs)}</span>
              {featuredAlbum.formatLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Lossless</span>
                </>
              )}
            </div>

            <div className="hm-hero-actions">
              <button
                type="button"
                className="hm-btn is-primary is-pill"
                onClick={() => onOpenAlbum(featuredAlbum.albumId)}
              >
                <span>Explore release</span>
                <ChevronRight size={15} aria-hidden="true" />
              </button>
              {featuredHasPlayable && (
                <button
                  type="button"
                  className="hm-btn is-pill"
                  onClick={() => onPlayAlbum(featuredAlbum.albumId)}
                >
                  <Play size={14} aria-hidden="true" />
                  <span>Play</span>
                </button>
              )}
            </div>
          </div>
        </article>
      )}

      {/* Recently Played Horizontal Carousel */}
      {recentlyPlayedItems.length > 0 && (
        <div className="hm-home-section">
          <div className="hm-section-head">
            <h2 className="hm-section-heading">Recently Played</h2>
            <button type="button" className="hm-see-all-btn" onClick={onSeeAllRecent}>
              <span>See all</span>
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>

          <div className="hm-carousel" role="list" aria-label="Recently played tracks">
            {recentlyPlayedItems.map((item) => (
              <div key={item.fileId} role="listitem" className="hm-carousel-card">
                <div className="hm-card-cover-wrap">
                  <button
                    type="button"
                    className="hm-card-cover-btn"
                    onClick={() =>
                      item.playable
                        ? onPlay(item.fileId)
                        : item.albumId
                          ? onOpenAlbum(item.albumId)
                          : undefined
                    }
                    aria-label={`Play ${item.title}`}
                  >
                    <Artwork albumId={item.albumId} alt={item.title} size="square" />
                  </button>
                  {item.playable && (
                    <button
                      type="button"
                      className="hm-card-play-fab"
                      onClick={() => onPlay(item.fileId)}
                      aria-label={`Play ${item.title}`}
                    >
                      <Play size={17} aria-hidden="true" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  className="hm-card-title-btn"
                  onClick={() => (item.albumId ? onOpenAlbum(item.albumId) : onPlay(item.fileId))}
                >
                  {item.title}
                </button>
                <button
                  type="button"
                  className="hm-card-sub-btn"
                  onClick={() => item.artistAgent && onOpenArtist(item.artistAgent)}
                >
                  {item.artistName}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Discover Independent Artists Circular Row */}
      {artists.length > 0 && (
        <div className="hm-home-section">
          <div className="hm-section-head">
            <h2 className="hm-section-heading">Discover Independent Artists</h2>
            <button type="button" className="hm-see-all-btn" onClick={onSeeAllArtists}>
              <span>See all</span>
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>

          <div className="hm-artist-rail" role="list" aria-label="Independent artists">
            {artists.map((artist) => (
              <button
                key={artist.agent}
                type="button"
                role="listitem"
                className="hm-artist-circle-card"
                onClick={() => onOpenArtist(artist.agent)}
              >
                <Artwork
                  albumId={artist.avatar_album_id}
                  alt={artist.display_name}
                  size="lg"
                  shape="circle"
                />
                <span className="hm-artist-circle-name">{artist.display_name}</span>
                {artist.genre && (
                  <span className="hm-artist-circle-sub">{artist.genre}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* New Releases Grid */}
      {albums.length > 0 && (
        <div className="hm-home-section">
          <div className="hm-section-head">
            <h2 className="hm-section-heading">New Releases</h2>
            <button type="button" className="hm-see-all-btn" onClick={onSeeAllDiscover}>
              <span>See all</span>
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>

          <div className="hm-album-grid">
            {albums.map((album) => {
              const firstPlayable = album.tracks.find((t) => libraryById.get(t.file_id)?.playable);
              const firstCatalogue = catalogueTracks.find((t) => t.album_id === album.albumId);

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
                    {firstPlayable ? (
                      <button
                        type="button"
                        className="hm-card-play-fab"
                        onClick={() => onPlayAlbum(album.albumId)}
                        aria-label={`Play ${album.albumTitle}`}
                      >
                        <Play size={17} aria-hidden="true" />
                      </button>
                    ) : firstCatalogue ? (
                      <button
                        type="button"
                        className="hm-card-play-fab is-subtle"
                        onClick={() => onOpenRequestAccess(firstCatalogue)}
                        aria-label={`Request access to ${album.albumTitle}`}
                      >
                        <KeyRound size={15} aria-hidden="true" />
                      </button>
                    ) : null}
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
    </section>
  );
}
