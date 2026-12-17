import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateNativeResponse } from './nativeResponse';

test('validates playlist references and rejects unsafe identifiers', () => {
  const id = '1'.repeat(16);
  const track = '2'.repeat(32);
  const value = { playlists: [{ id, name: 'Favourites', tracks: [`agent:${track}`, 'a'.repeat(64)] }] };
  assert.doesNotThrow(() => validateNativeResponse('/api/playlists', value));
  value.playlists[0].tracks.push('../not-a-track');
  assert.throws(() => validateNativeResponse('/api/playlists', value));
});

test('distinguishes a profile publication receipt from artist metadata', () => {
  assert.doesNotThrow(() => validateNativeResponse('/api/artist/profile', { action_hash: 'uhCkk' }));
  assert.throws(() => validateNativeResponse('/api/artist/profile', { display_name: 'Artist' }));
});

test('rejects unexpected download states and tolerates extra diagnostics', () => {
  assert.doesNotThrow(() => validateNativeResponse('/api/download', { state: 'complete' }));
  const status = { state: 'idle', available_chunks: 0, total_chunks: 12, restarts_for_seek: 0 };
  assert.doesNotThrow(() => validateNativeResponse('/api/download', status));
  status.state = 'might be complete';
  assert.throws(() => validateNativeResponse('/api/download', status));
});

test('earnings must contain a journal and pending requests', () => {
  const journal = { sales: [], pending: [], status: 'Automatic verification is off' };
  assert.doesNotThrow(() => validateNativeResponse('/api/artist/earnings', journal));
  assert.throws(() => validateNativeResponse('/api/artist/earnings', { ...journal, sales: [{}] }));
});
