import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const input = JSON.parse(readFileSync(0, 'utf8'));
const browser = await chromium.launch({ executablePath: process.env.HM_CHROMIUM_PATH || undefined });
const artistName = 'React Network Artist';
const title = 'React Network Tone';
const albumTitle = 'React Network Album';

async function launch(url) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  const ready = page.waitForResponse((response) => response.url().endsWith('/api/state') && response.ok());
  await page.goto(url);
  const { online, agent } = await (await ready).json();
  assert.ok(online && agent);
  return { page, agent };
}

async function action(page, path, perform, expected = 200) {
  const [response] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).pathname === '/api/' + path && r.request().method() === 'POST'),
    perform(),
  ]);
  const result = await response.json();
  assert.ok([expected].flat().includes(response.status()), JSON.stringify(result));
  return result;
}

async function until(check, timeout, description) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const value = await check();
    if (value) return value;
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
  assert.fail('Timed out waiting for ' + description);
}

function api(url, path, body) {
  const parsed = new URL(url);
  const token = new URLSearchParams(parsed.hash.slice(1)).get('token');
  return fetch(new URL('/api/' + path, parsed.origin), {
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    method: body === undefined ? 'GET' : 'POST',
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
}

const button = (page, name) => page.getByRole('button', { name, exact: true });
const tab = (page, name) => page.getByRole('tab', { name });
const trackRow = page => page.getByRole('listitem', { name: new RegExp(title) }).first();

try {
  const artist = await launch(input.artist);
  const listener = await launch(input.listener);
  assert.notEqual(artist.agent, listener.agent);
  const ap = artist.page;
  const lp = listener.page;

  await button(ap, 'Artist Studio').click();
  await tab(ap, 'Artist Profile').click();
  await ap.getByLabel('Display Name').fill(artistName);
  await action(ap, 'artist/profile', () => button(ap, 'Save Artist Profile').click());
  await tab(ap, 'Publish a new release').click();
  await button(ap, 'Create new album').click();
  await ap.getByLabel('Album or EP Title').fill(albumTitle);
  const album = await action(ap, 'artist/album', () => button(ap, 'Create Album & Continue').click());
  const inputPath = ap.getByLabel('Local WAV file path', { exact: false });
  await inputPath.fill('missing.wav');
  await ap.getByLabel('Track Title').fill(title);
  const rejected = await action(ap, 'artist/publish', () => button(ap, 'Publish release').click(), 400);
  assert.match(rejected.error, /WAV file not found/i);
  await inputPath.fill(input.wav);
  const published = await action(ap, 'artist/publish', () => button(ap, 'Publish release').click());
  assert.match(published.manifest_sha256, /^[0-9a-f]{64}$/);

  const search = lp.getByLabel('Search artists, albums, or tracks');
  await search.fill(title);
  const discovery = await until(async () => {
    const result = await action(lp, 'catalogue/search', () => search.press('Enter'));
    return result.tracks.find(t => t.file_id === published.file_id && t.artist_name === artistName);
  }, 420_000, 'network catalogue and artist profile');
  assert.equal(discovery.album_id, album.album_id);
  await trackRow(lp).waitFor();
  await lp.getByRole('button', { name: 'More actions for ' + title }).first().click();
  await lp.getByRole('menuitem', { name: 'Go to Artist' }).click();
  await lp.getByRole('heading', { name: artistName, exact: true }).waitFor();
  await trackRow(lp).waitFor();
  await lp.getByRole('button', { name: 'More actions for ' + title }).first().click();
  await lp.getByRole('menuitem', { name: 'Go to Album' }).click();
  await lp.getByRole('heading', { name: albumTitle, exact: true }).waitFor();
  await action(lp, 'catalogue/search', () => search.press('Enter'));
  await trackRow(lp).waitFor();
  const denied = await api(input.listener, 'play', { file_id: published.file_id });
  assert.equal(denied.status, 400);
  assert.match((await denied.json()).error, /access|licen[cs]e|grant|library/i);

  async function obtain(kind, option, approve) {
    if (kind === 'perpetual-personal') {
      await lp.getByRole('button', { name: 'More actions for ' + title }).first().click();
      await lp.getByRole('menuitem', { name: 'Request permanent access' }).click();
    } else {
      await trackRow(lp).press('Enter');
    }
    const dialog = lp.getByRole('dialog');
    await dialog.getByRole('radio', { name: option }).click();
    await until(async () => {
      const result = await action(lp, 'access/request', () => button(dialog, 'Request access').click(), [200, 400]);
      if (result.requested) return true;
      assert.equal(result.error, 'track not found in the catalogue');
      return false;
    }, 120_000, 'direct catalogue record needed to send the private request');
    const requestsTab = tab(ap, /^Access requests/);
    await until(async () => {
      const response = await api(input.artist, 'artist/requests', {});
      return (await response.json()).requests?.some(row => row.listener_agent === listener.agent &&
        row.file_id === published.file_id && row.kind === kind && !row.granted);
    }, 120_000, 'private request delivery');
    await tab(ap, 'Artist Profile').click();
    await requestsTab.click();
    // Re-entering Studio requests fresh server data when a message arrives.
    await button(ap, 'Your Library').click();
    await button(ap, 'Artist Studio').click();
    await requestsTab.click();
    await action(ap, 'artist/grant', () => button(ap, approve).click());
    await until(async () => {
      await action(lp, 'grants/sync', () => button(lp, 'Check for access updates').click());
      const response = await api(input.listener, 'library');
      return (await response.json()).tracks.find(t => t.file_id === published.file_id && t.grant_kind === kind);
    }, 120_000, 'private grant import');
  }

  await obtain('stream', /24-hour streaming access/, 'Grant 24h Stream');
  await action(lp, 'play', () => trackRow(lp).press('Enter'));
  const streaming = await until(async () => {
    const response = await api(input.listener, 'state');
    const { player } = await response.json();
    assert.notEqual(player.state, 'error', player.error);
    return player.output_active && player.source === 'streaming' && player;
  }, 120_000, 'native streaming output');
  if (input.screenshots) {
    mkdirSync(input.screenshots, { recursive: true });
    await lp.screenshot({ path: join(input.screenshots, 'native-react-network.png') });
  }
  const controls = lp.getByRole('contentinfo', { name: 'Playback controls' });
  await action(lp, 'pause', () => button(controls, 'Pause').click());
  await action(lp, 'resume', () => button(controls, 'Play').click());
  await action(lp, 'volume', () => button(controls, 'Mute').click());
  await action(lp, 'volume', () => button(controls, 'Unmute').click());
  await action(lp, 'seek', () => controls.getByRole('slider', { name: 'Playback position' }).press('End'));
  await until(async () => {
    const { player } = await (await api(input.listener, 'state')).json();
    assert.notEqual(player.state, 'error', player.error);
    return player.state === 'finished';
  }, 120_000, 'track completion');

  await obtain('perpetual-personal', /Permanent access/, 'Grant Permanent Access');
  await action(lp, 'grants/sync', () => button(lp, 'Check for access updates').click());
  const { tracks } = await (await api(input.listener, 'library')).json();
  assert.equal(tracks.find(t => t.file_id === published.file_id).grant_kind, 'perpetual-personal');
  await lp.getByRole('button', { name: 'More actions for ' + title }).first().click();
  await action(lp, 'playlists', () => lp.getByText('Save to Favourites', { exact: true }).click());
  await lp.getByRole('button', { name: 'More actions for ' + title }).first().click();
  const save = lp.getByRole('menuitem', { name: 'Save for offline', exact: true });
  if (await save.isVisible()) {
    await action(lp, 'download', () => save.click());
  } else {
    const completed = await api(input.listener, 'download', { file_id: published.file_id });
    assert.equal(completed.status, 200);
    assert.ok(['complete', 'downloading', 'retrying'].includes((await completed.json()).state));
    await lp.keyboard.press('Escape');
  }
  await until(async () => {
    const { tracks } = await (await api(input.listener, 'library')).json();
    return tracks.some(t => t.file_id === published.file_id && t.offline_ready);
  }, 120_000, 'offline download');
  await lp.getByRole('button', { name: 'More actions for ' + title }).first().click();
  const verified = await action(lp, 'offline/verify', () => lp.getByRole('menuitem', { name: 'Verify offline copy' }).click());
  assert.equal(verified.state, 'ready');
  console.log(JSON.stringify({ ...published, source: streaming.source, position_frames: streaming.position_frames }));
} finally {
  await browser.close();
}
