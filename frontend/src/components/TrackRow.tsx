import type {
  DragEvent,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';
import { Check, Clock, GripVertical, KeyRound, Play } from 'lucide-react';
import type {
  CatalogueTrack,
  LibraryTrack,
  OfflineVerifyResult,
  PlayerStatus,
} from '../types/api';
import {
  formatDurationMs,
  getTrackAccessSummary,
  resolveDisplayedFrame,
  type PendingSeek,
} from '../utils/musicLogic';
import { Artwork } from './Artwork';
import { TRACK_DRAG_MIME } from './Sidebar';
import {
  TrackActionMenu,
  useTrackContextMenu,
  type TrackMenuActions,
} from './TrackActionMenu';
import { WaveformScrubber } from './WaveformScrubber';

export interface TrackRowProps {
  menuId: string;
  indexLabel: string | number;
  reorderIndex?: number;
  fileId: string;
  title: string;
  artistName: string;
  artistAgent: string;
  albumId?: string | null;
  albumTitle?: string | null;
  durationMs: number;
  trackKey: string;
  libTrack?: LibraryTrack;
  catalogueTrack?: CatalogueTrack;
  verifiedMap: ReadonlyMap<string, OfflineVerifyResult>;
  player: PlayerStatus | null;
  pendingSeek: PendingSeek | null;
  selfAgent?: string | null;
  menuActions: TrackMenuActions;
  showArtwork?: boolean;
  showAlbum?: boolean;
  draggableToSidebar?: boolean;
  reorderable?: boolean;
  isDragging?: boolean;
  onReorderPointerDown?: (e: ReactPointerEvent<HTMLElement>) => void;
  onReorderKeyDown?: (e: ReactKeyboardEvent<HTMLElement>) => void;
  onMoveToTop?: () => void;
  onMoveToBottom?: () => void;
  onRemoveFromPlaylist?: () => void;
  onPlay: (fileId: string) => void;
  onSeekFrame: (frame: number) => void;
  onOpenRequestAccess?: (track: CatalogueTrack) => void;
  onOpenArtist?: (agent: string) => void;
  onOpenAlbum?: (albumId: string) => void;
  secondaryCaption?: string;
}

export function TrackRow({
  menuId,
  indexLabel,
  reorderIndex,
  fileId,
  title,
  artistName,
  artistAgent,
  albumId,
  albumTitle,
  durationMs,
  trackKey,
  libTrack,
  catalogueTrack,
  verifiedMap,
  player,
  pendingSeek,
  selfAgent,
  menuActions,
  showArtwork = true,
  showAlbum = false,
  draggableToSidebar = true,
  reorderable = false,
  isDragging = false,
  onReorderPointerDown,
  onReorderKeyDown,
  onMoveToTop,
  onMoveToBottom,
  onRemoveFromPlaylist,
  onPlay,
  onSeekFrame,
  onOpenRequestAccess,
  onOpenArtist,
  onOpenAlbum,
  secondaryCaption,
}: TrackRowProps) {
  const { openMenuId, handleRowContextMenu } = useTrackContextMenu();
  const isMenuOpen = openMenuId === menuId;
  const isActive = player?.track_key === fileId;
  const isPlaying = isActive && (player?.state === 'playing' || player?.state === 'buffering');
  const playable = Boolean(libTrack?.playable);
  const isSelf = Boolean(selfAgent && artistAgent === selfAgent);
  const status = getTrackAccessSummary(libTrack, verifiedMap);

  const displayedFrame = resolveDisplayedFrame(player, pendingSeek);
  const seekReady =
    player !== null &&
    player.total_frames > 0 &&
    player.sample_rate > 0 &&
    player.state !== 'loading';

  const handleRowActivate = () => {
    if (playable) {
      onPlay(fileId);
    } else if (onOpenRequestAccess && !isSelf) {
      const target: CatalogueTrack = catalogueTrack ?? {
        key: trackKey,
        file_id: fileId,
        track_id: fileId,
        title,
        artist_name: artistName,
        artist_agent: artistAgent,
        album_id: albumId ?? null,
        album_title: albumTitle ?? null,
        duration_ms: durationMs,
        track_number: typeof indexLabel === 'number' ? indexLabel : 1,
      };
      onOpenRequestAccess(target);
    }
  };

  const handleSidebarDragStart = (e: DragEvent<HTMLDivElement>) => {
    if (!draggableToSidebar || reorderable) return;
    e.dataTransfer.setData(TRACK_DRAG_MIME, fileId);
    e.dataTransfer.setData('text/plain', fileId);
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleRowKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (reorderable && e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      onReorderKeyDown?.(e);
      return;
    }
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleRowActivate();
    }
  };

  return (
    <div
      role="listitem"
      tabIndex={0}
      data-reorder-index={reorderIndex}
      draggable={draggableToSidebar && !reorderable}
      className={`hm-track-row${isActive ? ' is-active' : ''}${isPlaying ? ' is-playing' : ''}${!playable ? ' is-locked' : ''}${isDragging ? ' is-dragging' : ''}${isMenuOpen ? ' is-menu-open' : ''}${showAlbum ? ' has-album' : ''}`}
      onClick={handleRowActivate}
      onKeyDown={handleRowKeyDown}
      onDragStart={handleSidebarDragStart}
      onContextMenu={(e) => handleRowContextMenu(menuId, e)}
      aria-label={`${title} by ${artistName}${playable ? '' : ', access required'}`}
    >
      <div className="hm-track-row-lead">
        {reorderable && (
          <button
            type="button"
            className="hm-drag-grip"
            aria-label={`Drag to reorder ${title} (or press Alt + Up/Down)`}
            title="Drag to reorder (Alt + ↑/↓)"
            onClick={(e) => e.stopPropagation()}
            onPointerDown={onReorderPointerDown}
            onKeyDown={onReorderKeyDown}
          >
            <GripVertical size={15} aria-hidden="true" />
          </button>
        )}

        <div className="hm-track-index-cell" aria-hidden="true">
          {isActive ? (
            <span className={`hm-eq-bars${isPlaying ? ' is-animating' : ''}`}>
              <span className="hm-eq-bar" />
              <span className="hm-eq-bar" />
              <span className="hm-eq-bar" />
            </span>
          ) : (
            <>
              <span className="hm-track-num hm-tabular">{indexLabel}</span>
              <span className="hm-track-hover-icon">
                {playable ? <Play size={14} /> : <KeyRound size={13} />}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="hm-track-row-main">
        {showArtwork && <Artwork albumId={albumId} alt={title} size="xs" />}
        <div className="hm-track-row-info">
          <div className="hm-track-row-title-line">
            <span className="hm-track-row-title">{title}</span>
          </div>
          <div className="hm-track-row-meta">
            {onOpenArtist && artistAgent ? (
              <button
                type="button"
                className="hm-link-subtle"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenArtist(artistAgent);
                }}
              >
                {artistName}
              </button>
            ) : (
              <span className="hm-track-row-artist">{artistName}</span>
            )}
            {secondaryCaption && (
              <>
                <span aria-hidden="true">·</span>
                <span className="hm-track-row-caption">{secondaryCaption}</span>
              </>
            )}
          </div>
          {isActive && player && (
            <div
              className="hm-track-row-wave"
              onClick={(e) => e.stopPropagation()}
            >
              <WaveformScrubber
                fileId={fileId}
                displayedFrame={displayedFrame}
                totalFrames={player.total_frames}
                sampleRate={player.sample_rate}
                disabled={!seekReady}
                variant="inline"
                label={`Scrub ${title}`}
                onSeekFrame={onSeekFrame}
              />
            </div>
          )}
        </div>
      </div>

      {showAlbum && (
        <div className="hm-track-row-album">
          {albumId && albumTitle && onOpenAlbum ? (
            <button
              type="button"
              className="hm-link-subtle hm-truncate"
              onClick={(e) => {
                e.stopPropagation();
                onOpenAlbum(albumId);
              }}
            >
              {albumTitle}
            </button>
          ) : (
            <span className="hm-truncate hm-muted">{albumTitle || 'Single'}</span>
          )}
        </div>
      )}

      <div className="hm-track-row-trail">
        <div className="hm-track-access-indicator">
          {status.hasOfflineOrPermanent ? (
            <span
              className="hm-access-check"
              title={status.label}
              aria-label={status.label}
            >
              <Check size={13} aria-hidden="true" />
            </span>
          ) : status.tone === 'pending' ? (
            <span
              className="hm-access-pending-tag"
              title="Awaiting artist approval"
            >
              <Clock size={12} aria-hidden="true" />
              <span className="hm-desktop-inline">Awaiting approval</span>
            </span>
          ) : !playable && !isSelf ? (
            <span className="hm-access-request-tag">Request</span>
          ) : null}
        </div>

        <span className="hm-track-row-dur hm-tabular">
          {durationMs > 0 ? formatDurationMs(durationMs) : '—'}
        </span>

        <div
          className="hm-track-row-menu"
          onClick={(e) => e.stopPropagation()}
        >
          <TrackActionMenu
            menuId={menuId}
            title={title}
            fileId={fileId}
            artistAgent={artistAgent}
            artistName={artistName}
            albumId={albumId ?? null}
            albumTitle={albumTitle ?? null}
            durationMs={durationMs}
            trackKey={trackKey}
            libTrack={libTrack}
            actions={menuActions}
            onMoveToTop={onMoveToTop}
            onMoveToBottom={onMoveToBottom}
            onRemoveFromPlaylist={onRemoveFromPlaylist}
          />
        </div>
      </div>
    </div>
  );
}
