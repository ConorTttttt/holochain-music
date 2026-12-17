// Run with node tests/unyt_sandbox_smoke.cjs. No network or wallet needed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../holochain_music/ui/app.js'), 'utf8');

function element(tag) {
  return { tag, dataset: {}, showModal() {}, replaceChildren(...kids) { this.children = kids; },
    prepend(child) { this.children.unshift(child); }, children: [], attrs: {}, append(...kids) { this.children.push(...kids); },
    setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(type, fn) { this['on' + type] = fn; } };
}
const context = vm.createContext({ document: { createElement: element, body: element('body') } });
// Load the native UI's element factory and view definitions without polling.
vm.runInContext(source.slice(source.indexOf('const el ='), source.indexOf('const fmt =')) +
  source.slice(source.indexOf('function rentalOffer'), source.indexOf('  async library()')) +
  '}; function list() {}', context);

vm.runInContext(source.slice(source.indexOf('async function approve('), source.indexOf('async function exportWav(')), context);
const network = 'uhC0k' + 'Ab_-'.repeat(12);
const recipient = 'uhCAk' + 'xY90'.repeat(12);
const url = 'https://link.unyt.dev/' + network + '/pay?to=' + recipient;
async function render(biography) {
  context.api = async () => ({ profile: { display_name: 'Artist', biography }, albums: [], tracks: [] });
  return vm.runInContext("views.artist('music-agent')", context);
}
(async () => {
  for (const bio of ['Artist', url.slice(0, -1), url + '&amount=1%20HF', url + '&to=' + recipient,
    url.replace('.dev', '.co'), url.replace('.dev', '.dev.example'), url.replace('uhCAk', 'uhC0k'),
    url + '\n' + url, url + '#fragment']) {
    const nodes = await render(bio);
    assert.equal(nodes[1].textContent, bio);
    assert.equal(nodes.some(n => n?.tag === 'details'), false);
  }
  const bio = url + '\nUnyt rental 24h: 2.50 HF';
  const offer = context.rentalOffer(bio, context.sandboxTip(bio));
  assert.equal(offer.amount, '2.50 HF');
  for (const bad of ['0', '-2', '1e3', '2&memo=x', '0.0000001'])
    assert.equal(context.rentalOffer(bio.replace('2.50', bad), offer), null);
  assert.equal(context.rentalOffer(bio + '\nUnyt rental 24h: 3 HF', offer), null);
  const track = { key: 'artist:song', title: 'Song' };
  let sent;
  Object.assign(context, { confirm: () => true, crypto: require('node:crypto'), view: 'artist',
    api: async (path, body) => { sent = { path, body }; return {}; },
    refreshLibrary() {}, toast() {}, render() {} });
  function checkout(item) {
    context.rentalControl(track, offer, item).onclick();
    return context.document.body.children.at(-1).children[0].children.at(-1);
  }
  const action = checkout();
  assert.equal(sent, undefined);
  await action.children[0].onclick();
  assert.equal(sent.path, '/api/access/request');
  assert.equal(sent.body.kind, 'stream');
  const item = { rental_note: sent.body.note, track_key: track.key };
  const pay = checkout(item).children.at(-1);
  assert.equal(pay.attrs.href, action.children.at(-1).attrs.href);
  assert.equal(checkout({ ...item, request_queued: true }).children.at(-1).hidden, true);
  assert.equal(context.publicBio(bio, context.sandboxTip(bio), offer), '');
  context.act = context.api;
  assert.equal(pay.attrs.href, url + '&amount=2.50%20HF&memo=Rental%20' + item.rental_note.split(' ').at(-1));
  assert.equal(context.rentalControl(track, { ...offer, amount: '3 HF' }, item).tag, 'span');
  const request = { note: item.rental_note, request_hash: 'request' };
  sent = null;
  await context.approve(request, 'perpetual-personal');
  assert.equal(sent, null);
  context.confirm = () => false;
  await context.approve(request, 'stream');
  assert.equal(sent, null);
  context.confirm = () => true;
  await context.approve(request, 'stream');
  assert.equal(sent.path, '/api/artist/grant');
  assert.equal(sent.body.kind, 'stream');
  const nodes = await render('Artist\r\n' + url);
  assert.equal(nodes[1].textContent, 'Artist');
  const link = nodes.find(n => n?.tag === 'details').children.find(n => n.tag === 'a');
  assert.equal(link.attrs.href, url);
  assert.equal(link.attrs.rel, 'noopener noreferrer');
  assert.equal(link.attrs.referrerpolicy, 'no-referrer');
})().catch(error => { console.error(error); process.exitCode = 1; });
