import { Shuffle, Trash2 } from 'lucide-react';
import { usePointerReorder } from '../hooks/usePointerReorder';
import type {
  LibraryTrack,
  OfflineVerifyResult,
  PlayerStatus,
} from '../types/api';
import { moveItemToEdge, type PendingSeek } from '../utils/musicLogic';
import type { TrackMenuActions } from '../components/TrackActionMenu';
import { TrackRow } from '../components/TrackRow';

interface QueueViewProps {
  currentTrack: LibraryTrack | undefined;
  queue: string[];
  libraryById: ReadonlyMap<string, LibraryTrack>;
  verifiedMap: ReadonlyMap<string, OfflineVerifyResult>;
  player: PlayerStatus | null;
  pendingSeek: PendingSeek | null;
  menuActions: TrackMenuActions;
  onPlayNow: (fileId: string, removeIndex: number) => void;
  onSeekFrame: (frame: number) => void;
  onReorderQueue: (items: string[]) => void;
  onShuffleQueue: () => void;
  onOpenArtist: (agent: string) => void;
  onOpenAlbum: (albumId: string) => void;
}

export function QueueView({
  currentTrack,
  queue,
  libraryById,
  verifiedMap,
  player,
  pendingSeek,
  menuActions,
  onPlayNow,
  onSeekFrame,
  onReorderQueue,
  onShuffleQueue,
  onOpenArtist,
  onOpenAlbum,
}: QueueViewProps) {
  const { listRef, displayedItems, draggingIndex, handlePointerDown, handleKeyDown } =
    usePointerReorder({
      items: queue,
      enabled: queue.length > 1,
      onCommit: onReorderQueue,
    });

  return (
    <section>
      <div className="hm-page-header">
        <div>
          <h1 className="hm-page-title">Up Next</h1>
          <p className="hm-page-subtitle">
            Drag any track by its ⋮⋮ handle to reorder upcoming playback.
          </p>
        </div>
        {queue.length > 0 && (
          <div className="hm-hero-actions">
            {queue.length > 1 && (
              <button type="button" className="hm-btn is-sm" onClick={onShuffleQueue}>
                <Shuffle size={14} aria-hidden="true" />
                <span>Shuffle</span>
              </button>
            )}
            <button
              type="button"
              className="hm-btn is-sm is-danger"
              onClick={() => onReorderQueue([])}
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
        )}
      </div>

      {currentTrack && (
        <div className="hm-home-section">
          <div className="hm-section-head">
            <h2 className="hm-section-heading">Now Playing</h2>
          </div>
          <div className="hm-track-list" role="list">
            <TrackRow
              menuId={`queue-now:${currentTrack.file_id}`}
              indexLabel={1}
              fileId={currentTrack.file_id}
              title={currentTrack.title}
              artistName={currentTrack.artist_name}
              artistAgent={currentTrack.artist_agent}
              albumId={currentTrack.album_id}
              albumTitle={currentTrack.album_title}
              durationMs={currentTrack.duration_ms}
              trackKey={currentTrack.track_key}
              libTrack={currentTrack}
              verifiedMap={verifiedMap}
              player={player}
              pendingSeek={pendingSeek}
              menuActions={menuActions}
              showAlbum
              onPlay={() => {}}
              onSeekFrame={onSeekFrame}
              onOpenArtist={onOpenArtist}
              onOpenAlbum={onOpenAlbum}
            />
          </div>
        </div>
      )}

      <div className="hm-home-section">
        <div className="hm-section-head">
          <h2 className="hm-section-heading">Up Next</h2>
          <span className="hm-meta-line hm-tabular">
            {queue.length} {queue.length === 1 ? 'track' : 'tracks'}
          </span>
        </div>

        {queue.length === 0 ? (
          <div className="hm-empty">
            <p className="hm-empty-title">Queue Is Empty</p>
            <p className="hm-empty-body">
              Use the ⋯ menu on any track to add songs to Up Next.
            </p>
          </div>
        ) : (
          <div
            ref={(el) => {
              listRef.current = el;
            }}
            className="hm-track-list"
            role="list"
          >
            {displayedItems.map((fileId, idx) => {
              const track = libraryById.get(fileId);
              const title = track?.title ?? `Track ${fileId.slice(0, 8)}`;
              return (
                <TrackRow
                  key={`${fileId}-${idx}`}
                  menuId={`queue:${fileId}:${idx}`}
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
                      ? () => onReorderQueue(moveItemToEdge(queue, idx, 'top'))
                      : undefined
                  }
                  onMoveToBottom={
                    idx < queue.length - 1
                      ? () => onReorderQueue(moveItemToEdge(queue, idx, 'bottom'))
                      : undefined
                  }
                  onRemoveFromPlaylist={() =>
                    onReorderQueue(queue.filter((_, i) => i !== idx))
                  }
                  onPlay={() => onPlayNow(fileId, idx)}
                  onSeekFrame={onSeekFrame}
                  onOpenArtist={onOpenArtist}
                  onOpenAlbum={onOpenAlbum}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
