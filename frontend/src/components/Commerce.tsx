import { useEffect, useState } from 'react';
import { apiClient } from '../api/apiClient';
import { runtime } from '../api/capabilities';
import type { Earnings } from '../api/services';
import type { CatalogueTrack, LibraryTrack } from '../types/api';
import { albumOrder, offers, savedReference } from '../utils/offers';

type Offer = NonNullable<ReturnType<typeof offers>>;

function Checkout({ offer, track, item, buy, amount, refresh, album }: {
  album?: string; offer: Offer; track: CatalogueTrack; item?: LibraryTrack; buy: boolean; amount: string;
  refresh: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const { network, recipient } = offer;
  const terms = (album ? 'Album ' + album + ' ' : buy ? 'Purchase WAV ' : 'Rental 24h ') + amount + ' ' + network + ' ' + recipient + ' ';
  const note = item?.rental_note;
  const ref = note && track.key === item?.track_key && savedReference(note, terms);
  if (note && !ref) return <p>Pending request has different terms. Check with the artist before paying.</p>;
  const memo = (album ? 'Album ' : buy ? 'Purchase ' : 'Rental ') + ref;
  const url = new URL('https://link.unyt.dev/' + network + '/pay');
  url.search = new URLSearchParams({ to: recipient, amount, memo }).toString();

  async function request() {
    setBusy(true);
    try {
      const result = await apiClient.requestAccess(track.key, buy ? 'perpetual-personal' : 'stream',
        terms + crypto.randomUUID().replaceAll('-', ''));
      if (!result.requested || result.file_id !== track.file_id) throw new Error('Request not confirmed.');
      setSent(true);
      await refresh();
    } catch (e) {
      setError((e instanceof Error ? e.message : 'Request failed.') + ' Check your library before retrying.');
    } finally { setBusy(false); }
  }

  return <details className="hm-offer">
    <summary>{album ? 'Buy album' : buy ? 'Buy WAV' : 'Rent 24 h'} · {amount}</summary>
    <p>{buy ? 'Permanent personal licence. Copyright stays with the artist.' : 'Streaming only for 24 hours from licence issue.'}</p>
    <p>Network {network}<br />Recipient {recipient}</p>
    {ref ? <>
      <p>Pending licence · {memo}. Check Unyt history first. If you already paid, sync grants instead of paying again.</p>
      {item?.request_queued && <label><input type="checkbox" checked={confirmed}
        onChange={e => setConfirmed(e.target.checked)} /> The artist confirmed receipt of my queued request</label>}
      {(!item?.request_queued || confirmed) && <a className="hm-btn is-primary" target="_blank"
        rel="noopener noreferrer" referrerPolicy="no-referrer" href={url.href}>Review in Unyt Sandbox</a>}
    </> : sent ? <p role="status">Request submitted. Waiting for library confirmation…</p> : <button type="button" className="hm-btn" disabled={busy || !!error} onClick={request}>
      {busy ? 'Sending…' : 'Send private request before payment'}
    </button>}
    {error && <p role="alert">{error}</p>}
  </details>;
}

export function ArtistOffers({ bio, tracks, library, refresh }: {
  bio: string; tracks: CatalogueTrack[]; library: ReadonlyMap<string, LibraryTrack>;
  refresh: () => Promise<void>;
}) {
  const offer = offers(bio);
  const [orders, setOrders] = useState<{ id: string; token: string; amount: string; members: CatalogueTrack[] }[]>([]);
  useEffect(() => {
    let active = true;
    const terms = offers(bio);
    if (!terms || runtime.kind !== 'native') return;
    const groups = new Map<string, CatalogueTrack[]>();
    for (const track of tracks) {
      if (!track.album_id || !terms.album(track.album_id)) continue;
      if (!groups.has(track.album_id)) groups.set(track.album_id, []);
      groups.get(track.album_id)!.push(track);
    }
    Promise.all([...groups].map(async ([id, members]) => {
      members.sort((a, b) => a.file_id < b.file_id ? -1 : 1);
      const order = await albumOrder(terms, id, members.map(t => t.file_id));
      return order && { id, members, ...order };
    })).then(result => {
      if (active) setOrders(result.filter(o => o !== undefined));
    }).catch(() => { if (active) setOrders([]); });
    return () => { active = false; };
  }, [bio, tracks]);
  if (!offer || !(offer.rent || offer.buy(''))) return null;
  if (runtime.kind !== 'native') return <p>Unyt checkout requires the desktop app.</p>;
  return <section className="hm-panel hm-commerce">
    <h2 className="hm-section-heading">Unyt Sandbox</h2>
    <p>Payment and access are separate. Playback requires a valid artist grant.</p>
    {orders.map(({ id, token, members, amount }) => {
      const items = members.map(t => library.get(t.file_id));
      if (items.some(item => item?.grant_kind === 'perpetual-personal' ||
        (item?.rental_note && !item.rental_note.startsWith('Album ' + token + ' ')))) return null;
      return <div className="hm-order" key={token}>
        <strong>{members[0].album_title || id} · {members.length} tracks</strong>
        <Checkout offer={offer} track={members[0]} item={items[0]} refresh={refresh}
          buy album={token} amount={amount} />
      </div>;
    })}
    {tracks.map(track => {
      const item = library.get(track.file_id);
      const note = item?.rental_note;
      const buy = offer.buy(track.file_id);
      const props = { offer, track, item, refresh };
      return <div className="hm-order" key={track.key}>
        <strong>{track.title}</strong>
        {item?.grant_kind === 'perpetual-personal' ? 'Permanent licence' :
          note?.startsWith('Album ') ? 'Album request pending' : <>
            {buy && (!note || note.startsWith('Purchase WAV ')) &&
              <Checkout key={'buy' + buy} {...props} buy amount={buy} />}
            {offer.rent && !item?.playable && (!note || note.startsWith('Rental 24h ')) &&
              <Checkout key={'rent' + offer.rent} {...props} buy={false} amount={offer.rent} />}
            {note && <span>Request pending · check the original terms before paying</span>}
          </>}
      </div>;
    })}

  </section>;
}

export function EarningsPanel() {
  const [data, setData] = useState<Earnings>();
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    apiClient.getEarnings?.().then(value => { if (active) setData(value); })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, []);
  if (!data) return <p role="status">{error || 'Loading earnings…'}</p>;
  return <section className="hm-panel hm-commerce">
    <h2 className="hm-section-heading">Unyt Sandbox · Earnings</h2>
    <p>{data.status}</p>
    <h3>Recorded sales ({data.sales.length})</h3>
    {data.sales.map((s, i) => <div className="hm-order" key={i}>
      <strong>{s.title}</strong><span>{s.product} · {s.price} {s.symbol}</span>
      <span>{s.state} · {new Date(s.settled * 1000).toLocaleDateString()}</span>
    </div>)}
    <h3>Pending requests ({data.pending.length})</h3>
    {data.pending.map((r, i) => <p key={i}>{r.title} · {r.product}</p>)}
  </section>;
}
