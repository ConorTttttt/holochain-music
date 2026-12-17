// Exercise the actual HWC build under a subpath, without a configured conductor.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { readFileSync, readdirSync } from 'node:fs';

for (const folder of ['../dist-browser/', '../../holochain_music/ui/react/']) {
  const assets = new URL(folder + 'assets/', import.meta.url);
  const code = readdirSync(assets).filter(f => f.endsWith('.js'))
    .map(file => readFileSync(new URL(file, assets), 'utf8')).join('');
  assert.ok(code.length);
  assert.doesNotMatch(code, /Mara Lindqvist|Kofi Mensah Trio|Halcyon Fields/);
  if (folder.includes('browser')) assert.doesNotMatch(code, /\/api\/state|Bearer /);
}

const browser = await chromium.launch({ executablePath: process.env.HM_CHROMIUM_PATH || undefined });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/web-config.json') return route.fulfill({ status: 404 });
    if (!/^\/react\/(assets\/[\w.-]+)?$/.test(path)) return route.abort();
    const file = path.slice('/react/'.length) || 'index.html';
    return route.fulfill({ path: fileURLToPath(new URL('../dist-browser/' + file, import.meta.url)) });
  });
  await page.goto('http://localhost/react/');
  await page.getByRole('alert').filter({ hasText: 'web-config.json' }).waitFor();
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: width < 768 ? 844 : 768 });
    const buttons = page.getByRole('button', { name: /^(Artist Studio|Studio|Playlists)$/ });
    assert.equal(await buttons.count(), 0);
    await page.getByRole('button', { name: /^(Open )?Settings$/ }).click();
    await page.getByText(/Listener mode/).waitFor();
    assert.equal(await page.getByRole('option').count(), 4);
    assert.equal(await page.getByText('Connected', { exact: true }).count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (process.env.HM_SCREENSHOTS) await page.screenshot({
      path: process.env.HM_SCREENSHOTS + '/browser-' + width + '.png', animations: 'disabled',
    });
  }
  assert.deepEqual(errors, []);
  console.log('HWC unavailable state, capability gates and production assets passed');
} finally {
  await browser.close();
}
