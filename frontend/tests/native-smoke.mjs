import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const { url, screenshots } = JSON.parse(readFileSync(0, 'utf8'));
const base = new URL(url).origin;
const browser = await chromium.launch({ executablePath: process.env.HM_CHROMIUM_PATH || undefined });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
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
  await page.goto("about:blank");
  await page.goto(url);
  await page.getByRole('button', { name: 'Your Library', exact: true }).click();
  await page.getByRole('tab', { name: 'Tracks', exact: true }).click();
  await page.getByText('API Tone', { exact: true }).first().waitFor();
  assert.equal(new URL(page.url()).hash, '');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('hm_token')), null);
  if (screenshots) {
    mkdirSync(screenshots, { recursive: true });
    await page.screenshot({ path: join(screenshots, 'holochain-music-native-library.png') });
  }
  const toggle = page.getByRole('button', { name: 'More actions for API Tone' });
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
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  console.log('Chromium native smoke passed');
} finally {
  await browser.close();
}
