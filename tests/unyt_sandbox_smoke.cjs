// Run with node tests/unyt_sandbox_smoke.cjs. No network or wallet needed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../holochain_music/ui/app.js'), 'utf8');

function element(tag) {
  return { tag, children: [], attrs: {}, append(child) { this.children.push(child); },
    setAttribute(k, v) { this.attrs[k] = v; }, addEventListener() {} };
}
const context = vm.createContext({ document: { createElement: element } });
// Load the native UI's element factory and view definitions without polling.
vm.runInContext(source.slice(source.indexOf('const el ='), source.indexOf('const fmt =')) +
  source.slice(source.indexOf('function sandboxTip'), source.indexOf('  async library()')) +
  '}; function list() {}', context);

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
  const nodes = await render('Artist\r\n' + url);
  assert.equal(nodes[1].textContent, 'Artist');
  const link = nodes.find(n => n?.tag === 'details').children.find(n => n.tag === 'a');
  assert.equal(link.attrs.href, url);
  assert.equal(link.attrs.rel, 'noopener noreferrer');
  assert.equal(link.attrs.referrerpolicy, 'no-referrer');
})().catch(error => { console.error(error); process.exitCode = 1; });
