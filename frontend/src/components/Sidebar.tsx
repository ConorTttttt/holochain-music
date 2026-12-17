import { supports } from '../api/capabilities';
import { useState, type DragEvent } from 'react';
import {
  Clock,
  Compass,
  Disc3,
  Heart,
  Home,
  Library,
  ListMusic,
  Mic2,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
} from 'lucide-react';
import type { Playlist, ViewId } from '../types/api';

export const TRACK_DRAG_MIME = 'application/x-holochain-track';

interface SidebarProps {
  currentView: ViewId;
  currentArg: string | null;
  collapsed: boolean;
  studioEnabled: boolean;
  pendingRequestCount: number;
  playlists: Playlist[];
  onToggleCollapsed: () => void;
  onNavigate: (view: ViewId, arg?: string | null) => void;
  onDropTrackOnPlaylist: (playlistId: string, fileId: string) => void;
}

export function Sidebar({
  currentView,
  currentArg,
  collapsed,
  studioEnabled,
  pendingRequestCount,
  playlists,
  onToggleCollapsed,
  onNavigate,
  onDropTrackOnPlaylist,
}: SidebarProps) {
  const [dropTargetPlaylistId, setDropTargetPlaylistId] = useState<string | null>(null);

  const isStudioView =
    currentView === 'studio' ||
    currentView === 'publish' ||
    currentView === 'requests' ||
    currentView === 'mytracks';

  const handleDragOverPlaylist = (e: DragEvent<HTMLButtonElement>, playlistId: string) => {
    if (
      e.dataTransfer.types.includes(TRACK_DRAG_MIME) ||
      e.dataTransfer.types.includes('text/plain')
    ) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (dropTargetPlaylistId !== playlistId) {
        setDropTargetPlaylistId(playlistId);
      }
    }
  };

  const handleDropPlaylist = (e: DragEvent<HTMLButtonElement>, playlistId: string) => {
    e.preventDefault();
    const fileId =
      e.dataTransfer.getData(TRACK_DRAG_MIME) || e.dataTransfer.getData('text/plain');
    setDropTargetPlaylistId(null);
    if (fileId) {
      onDropTrackOnPlaylist(playlistId, fileId);
    }
  };

  return (
    <aside
      className={`hm-sidebar${collapsed ? ' is-collapsed' : ''}`}
      aria-label="Primary navigation"
    >
      <div className="hm-sidebar-top">
        <button
          type="button"
          className="hm-brand-btn"
          onClick={() => onNavigate('home', null)}
          title="Holochain Music"
        >
          <span className="hm-brand-mark" aria-hidden="true">
            <Disc3 size={18} />
          </span>
          {!collapsed && <span className="hm-brand-title">Holochain Music</span>}
        </button>

        <button
          type="button"
          className="hm-icon-btn hm-sidebar-collapse-btn"
          onClick={onToggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <PanelLeftOpen size={17} aria-hidden="true" />
          ) : (
            <PanelLeftClose size={17} aria-hidden="true" />
          )}
        </button>
      </div>

      <nav className="hm-nav-scroll" aria-label="Music navigation">
        <div className="hm-nav-group">
          <button
            type="button"
            className="hm-nav-item"
            aria-current={currentView === 'home' ? 'page' : undefined}
            onClick={() => onNavigate('home', null)}
            title="Home"
          >
            <Home size={18} aria-hidden="true" />
            {!collapsed && <span>Home</span>}
          </button>

          <button
            type="button"
            className="hm-nav-item"
            aria-current={
              currentView === 'browse' || currentView === 'artists' || currentView === 'artist' || currentView === 'album'
                ? 'page'
                : undefined
            }
            onClick={() => onNavigate('browse', null)}
            title="Discover"
          >
            <Compass size={18} aria-hidden="true" />
            {!collapsed && <span>Discover</span>}
          </button>

          <button
            type="button"
            className="hm-nav-item"
            aria-current={currentView === 'search' ? 'page' : undefined}
            onClick={() => onNavigate('search', null)}
            title="Search"
          >
            <Search size={18} aria-hidden="true" />
            {!collapsed && <span>Search</span>}
          </button>
        </div>

        <div className="hm-nav-group">
          {!collapsed && <div className="hm-nav-heading">Library</div>}

          <button
            type="button"
            className="hm-nav-item"
            aria-current={currentView === 'library' ? 'page' : undefined}
            onClick={() => onNavigate('library', null)}
            title="Your Library"
          >
            <Library size={18} aria-hidden="true" />
            {!collapsed && <span>Your Library</span>}
          </button>

          <button
            type="button"
            className="hm-nav-item"
            aria-current={currentView === 'history' ? 'page' : undefined}
            onClick={() => onNavigate('history', null)}
            title="Recently Played"
          >
            <Clock size={18} aria-hidden="true" />
            {!collapsed && <span>Recently Played</span>}
          </button>

          <button
              hidden={!supports('playlists')}
            type="button"
            className="hm-nav-item"
            aria-current={currentView === 'playlists' && !currentArg ? 'page' : undefined}
            onClick={() => onNavigate('playlists', null)}
            title="Playlists"
          >
            <ListMusic size={18} aria-hidden="true" />
            {!collapsed && <span>Playlists</span>}
          </button>
        </div>

        {!collapsed && playlists.length > 0 && (
          <div className="hm-nav-group hm-sidebar-playlists">
            <div className="hm-nav-heading">Your Playlists</div>
            {playlists.map((pl) => {
              const isDropTarget = dropTargetPlaylistId === pl.id;
              const isActive = currentView === 'playlists' && currentArg === pl.id;
              const isFav = pl.name.trim().toLowerCase() === 'favourites';
              return (
                <button
                  key={pl.id}
                  type="button"
                  className={`hm-nav-item is-playlist${isDropTarget ? ' is-drop-target' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onNavigate('playlists', pl.id)}
                  onDragOver={(e) => handleDragOverPlaylist(e, pl.id)}
                  onDragLeave={() => {
                    if (dropTargetPlaylistId === pl.id) setDropTargetPlaylistId(null);
                  }}
                  onDrop={(e) => handleDropPlaylist(e, pl.id)}
                  title={`Open ${pl.name} (drop tracks to add)`}
                >
                  {isFav ? (
                    <Heart size={15} aria-hidden="true" />
                  ) : (
                    <ListMusic size={15} aria-hidden="true" />
                  )}
                  <span className="hm-truncate">{pl.name}</span>
                  <span className="hm-nav-count hm-tabular">{pl.tracks.length}</span>
                </button>
              );
            })}
          </div>
        )}
      </nav>

      <div className="hm-sidebar-footer">
        <button
              hidden={!studioEnabled}
          type="button"
          className="hm-nav-item"
          aria-current={isStudioView ? 'page' : undefined}
          onClick={() => onNavigate('studio', null)}
          title="Artist Studio"
        >
          <Mic2 size={18} aria-hidden="true" />
          {!collapsed && <span>Artist Studio</span>}
          {pendingRequestCount > 0 && (
            <span className="hm-nav-badge hm-tabular" aria-label={`${pendingRequestCount} awaiting approval`}>
              {pendingRequestCount}
            </span>
          )}
        </button>

        <button
          type="button"
          className="hm-nav-item"
          aria-current={currentView === 'settings' ? 'page' : undefined}
          onClick={() => onNavigate('settings', null)}
          title="Settings"
        >
          <Settings size={18} aria-hidden="true" />
          {!collapsed && <span>Settings</span>}
        </button>
      </div>
    </aside>
  );
}
