import { splitProfile } from '../utils/offers';
import { EarningsPanel } from '../components/Commerce';
import { apiClient } from '../api/apiClient';
import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  ChevronRight,
  Clock,
  Disc3,
  Music,
  Play,
  Upload,
  User,
} from 'lucide-react';
import type {
  AccessKind,
  AccessRequestItem,
  AlbumSummary,
  ArtistSummary,
  ArtistTrackRelease,
} from '../types/api';
import { formatDurationMs, truncateAgentKey } from '../utils/musicLogic';
import { Artwork } from '../components/Artwork';

type StudioTab = 'earnings' | 'publish' | 'requests' | 'releases' | 'profile';

interface ArtistStudioWorkspaceProps {
  initialTab?: StudioTab;
  online: boolean;
  selfProfile: ArtistSummary | null;
  albums: AlbumSummary[];
  tracks: ArtistTrackRelease[];
  requests: AccessRequestItem[];
  onSaveProfile: (displayName: string, biography: string) => Promise<void>;
  onCreateAlbum: (payload: {
    title: string;
    release_date?: string;
    artwork_path?: string;
  }) => Promise<{ album_id: string } | null>;
  onPublishTrack: (payload: {
    path: string;
    title: string;
    album_id?: string;
    track_number?: number;
    rights_basis?: string;
  }) => Promise<boolean>;
  onGrantRequest: (requestHash: string, kind: AccessKind) => Promise<void>;
  onPlayTrack: (fileId: string) => void;
  onOpenSettings: () => void;
}

export function ArtistStudioWorkspace({
  initialTab = 'publish',
  online,
  selfProfile,
  albums,
  tracks,
  requests,
  onSaveProfile,
  onCreateAlbum,
  onPublishTrack,
  onGrantRequest,
  onPlayTrack,
  onOpenSettings,
}: ArtistStudioWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>(initialTab);
  const [publishStep, setPublishStep] = useState<1 | 2>(1);

  // Artist Profile state
  const [displayName, setDisplayName] = useState(selfProfile?.display_name ?? '');
  const [biography, setBiography] = useState(splitProfile(selfProfile?.biography ?? '').text);
  const [savingProfile, setSavingProfile] = useState(false);

  // Step 1: Album selection or creation
  const [selectedAlbumId, setSelectedAlbumId] = useState(albums[0]?.album_id ?? '');
  const [creatingNewAlbum, setCreatingNewAlbum] = useState(false);
  const [albumTitle, setAlbumTitle] = useState('');
  const [releaseDate, setReleaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [artworkPath, setArtworkPath] = useState('');
  const [creatingAlbum, setCreatingAlbum] = useState(false);

  // Step 2: Track master details
  const [wavPath, setWavPath] = useState('');
  const [trackTitle, setTrackTitle] = useState('');
  const [trackNumber, setTrackNumber] = useState('1');
  const [rightsBasis, setRightsBasis] = useState('original_owner');
  const [publishing, setPublishing] = useState(false);

  // Request approval state
  const [busyHash, setBusyHash] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (selfProfile) {
      setDisplayName(selfProfile.display_name);
      setBiography(splitProfile(selfProfile.biography).text);
    }
  }, [selfProfile]);

  const pendingRequests = requests.filter((r) => !r.granted);
  const selectedAlbum = albums.find((a) => a.album_id === selectedAlbumId) ?? null;

  const paymentTerms = splitProfile(selfProfile?.biography ?? '').terms;
  const fullBio = [biography.trim(), paymentTerms].filter(Boolean).join('\n');
  const invalidBio = fullBio.length > 2048 || !!splitProfile(biography.trim()).terms;

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!displayName.trim() || invalidBio) return;
    setSavingProfile(true);
    try {
      await onSaveProfile(displayName.trim(), fullBio);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateAlbum = async (e: FormEvent) => {
    e.preventDefault();
    if (!albumTitle.trim()) return;
    setCreatingAlbum(true);
    try {
      const created = await onCreateAlbum({
        title: albumTitle.trim(),
        release_date: releaseDate.trim() || undefined,
        artwork_path: artworkPath.trim() || undefined,
      });
      if (created) {
        setSelectedAlbumId(created.album_id);
        setAlbumTitle('');
        setArtworkPath('');
        setCreatingNewAlbum(false);
        setPublishStep(2);
      }
    } finally {
      setCreatingAlbum(false);
    }
  };

  const handlePublishTrack = async (e: FormEvent) => {
    e.preventDefault();
    if (!wavPath.trim() || !trackTitle.trim()) return;
    setPublishing(true);
    try {
      const ok = await onPublishTrack({
        path: wavPath.trim(),
        title: trackTitle.trim(),
        album_id: selectedAlbumId || undefined,
        track_number: Math.max(1, Math.min(999, Number(trackNumber) || 1)),
        rights_basis: rightsBasis,
      });
      if (ok) {
        setWavPath('');
        setTrackTitle('');
        setPublishStep(1);
        setActiveTab('releases');
      }
    } finally {
      setPublishing(false);
    }
  };

  const handleGrant = async (requestHash: string, kind: AccessKind) => {
    setBusyHash(requestHash);
    try {
      await onGrantRequest(requestHash, kind);
    } finally {
      setBusyHash(null);
    }
  };

  return (
    <section className="hm-studio-page">
      <div className="hm-page-header">
        <div>
          <span className="hm-hero-kicker">Creator Workspace</span>
          <h1 className="hm-page-title">Artist Studio</h1>
          <p className="hm-page-subtitle">
            Publish lossless releases directly from your computer and approve listener access requests.
          </p>
        </div>
        <button
          type="button"
          className="hm-btn is-sm hm-mobile-only-inline"
          onClick={onOpenSettings}
        >
          Settings
        </button>
      </div>

      {/* Summary Cards */}
      <div className="hm-studio-summary-grid">
        <button
          type="button"
          className={`hm-studio-stat-card${activeTab === 'releases' ? ' is-selected' : ''}`}
          onClick={() => setActiveTab('releases')}
        >
          <div className="hm-studio-stat-icon">
            <Music size={18} aria-hidden="true" />
          </div>
          <div className="hm-studio-stat-body">
            <span className="hm-studio-stat-value hm-tabular">{tracks.length}</span>
            <span className="hm-studio-stat-label">Published releases</span>
          </div>
          <ChevronRight size={16} className="hm-studio-stat-chevron" aria-hidden="true" />
        </button>

        <button
          type="button"
          className={`hm-studio-stat-card${activeTab === 'requests' ? ' is-selected' : ''}`}
          onClick={() => setActiveTab('requests')}
        >
          <div className={`hm-studio-stat-icon${pendingRequests.length > 0 ? ' is-accent' : ''}`}>
            <Clock size={18} aria-hidden="true" />
          </div>
          <div className="hm-studio-stat-body">
            <span className="hm-studio-stat-value hm-tabular">{pendingRequests.length}</span>
            <span className="hm-studio-stat-label">Awaiting approval</span>
          </div>
          <ChevronRight size={16} className="hm-studio-stat-chevron" aria-hidden="true" />
        </button>
      </div>

      {/* Studio Sub-Navigation */}
      <div className="hm-pill-tabs" role="tablist" aria-label="Artist Studio sections">
        {apiClient.getEarnings && <button type="button" role="tab" aria-selected={activeTab === 'earnings'}
          className={activeTab === 'earnings' ? 'hm-pill-tab is-active' : 'hm-pill-tab'}
          onClick={() => setActiveTab('earnings')}>Earnings</button>}
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'publish'}
          className={`hm-pill-tab${activeTab === 'publish' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('publish')}
        >
          Publish a new release
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'requests'}
          className={`hm-pill-tab${activeTab === 'requests' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('requests')}
        >
          Access requests ({pendingRequests.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'releases'}
          className={`hm-pill-tab${activeTab === 'releases' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('releases')}
        >
          Published ({tracks.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'profile'}
          className={`hm-pill-tab${activeTab === 'profile' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('profile')}
        >
          Artist Profile
        </button>
      </div>

      {!online && (
        <div className="hm-empty is-compact">
          You are currently offline. Reconnect to publish releases or approve requests.
        </div>
      )}

      {/* TAB 1: GUIDED MULTI-STEP PUBLISH FLOW */}
      {activeTab === 'earnings' && online && <EarningsPanel />}
      {activeTab === 'publish' && (
        <div className="hm-panel hm-publish-wizard">
          <div className="hm-wizard-steps" role="tablist" aria-label="Publish steps">
            <button
              type="button"
              className={`hm-wizard-step${publishStep === 1 ? ' is-active' : ''}`}
              onClick={() => setPublishStep(1)}
            >
              <span className="hm-wizard-num">1</span>
              <span>Release &amp; Artwork</span>
            </button>
            <span className="hm-wizard-sep" aria-hidden="true" />
            <button
              type="button"
              className={`hm-wizard-step${publishStep === 2 ? ' is-active' : ''}`}
              onClick={() => setPublishStep(2)}
            >
              <span className="hm-wizard-num">2</span>
              <span>Audio Master &amp; Publish</span>
            </button>
          </div>

          {publishStep === 1 ? (
            <div className="hm-wizard-body">
              <div className="hm-publish-preview-row">
                <Artwork
                  albumId={selectedAlbum?.album_id ?? null}
                  alt={selectedAlbum?.title || albumTitle || 'Release artwork preview'}
                  size="lg"
                />
                <div className="hm-publish-preview-meta">
                  <span className="hm-hero-kicker">Release Preview</span>
                  <h2 className="hm-section-heading">
                    {creatingNewAlbum
                      ? albumTitle.trim() || 'New Album'
                      : selectedAlbum?.title || 'Standalone Single'}
                  </h2>
                  <p className="hm-meta-line">
                    {selfProfile?.display_name || 'Your Artist Profile'} · Lossless WAV Master
                  </p>
                </div>
              </div>

              {!creatingNewAlbum ? (
                <div className="hm-form">
                  <div className="hm-field">
                    <label htmlFor="hm-pub-album" className="hm-label">
                      Choose an album or publish as a single
                    </label>
                    <select
                      id="hm-pub-album"
                      className="hm-select"
                      value={selectedAlbumId}
                      onChange={(e) => setSelectedAlbumId(e.target.value)}
                    >
                      <option value="">Standalone Single</option>
                      {albums.map((album) => (
                        <option key={album.album_id} value={album.album_id}>
                          {album.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="hm-wizard-actions">
                    <button
                      type="button"
                      className="hm-btn"
                      onClick={() => setCreatingNewAlbum(true)}
                    >
                      <Disc3 size={14} aria-hidden="true" />
                      <span>Create new album</span>
                    </button>
                    <button
                      type="button"
                      className="hm-btn is-primary"
                      onClick={() => setPublishStep(2)}
                    >
                      <span>Continue to Audio Master</span>
                      <ChevronRight size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : (
                <form className="hm-form" onSubmit={handleCreateAlbum}>
                  <div className="hm-field-row">
                    <div className="hm-field">
                      <label htmlFor="hm-album-title" className="hm-label">
                        Album or EP Title
                      </label>
                      <input
                        id="hm-album-title"
                        type="text"
                        className="hm-input"
                        required
                        maxLength={200}
                        placeholder="e.g. Kiln & Static"
                        value={albumTitle}
                        onChange={(e) => setAlbumTitle(e.target.value)}
                      />
                    </div>
                    <div className="hm-field">
                      <label htmlFor="hm-album-date" className="hm-label">
                        Release Date
                      </label>
                      <input
                        id="hm-album-date"
                        type="date"
                        className="hm-input hm-tabular"
                        value={releaseDate}
                        onChange={(e) => setReleaseDate(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="hm-field">
                    <label htmlFor="hm-album-art" className="hm-label">
                      Cover PNG file path (optional, up to 1200px)
                    </label>
                    <input
                      id="hm-album-art"
                      type="text"
                      className="hm-input hm-mono"
                      maxLength={1024}
                      placeholder="/home/artist/Artwork/cover.png"
                      value={artworkPath}
                      onChange={(e) => setArtworkPath(e.target.value)}
                    />
                  </div>

                  <div className="hm-wizard-actions">
                    <button
                      type="button"
                      className="hm-btn"
                      onClick={() => setCreatingNewAlbum(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="hm-btn is-primary"
                      disabled={!online || creatingAlbum}
                    >
                      <Disc3 size={14} aria-hidden="true" />
                      <span>{creatingAlbum ? 'Creating…' : 'Create Album & Continue'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <form className="hm-form hm-wizard-body" onSubmit={handlePublishTrack}>
              <div className="hm-field">
                <label htmlFor="hm-pub-path" className="hm-label">
                  Local WAV file path (16-bit or 24-bit PCM)
                </label>
                <input
                  id="hm-pub-path"
                  type="text"
                  className="hm-input hm-mono"
                  required
                  placeholder="/home/artist/Masters/solstice-master.wav"
                  value={wavPath}
                  onChange={(e) => setWavPath(e.target.value)}
                />
              </div>

              <div className="hm-field-row">
                <div className="hm-field">
                  <label htmlFor="hm-pub-title" className="hm-label">
                    Track Title
                  </label>
                  <input
                    id="hm-pub-title"
                    type="text"
                    className="hm-input"
                    required
                    maxLength={200}
                    placeholder="e.g. Solstice Overtones"
                    value={trackTitle}
                    onChange={(e) => setTrackTitle(e.target.value)}
                  />
                </div>
                <div className="hm-field">
                  <label htmlFor="hm-pub-trackno" className="hm-label">
                    Track Number
                  </label>
                  <input
                    id="hm-pub-trackno"
                    type="number"
                    className="hm-input hm-tabular"
                    min={1}
                    max={999}
                    value={trackNumber}
                    onChange={(e) => setTrackNumber(e.target.value)}
                  />
                </div>
              </div>

              <div className="hm-field">
                <label htmlFor="hm-pub-rights" className="hm-label">
                  Rights Confirmation
                </label>
                <select
                  id="hm-pub-rights"
                  className="hm-select"
                  value={rightsBasis}
                  onChange={(e) => setRightsBasis(e.target.value)}
                >
                  <option value="original_owner">I own the rights to this recording</option>
                  <option value="licensed_by_rights_holder">
                    I am licensed by the rights holder
                  </option>
                </select>
              </div>

              <details className="hm-tech-drawer">
                <summary>Technical details</summary>
                <p className="hm-meta-line">
                  Audio is encrypted locally with AES-256-GCM before hosting over certificate-pinned MoQ/QUIC. Encryption keys never leave your device until you approve a listener request.
                </p>
              </details>

              <div className="hm-wizard-actions">
                <button
                  type="button"
                  className="hm-btn"
                  onClick={() => setPublishStep(1)}
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="hm-btn is-primary"
                  disabled={!online || publishing}
                >
                  <Upload size={14} aria-hidden="true" />
                  <span>{publishing ? 'Publishing…' : 'Publish release'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 2: ACCESS REQUESTS (Vertically Stacked Cards with Clean Wrapping Buttons) */}
      {activeTab === 'requests' && (
        <div className="hm-requests-stack">
          {requests.length === 0 ? (
            <div className="hm-empty">
              <p className="hm-empty-title">No Access Requests Yet</p>
              <p className="hm-empty-body">
                When listeners request streaming or permanent access to your releases, they&apos;ll appear here.
              </p>
            </div>
          ) : (
            requests.map((req) => {
              const isBusy = busyHash === req.request_hash;
              return (
                <article key={req.request_hash} className="hm-request-card-v2">
                  <div className="hm-request-card-head">
                    <div className="hm-request-card-title-group">
                      <h3 className="hm-request-card-title">{req.track_title}</h3>
                      <span
                        className={`hm-request-badge${req.granted ? ' is-granted' : ' is-pending'}`}
                      >
                        {req.granted
                          ? `Approved · ${(req.granted_kind ?? req.kind) === 'stream' ? '24h Stream' : 'Permanent Access'}`
                          : req.kind === 'stream'
                            ? 'Requesting 24h Stream'
                            : 'Requesting Permanent Access'}
                      </span>
                    </div>
                    <span className="hm-meta-line hm-mono">
                      Listener {truncateAgentKey(req.listener_agent, 10, 6)}
                    </span>
                  </div>

                  {req.note && <p className="hm-request-note">&ldquo;{req.note}&rdquo;</p>}

                  <div className="hm-request-card-actions">
                    {req.granted ? (
                      <span className="hm-footnote-status is-verified">
                        <Check size={14} aria-hidden="true" />
                        <span>Access approved</span>
                      </span>
                    ) : /^(Rental 24h|Purchase WAV|Album) /.test(req.note) ? (
                      <p>Payment request · use automatic verification or review settlement in classic desktop before granting access.</p>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="hm-btn is-sm"
                          disabled={!online || isBusy}
                          onClick={() => handleGrant(req.request_hash, 'stream')}
                        >
                          Grant 24h Stream
                        </button>
                        <button
                          type="button"
                          className="hm-btn is-sm is-primary"
                          disabled={!online || isBusy}
                          onClick={() => handleGrant(req.request_hash, 'perpetual-personal')}
                        >
                          Grant Permanent Access
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: PUBLISHED RELEASES */}
      {activeTab === 'releases' && (
        tracks.length === 0 ? (
          <div className="hm-empty">
            <p className="hm-empty-title">No Published Releases Yet</p>
            <p className="hm-empty-body">
              Publish your first lossless WAV master directly from this device.
            </p>
            <div className="hm-empty-actions">
              <button
                type="button"
                className="hm-btn is-primary"
                onClick={() => setActiveTab('publish')}
              >
                <Upload size={14} aria-hidden="true" />
                <span>Publish a new release</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="hm-track-list" role="list" aria-label="Published releases">
            {tracks.map((track, idx) => (
              <div
                key={track.file_id}
                role="listitem"
                className="hm-track-row"
                onClick={() => onPlayTrack(track.file_id)}
              >
                <div className="hm-track-row-lead">
                  <div className="hm-track-index-cell" aria-hidden="true">
                    <span className="hm-track-num hm-tabular">{idx + 1}</span>
                    <span className="hm-track-hover-icon">
                      <Play size={14} />
                    </span>
                  </div>
                </div>
                <div className="hm-track-row-main">
                  <Artwork albumId={track.album_id} alt={track.title} size="xs" />
                  <div className="hm-track-row-info">
                    <span className="hm-track-row-title">{track.title}</span>
                    <span className="hm-meta-line">
                      {track.album_title || 'Single'} · Published{' '}
                      {new Date(track.published_at * 1000).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <div className="hm-track-row-trail">
                  <span className="hm-access-check" title="Hosted from this device">
                    <Check size={13} aria-hidden="true" />
                  </span>
                  <span className="hm-track-row-dur hm-tabular">
                    {formatDurationMs(track.duration_ms)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {/* TAB 4: ARTIST PROFILE */}
      {activeTab === 'profile' && (
        <div className="hm-panel">
          <div className="hm-modal-title-row mb-3">
            <User size={18} className="hm-accent-icon" aria-hidden="true" />
            <h2 className="hm-section-heading">Your Artist Profile</h2>
          </div>
          <form className="hm-form" onSubmit={handleSaveProfile}>
            <div className="hm-field">
              <label htmlFor="hm-artist-name" className="hm-label">
                Display Name
              </label>
              <input
                id="hm-artist-name"
                type="text"
                className="hm-input"
                required
                maxLength={120}
                placeholder="Artist or ensemble name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
            <div className="hm-field">
              <label htmlFor="hm-artist-bio" className="hm-label">
                Biography
              </label>
              <p>Manage Unyt prices and payment destination in classic desktop. Existing terms are retained.</p>
              {invalidBio && <p role="alert">Remove payment lines or shorten your biography to fit the 2,048-character profile.</p>}
              <textarea
                id="hm-artist-bio"
                className="hm-textarea"
                rows={4}
                maxLength={2048}
                placeholder="Share your sound, instrumentation, or studio notes…"
                value={biography}
                onChange={(e) => setBiography(e.target.value)}
              />
            </div>
            <div>
              <button
                type="submit"
                className="hm-btn is-primary"
                disabled={!online || savingProfile || invalidBio}
              >
                {savingProfile ? 'Saving…' : 'Save Artist Profile'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
