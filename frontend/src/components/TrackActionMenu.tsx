import { supports } from '../api/capabilities';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';
import {
  ArrowDownToLine,
  ArrowUpToLine,
  ChevronLeft,
  ChevronRight,
  Disc3,
  Download,
  FileOutput,
  Heart,
  KeyRound,
  ListEnd,
  ListMusic,
  ListPlus,
  ListStart,
  MoreHorizontal,
  Plus,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import type { CatalogueTrack, LibraryTrack, Playlist } from '../types/api';

interface TrackMenuContextValue {
  openMenuId: string | null;
  openMenu: (id: string) => void;
  closeMenu: () => void;
  toggleMenu: (id: string) => void;
}

const TrackMenuContext = createContext<TrackMenuContextValue>({
  openMenuId: null,
  openMenu: () => {},
  closeMenu: () => {},
  toggleMenu: () => {},
});

export function TrackMenuProvider({ children }: { children: ReactNode }) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const openMenu = useCallback((id: string) => setOpenMenuId(id), []);
  const closeMenu = useCallback(() => setOpenMenuId(null), []);
  const toggleMenu = useCallback((id: string) => {
    setOpenMenuId((prev) => (prev === id ? null : id));
  }, []);

  useEffect(() => {
    if (!openMenuId) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-track-menu-root]')) return;
      setOpenMenuId(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpenMenuId(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenuId]);

  return (
    <TrackMenuContext.Provider value={{ openMenuId, openMenu, closeMenu, toggleMenu }}>
      {children}
    </TrackMenuContext.Provider>
  );
}

export function useTrackContextMenu() {
  const { openMenuId, openMenu } = useContext(TrackMenuContext);
  const handleRowContextMenu = useCallback(
    (menuId: string, e: ReactMouseEvent) => {
      e.preventDefault();
      openMenu(menuId);
    },
    [openMenu],
  );
  return { openMenuId, handleRowContextMenu };
}

export interface TrackMenuActions {
  playlists: Playlist[];
  online: boolean;
  selfAgent: string | null;
  favouriteIds: ReadonlySet<string>;
  onToggleFavourite: (fileId: string) => void;
  onPlayNext: (fileId: string) => void;
  onAddToQueue: (fileId: string) => void;
  onAddTrackToPlaylist: (playlistId: string, fileId: string) => void;
  onOpenAddToPlaylistModal: (track: LibraryTrack) => void;
  onDownload: (fileId: string) => void;
  onVerifyOffline: (fileId: string) => void;
  onOpenExportWav: (track: LibraryTrack) => void;
  onRequestRemoveDownload: (track: LibraryTrack) => void;
  onOpenRequestPerpetual: (track: CatalogueTrack) => void;
  onOpenArtist?: (agent: string) => void;
  onOpenAlbum?: (albumId: string) => void;
}

interface TrackActionMenuProps {
  menuId: string;
  title: string;
  fileId: string;
  artistAgent: string;
  artistName: string;
  albumId: string | null;
  albumTitle: string | null;
  durationMs: number;
  trackKey: string;
  libTrack?: LibraryTrack;
  actions: TrackMenuActions;
  onMoveToTop?: () => void;
  onMoveToBottom?: () => void;
  onRemoveFromPlaylist?: () => void;
}

export function TrackActionMenu({
  menuId,
  title,
  fileId,
  artistAgent,
  artistName,
  albumId,
  albumTitle,
  durationMs,
  trackKey,
  libTrack,
  actions,
  onMoveToTop,
  onMoveToBottom,
  onRemoveFromPlaylist,
}: TrackActionMenuProps) {
  const { openMenuId, toggleMenu, closeMenu } = useContext(TrackMenuContext);
  const [showingPlaylists, setShowingPlaylists] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const isOpen = openMenuId === menuId;

  useEffect(() => {
    if (!isOpen) {
      setShowingPlaylists(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      setOpenUpward(window.innerHeight - rect.bottom < 320);
    }
  }, [isOpen]);

  const isPlayable = Boolean(libTrack?.playable);
  const isPerpetual = libTrack?.grant_kind === 'perpetual-personal';
  const isOffline = Boolean(libTrack?.offline_ready);
  const isDownloading =
    libTrack?.download !== null &&
    libTrack?.download !== undefined &&
    (libTrack.download.state === 'downloading' || libTrack.download.state === 'retrying');
  const isSelf = artistAgent === actions.selfAgent;
  const isFavourite = actions.favouriteIds.has(fileId);

  const syntheticLibTrack: LibraryTrack = libTrack ?? {
    file_id: fileId,
    track_key: trackKey,
    title,
    artist_name: artistName,
    artist_agent: artistAgent,
    album_title: albumTitle,
    album_id: albumId,
    duration_ms: durationMs,
    track_number: 1,
    grant_kind: null,
    requested: null,
    request_queued: false,
    complete: false,
    playable: false,
    grant_expires_at: null,
    offline_ready: false,
    download: null,
  };

  const syntheticCatalogueTrack: CatalogueTrack = {
    key: trackKey,
    file_id: fileId,
    track_id: fileId,
    title,
    artist_name: artistName,
    artist_agent: artistAgent,
    album_id: albumId,
    album_title: albumTitle,
    duration_ms: durationMs,
    track_number: 1,
  };

  return (
    <div className="hm-menu-root" data-track-menu-root>
      <button
        ref={triggerRef}
        type="button"
        className={`hm-icon-btn hm-menu-trigger${isOpen ? ' is-open' : ''}`}
        aria-label={`More actions for ${title}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={(e) => {
          e.stopPropagation();
          toggleMenu(menuId);
        }}
      >
        <MoreHorizontal size={16} aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          className={`hm-menu-popover${openUpward ? ' is-upward' : ''}`}
          role="menu"
          aria-label={`Actions for ${title}`}
          onClick={(e) => e.stopPropagation()}
        >
          {showingPlaylists ? (
            <>
              <button
                type="button"
                className="hm-menu-item is-back-header"
                role="menuitem"
                onClick={() => setShowingPlaylists(false)}
              >
                <ChevronLeft size={14} aria-hidden="true" />
                <span>Add to Playlist</span>
              </button>
              <div className="hm-menu-sep" role="separator" />
              <div className="hm-menu-sublist">
                {actions.playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    className="hm-menu-item"
                    role="menuitem"
                    onClick={() => {
                      actions.onAddTrackToPlaylist(pl.id, fileId);
                      closeMenu();
                    }}
                  >
                    <ListMusic size={14} aria-hidden="true" />
                    <span className="hm-truncate">{pl.name}</span>
                  </button>
                ))}
                {actions.playlists.length === 0 && (
                  <div className="hm-menu-empty">No playlists yet</div>
                )}
              </div>
              <div className="hm-menu-sep" role="separator" />
              <button
                type="button"
                className="hm-menu-item is-accent"
                role="menuitem"
                onClick={() => {
                  actions.onOpenAddToPlaylistModal(syntheticLibTrack);
                  closeMenu();
                }}
              >
                <Plus size={14} aria-hidden="true" />
                <span>New Playlist…</span>
              </button>
            </>
          ) : (
            <>
              <button
              hidden={!supports('playlists')}
                type="button"
                className="hm-menu-item"
                role="menuitem"
                onClick={() => {
                  actions.onToggleFavourite(fileId);
                  closeMenu();
                }}
              >
                <Heart size={14} aria-hidden="true" />
                <span>{isFavourite ? 'Remove from Favourites' : 'Save to Favourites'}</span>
              </button>

              {isPlayable && (
                <>
                  <button
                    type="button"
                    className="hm-menu-item"
                    role="menuitem"
                    onClick={() => {
                      actions.onPlayNext(fileId);
                      closeMenu();
                    }}
                  >
                    <ListStart size={14} aria-hidden="true" />
                    <span>Play Next</span>
                  </button>

                  <button
                    type="button"
                    className="hm-menu-item"
                    role="menuitem"
                    onClick={() => {
                      actions.onAddToQueue(fileId);
                      closeMenu();
                    }}
                  >
                    <ListEnd size={14} aria-hidden="true" />
                    <span>Add to Up Next</span>
                  </button>
                </>
              )}

              <button
              hidden={!supports('playlists')}
                type="button"
                className="hm-menu-item is-submenu-trigger"
                role="menuitem"
                aria-haspopup="menu"
                onClick={() => setShowingPlaylists(true)}
              >
                <ListPlus size={14} aria-hidden="true" />
                <span>Add to Playlist</span>
                <ChevronRight size={14} className="hm-menu-chevron" aria-hidden="true" />
              </button>

              {(onMoveToTop || onMoveToBottom || onRemoveFromPlaylist) && (
                <>
                  <div className="hm-menu-sep" role="separator" />
                  {onMoveToTop && (
                    <button
                      type="button"
                      className="hm-menu-item"
                      role="menuitem"
                      onClick={() => {
                        onMoveToTop();
                        closeMenu();
                      }}
                    >
                      <ArrowUpToLine size={14} aria-hidden="true" />
                      <span>Move to Top</span>
                    </button>
                  )}
                  {onMoveToBottom && (
                    <button
                      type="button"
                      className="hm-menu-item"
                      role="menuitem"
                      onClick={() => {
                        onMoveToBottom();
                        closeMenu();
                      }}
                    >
                      <ArrowDownToLine size={14} aria-hidden="true" />
                      <span>Move to Bottom</span>
                    </button>
                  )}
                  {onRemoveFromPlaylist && (
                    <button
                      type="button"
                      className="hm-menu-item is-danger"
                      role="menuitem"
                      onClick={() => {
                        onRemoveFromPlaylist();
                        closeMenu();
                      }}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      <span>Remove from Playlist</span>
                    </button>
                  )}
                </>
              )}

              <div className="hm-menu-sep" role="separator" />

              {isPerpetual && !isOffline && (
                <button
                  type="button"
                  className="hm-menu-item"
                  role="menuitem"
                  disabled={!actions.online || isDownloading}
                  onClick={() => {
                    actions.onDownload(fileId);
                    closeMenu();
                  }}
                >
                  <Download size={14} aria-hidden="true" />
                  <span>{isDownloading ? 'Saving offline…' : 'Save for offline'}</span>
                </button>
              )}

              {isPerpetual && isOffline && libTrack && (
                <>
                  <button
                    type="button"
                    className="hm-menu-item"
                    role="menuitem"
                    onClick={() => {
                      actions.onVerifyOffline(fileId);
                      closeMenu();
                    }}
                  >
                    <ShieldCheck size={14} aria-hidden="true" />
                    <span>Verify offline copy</span>
                  </button>
                  <button
                    type="button"
                    className="hm-menu-item"
                    role="menuitem"
                    onClick={() => {
                      actions.onOpenExportWav(libTrack);
                      closeMenu();
                    }}
                  >
                    <FileOutput size={14} aria-hidden="true" />
                    <span>Export audio file</span>
                  </button>
                  <button
                    type="button"
                    className="hm-menu-item is-danger"
                    role="menuitem"
                    onClick={() => {
                      actions.onRequestRemoveDownload(libTrack);
                      closeMenu();
                    }}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    <span>Remove from device</span>
                  </button>
                </>
              )}

              {!isPerpetual && !isSelf && (
                <button
                  type="button"
                  className="hm-menu-item"
                  role="menuitem"
                  onClick={() => {
                    actions.onOpenRequestPerpetual(syntheticCatalogueTrack);
                    closeMenu();
                  }}
                >
                  <KeyRound size={14} aria-hidden="true" />
                  <span>Request permanent access</span>
                </button>
              )}

              {(actions.onOpenAlbum && albumId) || (actions.onOpenArtist && artistAgent) ? (
                <>
                  <div className="hm-menu-sep" role="separator" />
                  {actions.onOpenAlbum && albumId && (
                    <button
                      type="button"
                      className="hm-menu-item"
                      role="menuitem"
                      onClick={() => {
                        actions.onOpenAlbum!(albumId);
                        closeMenu();
                      }}
                    >
                      <Disc3 size={14} aria-hidden="true" />
                      <span>Go to Album</span>
                    </button>
                  )}
                  {actions.onOpenArtist && artistAgent && (
                    <button
                      type="button"
                      className="hm-menu-item"
                      role="menuitem"
                      onClick={() => {
                        actions.onOpenArtist!(artistAgent);
                        closeMenu();
                      }}
                    >
                      <User size={14} aria-hidden="true" />
                      <span>Go to Artist</span>
                    </button>
                  )}
                </>
              ) : null}
            </>
          )}
        </div>
      )}
    </div>
  );
}
