import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ListPlus,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { usePointerReorder } from '../hooks/usePointerReorder';
import type {
  LibraryTrack,
  OfflineVerifyResult,
  PlayerStatus,
  Playlist,
} from '../types/api';
import {
  formatTotalDurationMs,
  moveItemToEdge,
  type PendingSeek,
} from '../utils/musicLogic';
import { PlaylistCollage } from '../components/PlaylistCollage';
import type { TrackMenuActions } from '../components/TrackActionMenu';
import { TrackRow } from '../components/TrackRow';

interface PlaylistsViewProps {
  playlists: Playlist[];
  initialPlaylistId?: string | null;
  libraryById: ReadonlyMap<string, LibraryTrack>;
  verifiedMap: ReadonlyMap<string, OfflineVerifyResult>;
  player: PlayerStatus | null;
  pendingSeek: PendingSeek | null;
  menuActions: TrackMenuActions;
  onCreatePlaylist: (name: string) => Promise<void>;
  onRenamePlaylist: (playlistId: string, newName: string) => Promise<void>;
  onDeletePlaylist: (playlist: Playlist) => void;
  onUpdatePlaylistTracks: (playlistId: string, tracks: string[], silent?: boolean) => Promise<void>;
  onPlayPlaylist: (playlist: Playlist, shuffle?: boolean) => void;
  onQueuePlaylist: (playlist: Playlist) => void;
  onPlayTrack: (fileId: string) => void;
  onSeekFrame: (frame: number) => void;
  onOpenArtist: (agent: string) => void;
  onOpenAlbum: (albumId: string) => void;
  onBrowseCatalogue: () => void;
}

export function PlaylistsView({
  playlists,
  initialPlaylistId,
  libraryById,
  verifiedMap,
  player,
  pendingSeek,
  menuActions,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onUpdatePlaylistTracks,
  onPlayPlaylist,
  onQueuePlaylist,
  onPlayTrack,
  onSeekFrame,
  onOpenArtist,
  onOpenAlbum,
  onBrowseCatalogue,
}: PlaylistsViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    initialPlaylistId ?? playlists[0]?.id ?? null,
  );
  const [newName, setNewName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);

  useEffect(() => {
    if (initialPlaylistId && playlists.some((p) => p.id === initialPlaylistId)) {
      setSelectedId(initialPlaylistId);
    }
  }, [initialPlaylistId, playlists]);

  useEffect(() => {
    if (!headerMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-playlist-header-menu]')) return;
      setHeaderMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [headerMenuOpen]);

  const selectedPlaylist =
    playlists.find((p) => p.id === selectedId) ?? playlists[0] ?? null;

  const commitReorder = useCallback(
    (nextTracks: string[]) => {
      if (!selectedPlaylist) return;
      void onUpdatePlaylistTracks(selectedPlaylist.id, nextTracks, true);
    },
    [selectedPlaylist, onUpdatePlaylistTracks],
  );

  const { listRef, displayedItems, draggingIndex, handlePointerDown, handleKeyDown } =
    usePointerReorder({
      items: selectedPlaylist?.tracks ?? [],
      enabled: Boolean(selectedPlaylist && selectedPlaylist.tracks.length > 1),
      onCommit: commitReorder,
    });

  const totalDurationMs = useMemo(() => {
    if (!selectedPlaylist) return 0;
    return selectedPlaylist.tracks.reduce(
      (sum, fileId) => sum + (libraryById.get(fileId)?.duration_ms ?? 0),
      0,
    );
  }, [selectedPlaylist, libraryById]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    await onCreatePlaylist(trimmed);
    setNewName('');
  };

  const handleRenameSubmit = async (e: FormEvent, playlistId: string) => {
    e.preventDefault();
    const trimmed = renameDraft.trim();
    if (!trimmed) return;
    await onRenamePlaylist(playlistId, trimmed);
    setRenamingId(null);
  };

  return (
    <section className="hm-playlists-page">
      <div className="hm-page-header">
        <div>
          <h1 className="hm-page-title">Playlists</h1>
          <p className="hm-page-subtitle">
            Curate your listening sessions. Drag any track by its ⋮⋮ handle to reorder.
          </p>
        </div>
      </div>

      <div className="hm-playlist-layout">
        <div className="hm-panel hm-playlist-rail">
          <form className="hm-form" onSubmit={handleCreate}>
            <div className="hm-field">
              <label htmlFor="hm-new-playlist-name" className="hm-label">
                New Playlist
              </label>
              <div className="hm-inline-input-row">
                <input
                  id="hm-new-playlist-name"
                  type="text"
                  className="hm-input"
                  maxLength={120}
                  placeholder="Playlist name…"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
                <button
                  type="submit"
                  className="hm-btn is-primary"
                  disabled={!newName.trim()}
                  aria-label="Create playlist"
                >
                  <Plus size={15} aria-hidden="true" />
                  <span>Create</span>
                </button>
              </div>
            </div>
          </form>

          {playlists.length === 0 ? (
            <div className="hm-empty is-compact">
              <p className="hm-empty-title">No Playlists Yet</p>
              <p className="hm-empty-body">Create your first playlist above.</p>
            </div>
          ) : (
            <div className="hm-playlist-nav-list" role="navigation" aria-label="Your playlists">
              {playlists.map((pl) => {
                const isSelected = selectedPlaylist?.id === pl.id;
                return (
                  <button
                    key={pl.id}
                    type="button"
                    className="hm-playlist-nav-item"
                    aria-current={isSelected ? 'true' : undefined}
                    onClick={() => {
                      setSelectedId(pl.id);
                      setRenamingId(null);
                      setHeaderMenuOpen(false);
                    }}
                  >
                    <PlaylistCollage
                      trackIds={pl.tracks}
                      libraryById={libraryById}
                      name={pl.name}
                      size="sm"
                    />
                    <div className="hm-playlist-nav-text">
                      <span className="hm-truncate">{pl.name}</span>
                      <span className="hm-meta-line hm-tabular">
                        {pl.tracks.length} {pl.tracks.length === 1 ? 'track' : 'tracks'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="hm-playlist-detail">
          {!selectedPlaylist ? (
            <div className="hm-empty">
              <p className="hm-empty-title">Select or Create a Playlist</p>
              <p className="hm-empty-body">
                Pick a playlist from the list or create a new one, then add songs from any album or track menu.
              </p>
              <div className="hm-empty-actions">
                <button type="button" className="hm-btn is-primary" onClick={onBrowseCatalogue}>
                  Discover Music
                </button>
              </div>
            </div>
          ) : (
            <>
              <header className="hm-playlist-hero">
                <PlaylistCollage
                  trackIds={selectedPlaylist.tracks}
                  libraryById={libraryById}
                  name={selectedPlaylist.name}
                  size="lg"
                />

                <div className="hm-playlist-hero-body">
                  <span className="hm-hero-kicker">Playlist</span>
                  {renamingId === selectedPlaylist.id ? (
                    <form
                      className="hm-inline-input-row"
                      onSubmit={(e) => handleRenameSubmit(e, selectedPlaylist.id)}
                    >
                      <label htmlFor="hm-rename-pl" className="sr-only">
                        Rename playlist
                      </label>
                      <input
                        id="hm-rename-pl"
                        type="text"
                        className="hm-input"
                        maxLength={120}
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                      />
                      <button type="submit" className="hm-btn is-sm is-primary">
                        Save
                      </button>
                      <button
                        type="button"
                        className="hm-btn is-sm"
                        onClick={() => setRenamingId(null)}
                      >
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <h2 className="hm-hero-title">{selectedPlaylist.name}</h2>
                  )}

                  <div className="hm-hero-sub hm-tabular">
                    <span>
                      {selectedPlaylist.tracks.length}{' '}
                      {selectedPlaylist.tracks.length === 1 ? 'track' : 'tracks'}
                    </span>
                    {totalDurationMs > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatTotalDurationMs(totalDurationMs)}</span>
                      </>
                    )}
                  </div>

                  <div className="hm-hero-actions">
                    <button
                      type="button"
                      className="hm-btn is-primary is-pill"
                      disabled={selectedPlaylist.tracks.length === 0}
                      onClick={() => onPlayPlaylist(selectedPlaylist, false)}
                    >
                      <Play size={15} aria-hidden="true" />
                      <span>Play</span>
                    </button>

                    <button
                      type="button"
                      className="hm-btn is-pill"
                      disabled={selectedPlaylist.tracks.length < 2}
                      onClick={() => onPlayPlaylist(selectedPlaylist, true)}
                    >
                      <Shuffle size={15} aria-hidden="true" />
                      <span>Shuffle</span>
                    </button>

                    <div className="hm-menu-root" data-playlist-header-menu>
                      <button
                        type="button"
                        className={`hm-icon-btn hm-header-overflow-btn${headerMenuOpen ? ' is-open' : ''}`}
                        onClick={() => setHeaderMenuOpen((v) => !v)}
                        aria-label={`More options for ${selectedPlaylist.name}`}
                        aria-haspopup="menu"
                        aria-expanded={headerMenuOpen}
                      >
                        <MoreHorizontal size={18} aria-hidden="true" />
                      </button>

                      {headerMenuOpen && (
                        <div className="hm-menu-popover is-header-menu" role="menu">
                          <button
                            type="button"
                            className="hm-menu-item"
                            role="menuitem"
                            disabled={selectedPlaylist.tracks.length === 0}
                            onClick={() => {
                              onQueuePlaylist(selectedPlaylist);
                              setHeaderMenuOpen(false);
                            }}
                          >
                            <ListPlus size={14} aria-hidden="true" />
                            <span>Add to Up Next</span>
                          </button>
                          <button
                            type="button"
                            className="hm-menu-item"
                            role="menuitem"
                            onClick={() => {
                              setRenamingId(selectedPlaylist.id);
                              setRenameDraft(selectedPlaylist.name);
                              setHeaderMenuOpen(false);
                            }}
                          >
                            <Pencil size={14} aria-hidden="true" />
                            <span>Rename Playlist</span>
                          </button>
                          <div className="hm-menu-sep" role="separator" />
                          <button
                            type="button"
                            className="hm-menu-item is-danger"
                            role="menuitem"
                            onClick={() => {
                              onDeletePlaylist(selectedPlaylist);
                              setHeaderMenuOpen(false);
                            }}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                            <span>Delete Playlist</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </header>

              {selectedPlaylist.tracks.length === 0 ? (
                <div className="hm-empty">
                  <p className="hm-empty-title">This Playlist Is Empty</p>
                  <p className="hm-empty-body">
                    Use the ⋯ menu on any track or drag songs onto &ldquo;{selectedPlaylist.name}&rdquo; in the sidebar.
                  </p>
                  <div className="hm-empty-actions">
                    <button type="button" className="hm-btn is-primary" onClick={onBrowseCatalogue}>
                      Discover Music
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  ref={(el) => {
                    listRef.current = el;
                  }}
                  className="hm-track-list"
                  role="list"
                  aria-label={`${selectedPlaylist.name} tracks`}
                >
                  {displayedItems.map((fileId, idx) => {
                    const track = libraryById.get(fileId);
                    const title = track?.title ?? `Unavailable track (${fileId.slice(0, 8)})`;
                    return (
                      <TrackRow
                        key={`${fileId}-${idx}`}
                        menuId={`playlist:${selectedPlaylist.id}:${fileId}:${idx}`}
                        indexLabel={idx + 1}
                        reorderIndex={idx}
                        fileId={fileId}
                        title={title}
                        artistName={track?.artist_name ?? 'Unknown artist'}
                        artistAgent={track?.artist_agent ?? ''}
                        albumId={track?.album_id ?? null}
                        albumTitle={track?.album_title ?? null}
                        durationMs={track?.duration_ms ?? 0}
                        trackKey={track?.track_key ?? fileId}
                        libTrack={track}
                        verifiedMap={verifiedMap}
                        player={player}
                        pendingSeek={pendingSeek}
                        menuActions={menuActions}
                        showAlbum
                        reorderable={displayedItems.length > 1}
                        isDragging={draggingIndex === idx}
                        onReorderPointerDown={(e) => handlePointerDown(idx, e)}
                        onReorderKeyDown={(e) => handleKeyDown(idx, e)}
                        onMoveToTop={
                          idx > 0
                            ? () =>
                                void onUpdatePlaylistTracks(
                                  selectedPlaylist.id,
                                  moveItemToEdge(selectedPlaylist.tracks, idx, 'top'),
                                  true,
                                )
                            : undefined
                        }
                        onMoveToBottom={
                          idx < selectedPlaylist.tracks.length - 1
                            ? () =>
                                void onUpdatePlaylistTracks(
                                  selectedPlaylist.id,
                                  moveItemToEdge(selectedPlaylist.tracks, idx, 'bottom'),
                                  true,
                                )
                            : undefined
                        }
                        onRemoveFromPlaylist={() =>
                          void onUpdatePlaylistTracks(
                            selectedPlaylist.id,
                            selectedPlaylist.tracks.filter((_, i) => i !== idx),
                          )
                        }
                        onPlay={onPlayTrack}
                        onSeekFrame={onSeekFrame}
                        onOpenArtist={onOpenArtist}
                        onOpenAlbum={onOpenAlbum}
                      />
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
