// Daily member lists from the tracker. Run with the built-in browser's javascript tool on a lastasylumtracker.com tab,
// AFTER opening both alliance pages (/alliance/67159086 then /alliance/67185796): opening a page rebuilds its list.
// 2 requests. Leaves the text in window.__ls (non-ASCII as \uXXXX) and returns its sha256 and each list's age in hours.
const A = {376: 67159086, 402: 67185796}, out = {};
for (const [s, aid] of Object.entries(A)) { const j = await fetch('/api/alliances/' + aid).then(r => r.json());
  out[s] = { at: Math.round(j.updated_at), power: j.power, rows: j.members.map(m => [m.uid, m.nick_name, m.rank_label, m.power, m.lv, m.active, m.kills, m.daily_honor ?? null, m.daily_tech ?? null]) }; }
const t = JSON.stringify(out).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')); window.__ls = t;
const sha = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))).map(b => b.toString(16).padStart(2, '0')).join('');
({ sha, len: t.length, counts: Object.fromEntries(Object.entries(out).map(([s, v]) => [s, v.rows.length])), ageHours: Object.fromEntries(Object.entries(out).map(([s, v]) => [s, +((Date.now() / 1000 - v.at) / 3600).toFixed(1)])) })
