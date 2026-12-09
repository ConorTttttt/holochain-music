import { loadConfig } from '../../../web/src/config.js';
import { MusicHolochain, State, STATE_TEXT } from '../../../web/src/adapters/holochain/hwc.js';
import { Catalogue } from '../../../web/src/adapters/catalogue/catalogue.js';
import { MediaAdapterClient } from '../../../web/src/adapters/media/adapter-client.js';
import { GrantStore, RequestLog, RequestOutcome, requestAccess, syncInboxGrants } from '../../../web/src/adapters/grants/grants.js';
import { TrackPlayer } from '../../../web/src/player/track-player.js';
import type { CatalogueTrack, LibraryTrack, PlayerStatus } from '../types/api';
import type { MockBackend } from './mockBackend';
import { createPlaybackLane } from './playback';
import type { MusicServices } from './services';

export const runtimeKind = 'browser' as const;
export const fixtures: MockBackend | null = null;

let runtime: Promise<{
  hc: MusicHolochain; catalogue: Catalogue; media: MediaAdapterClient;
  grants: GrantStore; requests: RequestLog;
}> | undefined;
let connecting: Promise<void> | undefined;
let active: { track: CatalogueTrack; player: TrackPlayer; expires: number | null } | undefined;
let queue: string[] = [];
let sequence = 0;
let volume = 1;
let statusError: string | null = null;
const runPlayback = createPlaybackLane();
const tracks = new Map<string, CatalogueTrack>();
const libraryLookups = new Map<string, number>();
let hydrating: Promise<unknown> | undefined;
const history = new Map<string, { key: string; title: string; artist_name: string; played_at: number }>();

function initialise() {
  return runtime ??= loadConfig().then(config => {
    const hc = new MusicHolochain(config);
    hc.addEventListener('state', () => {
      if (String(hc.state) !== State.READY) void runPlayback(stop);
    });
    const media = new MediaAdapterClient(config.media_adapter_url);
    return { hc, catalogue: new Catalogue(hc, media, { allowLan: config.allow_lan_hosts }),
      media, grants: new GrantStore(), requests: new RequestLog() };
  }).catch(error => {
    runtime = undefined;
    throw error;
  });
}

async function connected() {
  const services = await initialise();
  if (String(services.hc.state) !== State.READY || !services.hc.agent) {
    throw new Error('Connect your browser identity to the Music network first.');
  }
  return services;
}

function remember(rows: CatalogueTrack[]) {
  const presented: CatalogueTrack[] = rows.map(row => ({
    key: row.key, file_id: row.file_id, track_id: row.track_id, title: row.title,
    artist_name: row.artist_name, artist_agent: row.artist_agent, album_id: row.album_id,
    album_title: row.album_title ?? tracks.get(row.file_id)?.album_title ?? null,
    duration_ms: row.duration_ms, track_number: row.track_number, disc_number: row.disc_number,
  }));
  for (const row of presented) {
    tracks.delete(row.file_id);
    tracks.set(row.file_id, row);
  }
  while (tracks.size > 512) tracks.delete(tracks.keys().next().value!);
  return presented;
}

async function resolveTrack(catalogue: Catalogue, track: CatalogueTrack) {
  const trusted = await catalogue.resolve(track.artist_agent, track.track_id);
  if (trusted.manifestBody.file_id !== track.file_id) throw new Error('The catalogue track has changed.');
  return trusted;
}

function snapshot(): PlayerStatus {
  const player = active?.player;
  const state: string = player?.state ?? (statusError ? 'error' : 'idle');
  return {
    seq: ++sequence,
    state: (state === 'ended' ? 'finished' : state) as PlayerStatus['state'],
    track_key: active?.track.file_id ?? null,
    position_frames: player?.positionFrames ?? 0,
    total_frames: player?.durationFrames ?? 0,
    sample_rate: player?.format?.sampleRate ?? 0,
    volume,
    source: player ? 'streaming' : null,
    output_active: state === 'playing',
    error: player?.error ?? statusError,
    audio_output: player ? { underruns: player.stats.underruns,
      frames_played: player.stats.frames_played, chunks_verified: player.stats.chunks_verified } : undefined,
  };
}

async function stop() {
  const player = active?.player;
  active = undefined;
  await player?.stop();
  return snapshot();
}

async function play(fileId: string, frame = 0) {
  const { hc, catalogue, media, grants } = await connected();
  const track = tracks.get(fileId);
  if (!track) throw new Error('This track is no longer in the browser catalogue. Find it again to play.');
  await stop();
  statusError = null;
  try {
    const trusted = await resolveTrack(catalogue, track);
    const key = await grants.contentKey(hc.agent, trusted);
    const grant = await grants.get(hc.agent, fileId);
    await connected();
    const player = new TrackPlayer({ trusted, contentKey: key, media, workletUrl: '/src/player/pcm-worklet.js' });
    active = { track, player, expires: grant?.expires_at ?? null };
    player.setVolume(volume);
    player.addEventListener('state', () => {
      if (String(player.state) !== 'ended') return;
      void runPlayback(async () => {
        if (active?.player !== player || !queue.length) return;
        await play(queue.shift()!);
      }).catch(error => { statusError = error.message; });
    });
    await player.start(frame);
    history.delete(fileId);
    history.set(fileId, { key: fileId, title: track.title, artist_name: track.artist_name,
      played_at: Math.floor(Date.now() / 1000) });
    if (history.size > 100) history.delete(history.keys().next().value!);
    return snapshot();
  } catch (error) {
    await stop();
    statusError = error instanceof Error ? error.message : 'Playback failed.';
    throw error;
  }
}

const unsupported = async (): Promise<never> => {
  throw new Error('This operation is unavailable in the browser listener.');
};

export const serviceOverride: MusicServices = {
  connect() {
    return connecting ??= initialise().then(async ({ hc }) => { await hc.connect(); })
      .finally(() => { connecting = undefined; });
  },
  async getState() {
    const { hc } = await initialise();
    if (active?.expires && active.expires * 1000 <= Date.now()) {
      await runPlayback(async () => {
        if (active?.expires && active.expires * 1000 <= Date.now()) {
          await stop();
          statusError = 'Streaming access expired.';
        }
      });
    }
    return { player: snapshot(), queue: [...queue], online: String(hc.state) === State.READY,
      status: [STATE_TEXT[hc.state], hc.detail].filter(Boolean).join(' '), agent: hc.agent,
      connection: { phase: hc.state, dnas: hc.cells
        ? Object.fromEntries(Object.entries(hc.cells).map(([role, cell]) => [role, cell.dna]))
        : {} },
    };
  },
  getIdentity: unsupported,
  async browseCatalogue() {
    const { catalogue } = await connected();
    return { tracks: remember(await catalogue.browse()) };
  },
  async searchCatalogue(query) {
    const { catalogue } = await connected();
    return { tracks: remember(await catalogue.search(query)) };
  },
  async getArtists() {
    const { catalogue } = await connected();
    return { artists: await catalogue.artists() };
  },
  async getArtist(agent) {
    const { catalogue } = await connected();
    const [profile, albums, releases] = await Promise.all([
      catalogue.profile(agent), catalogue.albums(agent), catalogue.artistTracks(agent),
    ]);
    return { profile, albums, tracks: remember(releases.map(track => ({
      ...track, album_title: albums.find(album => album.album_id === track.album_id)?.title ?? null,
    }))) };
  },
  play: (fileId, frame) => runPlayback(() => play(fileId, frame)),
  pause: () => runPlayback(async () => { active?.player.pause(); return snapshot(); }),
  resume: () => runPlayback(async () => { await active?.player.resume(); return snapshot(); }),
  stop: () => runPlayback(stop),
  seek: frame => runPlayback(async () => { await active?.player.seek(frame); return snapshot(); }),
  async setVolume(value) {
    volume = Math.min(1, Math.max(0, value));
    active?.player.setVolume(volume);
    return snapshot();
  },
  setQueue: items => runPlayback(async () => {
    queue = items.filter(id => tracks.has(id)).slice(0, 100);
    return { queue: [...queue] };
  }),
  nextTrack: () => runPlayback(async () => {
    const next = queue.shift();
    return next ? play(next) : snapshot();
  }),
  async getLibrary() {
    const { hc, catalogue, grants, requests } = await initialise();
    if (!hc.agent) return { tracks: [] };
    const saved = await grants.list(hc.agent);
    if (String(hc.state) === State.READY) {
      const missing = [...new Set<string>(saved.filter(grant => !tracks.has(grant.file_id))
        .map(grant => grant.owner_agent))].filter(owner =>
          Date.now() - (libraryLookups.get(owner) ?? 0) > 60_000).slice(0, 4);
      if (!hydrating && missing.length) {
        for (const owner of missing) libraryLookups.set(owner, Date.now());
        while (libraryLookups.size > 256) libraryLookups.delete(libraryLookups.keys().next().value!);
        hydrating = Promise.allSettled(missing.map(async owner => remember(await catalogue.artistTracks(owner))))
          .finally(() => { hydrating = undefined; });
      }
      await hydrating;
    }
    const summaries = new Map<string, { kind: LibraryTrack['grant_kind']; expires: number | null }>(
      saved.map(grant => [grant.file_id, { kind: grant.kind, expires: grant.expires_at }]));
    const rows: LibraryTrack[] = [];
    for (const track of tracks.values()) {
      const grant = summaries.get(track.file_id);
      const pending = requests.get(hc.agent, track.file_id);
      if (!grant && !pending) continue;
      rows.push({ ...track, track_key: track.key, grant_kind: grant?.kind ?? null,
        requested: grant ? null : pending?.kind ?? null, request_queued: false,
        playable: Boolean(grant && (!grant.expires || grant.expires * 1000 > Date.now())),
        grant_expires_at: grant?.expires ?? null, complete: false, offline_ready: false, download: null });
    }
    return { tracks: rows };
  },
  async getHistory() { return { history: [...history.values()].reverse() }; },
  async getPlaylists() { return { playlists: [] }; },
  savePlaylists: unsupported,
  async requestAccess(trackKey, kind, note) {
    const { hc, catalogue, grants, requests } = await connected();
    const track = [...tracks.values()].find(row => row.key === trackKey);
    if (!track) throw new Error('This track is no longer in the browser catalogue.');
    const current = await catalogue.track(track.artist_agent, track.track_id);
    if (!current || current.file_id !== track.file_id) throw new Error('The catalogue track has changed.');
    const result = await requestAccess({ holochain: hc, store: grants, agent: hc.agent, track: current, kind, note });
    if (result.outcome !== RequestOutcome.SENT) {
      throw new Error(result.outcome === RequestOutcome.TRANSPORT_UNSUPPORTED
        ? 'This gateway cannot deliver private access requests.' : 'The artist did not receive the private request. Try again later.');
    }
    requests.record(hc.agent, track.file_id, kind);
    return { requested: true, file_id: track.file_id };
  },
  async syncGrants() {
    const { hc, catalogue, grants } = await connected();
    const results = await syncInboxGrants({ holochain: hc, store: grants, agent: hc.agent,
      resolveTrusted: async (owner, fileId) => {
        const rows = remember(await catalogue.artistTracks(owner));
        const track = rows.find(row => row.file_id === fileId);
        return track ? resolveTrack(catalogue, track) : null;
      },
    });
    return { new_grants: results.filter(row => row.kind && !row.duplicate && !row.kept_licence).length };
  },
  saveArtistProfile: unsupported, createAlbum: unsupported, getArtistAlbums: unsupported,
  publishTrack: unsupported, getArtistTracks: unsupported, getArtistRequests: unsupported,
  grantArtistRequest: unsupported, getOfflineStorage: unsupported, download: unsupported,
  verifyOffline: unsupported, removeOffline: unsupported, exportWav: unsupported,
  saveSettings: unsupported, shutdown: unsupported,
};

window.addEventListener('pagehide', () => {
  void runtime?.then(({ hc }) => hc.stop()).catch(() => {});
  void stop().catch(() => {});
});
