import { supports } from '../api/capabilities';
import { useState } from 'react';
import {
  Check,
  ChevronDown,
  GripVertical,
  Heart,
  ListMusic,
  ListPlus,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { usePointerReorder } from '../hooks/usePointerReorder';
import type { LibraryTrack, OfflineVerifyResult, PlayerStatus } from '../types/api';
import {
  formatDurationMs,
  formatFrames,
  getTrackAccessSummary,
  resolveDisplayedFrame,
  type PendingSeek,
} from '../utils/musicLogic';
import type { AmbientThemeClass } from '../utils/waveformAndTheme';
import { Artwork } from './Artwork';
import { WaveformScrubber } from './WaveformScrubber';

interface NowPlayingOverlayProps {
  open: boolean;
  ambientTheme: AmbientThemeClass;
  player: PlayerStatus | null;
  pendingSeek: PendingSeek | null;
  currentTrack: LibraryTrack | undefined;
  queue: string[];
  libraryById: ReadonlyMap<string, LibraryTrack>;
  verifiedMap: ReadonlyMap<string, OfflineVerifyResult>;
  isFavourite: boolean;
  onClose: () => void;
  onTogglePlayPause: () => void;
  onNudge: (seconds: number) => void;
  onSeekFrame: (frame: number) => void;
  onNext: () => void;
  onShuffleQueue: () => void;
  onVolumeChange: (vol: number) => void;
  onToggleFavourite: (fileId: string) => void;
  onOpenAudioQuality: () => void;
  onOpenArtist: (agent: string) => void;
  onOpenAlbum: (albumId: string) => void;
  onPlayTrack: (fileId: string) => void;
  onReorderQueue: (items: string[]) => void;
  onOpenAddToPlaylist: (track: LibraryTrack) => void;
}

export function NowPlayingOverlay({
  open,
  ambientTheme,
  player,
  pendingSeek,
  currentTrack,
  queue,
  libraryById,
  verifiedMap,
  isFavourite,
  onClose,
  onTogglePlayPause,
  onNudge,
  onSeekFrame,
  onNext,
  onShuffleQueue,
  onVolumeChange,
  onToggleFavourite,
  onOpenAudioQuality,
  onOpenArtist,
  onOpenAlbum,
  onPlayTrack,
  onReorderQueue,
  onOpenAddToPlaylist,
}: NowPlayingOverlayProps) {
  const [showQueuePane, setShowQueuePane] = useState(false);

  const { listRef, displayedItems, draggingIndex, handlePointerDown, handleKeyDown } =
    usePointerReorder({
      items: queue,
      enabled: queue.length > 1,
      onCommit: onReorderQueue,
    });

  if (!open) return null;

  const isPlaying = player?.state === 'playing' || player?.state === 'buffering';
  const hasTrack = Boolean(player?.track_key && currentTrack);
  const totalFrames = player?.total_frames ?? 0;
  const sampleRate = player?.sample_rate ?? 0;
  const displayedFrame = resolveDisplayedFrame(player, pendingSeek);
  const seekReady = hasTrack && totalFrames > 0 && sampleRate > 0 && player?.state !== 'loading';
  const volume = player?.volume ?? 0.85;
  const accessSummary = getTrackAccessSummary(currentTrack, verifiedMap);

  return (
    <div
      className={`hm-np-overlay ${ambientTheme}`}
      role="dialog"
      aria-modal="true"
      aria-label="Now Playing"
    >
      <header className="hm-np-header">
        <button
          type="button"
          className="hm-icon-btn"
          onClick={onClose}
          aria-label="Close Now Playing"
        >
          <ChevronDown size={22} aria-hidden="true" />
        </button>

        <div className="hm-np-header-center">
          <span className="hm-np-kicker">Now Playing</span>
          {currentTrack?.album_title && (
            <span className="hm-np-album-sub hm-truncate">{currentTrack.album_title}</span>
          )}
        </div>

        <button
          type="button"
          className={`hm-icon-btn${showQueuePane ? ' is-active-icon' : ''}`}
          onClick={() => setShowQueuePane((v) => !v)}
          aria-label="Toggle Up Next queue"
          aria-pressed={showQueuePane}
          title="Up Next"
        >
          <ListMusic size={19} aria-hidden="true" />
        </button>
      </header>

      <div className={`hm-np-body${showQueuePane ? ' is-queue-focus' : ''}`}>
        <div className="hm-np-stage">
          <div className="hm-np-cover-wrap">
            <Artwork
              albumId={currentTrack?.album_id}
              alt={currentTrack?.title ?? 'Album cover'}
              size="xl"
            />
          </div>

          <div className="hm-np-track-row">
            <div className="hm-np-track-headings">
              <h1 className="hm-np-title">
                {currentTrack ? currentTrack.title : 'Nothing playing'}
              </h1>
              <div className="hm-np-sub-links">
                {currentTrack ? (
                  <>
                    <button
                      type="button"
                      className="hm-link-subtle"
                      onClick={() => {
                        onClose();
                        onOpenArtist(currentTrack.artist_agent);
                      }}
                    >
                      {currentTrack.artist_name}
                    </button>
                    {currentTrack.album_id && currentTrack.album_title && (
                      <>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          className="hm-link-muted"
                          onClick={() => {
                            onClose();
                            onOpenAlbum(currentTrack.album_id!);
                          }}
                        >
                          {currentTrack.album_title}
                        </button>
                      </>
                    )}
                  </>
                ) : (
                  <span className="hm-meta-line">Select a song to start listening</span>
                )}
              </div>
            </div>

            {currentTrack && (
              <div className="hm-np-title-actions">
                <button
              hidden={!supports('playlists')}
                  type="button"
                  className={`hm-icon-btn hm-fav-btn${isFavourite ? ' is-fav' : ''}`}
                  onClick={() => onToggleFavourite(currentTrack.file_id)}
                  aria-label={isFavourite ? 'Remove from Favourites' : 'Save to Favourites'}
                  aria-pressed={isFavourite}
                >
                  <Heart size={20} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="hm-icon-btn"
                  onClick={() => onOpenAddToPlaylist(currentTrack)}
                  hidden={!supports("playlists")}
                  aria-label="Add to playlist"
                  title="Add to playlist"
                >
                  <ListPlus size={19} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {currentTrack && (
            <div className="hm-np-quality-strip">
              <button
                type="button"
                className="hm-lossless-badge"
                onClick={onOpenAudioQuality}
              >
                <Sparkles size={12} aria-hidden="true" />
                <span>Audio details</span>
                {sampleRate > 0 && (
                  <span className="hm-tabular">
                    · {(sampleRate / 1000).toFixed(1).replace(/\.0$/, '')} kHz
                  </span>
                )}
              </button>
            </div>
          )}

          <div className="hm-np-wave-block">
            <WaveformScrubber
              fileId={currentTrack?.file_id ?? 'idle'}
              displayedFrame={displayedFrame}
              totalFrames={totalFrames}
              sampleRate={sampleRate}
              disabled={!seekReady}
              variant="focus"
              label="Playback position"
              onSeekFrame={onSeekFrame}
            />
            <div className="hm-np-time-row hm-tabular">
              <span>{formatFrames(displayedFrame, sampleRate)}</span>
              <span>{formatFrames(totalFrames, sampleRate)}</span>
            </div>
          </div>

          <div className="hm-np-controls">
            <button
              type="button"
              className="hm-icon-btn"
              disabled={queue.length < 2}
              onClick={onShuffleQueue}
              aria-label="Shuffle queue"
              title="Shuffle Up Next"
            >
              <Shuffle size={19} aria-hidden="true" />
            </button>

            <button
              type="button"
              className="hm-icon-btn"
              disabled={!seekReady}
              onClick={() => onNudge(-10)}
              aria-label="Rewind 10 seconds"
              title="Rewind 10s"
            >
              <RotateCcw size={22} aria-hidden="true" />
            </button>

            <button
              type="button"
              className="hm-play-fab is-lg"
              disabled={!hasTrack}
              onClick={onTogglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause size={26} aria-hidden="true" />
              ) : (
                <Play size={26} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              className="hm-icon-btn"
              disabled={queue.length === 0}
              onClick={onNext}
              aria-label="Next track"
              title="Next track"
            >
              <SkipForward size={22} aria-hidden="true" />
            </button>

            <button
              type="button"
              className={`hm-icon-btn${showQueuePane ? ' is-active-icon' : ''}`}
              onClick={() => setShowQueuePane((v) => !v)}
              aria-label="Up Next queue"
              aria-pressed={showQueuePane}
              title="Up Next"
            >
              <ListMusic size={19} aria-hidden="true" />
            </button>
          </div>

          <div className="hm-np-footer-bar">
            <div className="hm-volume-box is-np">
              <button
                type="button"
                className="hm-icon-btn"
                onClick={() => onVolumeChange(volume > 0 ? 0 : 0.85)}
                aria-label={volume === 0 ? 'Unmute' : 'Mute'}
              >
                {volume === 0 ? (
                  <VolumeX size={16} aria-hidden="true" />
                ) : (
                  <Volume2 size={16} aria-hidden="true" />
                )}
              </button>
              <label htmlFor="hm-np-volume" className="sr-only">
                Volume
              </label>
              <input
                id="hm-np-volume"
                type="range"
                className="hm-volume-slider"
                min={0}
                max={100}
                value={Math.round(volume * 100)}
                onChange={(e) => onVolumeChange(Number(e.target.value) / 100)}
              />
            </div>

            {currentTrack && (
              <button
                type="button"
                className="hm-np-access-footer"
                onClick={onOpenAudioQuality}
              >
                {accessSummary.hasOfflineOrPermanent && <Check size={13} aria-hidden="true" />}
                <span>{accessSummary.label}</span>
              </button>
            )}
          </div>
        </div>

        <aside className="hm-np-queue-pane" aria-label="Up Next queue">
          <div className="hm-np-queue-header">
            <h2 className="hm-np-queue-title">Up Next</h2>
            <div className="hm-rp-queue-tools">
              {queue.length > 1 && (
                <button type="button" className="hm-text-btn" onClick={onShuffleQueue}>
                  <Shuffle size={12} aria-hidden="true" />
                  <span>Shuffle</span>
                </button>
              )}
              {queue.length > 0 && (
                <button
                  type="button"
                  className="hm-text-btn"
                  onClick={() => onReorderQueue([])}
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {queue.length === 0 ? (
            <div className="hm-np-queue-empty">
              <p>Up Next is empty.</p>
              <span>Add songs from any album or playlist to build your session.</span>
            </div>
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
                      onPointerDown={(e) => handlePointerDown(idx, e)}
                      onKeyDown={(e) => handleKeyDown(idx, e)}
                    >
                      <GripVertical size={14} aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      className="hm-rp-queue-play-area"
                      onClick={() => {
                        onReorderQueue(queue.filter((_, i) => i !== idx));
                        onPlayTrack(fileId);
                      }}
                    >
                      <Artwork albumId={track?.album_id} alt={title} size="xs" />
                      <div className="hm-rp-queue-text">
                        <span className="hm-track-row-title">{title}</span>
                        <span className="hm-meta-line hm-truncate">
                          {track?.artist_name ?? 'Unknown artist'}
                          {track ? ` · ${formatDurationMs(track.duration_ms)}` : ''}
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      className="hm-icon-btn is-xs"
                      onClick={() => onReorderQueue(queue.filter((_, i) => i !== idx))}
                      aria-label={`Remove ${title}`}
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </aside>
      </div>
    </div>
  );
}
