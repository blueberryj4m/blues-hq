// Who was seen at Saturday's KvK battle, for Leaders → 🏰 KvK. Run with the built-in browser's javascript tool on a lastasylumtracker.com
// tab, in every refresh (2 requests; outside a battle it's the same Saturday again, which is fine). The tracker looks at the ground around
// the Royal City every 5 minutes, so this is who stood there, not who fought. Returns {sha, days, seen} and leaves the text in window.__kvk.
const A = {376: 67159086, 402: 67185796}, out = {};
for (const [s, aid] of Object.entries(A)) {
  const j = await fetch('/api/alliances/' + aid + '/kvk').then(r => { if (!r.ok) throw new Error(s + ' ' + r.status); return r.json(); });
  if (!j.day || !j.closed) { out[s] = null; continue; } // no battle yet, or it's still going
  const att = String(j.attacker) === s, foe = att ? j.host : j.attacker, hold = Object.fromEntries((j.hold || []).map(h => [String(h[0]), h[1]]));
  out[s] = { day: j.day, foe, side: att ? 'att' : 'def', start: j.start, end: j.decided || j.last, won: j.winner ? String(j.winner) === s : null, hold: [hold[s] ?? null, hold[String(foe)] ?? null], times: j.times,
    rows: j.members.filter(m => m[3] && m[3].length).map(m => [m[0], m[1], m[3]]) };
}
const t = JSON.stringify(out).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')); window.__kvk = t;
const sha = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))).map(b => b.toString(16).padStart(2, '0')).join('');
({ sha, len: t.length, days: Object.fromEntries(Object.entries(out).map(([s, v]) => [s, v && v.day])), seen: Object.fromEntries(Object.entries(out).map(([s, v]) => [s, v && v.rows.length])) })
