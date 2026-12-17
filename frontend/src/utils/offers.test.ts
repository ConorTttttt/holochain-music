import assert from 'node:assert/strict';
import { test } from 'node:test';
import { albumOrder, offers, savedReference, splitProfile } from './offers';

const link = 'https://link.unyt.dev/uhC0k' + 'a'.repeat(48) + '/pay?to=uhCAk' + 'b'.repeat(48);
const file = 'c'.repeat(64);
const terms = [link, 'Unyt rental 24h: 1 HF', 'Unyt purchase: 10 HF', 'Unyt track ' + file + ' 2.50'].join('\n');

test('accepts only a single exact Sandbox recipient and positive prices', () => {
  assert.equal(offers(terms)?.rent, '1 HF');
  assert.equal(offers(terms)?.buy(file), '2.50 HF');
  assert.equal(offers(terms)?.buy('other'), '10 HF');
  assert.equal(offers(terms + '\n' + link), null);
  assert.equal(offers(terms.replace(link, link + '&amount=12')), null);
  assert.equal(offers(terms.replace('1 HF', '0 HF'))?.rent, undefined);
  assert.equal(offers(terms + '\nUnyt purchase: 1 HF')?.buy(file), undefined);
});

test('payment review binds an existing memo to exact terms', () => {
  const id = 'a'.repeat(32);
  const prefix = 'Purchase WAV 1 HF network recipient ';
  assert.equal(savedReference(prefix + id, prefix), id);
  assert.equal(savedReference(prefix + id, prefix.replace('1', '2')), null);
  assert.equal(savedReference(prefix + id + '&x', prefix), null);
});

test('album offers bind a discounted total to distinct sorted file IDs', async () => {
  const id = 'e'.repeat(32);
  const other = 'd'.repeat(64);
  const price = terms + '\nUnyt album ' + id + ' ';
  const offer = offers(price + '12.49')!;
  const order = await albumOrder(offer, id, [file, other]);
  assert.match(order!.token, /^[a-f0-9]{32}\.[a-f0-9]{64}$/);
  assert.deepEqual(order, await albumOrder(offer, id, [other, file]));
  assert.equal(await albumOrder(offer, id, [file, file]), undefined);
  assert.equal(await albumOrder(offers(price + '12.50')!, id, [file, other]), undefined);
});

test('profile edits preserve reserved payment lines separately', () => {
  assert.deepEqual(splitProfile('About me\n' + terms), { text: 'About me', terms });
});
