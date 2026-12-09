import { supports } from '../api/capabilities';
import { GripVertical, Heart, Maximize2, PanelRightClose, Play, Shuffle, Sparkles, X } from 'lucide-react';
import { usePointerReorder } from '../hooks/usePointerReorder';
import type { LibraryTrack, OfflineVerifyResult, PlayerStatus } from '../types/api';
import { formatDurationMs, getTrackAccessSummary } from '../utils/musicLogic';
import { Artwork } from './Artwork';

interface RightPanelProps {
  open: boolean;
  player: PlayerStatus | null;
  currentTrack: LibraryTrack | undefined;
  queue: string[];
  libraryById: ReadonlyMap<string, LibraryTrack>;
  verifiedMap: ReadonlyMap<string, OfflineVerifyResult>;
  isFavourite: boolean;
  onClose: () => void;
  onToggleFavourite: (fileId: string) => void;
  onOpenNowPlaying: () => void;
  onOpenAudioQuality: () => void;
  onOpenArtist: (agent: string) => void;
  onOpenAlbum: (albumId: string) => void;
  onPlayNow: (fileId: string, removeIndex: number) => void;
  onReorderQueue: (items: string[]) => void;
  onShuffleQueue: () => void;
  onClearQueue: () => void;
}

export function RightPanel({
  open,
  player,
  currentTrack,
  queue,
  libraryById,
  verifiedMap,
  isFavourite,
  onClose,
  onToggleFavourite,
  onOpenNowPlaying,
  onOpenAudioQuality,
  onOpenArtist,
  onOpenAlbum,
  onPlayNow,
  onReorderQueue,
  onShuffleQueue,
  onClearQueue,
}: RightPanelProps) {
  const { listRef, displayedItems, draggingIndex, handlePointerDown, handleKeyDown } =
    usePointerReorder({
      items: queue,
      enabled: queue.length > 1,
      onCommit: onReorderQueue,
    });

  if (!open) return null;

  const accessSummary = getTrackAccessSummary(currentTrack, verifiedMap);

  return (
    <aside className="hm-right-panel" aria-label="Now Playing and Up Next">
      <div className="hm-right-panel-header">
        <h2 className="hm-right-panel-title">Now Playing</h2>
        <div className="hm-right-panel-actions">
          {currentTrack && (
            <button
              type="button"
              className="hm-icon-btn"
              onClick={onOpenNowPlaying}
              aria-label="Open full-screen Now Playing"
              title="Expand Now Playing"
            >
              <Maximize2 size={15} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className="hm-icon-btn"
            onClick={onClose}
            aria-label="Hide Now Playing sidebar"
            title="Hide sidebar"
          >
            <PanelRightClose size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="hm-right-panel-scroll">
        {currentTrack ? (
          <div className="hm-rp-now-card">
            <button
              type="button"
              className="hm-rp-art-btn"
              onClick={onOpenNowPlaying}
              aria-label={`Open full screen view for ${currentTrack.title}`}
            >
              <Artwork
                albumId={currentTrack.album_id}
                alt={currentTrack.title}
                size="square"
              />
            </button>

            <div className="hm-rp-track-head">
              <div className="hm-rp-track-meta">
                <span className="hm-rp-track-title">{currentTrack.title}</span>
                <button
                  type="button"
                  className="hm-link-subtle hm-truncate"
                  onClick={() => onOpenArtist(currentTrack.artist_agent)}
                >
                  {currentTrack.artist_name}
                </button>
                {currentTrack.album_id && currentTrack.album_title && (
                  <button
                    type="button"
                    className="hm-link-muted hm-truncate"
                    onClick={() => onOpenAlbum(currentTrack.album_id!)}
                  >
                    {currentTrack.album_title}
                  </button>
                )}
              </div>

              <button
              hidden={!supports('playlists')}
                type="button"
                className={`hm-icon-btn hm-fav-btn${isFavourite ? ' is-fav' : ''}`}
                onClick={() => onToggleFavourite(currentTrack.file_id)}
                aria-label={isFavourite ? 'Remove from Favourites' : 'Save to Favourites'}
                aria-pressed={isFavourite}
                title={isFavourite ? 'Remove from Favourites' : 'Save to Favourites'}
              >
                <Heart size={17} aria-hidden="true" />
              </button>
            </div>

            <div className="hm-rp-quality-row">
              <button
                type="button"
                className="hm-lossless-badge"
                onClick={onOpenAudioQuality}
                title="View audio quality and licence details"
              >
                <Sparkles size={12} aria-hidden="true" />
                <span>Lossless</span>
                {player?.sample_rate ? (
                  <span className="hm-tabular">
                    · {(player.sample_rate / 1000).toFixed(1).replace(/\.0$/, '')} kHz
                  </span>
                ) : null}
              </button>
              <span className="hm-rp-access-caption">{accessSummary.shortLabel}</span>
            </div>
          </div>
        ) : (
          <div className="hm-rp-empty-card">
            <p className="hm-rp-empty-title">Ready to listen</p>
            <p className="hm-rp-empty-body">Select any release or track to start lossless playback.</p>
          </div>
        )}

        <div className="hm-rp-queue-section">
          <div className="hm-rp-queue-header">
            <div className="hm-rp-queue-title-group">
              <h3 className="hm-rp-section-label">Up Next</h3>
              <span className="hm-meta-line hm-tabular">{queue.length}</span>
            </div>
            {queue.length > 0 && (
              <div className="hm-rp-queue-tools">
                {queue.length > 1 && (
                  <button
                    type="button"
                    className="hm-text-btn"
                    onClick={onShuffleQueue}
                    title="Shuffle queue"
                  >
                    <Shuffle size={12} aria-hidden="true" />
                    <span>Shuffle</span>
                  </button>
                )}
                <button type="button" className="hm-text-btn" onClick={onClearQueue}>
                  Clear
                </button>
              </div>
            )}
          </div>

          {queue.length === 0 ? (
            <p className="hm-rp-empty-body">
              Your queue is empty. Use the ⋯ menu on any track to add songs to Up Next.
            </p>
          ) : (
            <ol
              ref={(el) => {
                listRef.current = el;
              }}
              className="hm-rp-queue-list"
            >
              {displayedItems.map((fileId, idx) => {
                const track = libraryById.get(fileId);
                const title = track?.title ?? `Track ${fileId.slice(0, 8)}`;
                return (
                  <li
                    key={`${fileId}-${idx}`}
                    data-reorder-index={idx}
                    className={`hm-rp-queue-item${draggingIndex === idx ? ' is-dragging' : ''}`}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                  >
                    <button
                      type="button"
                      className="hm-drag-grip"
                      aria-label={`Drag to reorder ${title}`}
                      title="Drag to reorder"
                      onPointerDown={(e) => handlePointerDown(idx, e)}
                      onKeyDown={(e) => handleKeyDown(idx, e)}
                    >
                      <GripVertical size={14} aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      className="hm-rp-queue-play-area"
                      onClick={() => onPlayNow(fileId, idx)}
                    >
                      <Artwork albumId={track?.album_id} alt={title} size="xs" />
                      <div className="hm-rp-queue-text">
                        <span className="hm-track-row-title">{title}</span>
                        <span className="hm-meta-line hm-truncate">
                          {track?.artist_name ?? 'Unknown artist'}
                          {track ? ` · ${formatDurationMs(track.duration_ms)}` : ''}
                        </span>
                      </div>
                      <span className="hm-rp-hover-play" aria-hidden="true">
                        <Play size={13} />
                      </span>
                    </button>

                    <button
                      type="button"
                      className="hm-icon-btn is-xs"
                      onClick={() => onReorderQueue(queue.filter((_, i) => i !== idx))}
                      aria-label={`Remove ${title} from Up Next`}
                      title="Remove"
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </aside>
  );
}
