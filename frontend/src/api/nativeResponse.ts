// Guards for known native response fields. Additional diagnostic fields are
// tolerated so older and newer native builds can use the same presentation.
type Guard = (value: unknown) => boolean;

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
  && !['__proto__', 'constructor', 'prototype'].some(key => Object.hasOwn(value, key));
const shape = (fields: Record<string, Guard>): Guard => (v) =>
  record(v) && Object.entries(fields).every(([key, check]) => check(v[key]));
const text: Guard = (v) => typeof v === 'string';
const bool: Guard = (v) => typeof v === 'boolean';
const count: Guard = (v) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const matches = (pattern: RegExp): Guard => (v) => typeof v === 'string' && pattern.test(v);
const optional = (check: Guard): Guard => (v) => v === undefined || v === null || check(v);
const nullable = (check: Guard): Guard => (v) => v === null || check(v);
const array = (check: Guard): Guard => (v) => Array.isArray(v) && v.every(check);
const oneOf = (...values: string[]): Guard => (v) => typeof v === 'string' && values.includes(v);
const fileId = matches(/^[0-9a-f]{64}$/);
const trackId = matches(/^[0-9a-f]{32}$/);
const trackRef = matches(/^(?:[0-9a-f]{64}|[A-Za-z0-9_-]{1,64}:[0-9a-f]{32})$/);
const kind = oneOf('stream', 'perpetual-personal');
const queue = array(fileId);
const download = shape({
  state: oneOf('idle', 'downloading', 'retrying', 'unavailable', 'paused', 'complete'),
  available_chunks: count, total_chunks: count,
});
const player = shape({
  seq: count,
  state: oneOf('idle', 'loading', 'seeking', 'playing', 'buffering', 'paused', 'stopped', 'finished', 'error'),
  track_key: nullable(fileId), position_frames: count, total_frames: count, sample_rate: count,
  volume: (v) => typeof v === 'number' && v >= 0 && v <= 1,
  source: nullable(oneOf('streaming', 'offline')), error: nullable(text), output_active: bool,
  download: optional(download),
});
const track = {
  file_id: fileId, title: text, artist_agent: text, artist_name: text,
  duration_ms: count, album_id: optional(trackId), album_title: optional(text),
};
const catalogue = shape({ ...track, key: trackRef, track_id: trackId, track_number: count });
const library = shape({
  ...track, rental_note: optional(text),
  purchase_receipt: optional(shape({ product: text, price: text, unit: text, reference: text })),
  track_key: trackRef, track_number: optional(count), grant_kind: nullable(kind),
  requested: nullable(kind), request_queued: optional(bool), complete: optional(bool),
  playable: bool, offline_ready: bool, grant_expires_at: nullable(count), download: nullable(download),
});
const artist = shape({ agent: text, display_name: text, biography: text });
const album = shape({ album_id: trackId, title: text, release_date: optional(text), local_artwork: optional(bool) });
const settings = shape({
  show_artist_studio: optional(bool), bootstrap_url: text, relay_url: text, run_local_bootstrap: bool, allow_lan: bool,
  host_enabled: bool, host_bind: text, host_advertise_ip: nullable(text), audio_backend: text,
  audio_device: optional(text),
});
const connection = { online: bool, status: text, agent: nullable(text) };
const playlists = shape({ playlists: array(shape({
  id: matches(/^[0-9a-f]{16}$/), name: text, tracks: array(trackRef),
})) });
const catalogueRows = shape({ tracks: array(catalogue) });
const endpoints: Record<string, Guard> = {
  '/api/state': shape({ ...connection, show_artist_studio: optional(bool), player, queue }),
  '/api/identity': shape({ ...connection, listener_x25519: fileId, artist_ed25519: fileId,
    host: nullable(shape({ url: text, fingerprint: fileId })), settings }),
  '/api/catalogue/browse': catalogueRows,
  '/api/catalogue/search': catalogueRows,
  '/api/catalogue/artists': shape({ artists: array(artist) }),
  '/api/catalogue/artist': shape({ profile: nullable(artist), albums: array(album), tracks: array(catalogue) }),
  '/api/library': shape({ tracks: array(library) }),
  '/api/playlists': playlists,
  '/api/history': shape({ history: array(shape({ key: fileId, title: text, artist_name: text, played_at: count })) }),
  '/api/play': player, '/api/pause': player, '/api/resume': player, '/api/stop': player,
  '/api/seek': player, '/api/volume': player, '/api/next': player,
  '/api/queue': shape({ queue }),
  '/api/access/request': shape({ requested: bool, file_id: fileId, queued: optional(bool) }),
  '/api/grants/sync': shape({ new_grants: count }),
  '/api/artist/album': shape({ album_id: trackId, local_artwork: bool }),
  '/api/artist/albums': shape({ albums: array(album) }),
  '/api/artist/publish': shape({
    track_id: trackId, file_id: fileId, duration_ms: count, manifest_sha256: fileId,
    channels: count, sample_rate: count, frames: count,
  }),
  '/api/artist/tracks': shape({ tracks: array(shape({
    file_id: fileId, track_id: trackId, title: text, album_id: optional(trackId),
    duration_ms: count, track_number: count, published_at: count,
  })) }),
  '/api/artist/profile': shape({ action_hash: text }),
  '/api/artist/earnings': shape({
    status: text, pending: array(shape({ product: text, title: text })),
    sales: array(shape({ product: text, title: text, price: text, symbol: text, state: text, settled: count })),
  }),
  '/api/artist/requests': shape({ requests: array(shape({
    request_hash: text, listener_agent: text, file_id: fileId, kind, track_title: text,
    note: text, granted: bool, received_at: count,
  })) }),
  '/api/artist/grant': shape({ granted: bool, kind, queued: optional(bool) }),
  '/api/download': (value) => download(value) || (record(value) && value.state === 'complete'
    && value.available_chunks === undefined && value.total_chunks === undefined),
  '/api/offline/verify': shape({ state: oneOf('ready', 'no_licence', 'invalid_licence', 'temporary_access',
    'incomplete', 'missing_key', 'storage_error'), message: text }),
  '/api/offline/storage': shape({
    encrypted_bytes: count, encrypted_objects: count, library_metadata_bytes: count, accounted_bytes: count,
  }),
  '/api/offline/remove': shape({ removed_bytes: count, shared_objects_preserved: count }),
  '/api/export': shape({ exported: text }),
  '/api/settings': shape({ settings, restart_required: bool }),
  '/api/shutdown': shape({ stopping: bool }),
};

export function validateNativeResponse(path: string, value: unknown): void {
  if (!record(value) || !endpoints[path]?.(value)) {
    throw new Error('Music returned an invalid response.');
  }
}
