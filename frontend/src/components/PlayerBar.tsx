import { supports } from '../api/capabilities';
import {
  Heart,
  ListMusic,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { LibraryTrack, PlayerStatus } from '../types/api';
import {
  formatFrames,
  resolveDisplayedFrame,
  type PendingSeek,
} from '../utils/musicLogic';
import { Artwork } from './Artwork';
import { WaveformScrubber } from './WaveformScrubber';

interface PlayerBarProps {
  player: PlayerStatus | null;
  pendingSeek: PendingSeek | null;
  currentTrack: LibraryTrack | undefined;
  queueCount: number;
  rightPanelOpen: boolean;
  isFavourite: boolean;
  onTogglePlayPause: () => void;
  onNudge: (seconds: number) => void;
  onSeekFrame: (frame: number) => void;
  onNext: () => void;
  onShuffleQueue: () => void;
  onVolumeChange: (vol: number) => void;
  onToggleFavourite: (fileId: string) => void;
  onToggleRightPanel: () => void;
  onOpenNowPlaying: () => void;
  onOpenAudioQuality: () => void;
  onOpenArtist: (agent: string) => void;
}

export function PlayerBar({
  player,
  pendingSeek,
  currentTrack,
  queueCount,
  rightPanelOpen,
  isFavourite,
  onTogglePlayPause,
  onNudge,
  onSeekFrame,
  onNext,
  onShuffleQueue,
  onVolumeChange,
  onToggleFavourite,
  onToggleRightPanel,
  onOpenNowPlaying,
  onOpenAudioQuality,
  onOpenArtist,
}: PlayerBarProps) {
  const isPlaying = player?.state === 'playing' || player?.state === 'buffering';
  const hasTrack = Boolean(player?.track_key && currentTrack);
  const totalFrames = player?.total_frames ?? 0;
  const sampleRate = player?.sample_rate ?? 0;
  const displayedFrame = resolveDisplayedFrame(player, pendingSeek);
  const seekReady = hasTrack && totalFrames > 0 && sampleRate > 0 && player?.state !== 'loading';
  const volume = player?.volume ?? 0.85;

  return (
    <>
      {/* Desktop Persistent Player Bar */}
      <footer className="hm-player-bar" aria-label="Playback controls">
        <div className="hm-player-left">
          <button
            type="button"
            className="hm-player-art-btn"
            onClick={onOpenNowPlaying}
            disabled={!hasTrack}
            aria-label={hasTrack ? `Expand ${currentTrack?.title}` : 'Now Playing'}
          >
            <Artwork
              albumId={currentTrack?.album_id}
              alt={currentTrack?.title ?? 'No track selected'}
              size="sm"
            />
            {hasTrack && (
              <span className="hm-art-expand-hover" aria-hidden="true">
                <Maximize2 size={14} />
              </span>
            )}
          </button>

          <div className="hm-player-meta">
            <button
              type="button"
              className="hm-player-title-btn"
              onClick={onOpenNowPlaying}
              disabled={!hasTrack}
            >
              {currentTrack ? currentTrack.title : 'Nothing playing'}
            </button>
            <div className="hm-player-sub">
              {currentTrack ? (
                <button
                  type="button"
                  className="hm-link-subtle hm-truncate"
                  onClick={() => onOpenArtist(currentTrack.artist_agent)}
                >
                  {currentTrack.artist_name}
                </button>
              ) : (
                <span className="hm-meta-line">Pick a track to begin</span>
              )}
            </div>
          </div>

          {currentTrack && (
            <button
              hidden={!supports('playlists')}
              type="button"
              className={`hm-icon-btn hm-fav-btn${isFavourite ? ' is-fav' : ''}`}
              onClick={() => onToggleFavourite(currentTrack.file_id)}
              aria-label={isFavourite ? 'Remove from Favourites' : 'Save to Favourites'}
              aria-pressed={isFavourite}
              title={isFavourite ? 'Saved to Favourites' : 'Save to Favourites'}
            >
              <Heart size={16} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="hm-player-center">
          <div className="hm-transport-row">
            <button
              type="button"
              className="hm-icon-btn"
              disabled={queueCount < 2}
              onClick={onShuffleQueue}
              aria-label="Shuffle queue"
              title="Shuffle Up Next"
            >
              <Shuffle size={15} aria-hidden="true" />
            </button>

            <button
              type="button"
              className="hm-icon-btn"
              disabled={!seekReady}
              onClick={() => onNudge(-10)}
              aria-label="Rewind 10 seconds"
              title="Rewind 10s"
            >
              <RotateCcw size={16} aria-hidden="true" />
            </button>

            <button
              type="button"
              className="hm-play-fab"
              disabled={!hasTrack}
              onClick={onTogglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              title="Play / Pause (Space)"
            >
              {isPlaying ? (
                <Pause size={18} aria-hidden="true" />
              ) : (
                <Play size={18} aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              className="hm-icon-btn"
              disabled={queueCount === 0}
              onClick={onNext}
              aria-label="Next track"
              title="Next track (N)"
            >
              <SkipForward size={17} aria-hidden="true" />
            </button>
          </div>

          <div className="hm-player-wave-row">
            <span className="hm-time-label hm-tabular">
              {formatFrames(displayedFrame, sampleRate)}
            </span>
            <WaveformScrubber
              fileId={currentTrack?.file_id ?? 'idle'}
              displayedFrame={displayedFrame}
              totalFrames={totalFrames}
              sampleRate={sampleRate}
              disabled={!seekReady}
              variant="player"
              label="Playback position"
              onSeekFrame={onSeekFrame}
            />
            <span className="hm-time-label hm-tabular">
              {formatFrames(totalFrames, sampleRate)}
            </span>
          </div>
        </div>

        <div className="hm-player-right">
          {hasTrack && (
            <button
              type="button"
              className="hm-lossless-badge is-compact"
              onClick={onOpenAudioQuality}
              title="Audio quality & licence details"
            >
              <Sparkles size={11} aria-hidden="true" />
              <span>Audio details</span>
            </button>
          )}

          <div className="hm-volume-box">
            <button
              type="button"
              className="hm-icon-btn"
              onClick={() => onVolumeChange(volume > 0 ? 0 : 0.85)}
              aria-label={volume === 0 ? 'Unmute' : 'Mute'}
              title={volume === 0 ? 'Unmute' : 'Mute'}
            >
              {volume === 0 ? (
                <VolumeX size={16} aria-hidden="true" />
              ) : (
                <Volume2 size={16} aria-hidden="true" />
              )}
            </button>
            <label htmlFor="hm-volume-slider" className="sr-only">
              Volume
            </label>
            <input
              id="hm-volume-slider"
              type="range"
              className="hm-volume-slider"
              min={0}
              max={100}
              value={Math.round(volume * 100)}
              onChange={(e) => onVolumeChange(Number(e.target.value) / 100)}
            />
          </div>

          <button
            type="button"
            className={`hm-icon-btn${rightPanelOpen ? ' is-active-icon' : ''}`}
            onClick={onToggleRightPanel}
            aria-label="Toggle Up Next sidebar"
            aria-pressed={rightPanelOpen}
            title="Up Next (Q)"
          >
            <ListMusic size={17} aria-hidden="true" />
          </button>
        </div>
      </footer>

      {/* Mobile Docked Mini-Player (sits directly above MobileBottomNav) */}
      {hasTrack && currentTrack && (
        <div className="hm-mini-player" role="region" aria-label="Mini player">
          <button
            type="button"
            className="hm-mini-player-tap"
            onClick={onOpenNowPlaying}
            aria-label={`Open Now Playing for ${currentTrack.title}`}
          >
            <Artwork
              albumId={currentTrack.album_id}
              alt={currentTrack.title}
              size="xs"
            />
            <div className="hm-mini-player-text">
              <span className="hm-mini-player-title">{currentTrack.title}</span>
              <span className="hm-mini-player-artist">{currentTrack.artist_name}</span>
            </div>
          </button>

          <div className="hm-mini-player-controls">
            <button
              type="button"
              className="hm-icon-btn hm-mini-play-btn"
              onClick={onTogglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause size={19} aria-hidden="true" />
              ) : (
                <Play size={19} aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              className="hm-icon-btn"
              disabled={queueCount === 0}
              onClick={onNext}
              aria-label="Next track"
            >
              <SkipForward size={18} aria-hidden="true" />
            </button>
          </div>

          <progress
            className="hm-mini-progress"
            value={totalFrames > 0 ? displayedFrame : 0}
            max={Math.max(1, totalFrames)}
            aria-label="Playback progress"
          />
        </div>
      )}
    </>
  );
}
