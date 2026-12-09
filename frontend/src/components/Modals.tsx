import { supports } from '../api/capabilities';
import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  FileOutput,
  HardDrive,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AccessKind,
  CatalogueTrack,
  LibraryTrack,
  OfflineStorageStats,
  OfflineVerifyResult,
  PlayerStatus,
  Playlist,
} from '../types/api';
import { formatBytes } from '../utils/musicLogic';
import { Artwork } from './Artwork';

interface AccessRequestModalProps {
  track: CatalogueTrack | null;
  onClose: () => void;
  onSubmit: (trackKey: string, kind: AccessKind, note: string) => Promise<boolean>;
}

export function AccessRequestModal({ track, onClose, onSubmit }: AccessRequestModalProps) {
  const [kind, setKind] = useState<AccessKind>('perpetual-personal');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (track) {
      setKind('perpetual-personal');
      setNote('');
    }
  }, [track]);

  if (!track) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (await onSubmit(track.key, kind, note.trim())) onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="hm-modal-backdrop is-sheet"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hm-access-title"
      onClick={onClose}
    >
      <div className="hm-modal is-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="hm-sheet-handle" aria-hidden="true" />

        <div className="hm-modal-header">
          <h2 id="hm-access-title" className="hm-modal-title">
            Request access directly from the artist
          </h2>
          <button
            type="button"
            className="hm-icon-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="hm-access-track-banner">
          <Artwork albumId={track.album_id} alt={track.title} size="md" />
          <div className="hm-access-track-info">
            <span className="hm-track-row-title">{track.title}</span>
            <span className="hm-meta-line">
              {track.artist_name}
              {track.album_title ? ` · ${track.album_title}` : ''}
            </span>
          </div>
        </div>

        <form className="hm-form" onSubmit={handleSubmit}>
          <div className="hm-choice-grid" role="radiogroup" aria-label="Access type">
            <button
              type="button"
              role="radio"
              aria-checked={kind === 'perpetual-personal'}
              className={`hm-choice-card${kind === 'perpetual-personal' ? ' is-selected' : ''}`}
              onClick={() => setKind('perpetual-personal')}
            >
              <span className="hm-choice-head">
                <strong>Permanent access</strong>
                {kind === 'perpetual-personal' && <Check size={14} aria-hidden="true" />}
              </span>
              <span className="hm-choice-desc">
                {supports('offlineDownload') ? 'Listen anytime, save offline on this device, and export your lossless audio file.' : 'Request a personal-use licence without a time limit. Streaming requires an available host.'}
              </span>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={kind === 'stream'}
              className={`hm-choice-card${kind === 'stream' ? ' is-selected' : ''}`}
              onClick={() => setKind('stream')}
            >
              <span className="hm-choice-head">
                <strong>24-hour streaming access</strong>
                {kind === 'stream' && <Check size={14} aria-hidden="true" />}
              </span>
              <span className="hm-choice-desc">
                Stream the full lossless release directly from the artist for 24 hours.
              </span>
            </button>
          </div>

          <div className="hm-field">
            <label htmlFor="hm-access-note" className="hm-label">
              Message to {track.artist_name} (optional)
            </label>
            <textarea
              id="hm-access-note"
              className="hm-textarea"
              rows={3}
              maxLength={500}
              placeholder="Say hello or share how you found their music…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="hm-modal-actions">
            <button type="button" className="hm-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="hm-btn is-primary" disabled={submitting}>
              <span>{submitting ? 'Sending…' : 'Request access'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AudioQualityModalProps {
  open: boolean;
  track: LibraryTrack | undefined;
  player: PlayerStatus | null;
  verifiedResult?: OfflineVerifyResult;
  onClose: () => void;
  onVerifyOffline?: (fileId: string) => void;
  onOpenExportWav?: (track: LibraryTrack) => void;
}

export function AudioQualityModal({
  open,
  track,
  player,
  verifiedResult,
  onClose,
  onVerifyOffline,
  onOpenExportWav,
}: AudioQualityModalProps) {
  if (!open || !track) return null;

  const sampleRateKhz = player?.sample_rate
    ? `${(player.sample_rate / 1000).toFixed(1).replace(/\.0$/, '')} kHz`
    : 'Unavailable';
  const formatLine = `Canonical WAV PCM16 · ${sampleRateKhz}`;
  const playbackSource =
    player?.source === 'offline'
      ? 'Stored on this device'
      : player?.source === 'streaming' ? 'Streaming from artist' : 'Unavailable';
  const licenceType =
    track.grant_kind === 'perpetual-personal'
      ? 'Permanent access'
      : track.grant_kind === 'stream'
        ? '24-hour streaming access'
        : 'Artist release';

  return (
    <div
      className="hm-modal-backdrop is-sheet"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hm-quality-title"
      onClick={onClose}
    >
      <div className="hm-modal is-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="hm-sheet-handle" aria-hidden="true" />
        <div className="hm-modal-header">
          <div className="hm-modal-title-row">
            <Sparkles size={18} className="hm-accent-icon" aria-hidden="true" />
            <h2 id="hm-quality-title" className="hm-modal-title">
              Audio &amp; Access
            </h2>
          </div>
          <button type="button" className="hm-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="hm-quality-grid">
          <div className="hm-quality-row">
            <span className="hm-quality-label">Format</span>
            <span className="hm-quality-value">{formatLine}</span>
          </div>
          <div className="hm-quality-row">
            <span className="hm-quality-label">Playback source</span>
            <span className="hm-quality-value">{playbackSource}</span>
          </div>
          <div className="hm-quality-row">
            <span className="hm-quality-label">Encryption</span>
            <span className="hm-quality-value is-verified">
              <Lock size={13} aria-hidden="true" />
              <span>End-to-end encrypted</span>
            </span>
          </div>
          <div className="hm-quality-row">
            <span className="hm-quality-label">Licence</span>
            <span className="hm-quality-value">{licenceType}</span>
          </div>
        </div>

        {track.offline_ready && (
          <div className="hm-quality-actions">
            {onVerifyOffline && (
              <button
                type="button"
                className="hm-btn is-sm"
                onClick={() => onVerifyOffline(track.file_id)}
              >
                <ShieldCheck size={14} aria-hidden="true" />
                <span>
                  {verifiedResult?.state === 'ready' ? 'Offline copy verified' : 'Verify offline copy'}
                </span>
              </button>
            )}
            {onOpenExportWav && track.grant_kind === 'perpetual-personal' && (
              <button
                type="button"
                className="hm-btn is-sm"
                onClick={() => {
                  onClose();
                  onOpenExportWav(track);
                }}
              >
                <FileOutput size={14} aria-hidden="true" />
                <span>Export audio file</span>
              </button>
            )}
          </div>
        )}

        <details className="hm-tech-drawer">
          <summary>Technical details</summary>
          <dl className="hm-tech-dl">
            <div>
              <dt>Transport</dt>
              <dd>Certificate-pinned MoQ over QUIC</dd>
            </div>
            <div>
              <dt>Cipher</dt>
              <dd>AES-256-GCM chunked content-addressed storage</dd>
            </div>
            <div>
              <dt>File ID</dt>
              <dd className="hm-mono">{track.file_id.slice(0, 24)}…</dd>
            </div>
          </dl>
        </details>
      </div>
    </div>
  );
}

interface StorageManagementModalProps {
  open: boolean;
  stats: OfflineStorageStats | null;
  loading: boolean;
  offlineTracks: LibraryTrack[];
  onClose: () => void;
  onRefresh: () => void;
  onRemoveTrack: (track: LibraryTrack) => void;
}

export function StorageManagementModal({
  open,
  stats,
  loading,
  offlineTracks,
  onClose,
  onRefresh,
  onRemoveTrack,
}: StorageManagementModalProps) {
  if (!open) return null;

  const accounted = stats?.accounted_bytes ?? 0;
  const quota = stats?.quota_bytes ?? Math.max(accounted * 2, 1024 * 1024 * 1024);

  return (
    <div
      className="hm-modal-backdrop is-sheet"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hm-storage-modal-title"
      onClick={onClose}
    >
      <div className="hm-modal is-sheet is-wide" onClick={(e) => e.stopPropagation()}>
        <div className="hm-sheet-handle" aria-hidden="true" />
        <div className="hm-modal-header">
          <div className="hm-modal-title-row">
            <HardDrive size={18} className="hm-accent-icon" aria-hidden="true" />
            <h2 id="hm-storage-modal-title" className="hm-modal-title">
              Music stored on this device
            </h2>
          </div>
          <button type="button" className="hm-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="hm-storage-modal-summary">
          <div className="hm-storage-modal-head">
            <strong className="hm-tabular">
              {stats ? `${formatBytes(stats.accounted_bytes)} used` : 'Calculating…'}
            </strong>
            <button
              type="button"
              className="hm-btn is-sm"
              onClick={onRefresh}
              disabled={loading}
            >
              <RefreshCw
                size={13}
                className={loading ? 'animate-spin' : undefined}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>
          <progress
            className="hm-progress"
            value={accounted}
            max={quota}
            aria-label="Offline storage usage"
          />
          <p className="hm-meta-line">
            Removing a track from this device frees space while keeping your permanent access intact.
          </p>
        </div>

        {offlineTracks.length === 0 ? (
          <div className="hm-empty is-compact">
            No tracks are currently saved offline on this device.
          </div>
        ) : (
          <div className="hm-storage-track-list">
            {offlineTracks.map((track) => (
              <div key={track.file_id} className="hm-storage-track-row">
                <Artwork albumId={track.album_id} alt={track.title} size="xs" />
                <div className="hm-track-row-info">
                  <span className="hm-track-row-title">{track.title}</span>
                  <span className="hm-meta-line hm-truncate">{track.artist_name}</span>
                </div>
                <button
                  type="button"
                  className="hm-btn is-sm"
                  onClick={() => onRemoveTrack(track)}
                  aria-label={`Remove ${track.title} from this device`}
                >
                  <Trash2 size={13} aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>
            ))}
          </div>
        )}

        <details className="hm-tech-drawer">
          <summary>Technical details</summary>
          <dl className="hm-tech-dl">
            <div>
              <dt>Encrypted audio chunks (CAS)</dt>
              <dd className="hm-tabular">
                {stats ? `${formatBytes(stats.encrypted_bytes)} (${stats.encrypted_objects} chunks)` : '—'}
              </dd>
            </div>
            <div>
              <dt>Library metadata &amp; licences</dt>
              <dd className="hm-tabular">
                {stats ? formatBytes(stats.library_metadata_bytes) : '—'}
              </dd>
            </div>
          </dl>
        </details>
      </div>
    </div>
  );
}

interface ExportWavModalProps {
  track: LibraryTrack | null;
  onClose: () => void;
  onSubmit: (fileId: string, destinationPath: string) => Promise<void>;
}

export function ExportWavModal({ track, onClose, onSubmit }: ExportWavModalProps) {
  const [destPath, setDestPath] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (track) {
      const safeName = track.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      setDestPath(`~/Music/Holochain/${safeName || 'track'}.wav`);
    }
  }, [track]);

  if (!track) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!destPath.trim()) return;
    setExporting(true);
    try {
      await onSubmit(track.file_id, destPath.trim());
      onClose();
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="hm-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hm-export-title"
      onClick={onClose}
    >
      <div className="hm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="hm-modal-header">
          <h2 id="hm-export-title" className="hm-modal-title">
            Export audio file
          </h2>
          <button type="button" className="hm-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p className="hm-modal-body">
          Save an uncompressed lossless WAV copy of <strong>{track.title}</strong> by{' '}
          {track.artist_name} to your computer.
        </p>

        <form className="hm-form" onSubmit={handleSubmit}>
          <div className="hm-field">
            <label htmlFor="hm-export-path" className="hm-label">
              Destination file path (.wav)
            </label>
            <input
              id="hm-export-path"
              type="text"
              className="hm-input hm-mono"
              required
              maxLength={1024}
              value={destPath}
              onChange={(e) => setDestPath(e.target.value)}
            />
          </div>

          <details className="hm-tech-drawer">
            <summary>Technical details</summary>
            <p className="hm-meta-line">
              Decrypts verified AES-256-GCM chunks from local CAS directly into a standard PCM WAV file using your permanent personal licence.
            </p>
          </details>

          <div className="hm-modal-actions">
            <button type="button" className="hm-btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="hm-btn is-primary" disabled={exporting}>
              <FileOutput size={14} aria-hidden="true" />
              <span>{exporting ? 'Exporting…' : 'Export audio file'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface AddToPlaylistModalProps {
  track: LibraryTrack | null;
  playlists: Playlist[];
  onClose: () => void;
  onAddToExisting: (playlistId: string, fileId: string) => Promise<void>;
  onCreateAndAdd: (playlistName: string, fileId: string) => Promise<void>;
}

export function AddToPlaylistModal({
  track,
  playlists,
  onClose,
  onAddToExisting,
  onCreateAndAdd,
}: AddToPlaylistModalProps) {
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (track) setNewName('');
  }, [track]);

  if (!track) return null;

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      await onCreateAndAdd(trimmed, track.file_id);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="hm-modal-backdrop is-sheet"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hm-add-pl-title"
      onClick={onClose}
    >
      <div className="hm-modal is-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="hm-sheet-handle" aria-hidden="true" />
        <div className="hm-modal-header">
          <h2 id="hm-add-pl-title" className="hm-modal-title">
            Add to Playlist
          </h2>
          <button type="button" className="hm-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p className="hm-modal-body">
          Choose a playlist for <strong>{track.title}</strong>.
        </p>

        {playlists.length > 0 && (
          <div className="hm-modal-playlist-list">
            {playlists.map((pl) => {
              const alreadyIn = pl.tracks.includes(track.file_id);
              return (
                <button
                  key={pl.id}
                  type="button"
                  className="hm-playlist-nav-item"
                  disabled={saving}
                  onClick={async () => {
                    setSaving(true);
                    try {
                      await onAddToExisting(pl.id, track.file_id);
                      onClose();
                    } finally {
                      setSaving(false);
                    }
                  }}
                >
                  <span className="hm-truncate">{pl.name}</span>
                  <span className="hm-meta-line hm-tabular">
                    {alreadyIn ? 'Added' : `${pl.tracks.length} tracks`}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <form className="hm-form" onSubmit={handleCreate}>
          <div className="hm-field">
            <label htmlFor="hm-modal-new-pl" className="hm-label">
              Or create a new playlist
            </label>
            <div className="hm-inline-input-row">
              <input
                id="hm-modal-new-pl"
                type="text"
                className="hm-input"
                maxLength={120}
                placeholder="e.g. Late Night Sessions"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
              <button
                type="submit"
                className="hm-btn is-primary"
                disabled={saving || !newName.trim()}
              >
                <Plus size={14} aria-hidden="true" />
                <span>Create</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ConfirmModalProps {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmModal({
  open,
  title,
  body,
  confirmLabel,
  danger,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  if (!open) return null;
  return (
    <div
      className="hm-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hm-confirm-title"
      onClick={onCancel}
    >
      <div className="hm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="hm-modal-header">
          <h2 id="hm-confirm-title" className="hm-modal-title">
            {title}
          </h2>
          <button type="button" className="hm-icon-btn" onClick={onCancel} aria-label="Close">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p className="hm-modal-body">{body}</p>
        <div className="hm-modal-actions">
          <button type="button" className="hm-btn" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={`hm-btn ${danger ? 'is-danger' : 'is-primary'}`}
            onClick={() => {
              onConfirm();
              onCancel();
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_ITEMS: Array<{ keys: string; desc: string }> = [
  { keys: 'Space', desc: 'Play / Pause' },
  { keys: '← / →', desc: 'Seek backward / forward 10s' },
  { keys: '↑ / ↓', desc: 'Volume up / down' },
  { keys: 'N', desc: 'Skip to next track' },
  { keys: 'F', desc: 'Toggle full-screen Now Playing' },
  { keys: 'Q', desc: 'Toggle Up Next sidebar' },
  { keys: 'Alt + ↑ / ↓', desc: 'Reorder focused playlist or queue track' },
  { keys: '/', desc: 'Focus search' },
  { keys: '?', desc: 'Show keyboard shortcuts' },
];

export function KeyboardShortcutsModal({ open, onClose }: KeyboardShortcutsModalProps) {
  if (!open) return null;

  return (
    <div
      className="hm-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hm-shortcuts-title"
      onClick={onClose}
    >
      <div className="hm-modal" onClick={(e) => e.stopPropagation()}>
        <div className="hm-modal-header">
          <h2 id="hm-shortcuts-title" className="hm-modal-title">
            Keyboard Shortcuts
          </h2>
          <button type="button" className="hm-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="hm-shortcut-list">
          {SHORTCUT_ITEMS.map((item) => (
            <div key={item.keys} className="hm-shortcut-row">
              <span>{item.desc}</span>
              <kbd className="hm-kbd">{item.keys}</kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
