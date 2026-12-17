// Match the native Unyt Sandbox profile grammar. Never navigate to a URL supplied by a profile.
export function offers(bio: string) {
  const lines = bio.split(/\r?\n/);
  const links = lines.filter(line => line.startsWith('https://link.unyt.dev/'));
  const match = links.length === 1 && /^https:\/\/link\.unyt\.dev\/(uhC0k[\w-]{48})\/pay\?to=(uhCAk[\w-]{48})$/.exec(links[0]);
  if (!match) return null;
  const [, network, recipient] = match;
  const positive = (n: string) => /^(0|[1-9]\d{0,7})(\.\d{1,6})?$/.test(n) && Number(n) > 0;
  function rate(prefix: string, label: string) {
    const rows = lines.filter(line => line.startsWith(prefix));
    if (rows.length !== 1 || !rows[0].startsWith(label)) return;
    const parts = rows[0].slice(label.length).split(' ');
    if (parts.length === 2 && positive(parts[0]) && /^[a-z][a-z0-9]{0,11}$/i.test(parts[1])) return parts;
  }
  const rent = rate('Unyt rental', 'Unyt rental 24h: ');
  const buy = rate('Unyt purchase', 'Unyt purchase: ');
  const prices = new Map<string, string>();
  for (const line of lines) {
    const row = /^Unyt (track [a-f0-9]{64}|album [a-f0-9]{32}) (\S+)$/.exec(line);
    if (row && positive(row[2])) prices.set(row[1], row[2]);
  }
  return {
    network, recipient,
    album: (id: string) => {
      const price = prices.get('album ' + id);
      return buy && price ? price + ' ' + buy[1] : undefined;
    },
    rent: rent?.join(' '),
    buy: (file: string) => buy && (prices.get('track ' + file) ?? buy[0]) + ' ' + buy[1],
  };
}

export function savedReference(note: string, terms: string) {
  const id = note.slice(terms.length);
  return note.startsWith(terms) && /^[a-f0-9]{32}$/.test(id) ? id : null;
}

function millionths(amount: string) {
  const [integer, fraction = ''] = amount.split(' ')[0].split('.');
  return BigInt(integer + fraction.padEnd(6, '0'));
}

export async function albumOrder(offer: NonNullable<ReturnType<typeof offers>>, id: string, files: string[]) {
  const amount = offer.album(id);
  if (!amount || files.length < 2 || new Set(files).size !== files.length) return;
  const total = files.reduce((sum, file) => sum + millionths(offer.buy(file)!), 0n);
  if (millionths(amount) >= total) return;
  const bytes = new TextEncoder().encode([...files].sort().join(','));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hash = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
  return { token: id + '.' + hash, amount };
}

export function splitProfile(bio: string) {
  const lines = bio.split(/\r?\n/);
  const reserved = (line: string) => /^(https:\/\/link\.unyt\.dev\/|Unyt (rental|purchase|track|album))/.test(line);
  return {
    text: lines.filter(line => !reserved(line)).join('\n').trim(),
    terms: lines.filter(reserved).join('\n'),
  };
}
