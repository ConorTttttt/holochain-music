import { checkoutFixture } from './checkout-fixture.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const { url, screenshots } = JSON.parse(readFileSync(0, 'utf8'));
const base = new URL(url).origin;
const browser = await chromium.launch({ executablePath: process.env.HM_CHROMIUM_PATH || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  page.setDefaultTimeout(10000);
  const errors = [];
  const external = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) errors.push(message.text());
  });
  page.on('request', (request) => {
    if (!request.url().startsWith(base + '/')) external.push(request.url());
  });
  await page.goto(base + '/react/');
  await page.getByRole('alert').filter({ hasText: 'desktop launcher' }).waitFor();
  await page.goto(url);
  await page.getByRole('alert').filter({hasText: 'desktop launcher'}).waitFor({state:'hidden'});
  await page.getByRole('button', { name: 'Your Library', exact: true }).click();
  await page.getByRole('tab', { name: 'Tracks', exact: true }).click();
  await page.getByText('API Tone', { exact: true }).first().waitFor();
  assert.equal(new URL(page.url()).hash, '');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('hm_token')), null);
  if (screenshots) mkdirSync(screenshots, { recursive: true });
  async function capture(name) {
    if (screenshots) await page.screenshot({ path: join(screenshots, name + '.png'), animations: 'disabled' });
  }
  for (const [width, height] of [[360,800],[390,844],[768,1024],[1024,768],[1440,960]]) {
    await page.setViewportSize({ width, height });
    await capture('library-' + width);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.equal(await page.getByRole('navigation', { name: 'Mobile navigation' }).isVisible(), width < 768);
  }
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const studio = page.getByRole('checkbox', { name: 'Show Artist Studio' });
  await studio.waitFor();
  await capture('settings');
  for (const theme of ['obsidian', 'amethyst-night', 'daylight', 'ocean-dark']) {
    await page.getByLabel('Theme', { exact: true }).selectOption(theme);
    await page.waitForFunction(value => (document.documentElement.dataset.theme || 'ocean-dark') === value, theme);
  }
  await studio.click();
  const artist = page.getByRole('button', { name: 'Artist Studio', exact: true });
  await artist.waitFor({ state: 'hidden' });
  await capture('listener');
  // Reopen from the launcher to check the persisted profile setting.
  await page.goto('about:blank');
  const state = page.waitForResponse(r => r.url() === base + '/api/state');
  await page.goto(url);
  await page.getByRole('alert').filter({hasText: 'desktop launcher'}).waitFor({state:'hidden'});
  assert.equal((await (await state).json()).show_artist_studio, false);
  await page.setViewportSize({ width: 360, height: 800 });
  const nav = page.getByRole('navigation', { name: 'Mobile navigation' });
  assert.equal(await nav.getByRole('button').count(), 4);
  await page.getByRole('button', { name: 'Open Settings' }).click();
  await studio.click();
  await nav.getByRole('button', { name: 'Studio' }).waitFor();
  await page.setViewportSize({ width: 1440, height: 960 });
  await artist.click();
  await page.getByRole('tab', { name: 'Earnings' }).click();
  await capture('studio');
  await page.getByRole('button', { name: 'Your Library', exact: true }).click();
  await page.getByRole('tab', { name: 'Tracks', exact: true }).click();
  const toggle = page.getByRole('button', { name: 'More actions for API Tone' });
  await toggle.click();
  const queued = page.waitForResponse(r => r.url() === base + '/api/queue');
  await page.getByText('Add to Up Next', { exact: true }).click();
  assert.equal((await (await queued).json()).queue.length, 1);
  await toggle.click();
  const playlistResponse = page.waitForResponse(r => r.url() === base + '/api/playlists' && r.request().method() === 'POST');
  await page.getByText('Save to Favourites', { exact: true }).click();
  const saved = await playlistResponse;
  assert.equal(saved.status(), 200);
  assert.match((await saved.json()).playlists[0].id, /^[0-9a-f]{16}$/);
  const playbackResponse = page.waitForResponse(r => r.url() === base + '/api/play');
  await page.getByRole('listitem', { name: 'API Tone by Tester' }).press('Enter');
  assert.equal((await playbackResponse).status(), 200);
  await page.getByRole('button', { name: 'Expand API Tone', exact: true }).waitFor();
  if (screenshots) await page.screenshot({ path: join(screenshots, 'holochain-music-native-player.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('region', { name: 'Mini player' }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  if (screenshots) await page.screenshot({ path: join(screenshots, 'holochain-music-native-mobile.png') });
  await page.getByRole('button', { name: 'Open Now Playing for API Tone' }).click();
  await page.getByRole('dialog', { name: 'Now Playing' }).waitFor();
  await capture('now-playing');
  await page.getByRole('button', { name: 'Close Now Playing' }).click();
  await checkoutFixture(page, url);
  await page.route("**/api/state", route => route.fulfill({ status: 401 }));
  await page.getByRole("alert").filter({ hasText: "session has expired" }).waitFor();
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  console.log('Chromium native smoke passed');
} finally {
  await browser.close();
}
