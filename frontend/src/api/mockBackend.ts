import type {
  AccessKind,
  AccessRequestItem,
  AlbumSummary,
  AppSettings,
  AppStateResponse,
  ArtistDetailResponse,
  ArtistSummary,
  ArtistTrackRelease,
  CatalogueTrack,
  DownloadProgress,
  HistoryEntry,
  IdentityResponse,
  LibraryTrack,
  OfflineRemoveResult,
  OfflineStorageStats,
  OfflineVerifyResult,
  PlayerStatus,
  Playlist,
} from '../types/api';
import { clampSeekFrame } from '../utils/musicLogic';
import { generateMockArtworkPngBlob } from './mockArtwork';

const SELF_AGENT = 'uhCAk7nQp3xM9vR2wL5zK8yJ1hF4dG6sB9cV0tN3mP8qW2eR';
const ARTIST_MARA = 'uhCAk9mVb4xQ8zL2wK7nJ5pR1tY3cH6fD0sG2aE4uM9wX1vP';
const ARTIST_KOFI = 'uhCAk3rTq8wN2mP7vX1kL9jH4fD6sB0cG5yE2uA8zQ3nM6bR';
const ARTIST_SOREN = 'uhCAk5kWz1pM8vN4qR9xL2tJ7hF0dC3sB6gY1uE5aK9wP4mT';
const ARTIST_BRINE = 'uhCAk8dHx2nR6vL1pM4wK9zJ3tF7cB0sG5yQ2uA4eN8mX6vK';
const ARTIST_NAO = 'uhCAk2fJp9wM4rL7xN1vK5zT8hB3dC6sG0yE9uA1qR4mW7pS';

const ALBUM_TIDAL = 'a1010101010101010101010101010101';
const ALBUM_CONCRETE = 'b2020202020202020202020202020202';
const ALBUM_NOCTURNE = 'c3030303030303030303030303030303';
const ALBUM_SALTLINE = 'd4040404040404040404040404040404';
const ALBUM_GLASSHOUSE = 'e5050505050505050505050505050505';
const ALBUM_KILN = 'f6060606060606060606060606060606';

const mkHex = (prefix: string, len: number) =>
  (prefix + '0'.repeat(len)).slice(0, len);

const nowSec = () => Math.floor(Date.now() / 1000);

interface InternalTrack extends CatalogueTrack {
  sample_rate: number;
  encrypted_bytes: number;
  chunks: number;
}

export class MockBackend {
  private online = true;
  private status = 'online';
  private seq = 1;
  private player: PlayerStatus;
  private queue: string[] = [];
  private artists: Map<string, ArtistSummary> = new Map();
  private albums: Map<string, AlbumSummary[]> = new Map();
  private catalogue: InternalTrack[] = [];
  private library: Map<string, LibraryTrack> = new Map();
  private playlists: Playlist[] = [];
  private history: HistoryEntry[] = [];
  private artistRequests: AccessRequestItem[] = [];
  private settings: AppSettings;
  private hostInfo = {
    url: 'https://127.0.0.1:47108/moq',
    fingerprint: '9f4a21c8e0b37d16a54f22c981d7e3046b8a1f2c90e47d5a3b2c1d8e7f6a5b4c',
  };
  private lastTickAt = Date.now();
  private downloadIntervals: Map<string, ReturnType<typeof setInterval>> = new Map();

  constructor() {
    this.settings = {
      bootstrap_url: 'http://127.0.0.1:47011',
      relay_url: 'http://127.0.0.1:47011',
      run_local_bootstrap: true,
      bootstrap_poll_max_ms: 30000,
      allow_lan: false,
      host_enabled: true,
      host_bind: '127.0.0.1:47108',
      host_advertise_ip: null,
      host_max_rate: 8 * 1024 * 1024,
      audio_backend: 'alsa',
      audio_device: 'default',
    };

    this.seedData();

    const initialTrack = this.catalogue[0];
    const totalFrames = Math.round((initialTrack.duration_ms / 1000) * initialTrack.sample_rate);
    this.player = {
      seq: this.seq,
      state: 'paused',
      track_key: initialTrack.file_id,
      position_frames: Math.round(42 * initialTrack.sample_rate),
      total_frames: totalFrames,
      sample_rate: initialTrack.sample_rate,
      volume: 0.82,
      source: 'offline',
      output_active: false,
      error: null,
      audio_output: { underruns: 0 },
    };

    this.queue = [
      this.catalogue[1].file_id,
      this.catalogue[3].file_id,
      this.catalogue[6].file_id,
    ];
  }

  private seedData() {
    const artistList: ArtistSummary[] = [
      {
        agent: ARTIST_MARA,
        display_name: 'Mara Lindqvist',
        biography:
          'Electro-acoustic composer based in Gothenburg working with prepared piano, hydrophones, and quarter-inch tape loops recorded directly to 24-bit PCM.',
        genre: 'Ambient · Electro-Acoustic',
        location: 'Gothenburg, SE',
        avatar_album_id: ALBUM_TIDAL,
      },
      {
        agent: ARTIST_KOFI,
        display_name: 'Kofi Mensah Trio',
        biography:
          'Accra and London rhythm ensemble blending highlife guitar counterpoint, upright bass, and analog dub percussion in live single-room studio sessions.',
        genre: 'Spiritual Jazz · Dub',
        location: 'London / Accra',
        avatar_album_id: ALBUM_CONCRETE,
      },
      {
        agent: ARTIST_SOREN,
        display_name: 'Soren & Val',
        biography:
          'Buchla and cello duo exploring slow-moving polyrhythms, bowed harmonics, and late-night minimalist electronics self-hosted over MoQ.',
        genre: 'Modular · Modern Classical',
        location: 'Copenhagen, DK',
        avatar_album_id: ALBUM_NOCTURNE,
      },
      {
        agent: ARTIST_BRINE,
        display_name: 'Brine & Copper',
        biography:
          'Post-rock and field-recording project capturing North Atlantic maritime transmissions, baritone guitars, and resonant brass swells.',
        genre: 'Post-Rock · Chamber',
        location: 'Halifax, CA',
        avatar_album_id: ALBUM_SALTLINE,
      },
      {
        agent: ARTIST_NAO,
        display_name: 'Nao Takahashi',
        biography:
          'Sound designer and koto experimentalist weaving intimate room acoustics with crystalline granular synthesis.',
        genre: 'Electronic · Instrumental',
        location: 'Kyoto, JP',
        avatar_album_id: ALBUM_GLASSHOUSE,
      },
      {
        agent: SELF_AGENT,
        display_name: 'Halcyon Fields',
        biography:
          'Independent studio project publishing lossless 24-bit WAV masters directly from local Holochain infrastructure with zero intermediaries.',
        genre: 'Downtempo · Analog',
        location: 'Local Node',
        avatar_album_id: ALBUM_KILN,
      },
    ];

    for (const a of artistList) {
      this.artists.set(a.agent, a);
    }

    this.albums.set(ARTIST_MARA, [
      {
        album_id: ALBUM_TIDAL,
        title: 'Tidal Harmonics',
        release_date: '2026-09-18',
        local_artwork: true,
        artist_name: 'Mara Lindqvist',
        artist_agent: ARTIST_MARA,
        genre: 'Ambient',
      },
    ]);
    this.albums.set(ARTIST_KOFI, [
      {
        album_id: ALBUM_CONCRETE,
        title: 'Concrete & Tape',
        release_date: '2026-07-04',
        local_artwork: true,
        artist_name: 'Kofi Mensah Trio',
        artist_agent: ARTIST_KOFI,
        genre: 'Spiritual Jazz',
      },
    ]);
    this.albums.set(ARTIST_SOREN, [
      {
        album_id: ALBUM_NOCTURNE,
        title: 'Nocturne for Modulars',
        release_date: '2026-10-11',
        local_artwork: true,
        artist_name: 'Soren & Val',
        artist_agent: ARTIST_SOREN,
        genre: 'Modular',
      },
    ]);
    this.albums.set(ARTIST_BRINE, [
      {
        album_id: ALBUM_SALTLINE,
        title: 'Saltline Transmissions',
        release_date: '2026-05-22',
        local_artwork: true,
        artist_name: 'Brine & Copper',
        artist_agent: ARTIST_BRINE,
        genre: 'Post-Rock',
      },
    ]);
    this.albums.set(ARTIST_NAO, [
      {
        album_id: ALBUM_GLASSHOUSE,
        title: 'Glasshouse Sessions',
        release_date: '2026-11-02',
        local_artwork: true,
        artist_name: 'Nao Takahashi',
        artist_agent: ARTIST_NAO,
        genre: 'Electronic',
      },
    ]);
    this.albums.set(SELF_AGENT, [
      {
        album_id: ALBUM_KILN,
        title: 'Kiln & Static',
        release_date: '2026-11-20',
        local_artwork: true,
        artist_name: 'Halcyon Fields',
        artist_agent: SELF_AGENT,
        genre: 'Downtempo',
      },
    ]);

    const t = nowSec();
    const rawTracks: Array<{
      id: string;
      title: string;
      artist_agent: string;
      album_id: string | null;
      album_title: string | null;
      duration_ms: number;
      track_number: number;
      disc_number?: number;
      format_label: string;
      sample_rate: number;
      published_days_ago: number;
      lib?: {
        grant_kind: AccessKind | null;
        complete: boolean;
        playable: boolean;
        offline_ready: boolean;
        requested?: AccessKind | null;
        request_queued?: boolean;
        expires_hours?: number;
      };
    }> = [
      {
        id: '1001',
        title: 'Driftwood Signal',
        artist_agent: ARTIST_MARA,
        album_id: ALBUM_TIDAL,
        album_title: 'Tidal Harmonics',
        duration_ms: 268000,
        track_number: 1,
        format_label: 'WAV 24-bit · 48kHz',
        sample_rate: 48000,
        published_days_ago: 14,
        lib: { grant_kind: 'perpetual-personal', complete: true, playable: true, offline_ready: true },
      },
      {
        id: '1002',
        title: 'Archipelago Dusk',
        artist_agent: ARTIST_MARA,
        album_id: ALBUM_TIDAL,
        album_title: 'Tidal Harmonics',
        duration_ms: 312000,
        track_number: 2,
        format_label: 'WAV 24-bit · 48kHz',
        sample_rate: 48000,
        published_days_ago: 14,
        lib: { grant_kind: 'perpetual-personal', complete: true, playable: true, offline_ready: true },
      },
      {
        id: '1003',
        title: 'Submerged Resonance',
        artist_agent: ARTIST_MARA,
        album_id: ALBUM_TIDAL,
        album_title: 'Tidal Harmonics',
        duration_ms: 234000,
        track_number: 3,
        format_label: 'WAV 24-bit · 48kHz',
        sample_rate: 48000,
        published_days_ago: 14,
        lib: { grant_kind: 'perpetual-personal', complete: false, playable: true, offline_ready: false },
      },
      {
        id: '2001',
        title: 'Osu Midnight Dub',
        artist_agent: ARTIST_KOFI,
        album_id: ALBUM_CONCRETE,
        album_title: 'Concrete & Tape',
        duration_ms: 294000,
        track_number: 1,
        format_label: 'WAV 16-bit · 44.1kHz',
        sample_rate: 44100,
        published_days_ago: 28,
        lib: { grant_kind: 'perpetual-personal', complete: true, playable: true, offline_ready: true },
      },
      {
        id: '2002',
        title: 'Brass on Concrete',
        artist_agent: ARTIST_KOFI,
        album_id: ALBUM_CONCRETE,
        album_title: 'Concrete & Tape',
        duration_ms: 251000,
        track_number: 2,
        format_label: 'WAV 16-bit · 44.1kHz',
        sample_rate: 44100,
        published_days_ago: 28,
        lib: { grant_kind: 'stream', complete: false, playable: true, offline_ready: false, expires_hours: 19 },
      },
      {
        id: '2003',
        title: 'Cassette Walk (Single)',
        artist_agent: ARTIST_KOFI,
        album_id: null,
        album_title: null,
        duration_ms: 198000,
        track_number: 1,
        format_label: 'FLAC 24-bit · 48kHz',
        sample_rate: 48000,
        published_days_ago: 9,
      },
      {
        id: '3001',
        title: 'Buchla Study IV',
        artist_agent: ARTIST_SOREN,
        album_id: ALBUM_NOCTURNE,
        album_title: 'Nocturne for Modulars',
        duration_ms: 342000,
        track_number: 1,
        format_label: 'WAV 24-bit · 48kHz',
        sample_rate: 48000,
        published_days_ago: 21,
        lib: { grant_kind: 'perpetual-personal', complete: true, playable: true, offline_ready: true },
      },
      {
        id: '3002',
        title: 'Velvet Voltage',
        artist_agent: ARTIST_SOREN,
        album_id: ALBUM_NOCTURNE,
        album_title: 'Nocturne for Modulars',
        duration_ms: 276000,
        track_number: 2,
        format_label: 'WAV 24-bit · 48kHz',
        sample_rate: 48000,
        published_days_ago: 21,
        lib: { grant_kind: 'stream', complete: false, playable: true, offline_ready: false, expires_hours: 14 },
      },
      {
        id: '3003',
        title: 'Cello in Static',
        artist_agent: ARTIST_SOREN,
        album_id: ALBUM_NOCTURNE,
        album_title: 'Nocturne for Modulars',
        duration_ms: 229000,
        track_number: 3,
        format_label: 'WAV 24-bit · 48kHz',
        sample_rate: 48000,
        published_days_ago: 21,
      },
      {
        id: '4001',
        title: 'Beacon at 44° North',
        artist_agent: ARTIST_BRINE,
        album_id: ALBUM_SALTLINE,
        album_title: 'Saltline Transmissions',
        duration_ms: 358000,
        track_number: 1,
        format_label: 'WAV 16-bit · 44.1kHz',
        sample_rate: 44100,
        published_days_ago: 41,
        lib: { grant_kind: 'perpetual-personal', complete: false, playable: true, offline_ready: false },
      },
      {
        id: '4002',
        title: 'Copper Hull Drift',
        artist_agent: ARTIST_BRINE,
        album_id: ALBUM_SALTLINE,
        album_title: 'Saltline Transmissions',
        duration_ms: 287000,
        track_number: 2,
        format_label: 'WAV 16-bit · 44.1kHz',
        sample_rate: 44100,
        published_days_ago: 41,
        lib: {
          grant_kind: null,
          complete: false,
          playable: false,
          offline_ready: false,
          requested: 'perpetual-personal',
          request_queued: false,
        },
      },
      {
        id: '5001',
        title: 'Rain on Cedar Glass',
        artist_agent: ARTIST_NAO,
        album_id: ALBUM_GLASSHOUSE,
        album_title: 'Glasshouse Sessions',
        duration_ms: 219000,
        track_number: 1,
        format_label: 'FLAC 24-bit · 48kHz',
        sample_rate: 48000,
        published_days_ago: 7,
        lib: { grant_kind: 'perpetual-personal', complete: true, playable: true, offline_ready: true },
      },
      {
        id: '5002',
        title: 'Koto Grain Prelude',
        artist_agent: ARTIST_NAO,
        album_id: ALBUM_GLASSHOUSE,
        album_title: 'Glasshouse Sessions',
        duration_ms: 245000,
        track_number: 2,
        format_label: 'FLAC 24-bit · 48kHz',
        sample_rate: 48000,
        published_days_ago: 7,
      },
      {
        id: '6001',
        title: 'Warm Kiln Overtones',
        artist_agent: SELF_AGENT,
        album_id: ALBUM_KILN,
        album_title: 'Kiln & Static',
        duration_ms: 263000,
        track_number: 1,
        format_label: 'WAV 24-bit · 48kHz',
        sample_rate: 48000,
        published_days_ago: 5,
        lib: { grant_kind: 'perpetual-personal', complete: true, playable: true, offline_ready: true },
      },
      {
        id: '6002',
        title: 'Tape Saturation Study',
        artist_agent: SELF_AGENT,
        album_id: ALBUM_KILN,
        album_title: 'Kiln & Static',
        duration_ms: 204000,
        track_number: 2,
        format_label: 'WAV 24-bit · 48kHz',
        sample_rate: 48000,
        published_days_ago: 3,
        lib: { grant_kind: 'perpetual-personal', complete: true, playable: true, offline_ready: true },
      },
    ];

    for (const row of rawTracks) {
      const file_id = mkHex(`${row.id}f8e7d6c5b4a3928170`, 64);
      const track_id = mkHex(`${row.id}a1b2c3d4e5f6`, 32);
      const artist = this.artists.get(row.artist_agent)!;
      const encryptedBytes = Math.round((row.duration_ms / 1000) * 192000);
      const chunks = Math.max(12, Math.ceil(encryptedBytes / (256 * 1024)));

      const catTrack: InternalTrack = {
        key: `${row.artist_agent}:${track_id}`,
        file_id,
        track_id,
        title: row.title,
        artist_name: artist.display_name,
        artist_agent: row.artist_agent,
        album_id: row.album_id,
        album_title: row.album_title,
        duration_ms: row.duration_ms,
        track_number: row.track_number,
        disc_number: row.disc_number ?? 1,
        format_label: row.format_label,
        published_at: t - row.published_days_ago * 86400,
        sample_rate: row.sample_rate,
        encrypted_bytes: encryptedBytes,
        chunks,
      };
      this.catalogue.push(catTrack);

      if (row.lib) {
        this.library.set(file_id, {
          file_id,
          track_key: catTrack.key,
          title: catTrack.title,
          artist_name: catTrack.artist_name,
          artist_agent: catTrack.artist_agent,
          album_title: catTrack.album_title,
          album_id: catTrack.album_id,
          duration_ms: catTrack.duration_ms,
          track_number: catTrack.track_number,
          disc_number: catTrack.disc_number,
          format_label: catTrack.format_label,
          grant_kind: row.lib.grant_kind,
          requested: row.lib.requested ?? null,
          request_queued: Boolean(row.lib.request_queued),
          complete: row.lib.complete,
          playable: row.lib.playable,
          grant_expires_at: row.lib.expires_hours ? t + row.lib.expires_hours * 3600 : null,
          offline_ready: row.lib.offline_ready,
          download: null,
        });
      }
    }

    // Pre-populate playlists
    this.playlists = [
      {
        id: 'pl-late-night',
        name: 'Late Night Focus',
        tracks: [
          this.catalogue[0].file_id,
          this.catalogue[6].file_id,
          this.catalogue[11].file_id,
          this.catalogue[13].file_id,
        ],
      },
      {
        id: 'pl-analog-dub',
        name: 'Analog & Modular',
        tracks: [
          this.catalogue[3].file_id,
          this.catalogue[4].file_id,
          this.catalogue[7].file_id,
          this.catalogue[14].file_id,
        ],
      },
      {
        id: 'pl-offline-vault',
        name: 'Offline Vault',
        tracks: [
          this.catalogue[0].file_id,
          this.catalogue[1].file_id,
          this.catalogue[3].file_id,
          this.catalogue[6].file_id,
        ],
      },
    ];

    // Pre-populate history
    this.history = [
      {
        key: this.catalogue[0].file_id,
        title: this.catalogue[0].title,
        artist_name: this.catalogue[0].artist_name,
        played_at: t - 420,
      },
      {
        key: this.catalogue[3].file_id,
        title: this.catalogue[3].title,
        artist_name: this.catalogue[3].artist_name,
        played_at: t - 1850,
      },
      {
        key: this.catalogue[6].file_id,
        title: this.catalogue[6].title,
        artist_name: this.catalogue[6].artist_name,
        played_at: t - 5200,
      },
      {
        key: this.catalogue[11].file_id,
        title: this.catalogue[11].title,
        artist_name: this.catalogue[11].artist_name,
        played_at: t - 14400,
      },
    ];

    // Pre-populate incoming listener access requests for Artist Studio
    this.artistRequests = [
      {
        request_hash: 'uhCkk9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d',
        track_title: this.catalogue[13].title,
        file_id: this.catalogue[13].file_id,
        listener_agent: 'uhCAk4pLw8nR2vK9mX1zT6hF3dB7cG0sY5qE2uA8wJ4nM1vC',
        kind: 'perpetual-personal',
        note: 'Loved the analog overtones on this master — would love a permanent offline copy for studio listening.',
        granted: false,
        requested_at: t - 2700,
      },
      {
        request_hash: 'uhCkk1f2e3d4c5b6a79887766554433221100ffeeddccbbaa',
        track_title: this.catalogue[14].title,
        file_id: this.catalogue[14].file_id,
        listener_agent: 'uhCAk6vTr1kP5mN9wQ2xL8zH4fD0cB3sG7yE1uA5qR9mK2pW',
        kind: 'stream',
        note: 'Checking out the Kiln & Static EP from the Copenhagen peer mesh.',
        granted: false,
        requested_at: t - 9200,
      },
      {
        request_hash: 'uhCkk7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f',
        track_title: this.catalogue[13].title,
        file_id: this.catalogue[13].file_id,
        listener_agent: 'uhCAk1wQs5nM8vK2pL6xR9zJ4hF7dC0sB3gY2uE8aK1wT5mN',
        kind: 'perpetual-personal',
        note: 'Supporting directly from Lisbon.',
        granted: true,
        granted_kind: 'perpetual-personal',
        requested_at: t - 96000,
      },
    ];
  }

  private bumpSeq() {
    this.seq += 1;
    this.player.seq = this.seq;
  }

  private advanceClock() {
    const now = Date.now();
    const dtSec = Math.max(0, (now - this.lastTickAt) / 1000);
    this.lastTickAt = now;

    if (this.player.state === 'playing' && this.player.total_frames > 0) {
      const nextFrame = this.player.position_frames + Math.round(dtSec * this.player.sample_rate);
      if (nextFrame >= this.player.total_frames) {
        if (this.queue.length > 0) {
          const nextFileId = this.queue.shift()!;
          this.startPlayback(nextFileId, 0);
        } else {
          this.player.position_frames = this.player.total_frames;
          this.player.state = 'finished';
          this.player.output_active = false;
          this.bumpSeq();
        }
      } else if (nextFrame !== this.player.position_frames) {
        this.player.position_frames = nextFrame;
        this.bumpSeq();
      }
    }
  }

  private startPlayback(fileId: string, startFrame = 0): PlayerStatus {
    const lib = this.library.get(fileId);
    if (!lib) {
      throw new Error('Track is not in your library yet; request access from the artist.');
    }
    if (!lib.playable) {
      throw new Error('You do not have an active licence or streaming grant for this track.');
    }
    const cat = this.catalogue.find((t) => t.file_id === fileId);
    const sampleRate = cat?.sample_rate ?? 48000;
    const totalFrames = Math.round((lib.duration_ms / 1000) * sampleRate);
    const frame = clampSeekFrame(startFrame, totalFrames);

    this.lastTickAt = Date.now();
    this.player = {
      ...this.player,
      state: 'playing',
      track_key: fileId,
      position_frames: frame,
      total_frames: totalFrames,
      sample_rate: sampleRate,
      source: lib.offline_ready ? 'offline' : 'streaming',
      output_active: true,
      error: null,
    };
    this.bumpSeq();

    // Record listening history
    this.history = [
      {
        key: fileId,
        title: lib.title,
        artist_name: lib.artist_name,
        played_at: nowSec(),
      },
      ...this.history.filter((h) => h.key !== fileId).slice(0, 49),
    ];

    return { ...this.player };
  }

  // ---- GET endpoints ----------------------------------------------------
  getState(): AppStateResponse {
    this.advanceClock();
    return {
      player: { ...this.player },
      queue: [...this.queue],
      online: this.online,
      status: this.status,
      agent: SELF_AGENT,
    };
  }

  getIdentity(): IdentityResponse {
    return {
      agent: SELF_AGENT,
      online: this.online,
      status: this.status,
      listener_x25519: '7b3e9a1f4c82d065e1a7f39b20c4d8e6a1b5c9f0e2d4a6b8c0e2f4a6b8d0e2f4',
      artist_ed25519: '3c8f1d4e9a2b7065c8d1e4f7a2b5c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5',
      host: this.settings.host_enabled ? { ...this.hostInfo } : null,
      settings: { ...this.settings },
    };
  }

  getLibrary(): { tracks: LibraryTrack[] } {
    return {
      tracks: Array.from(this.library.values()).map((t) => ({
        ...t,
        download: t.download ? { ...t.download } : null,
      })),
    };
  }

  getPlaylists(): { playlists: Playlist[] } {
    return {
      playlists: this.playlists.map((p) => ({ ...p, tracks: [...p.tracks] })),
    };
  }

  getHistory(): { history: HistoryEntry[] } {
    return { history: this.history.map((h) => ({ ...h })) };
  }

  getOfflineStorage(): OfflineStorageStats {
    let encryptedBytes = 0;
    let encryptedObjects = 0;
    for (const track of this.library.values()) {
      if (track.complete || track.offline_ready) {
        const cat = this.catalogue.find((c) => c.file_id === track.file_id);
        encryptedBytes += cat?.encrypted_bytes ?? 38 * 1024 * 1024;
        encryptedObjects += cat?.chunks ?? 140;
      } else if (track.download && track.download.available_chunks > 0) {
        encryptedBytes += track.download.available_chunks * 256 * 1024;
        encryptedObjects += track.download.available_chunks;
      }
    }
    const metadataBytes = 148 * 1024 + this.library.size * 6400;
    return {
      encrypted_bytes: encryptedBytes,
      encrypted_objects: encryptedObjects,
      library_metadata_bytes: metadataBytes,
      accounted_bytes: encryptedBytes + metadataBytes,
      quota_bytes: 2 * 1024 * 1024 * 1024,
    };
  }

  async getArtworkBlob(albumId: string): Promise<Blob | null> {
    return generateMockArtworkPngBlob(albumId);
  }

  // ---- Catalogue & Discovery --------------------------------------------
  browseCatalogue(): { tracks: CatalogueTrack[] } {
    return {
      tracks: this.catalogue.map(({ sample_rate: _sr, encrypted_bytes: _eb, chunks: _ch, ...rest }) => ({
        ...rest,
      })),
    };
  }

  searchCatalogue(query: string): { tracks: CatalogueTrack[] } {
    const clean = query.trim();
    if (clean.length < 2 || clean.length > 80) {
      throw new Error('Search query must be between 2 and 80 characters.');
    }
    const q = clean.toLocaleLowerCase();
    const matches = this.catalogue.filter((t) =>
      [t.title, t.artist_name, t.album_title].some((f) =>
        String(f || '')
          .toLocaleLowerCase()
          .includes(q),
      ),
    );
    return {
      tracks: matches.map(({ sample_rate: _sr, encrypted_bytes: _eb, chunks: _ch, ...rest }) => ({
        ...rest,
      })),
    };
  }

  listArtists(): { artists: ArtistSummary[] } {
    return {
      artists: Array.from(this.artists.values()).map((a) => ({ ...a })),
    };
  }

  getArtistDetail(agent: string): ArtistDetailResponse {
    const profile = this.artists.get(agent) ?? null;
    const albums = (this.albums.get(agent) ?? []).map((a) => ({ ...a }));
    const tracks = this.catalogue
      .filter((t) => t.artist_agent === agent)
      .map(({ sample_rate: _sr, encrypted_bytes: _eb, chunks: _ch, ...rest }) => ({ ...rest }));
    return { profile: profile ? { ...profile } : null, albums, tracks };
  }

  // ---- Playback & Queue -------------------------------------------------
  play(fileId: string, startFrame = 0): PlayerStatus {
    return this.startPlayback(fileId, startFrame);
  }

  pause(): PlayerStatus {
    this.advanceClock();
    if (this.player.state === 'playing' || this.player.state === 'buffering') {
      this.player.state = 'paused';
      this.player.output_active = false;
      this.bumpSeq();
    }
    return { ...this.player };
  }

  resume(): PlayerStatus {
    if (this.player.state === 'paused' && this.player.track_key) {
      this.lastTickAt = Date.now();
      this.player.state = 'playing';
      this.player.output_active = true;
      this.bumpSeq();
    }
    return { ...this.player };
  }

  stop(): PlayerStatus {
    this.player.state = 'stopped';
    this.player.position_frames = 0;
    this.player.output_active = false;
    this.bumpSeq();
    return { ...this.player };
  }

  seek(frame: number): PlayerStatus {
    if (!this.player.track_key || this.player.total_frames <= 0) {
      throw new Error('Nothing loaded to seek.');
    }
    this.lastTickAt = Date.now();
    this.player.position_frames = clampSeekFrame(frame, this.player.total_frames);
    if (this.player.state === 'finished') {
      this.player.state = 'paused';
    }
    this.bumpSeq();
    return { ...this.player };
  }

  setVolume(volume: number): PlayerStatus {
    const clamped = Math.max(0, Math.min(1, Number(volume)));
    this.player.volume = clamped;
    this.bumpSeq();
    return { ...this.player };
  }

  setQueue(items: string[]): { queue: string[] } {
    this.queue = [...items];
    return { queue: [...this.queue] };
  }

  nextTrack(): PlayerStatus {
    if (this.queue.length === 0) {
      throw new Error('The queue is empty.');
    }
    const nextFileId = this.queue.shift()!;
    return this.startPlayback(nextFileId, 0);
  }

  // ---- Library, Grants & Offline Storage --------------------------------
  savePlaylists(playlists: Playlist[]): { playlists: Playlist[] } {
    this.playlists = playlists.map((p) => ({
      id: p.id,
      name: p.name.trim(),
      tracks: [...p.tracks],
    }));
    return this.getPlaylists();
  }

  requestAccess(
    trackKey: string,
    kind: AccessKind,
    _note = '',
  ): { requested: true; file_id: string; queued: boolean } {
    const cat = this.catalogue.find((t) => t.key === trackKey);
    if (!cat) {
      throw new Error('Track not found in the catalogue.');
    }
    if (cat.artist_agent === SELF_AGENT) {
      throw new Error('This is your own track; it is already licensed in your library.');
    }
    const existing = this.library.get(cat.file_id);
    if (existing) {
      existing.requested = kind;
      existing.request_queued = false;
    } else {
      this.library.set(cat.file_id, {
        file_id: cat.file_id,
        track_key: cat.key,
        title: cat.title,
        artist_name: cat.artist_name,
        artist_agent: cat.artist_agent,
        album_title: cat.album_title,
        album_id: cat.album_id,
        duration_ms: cat.duration_ms,
        track_number: cat.track_number,
        disc_number: cat.disc_number,
        format_label: cat.format_label,
        grant_kind: null,
        requested: kind,
        request_queued: false,
        complete: false,
        playable: false,
        grant_expires_at: null,
        offline_ready: false,
        download: null,
      });
    }
    return { requested: true, file_id: cat.file_id, queued: false };
  }

  syncGrants(): { new_grants: number } {
    // This demo has no remote artist or private delivery service.
    return { new_grants: 0 };
  }

  download(fileId: string): DownloadProgress {
    const lib = this.library.get(fileId);
    if (!lib || !lib.grant_kind) {
      throw new Error('You need access from the artist before downloading.');
    }
    if (lib.grant_kind !== 'perpetual-personal') {
      throw new Error('Offline download requires a permanent personal-use licence.');
    }
    if (lib.complete && lib.offline_ready) {
      return { state: 'complete', available_chunks: 100, total_chunks: 100 };
    }
    const cat = this.catalogue.find((c) => c.file_id === fileId);
    const totalChunks = cat?.chunks ?? 120;
    const progress: DownloadProgress = {
      state: 'downloading',
      available_chunks: Math.max(1, Math.round(totalChunks * 0.15)),
      total_chunks: totalChunks,
    };
    lib.download = progress;

    const existingTimer = this.downloadIntervals.get(fileId);
    if (existingTimer) clearInterval(existingTimer);

    const timer = setInterval(() => {
      const current = this.library.get(fileId);
      if (!current || !current.download) {
        clearInterval(timer);
        this.downloadIntervals.delete(fileId);
        return;
      }
      const nextChunks = Math.min(
        totalChunks,
        current.download.available_chunks + Math.max(8, Math.ceil(totalChunks / 5)),
      );
      if (nextChunks >= totalChunks) {
        current.download = null;
        current.complete = true;
        current.offline_ready = true;
        clearInterval(timer);
        this.downloadIntervals.delete(fileId);
      } else {
        current.download = {
          state: 'downloading',
          available_chunks: nextChunks,
          total_chunks: totalChunks,
        };
      }
    }, 380);
    this.downloadIntervals.set(fileId, timer);

    return { ...progress };
  }

  verifyOffline(fileId: string): OfflineVerifyResult {
    const lib = this.library.get(fileId);
    if (!lib) {
      throw new Error('Track is not in your library.');
    }
    if (!lib.grant_kind) {
      return { state: 'no_licence', message: 'No valid offline licence is recorded.' };
    }
    if (lib.grant_kind !== 'perpetual-personal') {
      return {
        state: 'temporary_access',
        message: 'Temporary streaming access is not licensed for offline downloads.',
      };
    }
    if (!lib.complete || !lib.offline_ready) {
      return {
        state: 'incomplete',
        message: 'The full authenticated encrypted download is not available locally.',
      };
    }
    return {
      state: 'ready',
      message:
        'Encrypted chunks (SHA-256), artist Ed25519 signature, and X25519 licence key verified on this device.',
    };
  }

  removeOffline(fileId: string): OfflineRemoveResult {
    const lib = this.library.get(fileId);
    if (!lib) {
      throw new Error('Track not found in library.');
    }
    if (
      this.player.track_key === fileId &&
      (this.player.state === 'playing' || this.player.state === 'buffering' || this.player.state === 'paused')
    ) {
      throw new Error('Stop playback before removing an offline download.');
    }
    const cat = this.catalogue.find((c) => c.file_id === fileId);
    const removedBytes = lib.complete ? (cat?.encrypted_bytes ?? 32 * 1024 * 1024) : 0;
    lib.complete = false;
    lib.offline_ready = false;
    lib.download = null;
    return {
      removed_bytes: removedBytes,
      shared_objects_preserved: 2,
    };
  }

  exportWav(fileId: string, destinationPath: string): { exported: string } {
    const lib = this.library.get(fileId);
    if (!lib || lib.grant_kind !== 'perpetual-personal') {
      throw new Error('Export requires a perpetual personal-use licence.');
    }
    if (!lib.complete || !lib.offline_ready) {
      throw new Error('Download the track completely before exporting.');
    }
    const clean = destinationPath.trim();
    if (!clean || !clean.toLowerCase().endsWith('.wav')) {
      throw new Error('The export filename must end in .wav.');
    }
    return { exported: clean };
  }

  // ---- Artist Studio & Settings -----------------------------------------
  saveArtistProfile(displayName: string, biography = ''): ArtistSummary {
    const clean = displayName.trim();
    if (!clean) throw new Error('Artist display name is required.');
    const existing = this.artists.get(SELF_AGENT);
    const updated: ArtistSummary = {
      agent: SELF_AGENT,
      display_name: clean,
      biography: biography.trim(),
      genre: existing?.genre ?? 'Independent',
      location: existing?.location ?? 'Local Node',
      avatar_album_id: existing?.avatar_album_id ?? ALBUM_KILN,
    };
    this.artists.set(SELF_AGENT, updated);
    // Update artist_name on self tracks
    for (const track of this.catalogue) {
      if (track.artist_agent === SELF_AGENT) track.artist_name = clean;
    }
    for (const lib of this.library.values()) {
      if (lib.artist_agent === SELF_AGENT) lib.artist_name = clean;
    }
    return { ...updated };
  }

  createAlbum(title: string, releaseDate?: string | null, artworkPath?: string | null): AlbumSummary {
    const clean = title.trim();
    if (!clean) throw new Error('Album title is required.');
    const randHex = Array.from({ length: 32 }, () =>
      Math.floor(Math.random() * 16).toString(16),
    ).join('');
    const selfProfile = this.artists.get(SELF_AGENT);
    const created: AlbumSummary = {
      album_id: randHex,
      title: clean,
      release_date: releaseDate?.trim() || new Date().toISOString().slice(0, 10),
      local_artwork: Boolean(artworkPath?.trim()),
      artist_name: selfProfile?.display_name ?? 'Halcyon Fields',
      artist_agent: SELF_AGENT,
    };
    const list = this.albums.get(SELF_AGENT) ?? [];
    list.unshift(created);
    this.albums.set(SELF_AGENT, list);
    return { ...created };
  }

  myAlbums(): { albums: AlbumSummary[] } {
    return {
      albums: (this.albums.get(SELF_AGENT) ?? []).map((a) => ({ ...a })),
    };
  }

  publishTrack(payload: {
    path: string;
    title: string;
    album_id?: string | null;
    track_number?: number;
    rights_basis?: string;
  }): ArtistTrackRelease {
    const path = payload.path.trim();
    const title = payload.title.trim();
    if (!path || !path.toLowerCase().endsWith('.wav')) {
      throw new Error('Provide an absolute path to a .wav file on this computer.');
    }
    if (!title) {
      throw new Error('Track title is required.');
    }
    const fileId = Array.from({ length: 64 }, () =>
      Math.floor(Math.random() * 16).toString(16),
    ).join('');
    const trackId = Array.from({ length: 32 }, () =>
      Math.floor(Math.random() * 16).toString(16),
    ).join('');
    const selfProfile = this.artists.get(SELF_AGENT);
    const selfAlbums = this.albums.get(SELF_AGENT) ?? [];
    const album = payload.album_id
      ? selfAlbums.find((a) => a.album_id === payload.album_id) ?? null
      : null;
    const durationMs = 218000 + Math.floor(Math.random() * 90000);
    const publishedAt = nowSec();
    const trackNumber = payload.track_number ?? 1;

    const catTrack: InternalTrack = {
      key: `${SELF_AGENT}:${trackId}`,
      file_id: fileId,
      track_id: trackId,
      title,
      artist_name: selfProfile?.display_name ?? 'Halcyon Fields',
      artist_agent: SELF_AGENT,
      album_id: album?.album_id ?? null,
      album_title: album?.title ?? null,
      duration_ms: durationMs,
      track_number: trackNumber,
      disc_number: 1,
      format_label: 'WAV 24-bit · 48kHz',
      published_at: publishedAt,
      sample_rate: 48000,
      encrypted_bytes: Math.round((durationMs / 1000) * 192000),
      chunks: 148,
    };
    this.catalogue.unshift(catTrack);

    // Self-licence immediately just like MusicApp._self_licence
    this.library.set(fileId, {
      file_id: fileId,
      track_key: catTrack.key,
      title: catTrack.title,
      artist_name: catTrack.artist_name,
      artist_agent: SELF_AGENT,
      album_title: catTrack.album_title,
      album_id: catTrack.album_id,
      duration_ms: catTrack.duration_ms,
      track_number: trackNumber,
      disc_number: 1,
      format_label: catTrack.format_label,
      grant_kind: 'perpetual-personal',
      requested: null,
      request_queued: false,
      complete: true,
      playable: true,
      grant_expires_at: null,
      offline_ready: true,
      download: null,
    });

    return {
      file_id: fileId,
      track_id: trackId,
      title,
      album_id: album?.album_id ?? null,
      album_title: album?.title ?? null,
      duration_ms: durationMs,
      track_number: trackNumber,
      published_at: publishedAt,
      rights_basis: payload.rights_basis ?? 'original_owner',
    };
  }

  myTracks(): { tracks: ArtistTrackRelease[] } {
    const mine = this.catalogue
      .filter((t) => t.artist_agent === SELF_AGENT)
      .map((t) => ({
        file_id: t.file_id,
        track_id: t.track_id,
        title: t.title,
        album_id: t.album_id,
        album_title: t.album_title,
        duration_ms: t.duration_ms,
        track_number: t.track_number,
        published_at: t.published_at ?? nowSec(),
      }));
    return { tracks: mine };
  }

  artistIncomingRequests(): { requests: AccessRequestItem[] } {
    return {
      requests: this.artistRequests.map((r) => ({ ...r })),
    };
  }

  grantAccessRequest(requestHash: string, kind: AccessKind): { granted: true; queued: boolean } {
    const req = this.artistRequests.find((r) => r.request_hash === requestHash);
    if (!req) {
      throw new Error('Access request not found.');
    }
    req.granted = true;
    req.granted_kind = kind;
    return { granted: true, queued: false };
  }

  saveSettings(changes: Partial<AppSettings>): { settings: AppSettings; restart_required: true } {
    if (changes.bootstrap_url !== undefined) {
      if (!/^https?:\/\//.test(changes.bootstrap_url)) {
        throw new Error('Bootstrap URL must start with http:// or https://');
      }
      this.settings.bootstrap_url = changes.bootstrap_url;
    }
    if (changes.relay_url !== undefined) {
      if (!/^https?:\/\//.test(changes.relay_url)) {
        throw new Error('Relay URL must start with http:// or https://');
      }
      this.settings.relay_url = changes.relay_url;
    }
    if (changes.allow_lan !== undefined) this.settings.allow_lan = Boolean(changes.allow_lan);
    if (changes.host_enabled !== undefined) this.settings.host_enabled = Boolean(changes.host_enabled);
    if (changes.run_local_bootstrap !== undefined) {
      this.settings.run_local_bootstrap = Boolean(changes.run_local_bootstrap);
    }
    if (changes.host_advertise_ip !== undefined) {
      this.settings.host_advertise_ip = changes.host_advertise_ip || null;
    }
    if (changes.host_bind !== undefined) {
      if (!changes.host_bind.includes(':')) {
        throw new Error('Host bind must look like 127.0.0.1:47100 or 0.0.0.0:47100');
      }
      this.settings.host_bind = changes.host_bind;
    }
    if (changes.audio_backend !== undefined) {
      this.settings.audio_backend = changes.audio_backend;
    }
    return { settings: { ...this.settings }, restart_required: true };
  }

  shutdown(): { stopping: true } {
    this.stop();
    this.online = false;
    this.status = 'shutting down';
    return { stopping: true };
  }
}
