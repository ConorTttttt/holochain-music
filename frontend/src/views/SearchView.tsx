import type { FormEvent } from 'react';
import { Search } from 'lucide-react';
import type {
  CatalogueTrack,
  LibraryTrack,
  OfflineVerifyResult,
  PlayerStatus,
} from '../types/api';
import type { PendingSeek } from '../utils/musicLogic';
import type { TrackMenuActions } from '../components/TrackActionMenu';
import { TrackRow } from '../components/TrackRow';

interface SearchViewProps {
  query: string;
  searchDraft: string;
  tracks: CatalogueTrack[];
  loading: boolean;
  libraryById: ReadonlyMap<string, LibraryTrack>;
  verifiedMap: ReadonlyMap<string, OfflineVerifyResult>;
  player: PlayerStatus | null;
  pendingSeek: PendingSeek | null;
  selfAgent: string | null;
  menuActions: TrackMenuActions;
  onSearchDraftChange: (value: string) => void;
  onSearchSubmit: (value: string) => void;
  onPlay: (fileId: string) => void;
  onSeekFrame: (frame: number) => void;
  onOpenRequestAccess: (track: CatalogueTrack) => void;
  onOpenArtist: (agent: string) => void;
  onOpenAlbum: (albumId: string) => void;
  onBrowseCatalogue: () => void;
}

export function SearchView({
  query,
  searchDraft,
  tracks,
  loading,
  libraryById,
  verifiedMap,
  player,
  pendingSeek,
  selfAgent,
  menuActions,
  onSearchDraftChange,
  onSearchSubmit,
  onPlay,
  onSeekFrame,
  onOpenRequestAccess,
  onOpenArtist,
  onOpenAlbum,
  onBrowseCatalogue,
}: SearchViewProps) {
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (searchDraft.trim().length >= 2) {
      onSearchSubmit(searchDraft.trim());
    }
  };

  return (
    <section>
      <div className="hm-page-header">
        <div>
          <h1 className="hm-page-title">Search</h1>
          <p className="hm-page-subtitle">
            {query
              ? `Results for "${query}" (${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'})`
              : 'Find independent artists, albums, and lossless tracks.'}
          </p>
        </div>
      </div>

      <form className="hm-inline-search-form" onSubmit={handleSubmit}>
        <Search size={16} className="hm-search-icon" aria-hidden="true" />
        <label htmlFor="hm-page-search-input" className="sr-only">
          Search music
        </label>
        <input
          id="hm-page-search-input"
          type="search"
          className="hm-input hm-inline-search-input"
          placeholder="Search artists, albums, tracks…"
          value={searchDraft}
          onChange={(e) => onSearchDraftChange(e.target.value)}
        />
        <button
          type="submit"
          className="hm-btn is-primary"
          disabled={searchDraft.trim().length < 2}
        >
          Search
        </button>
      </form>

      {!query ? (
        <div className="hm-empty">
          <p className="hm-empty-title">Search the Catalogue</p>
          <p className="hm-empty-body">
            Enter at least two characters to search tracks, albums, and independent artists.
          </p>
          <div className="hm-empty-actions">
            <button type="button" className="hm-btn is-primary" onClick={onBrowseCatalogue}>
              Browse Discover
            </button>
          </div>
        </div>
      ) : loading ? (
        <div className="hm-empty">Searching…</div>
      ) : tracks.length === 0 ? (
        <div className="hm-empty">
          <p className="hm-empty-title">No Results for &ldquo;{query}&rdquo;</p>
          <p className="hm-empty-body">
            Try searching another track title, artist name, or album release.
          </p>
          <div className="hm-empty-actions">
            <button type="button" className="hm-btn is-primary" onClick={onBrowseCatalogue}>
              Explore Discover
            </button>
          </div>
        </div>
      ) : (
        <div className="hm-track-list" role="list" aria-label="Search results">
          {tracks.map((track, idx) => (
            <TrackRow
              key={track.file_id}
              menuId={`search:${track.file_id}`}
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
      )}
    </section>
  );
}
