import assert from 'node:assert/strict';

// Only the offline test server is used. No payment or grant is made.
export async function checkoutFixture(page, url) {
  const artist = { agent: 'test_artist', display_name: 'Checkout fixture',
    biography: 'https://link.unyt.dev/uhC0k' + 'a'.repeat(48) + '/pay?to=uhCAk' + 'b'.repeat(48)
      + '\nUnyt rental 24h: 1 HF\nUnyt purchase: 4 HF' };
  const id = 'a'.repeat(32);
  const track = { title: 'Fixture song', artist_name: artist.display_name, artist_agent: artist.agent,
    track_id: id, file_id: 'e'.repeat(64), key: artist.agent + ':' + id, track_number: 1, duration_ms: 120000 };
  let note;
  await page.route('**/api/state', async route => {
    const response = await route.fetch();
    await route.fulfill({ json: { ...await response.json(), agent: 'listener', online: true } });
  });
  await page.route('**/api/catalogue/artists', route => route.fulfill({ json: { artists: [artist] } }));
  await page.route('**/api/catalogue/artist', route => route.fulfill({ json: { profile: artist, tracks: [track], albums: [] } }));
  await page.route('**/api/catalogue/browse', route => route.fulfill({ json: { tracks: [track] } }));
  await page.route('**/api/access/request', route => {
    note = route.request().postDataJSON().note;
    return route.fulfill({ json: { requested: true, file_id: track.file_id, queued: true } });
  });
  await page.route('**/api/library', route => route.fulfill({ json: { tracks: note ? [{
    ...track, track_key: track.key, rental_note: note, requested: 'stream', request_queued: true,
    grant_kind: null, playable: false, offline_ready: false, grant_expires_at: null, download: null,
  }] : [] } }));
  await page.goto('about:blank');
  await page.goto(url);
  await page.locator('.hm-artist-circle-card').filter({ hasText: artist.display_name }).click();
  await page.getByText('Buy WAV · 4 HF').waitFor();
  await page.getByText('Rent 24 h · 1 HF').click();
  await page.getByRole('button', { name: 'Send private request before payment' }).click();
  const confirm = page.getByRole('checkbox', { name: /artist confirmed/ });
  await confirm.waitFor();
  const review = page.getByRole('link', { name: 'Review in Unyt Sandbox' });
  assert.equal(await review.count(), 0);
  await confirm.check();
  const target = new URL(await review.getAttribute('href'));
  assert.match(note, /^Rental 24h 1 HF uhC0ka{48} uhCAkb{48} [a-f0-9]{32}$/);
  assert.equal(target.origin, 'https://link.unyt.dev');
  assert.equal(target.searchParams.get('memo'), 'Rental ' + note.slice(-32));
  assert.equal(target.searchParams.get('amount'), '1 HF');
  assert.equal(await page.getByText('Buy WAV · 4 HF').count(), 0);
}
