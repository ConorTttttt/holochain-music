import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampSeekFrame,
  extractTokenFromHash,
  filterLibraryTracks,
  findFavouritesPlaylist,
  formatBytes,
  formatDurationMs,
  formatFrames,
  formatTotalDurationMs,
  frameToSliderValue,
  getTrackAccessSummary,
  groupTracksIntoAlbums,
  isValidAlbumId,
  moveItemToEdge,
  reorderList,
  resolveDisplayedFrame,
  shouldApplyPlayerUpdate,
  shouldClearPendingSeek,
  shuffleList,
  sliderValueToFrame,
  sortAlbumTracks,
  sortTracks,
  toggleTrackInFavourites,
} from './musicLogic';
import type { LibraryTrack, PlayerStatus, Playlist } from '../types/api';

const makeTrack = (overrides: Partial<LibraryTrack>): LibraryTrack => ({
  file_id: 'f'.repeat(64),
  track_key: 'uhCAk1234:' + 'a'.repeat(32),
  title: 'Default Title',
  artist_name: 'Default Artist',
  artist_agent: 'uhCAk1234',
  album_title: 'Default Album',
  album_id: 'a'.repeat(32),
  duration_ms: 215000,
  track_number: 1,
  grant_kind: 'perpetual-personal',
  requested: null,
  request_queued: false,
  complete: true,
  playable: true,
  grant_expires_at: null,
  offline_ready: true,
  download: null,
  ...overrides,
});

const makePlayer = (overrides: Partial<PlayerStatus>): PlayerStatus => ({
  seq: 1,
  state: 'playing',
  track_key: 'f'.repeat(64),
  position_frames: 44100 * 30,
  total_frames: 44100 * 180,
  sample_rate: 44100,
  volume: 0.85,
  source: 'offline',
  output_active: true,
  error: null,
  ...overrides,
});

test('duration and frame formatting produce tabular mm:ss strings and total summaries', () => {
  assert.equal(formatDurationMs(0), '0:00');
  assert.equal(formatDurationMs(65_000), '1:05');
  assert.equal(formatDurationMs(245_999), '4:05');
  assert.equal(formatFrames(44100 * 75, 44100), '1:15');
  assert.equal(formatFrames(1000, 0), '0:00');
  assert.equal(formatTotalDurationMs(42 * 60_000), '42 min');
  assert.equal(formatTotalDurationMs(75 * 60_000), '1 hr 15 min');
});

test('seek frame clamping and slider conversion stay in bounds', () => {
  assert.equal(clampSeekFrame(-500, 10000), 0);
  assert.equal(clampSeekFrame(99999, 10000), 9999);
  assert.equal(frameToSliderValue(5000, 10000), 500);
  assert.equal(sliderValueToFrame(250, 10000), 2500);
});

test('monotonic seq guard ignores stale updates and clears pending seek once settled', () => {
  assert.equal(shouldApplyPlayerUpdate(makePlayer({ seq: 5 }), 6), false);
  assert.equal(shouldApplyPlayerUpdate(makePlayer({ seq: 6 }), 6), true);

  const pending = { frame: 88200, sentSeq: 10 };
  assert.equal(shouldClearPendingSeek(makePlayer({ seq: 10, output_active: true }), pending), false);
  assert.equal(shouldClearPendingSeek(makePlayer({ seq: 11, output_active: true }), pending), true);
  assert.equal(resolveDisplayedFrame(makePlayer({ position_frames: 1000 }), pending), 88200);
  assert.equal(resolveDisplayedFrame(makePlayer({ position_frames: 1000 }), null), 1000);
});

test('token extraction parses #token= cleanly and validates album IDs', () => {
  assert.equal(extractTokenFromHash('#token=abc123_XYZ'), 'abc123_XYZ');
  assert.equal(extractTokenFromHash('#other=1'), null);
  assert.equal(extractTokenFromHash(''), null);
  assert.equal(isValidAlbumId('0123456789abcdef0123456789abcdef'), true);
  assert.equal(isValidAlbumId('not-a-valid-id'), false);
});

test('byte formatter scales cleanly across binary units', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KiB');
  assert.equal(formatBytes(1024 * 1024 * 42.5), '42.5 MiB');
  assert.equal(formatBytes(1024 * 1024 * 1024 * 1.5), '1.50 GiB');
});

test('queue reordering, moveToEdge, and shuffleList work without mutating inputs', () => {
  const original = ['a', 'b', 'c', 'd'];
  assert.deepEqual(reorderList(original, 0, 2), ['b', 'c', 'a', 'd']);
  assert.deepEqual(reorderList(original, 3, 1), ['a', 'd', 'b', 'c']);
  assert.deepEqual(moveItemToEdge(original, 2, 'top'), ['c', 'a', 'b', 'd']);
  assert.deepEqual(moveItemToEdge(original, 1, 'bottom'), ['a', 'c', 'd', 'b']);

  let seed = 0.25;
  const deterministicRng = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const shuffled = shuffleList(original, deterministicRng);
  assert.equal(shuffled.length, original.length);
  assert.deepEqual([...shuffled].sort(), [...original].sort());
  assert.deepEqual(original, ['a', 'b', 'c', 'd']);
});

test('library filtering and sorting work across scopes and queries', () => {
  const tracks = [
    makeTrack({ file_id: '1', title: 'Zephyr', artist_name: 'Kira', grant_kind: 'perpetual-personal', offline_ready: true, complete: true }),
    makeTrack({ file_id: '2', title: 'Amber', artist_name: 'Nora', grant_kind: 'stream', offline_ready: false, complete: false }),
    makeTrack({ file_id: '3', title: 'Basalt', artist_name: 'Sol', grant_kind: null, playable: false, offline_ready: false, complete: false, requested: 'perpetual-personal' }),
  ];

  assert.equal(filterLibraryTracks(tracks, 'all', '').length, 3);
  assert.equal(filterLibraryTracks(tracks, 'offline_verified', '').length, 1);
  assert.equal(filterLibraryTracks(tracks, 'perpetual', '').length, 1);
  assert.equal(filterLibraryTracks(tracks, 'stream', '').length, 1);
  assert.equal(filterLibraryTracks(tracks, 'requests', '').length, 1);
  assert.equal(filterLibraryTracks(tracks, 'all', 'amber').length, 1);

  const sorted = sortTracks(tracks, 'title', 'asc');
  assert.deepEqual(sorted.map((t) => t.title), ['Amber', 'Basalt', 'Zephyr']);

  const albumOrder = sortAlbumTracks([
    { disc_number: 2, track_number: 1, title: 'C' },
    { disc_number: 1, track_number: 2, title: 'B' },
    { disc_number: 1, track_number: 1, title: 'A' },
  ]);
  assert.deepEqual(albumOrder.map((t) => t.title), ['A', 'B', 'C']);
});

test('access status summary reflects consumer-friendly offline, permanent, streaming, and pending states', () => {
  const verifiedTrack = makeTrack({ file_id: 'v1', offline_ready: true, grant_kind: 'perpetual-personal' });
  const verifiedMap = new Map([['v1', { state: 'ready' }]]);
  const vSummary = getTrackAccessSummary(verifiedTrack, verifiedMap);
  assert.equal(vSummary.label, 'Available offline');
  assert.equal(vSummary.hasOfflineOrPermanent, true);

  const permTrack = makeTrack({ file_id: 'p1', offline_ready: false, grant_kind: 'perpetual-personal', playable: true });
  assert.equal(getTrackAccessSummary(permTrack).label, 'Permanent access');

  const streamTrack = makeTrack({ file_id: 's1', offline_ready: false, grant_kind: 'stream', playable: true });
  assert.equal(getTrackAccessSummary(streamTrack).shortLabel, 'Streaming access');

  const pendingTrack = makeTrack({ file_id: 'r1', offline_ready: false, grant_kind: null, playable: false, requested: 'stream' });
  assert.equal(getTrackAccessSummary(pendingTrack).label, 'Awaiting artist approval');
});

test('favourites playlist toggle creates or updates Favourites cleanly', () => {
  const initial: Playlist[] = [{ id: 'pl-1', name: 'Late Night', tracks: ['t1'] }];
  const first = toggleTrackInFavourites(initial, 't2');
  assert.equal(first.added, true);
  const fav = findFavouritesPlaylist(first.playlists);
  assert.ok(fav);
  assert.deepEqual(fav.tracks, ['t2']);

  const second = toggleTrackInFavourites(first.playlists, 't2');
  assert.equal(second.added, false);
  assert.deepEqual(findFavouritesPlaylist(second.playlists)?.tracks, []);
});

test('groupTracksIntoAlbums groups tracks by album_id and sums durations', () => {
  const tracks = [
    makeTrack({ file_id: 't1', album_id: '1'.repeat(32), album_title: 'Tidal Echoes', track_number: 2, duration_ms: 180_000 }),
    makeTrack({ file_id: 't2', album_id: '1'.repeat(32), album_title: 'Tidal Echoes', track_number: 1, duration_ms: 120_000 }),
    makeTrack({ file_id: 't3', album_id: null, album_title: null, track_number: 1, duration_ms: 90_000 }),
  ];
  const albums = groupTracksIntoAlbums(tracks);
  assert.equal(albums.length, 1);
  assert.equal(albums[0].totalDurationMs, 300_000);
  assert.deepEqual(albums[0].tracks.map((t) => t.file_id), ['t2', 't1']);
});

test('deterministic waveform generator yields consistent per-track signatures in bounds', async () => {
  const { generateWaveformPeaks } = await import('./waveformAndTheme');
  const a1 = generateWaveformPeaks('file-alpha-001', 64);
  const a2 = generateWaveformPeaks('file-alpha-001', 64);
  const b1 = generateWaveformPeaks('file-beta-002', 64);

  assert.equal(a1.length, 64);
  assert.deepEqual(a1, a2);
  assert.notDeepEqual(a1, b1);
  for (const peak of a1) {
    assert.ok(peak >= 0.14 && peak <= 1.0, `peak ${peak} out of expected [0.14, 1.0] range`);
  }
});

test('ambient colour classifier maps RGB triples to curated CSP-safe theme classes', async () => {
  const { classifyRgbToAmbientTheme } = await import('./waveformAndTheme');
  assert.equal(classifyRgbToAmbientTheme(220, 42, 60), 'theme-crimson');
  assert.equal(classifyRgbToAmbientTheme(236, 158, 42), 'theme-amber');
  assert.equal(classifyRgbToAmbientTheme(36, 185, 132), 'theme-emerald');
  assert.equal(classifyRgbToAmbientTheme(48, 178, 224), 'theme-ocean');
  assert.equal(classifyRgbToAmbientTheme(68, 92, 226), 'theme-indigo');
  assert.equal(classifyRgbToAmbientTheme(168, 78, 228), 'theme-violet');
  assert.equal(classifyRgbToAmbientTheme(128, 130, 132), 'theme-slate');
});

test('ownership status sorting and playlist filtering rank tracks accurately', async () => {
  const { filterAndSortPlaylistTrackIds } = await import('./musicLogic');
  const verified = makeTrack({ file_id: 't1', title: 'Delta', grant_kind: 'perpetual-personal', offline_ready: true });
  const streaming = makeTrack({ file_id: 't2', title: 'Alpha', grant_kind: 'stream', offline_ready: false, playable: true });
  const pending = makeTrack({ file_id: 't3', title: 'Gamma', grant_kind: null, offline_ready: false, playable: false, requested: 'perpetual-personal' });
  const verifiedMap = new Map([['t1', { state: 'ready' }]]);
  const libMap = new Map([
    ['t1', verified],
    ['t2', streaming],
    ['t3', pending],
  ]);

  const byStatus = sortTracks([pending, streaming, verified], 'status', 'asc', libMap, verifiedMap);
  assert.deepEqual(byStatus.map((t) => t.file_id), ['t1', 't2', 't3']);

  const filteredPlaylist = filterAndSortPlaylistTrackIds(
    ['t3', 't2', 't1'],
    libMap,
    'alpha',
    'title',
    'asc',
    verifiedMap,
  );
  assert.equal(filteredPlaylist.length, 1);
  assert.equal(filteredPlaylist[0].fileId, 't2');
});

test('truncateAgentKey applies compact middle-ellipsis without breaking short keys', async () => {
  const { truncateAgentKey } = await import('./musicLogic');
  const fullKey = 'uhCAk5Kwz8yR3mN2pQ7vX9aB4cD6eF8gH1jK3lM5nP7qR9sT2uE5aK9';
  assert.equal(truncateAgentKey(fullKey, 9, 6), 'uhCAk5Kwz…uE5aK9');
  assert.equal(truncateAgentKey('uhCAkShort', 9, 6), 'uhCAkShort');
  assert.equal(truncateAgentKey(null), 'Not initialized');
});
