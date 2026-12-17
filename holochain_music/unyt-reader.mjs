// Private process pipe. Never listen on a network port or accept web requests.
import { createInterface } from 'node:readline';
import { setTimeout as sleep } from 'node:timers/promises';
import { AdminWebsocket, AppWebsocket, encodeHashToBase64 } from '@holochain/client';

const input = createInterface({ input: process.stdin });
input.on('close', () => process.exit(0));
const config = JSON.parse((await input[Symbol.asyncIterator]().next()).value);
function options(port) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid port');
  return { url: new URL('ws://127.0.0.1:' + port), wsClientOptions: { origin: 'holochain-music' } };
}
const admin = await AdminWebsocket.connect(options(config.adminPort));
const { token } = await admin.issueAppAuthenticationToken({
  installed_app_id: config.appId, single_use: true, expiry_seconds: 30
});
const app = await AppWebsocket.connect({ ...options(config.appPort), token });
const info = await app.appInfo();
const cell = info.cell_info.alliance.map(c => c.value.cell_id).find(id =>
  id && encodeHashToBase64(id[0]) === config.dna && encodeHashToBase64(id[1]) === config.recipient);
if (!cell || info.installed_app_id !== config.appId) throw Error('Wrong Unyt account or DNA');
await admin.authorizeSigningCredentials(cell, {
  type: 'listed', value: [['transactor', 'get_history'], ['transactor', 'get_status'], ['transactor', 'get_ledger']]
});
await admin.client.close();
const read = (fn_name, payload) => app.callZome({
  cell_id: cell, zome_name: 'transactor', fn_name, payload
}, 15000);
for (;;) {
  try {
    const rows = [];
    let boundary;
    for (let page = 0; page < 10; page++) {
      const history = await read('get_history', { per_page: 50,
        ...(boundary === undefined ? {} : { high_boundary: boundary }) });
      for (const accept of history.items) {
        if (accept.tx_type !== 'Accept' || accept.creator !== config.recipient) continue;
        const memo = accept.history?.[0]?.details?.Commitment?.payload?.SimpleNote;
        if (!/^(?:Rental|Purchase|Album) [a-f0-9]{32}$/.test(memo)) continue;
        const { status } = await read('get_status', accept.id);
        if (status === 'Completed') rows.push({ accept, status });
      }
      if (history.end_of_chain || !Number.isInteger(history.low_boundary)
          || history.low_boundary === boundary) break;
      boundary = history.low_boundary;
    }
    process.stdout.write(JSON.stringify(rows) + '\n');
  } catch {
    process.stdout.write('null\n');
  }
  // A ledger outage must not block processing of accepted payments.
  let balance = null;
  try {
    const ledger = await read('get_ledger', null);
    balance = ledger.balance?.[config.index] ?? null;
  } catch { /* keep the balance unavailable */ }
  process.stdout.write(JSON.stringify({ balance }) + '\n');
  await sleep(30000);
}
