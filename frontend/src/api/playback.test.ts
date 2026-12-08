import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPlaybackLane } from './playback';

test('commands run in order and a failed command does not block later work', async () => {
  const run = createPlaybackLane();
  const events: string[] = [];
  let release!: () => void;
  const first = new Promise<void>((resolve) => { release = resolve; });
  const play = run(async () => {
    events.push('play');
    await first;
    throw new Error('offline');
  });
  const queue = run(async () => {
    events.push('queue');
    return ['file'];
  });
  await Promise.resolve();
  assert.deepEqual(events, ['play']);
  release();
  await assert.rejects(play, /offline/);
  assert.deepEqual(await queue, ['file']);
  assert.deepEqual(events, ['play', 'queue']);
});
