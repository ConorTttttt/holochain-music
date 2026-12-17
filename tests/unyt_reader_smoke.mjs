// Use the installed SDK with in-memory conductor responses. No live wallet.
import assert from 'node:assert/strict';
import { AdminWebsocket, AppWebsocket, encodeHashToBase64 } from '@holochain/client';
import { spawn } from 'node:child_process';

import { createInterface } from 'node:readline';

const cell = [new Uint8Array(39).fill(1), new Uint8Array(39).fill(2)];
const config = { index: '0', adminPort: 1234, appPort: 1235, appId: 'test',
  dna: encodeHashToBase64(cell[0]), recipient: encodeHashToBase64(cell[1]) };
if (process.argv[2] === 'fixture') {
  AdminWebsocket.connect = async () => ({
    issueAppAuthenticationToken: async () => ({ token: [1] }),
    authorizeSigningCredentials: async (id, scope) => {
      assert.deepEqual(id, cell);
      assert.deepEqual(scope, { type: 'listed', value: [['transactor', 'get_history'], ['transactor', 'get_status'], ['transactor', 'get_ledger']] });
    }, client: { close() {} }
  });
  AppWebsocket.connect = async () => ({
    appInfo: async () => ({ installed_app_id: 'test', cell_info: { alliance: [{ value: { cell_id: cell } }] } }),
    callZome: async ({ fn_name, payload }) => {
      if (fn_name === 'get_ledger') return { balance: { '0': '54.20', '1': '37' } };
      if (fn_name === 'get_status') return { status: ['paid', 'sale', 'album'].includes(payload) ? 'Completed' : 'Unavailable' };
      assert.equal(fn_name, 'get_history');
      const tx = id => ({ id, tx_type: 'Accept', creator: config.recipient,
        history: [{ details: { Commitment: { payload: { SimpleNote: (id === 'album' ? 'Album ' : id === 'sale' ? 'Purchase ' : 'Rental ') + 'a'.repeat(32) } } } }] });
      return payload.high_boundary === 10 ? { items: [tx('paid'), tx('sale'), tx('album')], end_of_chain: true }
        : { items: [tx('pending'), { tx_type: 'Proposal' }], low_boundary: 10 };
    }
  });
  await import('../holochain_music/unyt-reader.mjs');
} else {
  const child = spawn(process.execPath, [process.argv[1], 'fixture'], { stdio: ['pipe', 'pipe', 'inherit'] });
  const timer = setTimeout(() => child.kill(), 5000);
  try {
    const lines = createInterface({ input: child.stdout });
    child.stdin.write(JSON.stringify(config) + '\n');
    const iterator = lines[Symbol.asyncIterator]();
    const result = [(await iterator.next()).value];
    assert.deepEqual(JSON.parse((await iterator.next()).value), {balance:'54.20'});
    assert.ok(result);
    assert.deepEqual(JSON.parse(result[0]).map(row => row.accept.id), ['paid', 'sale', 'album']);
  } finally {
    child.kill();
    clearTimeout(timer);
  }
}
