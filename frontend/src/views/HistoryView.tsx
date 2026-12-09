import type {
  HistoryEntry,
  LibraryTrack,
  OfflineVerifyResult,
  PlayerStatus,
} from '../types/api';
import type { PendingSeek } from '../utils/musicLogic';
import type { TrackMenuActions } from '../components/TrackActionMenu';
import { TrackRow } from '../components/TrackRow';

interface HistoryViewProps {
  history: HistoryEntry[];
  libraryById: ReadonlyMap<string, LibraryTrack>;
  verifiedMap: ReadonlyMap<string, OfflineVerifyResult>;
  player: PlayerStatus | null;
  pendingSeek: PendingSeek | null;
  menuActions: TrackMenuActions;
  onPlay: (fileId: string) => void;
  onSeekFrame: (frame: number) => void;
  onOpenArtist: (agent: string) => void;
  onOpenAlbum: (albumId: string) => void;
}

export function HistoryView({
  history,
  libraryById,
  verifiedMap,
  player,
  pendingSeek,
  menuActions,
  onPlay,
  onSeekFrame,
  onOpenArtist,
  onOpenAlbum,
}: HistoryViewProps) {
  return (
    <section>
      <div className="hm-page-header">
        <div>
          <h1 className="hm-page-title">Recently Played</h1>
          <p className="hm-page-subtitle">
            Listening history kept privately on this device.
          </p>
        </div>
        <span className="hm-meta-line hm-tabular">
          {history.length} {history.length === 1 ? 'play' : 'plays'}
        </span>
      </div>

      {history.length === 0 ? (
        <div className="hm-empty">
          <p className="hm-empty-title">Nothing Played Yet</p>
          <p className="hm-empty-body">Play any track to start building your listening history.</p>
        </div>
      ) : (
        <div className="hm-track-list" role="list" aria-label="Recently played tracks">
          {history.map((entry, idx) => {
            const lib = libraryById.get(entry.key);
            const playedLabel = entry.played_at
              ? new Date(entry.played_at * 1000).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Recent';

            return (
              <TrackRow
                key={`${entry.key}-${idx}`}
                menuId={`history:${entry.key}:${idx}`}
                indexLabel={idx + 1}
                fileId={entry.key}
                title={lib?.title ?? entry.title}
                artistName={lib?.artist_name ?? entry.artist_name}
                artistAgent={lib?.artist_agent ?? ''}
                albumId={lib?.album_id ?? null}
                albumTitle={lib?.album_title ?? null}
                durationMs={lib?.duration_ms ?? 0}
                trackKey={lib?.track_key ?? entry.key}
                libTrack={lib}
                verifiedMap={verifiedMap}
                player={player}
                pendingSeek={pendingSeek}
                menuActions={menuActions}
                showAlbum
                secondaryCaption={playedLabel}
                onPlay={onPlay}
                onSeekFrame={onSeekFrame}
                onOpenArtist={onOpenArtist}
                onOpenAlbum={onOpenAlbum}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
