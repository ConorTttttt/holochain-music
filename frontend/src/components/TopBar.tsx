import type { FormEvent, RefObject } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  PanelRightOpen,
  RefreshCw,
  Search,
  Settings,
  X,
} from 'lucide-react';

interface TopBarProps {
  canGoBack: boolean;
  canGoForward: boolean;
  searchQuery: string;
  searchInputRef: RefObject<HTMLInputElement | null>;
  syncingGrants: boolean;
  online: boolean;
  rightPanelOpen: boolean;
  onBack: () => void;
  onForward: () => void;
  onSearchChange: (q: string) => void;
  onSearchSubmit: (q: string) => void;
  onSyncGrants: () => void;
  onToggleRightPanel: () => void;
  onOpenSettings: () => void;
}

export function TopBar({
  canGoBack,
  canGoForward,
  searchQuery,
  searchInputRef,
  syncingGrants,
  online,
  rightPanelOpen,
  onBack,
  onForward,
  onSearchChange,
  onSearchSubmit,
  onSyncGrants,
  onToggleRightPanel,
  onOpenSettings,
}: TopBarProps) {
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed.length >= 2) {
      onSearchSubmit(trimmed);
    }
  };

  return (
    <header className="hm-topbar">
      <div className="hm-topbar-left">
        <div className="hm-history-controls">
          <button
            type="button"
            className="hm-icon-btn"
            onClick={onBack}
            disabled={!canGoBack}
            aria-label="Go back"
            title="Back"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="hm-icon-btn"
            onClick={onForward}
            disabled={!canGoForward}
            aria-label="Go forward"
            title="Forward"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>

        <form className="hm-search-form" role="search" onSubmit={handleSubmit}>
          <Search size={15} className="hm-search-icon" aria-hidden="true" />
          <label htmlFor="hm-global-search" className="sr-only">
            Search artists, albums, or tracks
          </label>
          <input
            ref={searchInputRef}
            id="hm-global-search"
            type="search"
            className="hm-search-input"
            placeholder="Search artists, albums, tracks…"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            maxLength={120}
            autoComplete="off"
          />
          {searchQuery && (
            <button
              type="button"
              className="hm-search-clear"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </form>
      </div>

      <div className="hm-topbar-actions">
        <button
          type="button"
          className="hm-btn is-sm is-ghost-border"
          onClick={onSyncGrants}
          disabled={!online || syncingGrants}
          title="Check for newly approved access from artists"
        >
          <RefreshCw
            size={14}
            className={syncingGrants ? 'animate-spin' : undefined}
            aria-hidden="true"
          />
          <span className="hm-desktop-label">
            {syncingGrants ? 'Checking…' : 'Check for access updates'}
          </span>
        </button>

        <button
          type="button"
          className="hm-icon-btn hm-mobile-settings-btn"
          onClick={onOpenSettings}
          aria-label="Open Settings"
          title="Settings"
        >
          <Settings size={17} aria-hidden="true" />
        </button>

        {!rightPanelOpen && (
          <button
            type="button"
            className="hm-icon-btn hm-desktop-only-btn"
            onClick={onToggleRightPanel}
            aria-label="Show Now Playing sidebar"
            title="Show Now Playing & Up Next"
          >
            <PanelRightOpen size={17} aria-hidden="true" />
          </button>
        )}
      </div>
    </header>
  );
}
