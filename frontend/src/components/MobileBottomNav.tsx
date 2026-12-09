import { supports } from '../api/capabilities';
import { Compass, Home, Library, Mic2, Search } from 'lucide-react';
import type { ViewId } from '../types/api';

interface MobileBottomNavProps {
  currentView: ViewId;
  pendingRequestCount: number;
  onNavigate: (view: ViewId, arg?: string | null) => void;
}

export function MobileBottomNav({
  currentView,
  pendingRequestCount,
  onNavigate,
}: MobileBottomNavProps) {
  const isDiscover =
    currentView === 'browse' ||
    currentView === 'artists' ||
    currentView === 'artist' ||
    currentView === 'album';
  const isLibrary =
    currentView === 'library' ||
    currentView === 'playlists' ||
    currentView === 'history' ||
    currentView === 'queue';
  const isStudio =
    currentView === 'studio' ||
    currentView === 'publish' ||
    currentView === 'requests' ||
    currentView === 'mytracks' ||
    currentView === 'settings';

  return (
    <nav className="hm-mobile-nav" aria-label="Mobile navigation">
      <button
        type="button"
        className="hm-mobile-nav-item"
        aria-current={currentView === 'home' ? 'page' : undefined}
        onClick={() => onNavigate('home', null)}
      >
        <Home size={20} aria-hidden="true" />
        <span>Home</span>
      </button>

      <button
        type="button"
        className="hm-mobile-nav-item"
        aria-current={isDiscover ? 'page' : undefined}
        onClick={() => onNavigate('browse', null)}
      >
        <Compass size={20} aria-hidden="true" />
        <span>Discover</span>
      </button>

      <button
        type="button"
        className="hm-mobile-nav-item"
        aria-current={isLibrary ? 'page' : undefined}
        onClick={() => onNavigate('library', null)}
      >
        <Library size={20} aria-hidden="true" />
        <span>Library</span>
      </button>

      <button
        type="button"
        className="hm-mobile-nav-item"
        aria-current={currentView === 'search' ? 'page' : undefined}
        onClick={() => onNavigate('search', null)}
      >
        <Search size={20} aria-hidden="true" />
        <span>Search</span>
      </button>

      <button
              hidden={!supports('publishing')}
        type="button"
        className="hm-mobile-nav-item"
        aria-current={isStudio ? 'page' : undefined}
        onClick={() => onNavigate('studio', null)}
      >
        <span className="hm-mobile-nav-icon-wrap">
          <Mic2 size={20} aria-hidden="true" />
          {pendingRequestCount > 0 && <span className="hm-mobile-nav-dot" aria-hidden="true" />}
        </span>
        <span>Studio</span>
      </button>
    </nav>
  );
}
