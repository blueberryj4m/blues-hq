// UnU HQ's daily member list from the tracker (one request). Run with the built-in browser's javascript tool on a
// lastasylumtracker.com tab, right AFTER opening UnU's alliance page (/alliance/<AID>): opening the page rebuilds its list.
// UnU's alliance id on the tracker is 67159381 (server 376, "UnhingednUnbothered", found 20 Dec 2026). Leaves the text in window.__unu (non-ASCII as \uXXXX)
// and returns its sha256, the row count and the list's age in hours. Same row shape as Blue's HQ's build/pull.js.
const AID = window.__UNU_AID || 67159381;
const j = await fetch('/api/alliances/' + AID).then(r => r.json());
const out = { 376: { at: Math.round(j.updated_at), power: j.power, tag: j.abbr || '', name: j.name || '', rows: j.members.map(m => [m.uid, m.nick_name, m.rank_label, m.power, m.lv, m.active, m.kills, m.daily_honor ?? null, m.daily_tech ?? null]) } };
const t = JSON.stringify(out).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')); window.__unu = t;
const sha = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))).map(b => b.toString(16).padStart(2, '0')).join('');
({ sha, len: t.length, count: out[376].rows.length, tag: out[376].tag, name: out[376].name, ageHours: +((Date.now() / 1000 - out[376].at) / 3600).toFixed(1) })
