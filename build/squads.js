// Every member's squads (heroes, levels, stars, troops) for DEN and PRSM. Run with the built-in browser's javascript tool on a
// lastasylumtracker.com tab, AFTER pull.js and both alliance pages. One request per member, about 170 (limit 2,000 a day), 4 at a time.
// It starts the pull and returns at once. Then poll `window.__sqProg` until it says "done", and run `window.__sqInfo`:
// {sha, len, counts, failed, noSquads}. The text is in window.__sq: write it to <dir>/sq.jsonstr and decode it like lists.json.
// Rows are the roster/<srv> rows of Blue's HQ: [uid, name, rank, might, sanctuary, activity, kills, vip, honor, tech, 7-day might, squads]
// and a squad is [n, power, soldiers, load, [[hero id, level, star steps, Hall of Honor]], [[tier, n]], when the tracker last saw it (unix s)].
// Next to members: xy {uid: [x, y]} (where their city is) and ranks {uid: [might, kills, strongest squad]} (their place on the server).
// The tracker only updates a squad when it sees it, so a squad can be days older than the pull. squads = null when the tracker didn't
// answer for that player: squads.py then keeps the old ones.
window.__sq = null; window.__sqInfo = null; window.__sqProg = 'starting';
(async () => {
  const A = { 376: 67159086, 402: 67185796 }, wait = ms => new Promise(z => setTimeout(z, ms));
  const J = async u => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) {} await wait(1500 * (i + 1)); } throw new Error(u); };
  const H = await J('/static/heroes.json'), out = {}, counts = {}, failed = [], noSquads = {};
  for (const [srv, aid] of Object.entries(A)) {
    const L = await J('/api/alliances/' + aid), ms = L.members || [], rows = new Array(ms.length), used = {}, xy = {}, ranks = {}; let next = 0, n = 0;
    const one = async () => { while (next < ms.length) { const i = next++, m = ms[i]; let p = null;
      try { p = await J('/api/players/' + m.uid); } catch (e) { failed.push(srv + ':' + m.uid); }
      if (m.x > 0 && m.y > 0) xy[m.uid] = [m.x, m.y];
      if (p && p.ranks) { const k = ['power', 'kills', 'squad'].map(z => (p.ranks[z] || {}).rank || null); if (k.some(Boolean)) ranks[m.uid] = k; }
      const cut = Date.now() / 1000 - 7 * 86400, old = ((p && p.history) || []).find(x => x.observed_at <= cut);
      const sq = p && Array.isArray(p.squads) ? p.squads.map(q => { const b = [q.squad, q.power, q.soldiers, q.soldier_load];
        for (const h of q.heroes || []) used[h.id] = (H[h.id] || {}).name || '#' + h.id;
        return (q.heroes || []).length ? b.concat([q.heroes.map(h => [h.id, h.lv, h.star, h.honor || 0]), (q.troops || []).map(t => [t.tier, t.n]), q.seen_at || null]) : b; }) : null;
      rows[i] = [m.uid, m.nick_name, m.rank_label, m.power, m.lv, m.active ?? null, m.kills ?? null, p ? p.vip ?? null : null, m.daily_honor ?? null, m.daily_tech ?? null, old ? m.power - old.power : null, sq];
      window.__sqProg = srv + ' ' + ++n + '/' + ms.length; await wait(150); } };
    await Promise.all([one(), one(), one(), one()]);
    out[srv] = { heroes: used, at: Math.round(Date.now() / 1000), power: L.power ?? (L.alliance && L.alliance.power) ?? null, count: ms.length, members: rows, xy, ranks };
    counts[srv] = ms.length; noSquads[srv] = rows.filter(r => r[11] && !r[11].length).length;
  }
  const t = JSON.stringify(out).replace(/[\u007f-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  const sha = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))).map(b => b.toString(16).padStart(2, '0')).join('');
  window.__sq = t; window.__sqInfo = { sha, len: t.length, counts, failed, noSquads }; window.__sqProg = 'done';
})().catch(e => { window.__sqProg = 'error ' + e; });
'started'
