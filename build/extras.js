// Alliance caravans, gift codes, might history and past KvK opponents for Blue's HQ (Blue, 30 Dec: "yep add all the stuff u find too").
// Run with the built-in browser's javascript tool on a lastasylumtracker.com tab, in every refresh: about 8 requests.
// Returns {sha, len, codes, trips, days, wars} and leaves the text in window.__ex: write it to <dir>/ex.jsonstr, decode it like lists.json
// to <dir>/ex.json, then python3 -I build/extras.py <dir> <sha>.
// Caravans: the tracker records each one within an hour and keeps 30 days (from 29 Dec 2026).
const A = { 376: 67159086, 402: 67185796 }, CODES = '/blog/active-gift-codes-and-how-to-redeem-ios-android';
const J = async u => { for (let i = 0; ; i++) { const r = await fetch(u); if (r.ok) return r.json(); if (i > 1) throw new Error(u + ' ' + r.status); await new Promise(z => setTimeout(z, 1500 * (i + 1))); } };
const out = { at: Math.round(Date.now() / 1000), codes: null, srv: {} }, sec = t => t ? Math.round(t) : null;
const doc = new DOMParser().parseFromString(await (await fetch(CODES)).text(), 'text/html');
out.codes = [...new Set([...doc.querySelectorAll('.gc-list .gc-code')].map(e => e.textContent.trim()))];
for (const [s, aid] of Object.entries(A)) {
  const trips = []; let c = null, mem = [], first = null, before = '';
  for (let i = 0; i < 6; i++) { const p = await J('/api/alliances/' + aid + '/caravans' + before); if (!c) { c = p; mem = p.members || []; first = sec(p.first_at); }
    trips.push(...(p.trips || [])); if (!p.more || !(p.trips || []).length) break; before = '?before=' + p.trips[p.trips.length - 1].start; }
  const w = p => [String(p.uid), p.name], seen = new Set();
  const h = await J('/api/alliances/' + aid + '/history'), k = await J('/api/servers/catalog/' + s + '/kvk/history');
  out.srv[s] = { first,
    // [start, still on the road, [uid, name] of the coachman, [uid, name, role] of the guest, [[uid, name] x5] x4 wagons, [[name, tag, server, won, when]] plunderers]
    trips: trips.filter(t => !seen.has(t.id) && seen.add(t.id)).map(t => [sec(t.start), t.on_road ? 1 : 0, t.coachman ? w(t.coachman) : null, t.guest ? [...w(t.guest), t.guest.role || ''] : null, (t.wagons || []).map(x => x.map(w)), (t.raids || []).map(x => [x.name, x.tag || '', x.sid || null, x.won ? 1 : 0, sec(x.t)])]),
    rides: mem.map(m => [String(m.uid), m.name, m.rides || 0, m.coachman || 0, m.guest || 0, sec(m.last)]),
    hist: (h.days || []).map(d => [new Date(d.day * 1000).toISOString().slice(0, 10), d.might, d.members, d.joined || 0, d.left || 0]),
    kvk: (k.wars || []).filter(x => x.day && x.foe).map(x => [x.day, x.foe, x.home ? 1 : 0, x.battle == null ? null : x.battle ? 1 : 0]) }; // [Saturday, opponent, we defended, we won the battle]
}
const t = JSON.stringify(out).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')); window.__ex = t;
const sha = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))).map(b => b.toString(16).padStart(2, '0')).join('');
({ sha, len: t.length, codes: out.codes.length, trips: Object.fromEntries(Object.entries(out.srv).map(([s, v]) => [s, v.trips.length])), days: Object.fromEntries(Object.entries(out.srv).map(([s, v]) => [s, v.hist.length])), wars: Object.fromEntries(Object.entries(out.srv).map(([s, v]) => [s, v.kvk.length])) })
