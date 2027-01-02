/* Data loading, formatting, percentiles, game log maths. Everything is global: classic scripts, loaded in order. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fold = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sum = a => a.reduce((x, y) => x + (y || 0), 0);
const D = { logs: {}, shots: {}, S: {}, P: new Map(), T: {} };

async function getJSON(name, onBytes) {
  const r = await fetch('data/' + name);
  if (!r.ok) throw new Error(name + ' ' + r.status);
  if (!onBytes || !r.body) return r.json();
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(n); }
  return JSON.parse(await new Blob(parts).text());
}
const once = {};
const loadLore = () => load('lore.json', x => D.lore = x), loadAwards = () => load('awards.json', x => D.aw = x), loadHonors = () => load('honors.json', x => D.hon = x), loadSplits = () => load('splits.json', x => D.splits = x), loadWowy = () => load('wowy.json', x => D.wowy = x),
  loadClutch = () => once._clu ??= Promise.all([getJSON('clutch.json').catch(() => ({ players: {} })), getJSON('clutch-cur.json').catch(() => ({ players: {} }))]).then(([a, b]) => { const M = new Map(); for (const src of [a, b]) for (const [id, R] of Object.entries(src.players || {})) { const cur = M.get(+id) || []; for (const r of R) if (!cur.some(x => x[0] === r[0] && x[1] === r[1])) cur.push(r); M.set(+id, cur); } for (const R of M.values()) R.sort((x, y) => x[0] - y[0]); D.clu = M; const T = [], seen = new Set(); for (const src of [b, a]) for (const r of src.teams || []) { const k = r[0] + r[1] + r[2]; if (seen.has(k)) continue; seen.add(k); T.push(r); } M.teams = T; return M; }),
  loadFinals = () => load('finals.json', x => D.fin = x),
  loadGw = () => once._gw ??= Promise.all([getJSON('gw.json').catch(() => ({ rows: [] })), getJSON('gw-cur.json').catch(() => ({ rows: [] }))]).then(([a, b]) => { const C = a.cols || b.cols || [], seen = new Set(), R = []; for (const r of [...(a.rows || []), ...(b.rows || [])]) { if (seen.has(r[3])) continue; seen.add(r[3]); const o = {}; C.forEach((k, i) => o[k] = r[i]); R.push(o); } D.gw = { rows: R, first: a.first || 1997 }; return D.gw; }),
  loadContracts = () => once._con ??= getJSON('contracts.json').then(x => D.con = x).catch(() => D.con = null);
const load = (name, f) => once[name] ??= getJSON(name).then(f).catch(e => { delete once[name]; throw e; });

async function loadCore(onBytes) {
  const [c, p5] = await Promise.all([getJSON('core.json', onBytes), getJSON('positions.json').catch(() => null)]); D.pos5 = p5?.players || {}; D.pos5src = p5 || null;
  D.season = c.season; D.through = c.through; D.built = c.built; D.proj = PROJ_ON ? c.proj : null; D.star = c.star; D.stats = c.stats; D.injuries = c.injuries; D.teams = c.teams;
  c.stats.forEach((s, i) => { s.i = i; D.S[s.k] = s; });
  D.S.gp = { k: 'gp', l: 'GP', n: 'Games played', g: 'Box score', t: 'c', d: 0, good: 1, q: null, desc: 'Games the player has appeared in.', i: -1 };   // filter-only: not in D.stats, so it stays out of leaderboards and stat pickers
  c.teams.forEach(t => D.T[t.ab] = t);
  // G, F or C follows the depth-chart position when there is one, so a point guard the league lists as F-G is grouped with guards everywhere
  const G3 = { PG: 'G', SG: 'G', SF: 'F', PF: 'F', C: 'C' };
  D.players = c.players.map(r => { const p = {}; c.bio.forEach((k, i) => p[k] = r[i]); p.s = r.slice(c.bio.length); p.f = fold(p.name); p.posL = p.pos; if (G3[D.pos5[p.id]]) p.pos = G3[D.pos5[p.id]]; return p; });
  D.players.forEach(p => D.P.set(p.id, p));
  { const O = D.S.orapm, F = D.S.drapm; if (O && F && !D.S.tnet) { // net points: the site's own estimate of points added above an average player, from RAPM and possessions played
      const src = 'Stat Merchant’s own estimate, built from this site’s adjusted plus-minus (RAPM) times the possessions he has played. It is the same idea as ESPN’s Net Points, but ESPN’s model is their own and is not open data, so these numbers will differ from theirs.';
      const add = (k, l, n, desc) => { const s = { k, l, n, g: 'Impact', t: 'r', d: 1, good: 1, q: null, desc, i: D.stats.length }; D.stats.push(s); D.S[k] = s; };
      add('tnet', 'tNET', 'Net points (estimate)', 'Total points added above an average player this season, offense plus defense. ' + src);
      add('onet', 'oNET', 'Offensive net points (estimate)', 'Points added above an average player on offense this season. ' + src);
      add('dnet', 'dNET', 'Defensive net points (estimate)', 'Points saved above an average player on defense this season, so higher is better. ' + src);
      for (const p of D.players) { const o = p.s[O.i], d = p.s[F.i], ps = p.poss, a = o != null && ps ? o * ps / 100 : null, b = d != null && ps ? d * ps / 100 : null; p.s[D.S.onet.i] = a; p.s[D.S.dnet.i] = b; p.s[D.S.tnet.i] = a != null && b != null ? a + b : null; } } }
  D.schedule = c.schedule.map(g => ({ id: g[0], date: g[1], h: g[2], a: g[3], hs: g[4], as: g[5], time: g[6], cup: g[7] === 'C' }));
  D.injnews = c.injnews || [];
  D.inj = new Map(c.injuries.filter(i => i[0]).map(i => [i[0], { status: i[3], why: i[4], date: i[5], at: i[6] }]));
  D.groups = [...new Set(c.stats.map(s => s.g))];
  for (const key of TEAM_KEYS) { const v = D.teams.map(t => t[key.k]).filter(x => x != null).sort((a, b) => key.good < 0 ? a - b : b - a); D.teams.forEach(t => (t.rk ??= {})[key.k] = t[key.k] == null ? null : v.indexOf(t[key.k]) + 1); }
}

/* ---------- seasons, dates, numbers */
const szn = y => `${y - 1}-${String(y).slice(2)}`;
const DAY = 864e5, dnum = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / DAY;
const dstr = n => new Date(n * DAY).toISOString().slice(0, 10);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const sd = s => `${MON[+s.slice(5, 7) - 1]} ${+s.slice(8, 10)}`;
const ld = s => `${WD[new Date(dnum(s) * DAY).getUTCDay()]}, ${sd(s)}`;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const f1 = (v, d = 1) => v == null || !isFinite(v) ? '–' : v.toFixed(d);
const pc = (v, d = 1) => v == null || !isFinite(v) ? '–' : (v * 100).toFixed(d) + '%';
const sg = (v, d = 1) => v == null || !isFinite(v) ? '–' : (v > 0 ? '+' : '') + v.toFixed(d);
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* ---------- player stats and percentiles */
const MODES = { g: 'Per game', p36: 'Per 36 min', p100: 'Per 100 poss', p75: 'Per 75 poss', tot: 'Totals' };
function val(p, k, m = 'g') {
  if (k === 'gp') return p.gp ?? null;   // games played: a plain count, the same in every rate mode (used by the Players filter)
  const s = D.S[k], v = p.s[s.i]; if (v == null) return null;
  if (s.t !== 't' || m === 'tot') return v;
  const d = s.dk && p.dn[s.dk], gp = d ? d[0] : p.gp, min = d ? d[1] : p.min; // tracking stats count only the games the cameras logged
  if (m === 'p36') return min ? v / min * 36 : null;
  if (m === 'p100' || m === 'p75') return p.poss && min ? v / (p.poss * min / p.min) * (m === 'p75' ? 75 : 100) : null;
  return gp ? v / gp : null;
}
function fmt(k, v, m = 'g') {
  const s = D.S[k]; if (v == null || !isFinite(v)) return '–';
  if (s.t === 'p') return k === 'sqx' ? sg(v * 100) : pc(v);
  if (s.t === 'c') return v.toFixed(s.d);
  const d = s.t === 't' && m === 'tot' ? (Number.isInteger(v) ? 0 : 1) : s.d || 1;
  return ['pm', 'nrtg', 'bpm', 'obpm', 'dbpm', 'rapm', 'orapm', 'drapm', 'lev', 'tnet', 'onet', 'dnet', 'onoff', 'offnet', 'onnet'].includes(k) ? sg(v, d) : v.toFixed(d);
}
const teamGames = () => D._tg ??= Math.max(...D.teams.map(t => t.gp));
const isReg = p => p.min / p.gp >= 12 && p.gp >= teamGames() * .3;
const meets = (p, s) => !s.q || (p.s[D.S[s.q[0]].i] || 0) >= s.q[1];
const pctCache = {};
function dist(k, m = 'g', pos = '') {
  const s = D.S[k];
  return pctCache[k + m + pos] ??= D.players.filter(p => isReg(p) && (!pos || p.pos === pos) && meets(p, s)).map(p => val(p, k, m)).filter(v => v != null).sort((a, b) => a - b);
}
function pctOf(k, v, m, pos) {
  const a = dist(k, m, pos); if (v == null || !a.length) return null;
  let lo = 0, eq = 0; for (const x of a) { if (x < v - 1e-9) lo++; else if (x <= v + 1e-9) eq++; else break; }
  let q = (lo + eq / 2) / a.length * 100; if (D.S[k].good < 0) q = 100 - q;
  return clamp(Math.round(q), 1, 99);
}
const pct = (p, k, m = 'g', pos = '') => meets(p, D.S[k]) ? pctOf(k, val(p, k, m), m, pos) : null;
function rank(p, k, m = 'g', pos = '') {
  if (!isReg(p) || !meets(p, D.S[k])) return null; const v = val(p, k, m); if (v == null) return null;
  const a = dist(k, m, pos); return { r: (D.S[k].good < 0 ? a.filter(x => x < v - 1e-9) : a.filter(x => x > v + 1e-9)).length + 1, of: a.length };
}
const inkOn = h => { const n = parseInt(h.slice(1), 16), l = .299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255); return l > 165 ? '#17120e' : '#fff'; };
/* diverging blue - grey - red, 0..100 */
function pcol(q) {
  const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t)), B = [36, 86, 214], M = [139, 134, 130], R = [206, 43, 34];
  const t = q < 50 ? mix(B, M, q / 50) : mix(M, R, (q - 50) / 50); return `rgb(${t})`;
}
const tint = q => q == null ? '' : `background:color-mix(in srgb,${pcol(q)} ${Math.round(Math.abs(q - 50) * .78 + 4)}%,transparent)`;

const POSN = { G: 'Guards', F: 'Forwards', C: 'Centers' };
// Five positions. First choice: where his team's depth chart lists him highest this season (data/positions.json). The league roster only says G, F, C or a mix,
// so a player missing from that file falls back to an estimate from the listing, height and assist rate.
const POS5N = { PG: 'Point guards', SG: 'Shooting guards', SF: 'Small forwards', PF: 'Power forwards', C: 'Centers' };
// hand corrections where the estimate lands on the wrong spot
const POS5_FIX = { 1642843: 'SF', 1630532: 'SF' }, POS5S = { PG: 'point guard', SG: 'shooting guard', SF: 'small forward', PF: 'power forward', C: 'center' };
function pos5(p) { if (p._p5) return p._p5; if (D.pos5?.[p.id]) return p._p5 = D.pos5[p.id]; if (POS5_FIX[p.id]) return p._p5 = POS5_FIX[p.id]; const z = String(p.pos2 || p.pos || ''), m = /^(\d+)-(\d+)/.exec(p.ht || ''), h = m ? +m[1] * 12 + +m[2] : 78, ar = D.S.astp ? (val(p, 'astp') ?? 0) : 0, as = D.S.ast ? (val(p, 'ast') ?? 0) : 0, lead = ar >= .24 || as >= 6;
  const r = z === 'C' || z === 'C-F' ? (z === 'C-F' && h <= 80 ? 'PF' : 'C') : z === 'F-C' ? (h >= 83 || (D.S.rebp && (val(p, 'rebp') ?? 0) >= .17) ? 'C' : 'PF') : z === 'G' ? (lead || (h <= 75 && ar >= .17) ? 'PG' : 'SG') : z === 'G-F' ? (lead && h <= 79 ? 'PG' : h >= 80 ? 'SF' : 'SG') : z === 'F-G' ? (ar >= .36 ? 'PG' : h >= 79 ? 'SF' : 'SG') : z === 'F' ? (h >= 82 || (+p.wt >= 245 && h <= 81) ? 'PF' : h <= 80 ? 'SF' : (D.S.rebp && (val(p, 'rebp') ?? 0) >= .115 ? 'PF' : 'SF')) : p.pos === 'G' ? 'SG' : p.pos === 'C' ? 'C' : 'SF'; return p._p5 = r; }
const posIs = (p, k) => !k || (k === 'G' || k === 'F' ? p.pos === k : pos5(p) === (k === 'C5' ? 'C' : k));
const TEAM_KEYS = [
  ['adj_net_rtg', 'Adjusted net rating', 'Adj net', 1, 'sg'], ['adj_off_rtg', 'Adjusted offensive rating', 'Adj ORTG', 1, 'n'], ['adj_def_rtg', 'Adjusted defensive rating', 'Adj DRTG', -1, 'n'], ['ast_pct', 'Assist rate', 'AST%', 1, 'p'], ['dreb_pct', 'Defensive rebound rate', 'DREB%', 1, 'p'], ['fg_pct', 'Field goal %', 'FG%', 1, 'p'], ['net_rtg', 'Net rating', 'Net', 1, 'sg'], ['off_rtg', 'Offensive rating', 'ORTG', 1, 'n'], ['def_rtg', 'Defensive rating', 'DRTG', -1, 'n'], ['pace', 'Pace', 'Pace', 1, 'n'],
  ['pts', 'Points per game', 'PTS', 1, 'n'], ['efg_pct', 'Effective FG%', 'eFG%', 1, 'p'], ['ts_pct', 'True shooting', 'TS%', 1, 'p'], ['tov_pct', 'Turnover rate', 'TOV%', -1, 'p'], ['orb_pct', 'Offensive rebound rate', 'OREB%', 1, 'p'], ['ft_rate', 'Free throw rate', 'FT rate', 1, 'n3'],
  ['opp_efg_pct', 'Opponent eFG%', 'Opp eFG%', -1, 'p'], ['opp_tov_pct', 'Opponent turnover rate', 'Opp TOV%', 1, 'p'], ['opp_orb_pct', 'Opponent offensive rebound rate', 'Opp OREB%', -1, 'p'], ['opp_ft_rate', 'Opponent free throw rate', 'Opp FT rate', -1, 'n3'], ['sos', 'Strength of schedule', 'SOS', 1, 'sg'],
  ['reb', 'Rebounds per game', 'REB', 1, 'n'], ['ast', 'Assists per game', 'AST', 1, 'n'], ['stl', 'Steals per game', 'STL', 1, 'n'], ['blk', 'Blocks per game', 'BLK', 1, 'n'], ['tov', 'Turnovers per game', 'TOV', -1, 'n'], ['fg3m', 'Threes per game', '3PM', 1, 'n'], ['fg3a', 'Three attempts per game', '3PA', 1, 'n'], ['fg3_pct', 'Three-point %', '3P%', 1, 'p'], ['ft_pct', 'Free throw %', 'FT%', 1, 'p'],
  ['paint', 'Points in the paint', 'Paint', 1, 'n'], ['fb', 'Fast break points', 'Fast break', 1, 'n'], ['opaint', 'Paint points allowed', 'Opp paint', -1, 'n'], ['ofb', 'Fast break points allowed', 'Opp fast break', -1, 'n'], ['zone', 'Zone defense share', 'Zone D', 1, 'p'],
].map(([k, n, l, good, f]) => ({ k, n, l, good, f }));
const TK = Object.fromEntries(TEAM_KEYS.map(t => [t.k, t]));
const tfmt = (k, v) => ({ sg: () => sg(v), p: () => pc(v), n: () => f1(v), n3: () => f1(v, 3) }[TK[k].f])();

/* ---------- game logs */
const GS = { // game level stats: label, name, getter
  pts: ['PTS', 'Points'], reb: ['REB', 'Rebounds'], ast: ['AST', 'Assists'], stl: ['STL', 'Steals'], blk: ['BLK', 'Blocks'], tov: ['TOV', 'Turnovers'], fg3m: ['3PM', 'Threes made'], fg3a: ['3PA', 'Threes attempted'], fgm: ['FGM', 'Field goals made'], fga: ['FGA', 'Field goals attempted'], ftm: ['FTM', 'Free throws made'], fta: ['FTA', 'Free throws attempted'], oreb: ['OREB', 'Offensive rebounds'], dreb: ['DREB', 'Defensive rebounds'],
  pra: ['PRA', 'Points + rebounds + assists'], pr: ['P+R', 'Points + rebounds'], pa: ['P+A', 'Points + assists'], ra: ['R+A', 'Rebounds + assists'], stocks: ['STK', 'Steals + blocks'], fp: ['FPTS', 'Fantasy points'], min: ['MIN', 'Minutes'], pm: ['+/-', 'Plus-minus'], pf: ['PF', 'Fouls'], q1: ['1Q', 'First-quarter points'], h1: ['1H', 'First-half points'],
};
const F = ['gi', 'side', 'min', 'fgm', 'fga', 'fg3m', 'fg3a', 'ftm', 'fta', 'oreb', 'dreb', 'ast', 'stl', 'blk', 'tov', 'pf', 'pm', 'st', 'q1', 'h1', 'q3', 'q4'];
function loadLogs(y = D.season) {
  return load(`logs-${y}.json`, L => {
    L.games = L.games.map((g, i) => ({ i, id: g[0], date: g[1], h: g[2], a: g[3], hs: g[4], as: g[5], type: g[6], y }));
    const last = {}; L.rest = {};
    for (const g of L.games) for (const t of [g.h, g.a]) { const d = dnum(g.date); L.rest[g.i + t] = last[t] ? d - last[t] : 9; last[t] = d; }
    L.tg = {}; for (const g of L.games) for (const t of [g.h, g.a]) (L.tg[t] ??= []).push(g.i);
    L.cache = new Map(); D.logs[y] = L; return L;
  });
}
function mk(L, r, pid) {
  const o = {}; F.forEach((k, i) => o[k] = r[i]); const g = L.games[o.gi]; o.g = g; o.pid = pid;
  o.team = o.side ? g.a : g.h; o.opp = o.side ? g.h : g.a; o.home = !o.side; o.win = o.side ? g.as > g.hs : g.hs > g.as; o.ts = o.side ? g.as : g.hs; o.os = o.side ? g.hs : g.as;
  o.pts = 2 * o.fgm + o.fg3m + o.ftm; o.reb = o.oreb + o.dreb; o.pra = o.pts + o.reb + o.ast; o.pr = o.pts + o.reb; o.pa = o.pts + o.ast; o.ra = o.reb + o.ast; o.stocks = o.stl + o.blk;
  o.fp = o.pts + 1.2 * o.reb + 1.5 * o.ast + 3 * o.stocks - o.tov; o.rest = L.rest[g.i + o.team]; o.dbl = [o.pts, o.reb, o.ast, o.stl, o.blk].filter(x => x >= 10).length;
  o.L = L; return o;
}
/* Net rating for one game. A team's is exact: points for and against per 100 possessions, with possessions estimated from the box score.
   A player's is his plus-minus per 100 of the possessions he was on the floor for, estimated from his minutes and the game's pace. */
function gposs(L, gi) { L.pc ??= {}; if (gi in L.pc) return L.pc[gi]; const g = L.games[gi], P = [g.h, g.a].map(t => teamRows(L, t).find(r => r.gi === gi)).filter(Boolean).map(r => r.fga + .44 * r.fta - r.oreb + r.tov); return L.pc[gi] = P.length ? sum(P) / P.length : null; }
function gnet(r) { if (r._n !== undefined) return r._n; const L = r.L, ps = L && gposs(L, r.gi); if (!ps) return r._n = null; if (typeof r.pid === 'string') return r._n = { team: 1, poss: ps, o: r.ts / ps * 100, d: r.os / ps * 100, n: (r.ts - r.os) / ps * 100 }; const tm = teamRows(L, r.team).find(x => x.gi === r.gi)?.min || 240, on = ps * r.min / (tm / 5); return r._n = r.min >= 8 && on > 0 ? { poss: on, n: r.pm / on * 100 } : null; }
const netOf = R => { const A = R.map(r => [r, gnet(r)]).filter(x => x[1]), ps = sum(A.map(x => x[1].poss)); return ps ? sum(A.map(([r, n]) => n.team ? r.ts - r.os : r.pm)) / ps * 100 : null; };
function rowsOf(L, pid) { let r = L.cache.get(pid); if (!r) L.cache.set(pid, r = (L.players[pid] || []).map(x => mk(L, x, pid))); return r; }
function teamRows(L, ab) { return L.cache.get(ab) || (L.cache.set(ab, (L.teams[ab] || []).map(x => mk(L, x, ab))), L.cache.get(ab)); }
const allRows = L => L.all ??= Object.keys(L.players).flatMap(p => rowsOf(L, +p));
const pname = id => D.P.get(+id)?.name || D.logs[D.season]?.names[id] || D.hist?.names[id] || D.big?.names[id] || Object.values(D.logs).map(l => l.names[id]).find(Boolean) || 'Player ' + id;

const OPS = { '>=': (a, b) => a >= b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '<': (a, b) => a < b, '=': (a, b) => a === b };
// the All-Star break of a season: the longest gap between regular-season game days that starts in February
function asbOf(L) { if (!L) return null; if (L.asb !== undefined) return L.asb; const ds = [...new Set(L.games.filter(g => (g.type || g[6]) !== 'P').map(g => g.date || g[1]))].sort(); let best = null; for (let i = 1; i < ds.length; i++) { if (ds[i - 1].slice(5, 7) !== '02') continue; const gap = (Date.parse(ds[i]) - Date.parse(ds[i - 1])) / 864e5; if (gap >= 4 && (!best || gap > best[2])) best = [ds[i - 1], ds[i], gap]; } return L.asb = best; }
function filt(rows, f = {}) {
  let r = rows;
  if (f.type) r = r.filter(o => f.type === 'P' ? o.g.type === 'P' : o.g.type !== 'P');
  if (f.opp?.length) r = r.filter(o => f.opp.includes(o.opp));
  if (f.team) r = r.filter(o => o.team === f.team);
  if (f.ha) r = r.filter(o => o.home === (f.ha === 'H'));
  if (f.wl) r = r.filter(o => o.win === (f.wl === 'W'));
  if (f.rest != null && f.rest !== '') r = r.filter(o => f.restPlus ? o.rest >= +f.rest + 1 && o.rest < 9 : +f.rest >= 3 ? o.rest >= 4 && o.rest < 9 : o.rest === +f.rest + 1);
  if (f.oppConf) r = r.filter(o => D.T[o.opp]?.conf === f.oppConf);
  if (f.md) r = r.filter(o => o.g.date.slice(5) === f.md);
  if (f.asb) r = r.filter(o => { const b = asbOf(D.logs[o.g.y]); return o.g.type !== 'P' && b && (f.asb === 'pre' ? o.g.date <= b[0] : o.g.date >= b[1]); });
  if (f.st != null) r = r.filter(o => o.st === f.st);
  if (f.month) r = r.filter(o => +o.g.date.slice(5, 7) === +f.month);
  if (f.from) r = r.filter(o => o.g.date >= f.from);
  if (f.to) r = r.filter(o => o.g.date <= f.to);
  if (f.tier) { const s = tierSet(f.tier); r = r.filter(o => s.has(o.opp)); }
  if (f.without?.length) r = r.filter(o => f.without.every(w => sameTeam(o, w) && !played(o, w)));
  if (f.with?.length) r = r.filter(o => f.with.every(w => played(o, w)));
  if (f.dd) r = r.filter(o => !o.old && o.dbl >= f.dd);      // older box scores miss too many rebounds and assists to count double-doubles fairly
  if (f.conds?.length) r = r.filter(o => f.conds.every(c => o[c.k] != null && OPS[c.op](o[c.k], c.v)));
  if (f.last) r = r.slice(-f.last);
  return r;
}
const played = (o, w) => { const L = D.logs[o.g.y]; const s = (L.ps ??= {})[w] ??= new Set((L.players[w] || []).map(x => x[0] + '|' + x[1])); return s.has(o.gi + '|' + o.side); };
const sameTeam = (o, w) => { // was w on this team's roster when the game was played?
  const rs = rowsOf(D.logs[o.g.y], w), own = rs.filter(x => x.team === o.team); if (!own.length || o.pid === w) return false;
  return (rs[0].team === o.team || own[0].g.date <= o.g.date) && (rs.at(-1).team === o.team || own.at(-1).g.date >= o.g.date);
};
const TIERS = { topd: ['top 10 defenses', 'def_rtg', 1], botd: ['bottom 10 defenses', 'def_rtg', 0], topt: ['top 10 teams', 'adj_net_rtg', 1], bott: ['bottom 10 teams', 'adj_net_rtg', 0], fast: ['the 10 fastest teams', 'pace', 1], slow: ['the 10 slowest teams', 'pace', 0], win: ['teams over .500', null, 1, x => x.w > x.l], lose: ['teams under .500', null, 0, x => x.w < x.l] };
const tierSet = t => new Set(D.teams.filter(x => TIERS[t][3] ? TIERS[t][3](x) : TIERS[t][2] ? x.rk[TIERS[t][1]] <= 10 : x.rk[TIERS[t][1]] > 20).map(x => x.ab));
function agg(rows) {
  const n = rows.length, o = { n, w: rows.filter(r => r.win).length }; if (!n) return o;
  for (const k in GS) o[k] = sum(rows.map(r => r[k])) / n;
  const t = k => o[k] * n; o.fgp = t('fga') ? t('fgm') / t('fga') : null; o.fg3p = t('fg3a') ? t('fg3m') / t('fg3a') : null; o.ftp = t('fta') ? t('ftm') / t('fta') : null;
  const a = 2 * (t('fga') + .44 * t('fta')); o.ts = a ? t('pts') / a : null; o.efg = t('fga') ? (t('fgm') + .5 * t('fg3m')) / t('fga') : null; o.td = rows.filter(r => r.dbl >= 3).length; o.dd = rows.filter(r => r.dbl >= 2).length;
  return o;
}
const RATES = { fgp: ['FG%', 'Field goal %'], fg3p: ['3P%', 'Three-point %'], ftp: ['FT%', 'Free throw %'], ts: ['TS%', 'True shooting'], efg: ['eFG%', 'Effective field goal %'] };
const gfmt = (k, v) => RATES[k] ? pc(v) : k === 'pm' ? sg(v) : f1(v);
const glab = k => (GS[k] || RATES[k] || [D.S[k]?.l || k])[0], gname = k => (GS[k] || RATES[k] || [0, D.S[k]?.n || k])[1];

/* what each defense gives up to a position, per game */
function dvp(L, days) {
  const key = 'dvp' + (days || ''); if (L[key]) return L[key]; const o = {}, from = days ? dstr(dnum(D.through) - days) : '';
  for (const t of D.teams) o[t.ab] = { G: {}, F: {}, C: {} };
  const gms = {}; for (const g of L.games) if (g.date >= from && g.type !== 'P') { gms[g.h] = (gms[g.h] || 0) + 1; gms[g.a] = (gms[g.a] || 0) + 1; }
  for (const r of allRows(L)) { const p = D.P.get(r.pid); if (!p || r.g.date < from || !o[r.opp]) continue; const b = o[r.opp][p.pos]; for (const k of DVK) b[k] = (b[k] || 0) + r[k]; }
  for (const t in o) for (const q of 'GFC') for (const k of DVK) o[t][q][k] = (o[t][q][k] || 0) / (gms[t] || 1);
  o.rank = (t, q, k) => D.teams.filter(x => o[x.ab][q][k] > o[t][q][k] + 1e-9).length + 1; // 1 = gives up the most
  return L[key] = o;
}
const DVK = ['pts', 'reb', 'ast', 'fg3m', 'stl', 'blk', 'pra'];
const nextGame = (ab, from = nowDate()) => D.schedule.find(g => g.hs == null && g.date >= from && (g.h === ab || g.a === ab));
const nowDate = () => { const t = today(), n = dstr(dnum(D.through) + 1); return t > n && D.schedule.some(g => g.date >= t) ? t : n; };

/* ---------- past seasons */
const loadHist = () => load('history.json', h => {
  const ix = Object.fromEntries(h.cols.map((c, i) => [c, i])); h.by = new Map(); h.ix = ix;
  h.rows = h.rows.map(r => { const o = {}; h.cols.forEach((c, i) => o[c] = r[i] ?? null); o.reb = o.reb ?? (o.oreb == null && o.dreb == null ? null : o.oreb + o.dreb); return o; });
  for (const r of h.rows) { if (!h.by.has(r.id)) h.by.set(r.id, []); h.by.get(r.id).push(r); }
  h.fn = Object.entries(h.names).map(([id, n]) => ({ id: +id, name: n, f: fold(n), w: sum((h.by.get(+id) || []).filter(r => r.type === 'R').map(r => r.pts)) }));
  D.hist = h; return h;
});
const HT = ['pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'pf', 'fgm', 'fga', 'fg3m', 'fg3a', 'ftm', 'fta', 'oreb', 'dreb', 'min', 'pm'];
function histTotals(R, T = {}) { // career sums; each stat keeps the games it was recorded in, so one season without rebounds does not drag the average down
  T._g = {}; for (const c of [...HT, 'gp']) { const A = R.filter(r => r[c] != null); T[c] = A.length ? sum(A.map(r => r[c])) : null; T._g[c] = sum(A.map(r => r.gp || 0)); }
  T._p = {}; for (const [k, m, a] of [['fgp', 'fgm', 'fga'], ['fg3p', 'fg3m', 'fg3a'], ['ftp', 'ftm', 'fta']]) { const A = R.filter(r => r[m] != null && r[a] != null); T._p[k] = [sum(A.map(r => r[m])), sum(A.map(r => r[a]))]; }
  return T;
}
function hval(r, k) { if (r._p?.[k]) return r._p[k][1] ? r._p[k][0] / r._p[k][1] : null; if (HT.includes(k)) return r.gp && r[k] != null ? r[k] / (r._g?.[k] || r.gp) : null; if (k === 'fgp') return r.fga ? r.fgm / r.fga : null; if (k === 'fg3p') return r.fg3a ? r.fg3m / r.fg3a : null; if (k === 'ftp') return r.fta ? r.ftm / r.fta : null; if (k === 'nrtg' && r.cur && r.nrtg != null) return r.nrtg; if (k === 'nrtg') return r.ortg == null ? null : r.ortg - r.drtg; if (k === 'pra') return r.reb == null ? null : (r.pts + r.reb + r.ast) / r.gp; if (k === 'stocks') return r.stl == null ? null : (r.stl + r.blk) / r.gp; if (k === 'efg') return r.fga ? (r.fgm + .5 * r.fg3m) / r.fga : null; return r[k]; }
const HK = ['pts', 'reb', 'ast', 'stl', 'blk', 'tov', 'fg3m', 'fg3a', 'fgp', 'fg3p', 'ftp', 'ts', 'efg', 'usg', 'astp', 'rebp', 'ortg', 'drtg', 'nrtg', 'bpm', 'rapm', 'orapm', 'drapm', 'war', 'pie', 'pra', 'stocks', 'fga', 'fta', 'ftm', 'fgm', 'oreb', 'dreb', 'pm', 'pf'];
const curHist = p => { const o = { id: p.id, season: D.season, type: 'R', team: p.team, gp: p.gp, w: p.w, min: p.min, age: p.age, cur: 1 }; for (const k of [...HT, 'ts', 'usg', 'astp', 'rebp', 'ortg', 'drtg', 'nrtg', 'pie', 'bpm', 'war', 'rapm', 'orapm', 'drapm']) if (D.S[k]) o[k] = p.s[D.S[k].i]; return o; };
const seasonsOf = id => { const a = (D.hist?.by.get(id) || []).slice(); const p = D.P.get(id); if (p) a.push(curHist(p)); return a; };
function hfmt(k, v) { return D.S[k] ? fmt(k, v) : f1(v); }

/* ---------- big single games of every season since 1996-97, for all-time questions */
const loadBig = () => load('big.json', b => {
  const C = ['fgm', 'fga', 'fg3m', 'fg3a', 'ftm', 'fta', 'oreb', 'dreb', 'ast', 'stl', 'blk', 'tov', 'pf', 'pm']; b.all = b.rows.map(r => {
    const d = String(r[2]), o = { pid: r[0], g: { y: r[1], date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`, type: r[3] ? 'P' : 'R', id: null }, team: r[4], opp: r[5], home: !!r[6], win: !!r[7], min: r[8], rest: 9, st: null }; C.forEach((c, i) => o[c] = r[9 + i]);
    if (r[23]) { // before 1996-97: from Basketball-Reference box scores, where a stat can be missing (null) and stays missing
      const add = (...v) => v.some(x => x == null) ? null : v.reduce((a, b) => a + b, 0); o.old = true; o.pts = r[25]; o.reb = r[24]; o.pra = add(o.pts, o.reb, o.ast); o.pr = add(o.pts, o.reb); o.pa = add(o.pts, o.ast); o.ra = add(o.reb, o.ast); o.stocks = add(o.stl, o.blk); o.fp = null; o.dbl = [o.pts, o.reb, o.ast, o.stl, o.blk].filter(x => x >= 10).length; return o; }
    o.pts = 2 * o.fgm + o.fg3m + o.ftm; o.reb = o.oreb + o.dreb; o.pra = o.pts + o.reb + o.ast; o.pr = o.pts + o.reb; o.pa = o.pts + o.ast; o.ra = o.reb + o.ast; o.stocks = o.stl + o.blk; o.fp = o.pts + 1.2 * o.reb + 1.5 * o.ast + 3 * o.stocks - o.tov; o.dbl = [o.pts, o.reb, o.ast, o.stl, o.blk].filter(x => x >= 10).length; return o; });
  D.big = b; return b;
});
/* ---------- projections (built each day by the data refresh) */
const PJK = ['pts', 'reb', 'ast', 'fg3m', 'stl', 'blk', 'tov'], PJF = { matchup: 'Matchup', pace: 'Pace', shots: 'Shot defense', out: 'Teammates out', mins: 'Minutes' };
const slateDate = () => { const ds = Object.keys(D.proj?.slates || {}).sort(), n = nowDate(); return ds.find(d => d >= n) || ds.at(-1); };
const PROJ_ON = false; // projections are switched off for now; the data is still built
function projOf(pid, date = slateDate()) {
  const r = (D.proj?.slates[date] || []).find(x => x[0] === pid); if (!r) return null; const o = { pid, date, team: r[1], opp: r[2], home: !!r[3], min: r[4], outs: r[5], b2b: !!r[6], s: {} };
  PJK.forEach((k, i) => { const a = r[8].slice(i * 7, i * 7 + 7); o.s[k] = { v: a[0], sd: a[1], f: Object.fromEntries(D.proj.factors.map((n, j) => [n, a[2 + j]])) }; });
  o.s.pra = { v: o.s.pts.v + o.s.reb.v + o.s.ast.v, sd: r[7], f: Object.fromEntries(D.proj.factors.map(n => [n, o.s.pts.f[n] + o.s.reb.f[n] + o.s.ast.f[n]])) }; return o;
}
function overProb(k, mean, sd, line) { // chance of finishing over a line; counts of rare events use a Poisson, the rest a bell curve, then pulled toward 50% as the backtest showed it ran hot
  let p; if (['fg3m', 'stl', 'blk', 'tov'].includes(k)) { let c = 0, t = Math.exp(-mean); for (let i = 0; i <= Math.floor(line); i++) { c += t; t *= mean / (i + 1); } p = 1 - c; }
  else { const z = (mean - line) / Math.max(sd || Math.sqrt(mean) + 1, .8), e = x => { const t = 1 / (1 + .3275911 * Math.abs(x)), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; }; p = .5 * (1 + e(z / Math.SQRT2)); }
  return clamp(.5 + .8 * (p - .5) - .02, .02, .98);
}
const lineKey = (d, pid, k) => `${d}|${pid}|${k}`, getLines = () => store.get('lines', {}), setLine = (d, pid, k, v) => { const L = getLines(); if (v == null || isNaN(v)) delete L[lineKey(d, pid, k)]; else L[lineKey(d, pid, k)] = v; for (const x in L) if (x.slice(0, 10) < dstr(dnum(today()) - 3)) delete L[x]; store.set('lines', L); };
/* ---------- shots */
const loadShots = y => load(`shots-${y}.json`, s => { D.shots[y] = s; return s; });
function decode(v) { const c = v & 3, n = v >> 2; return { x: Math.floor(n / 500) - 250, y: n % 500 - 52, m: c & 1, three: (c & 2) > 0 }; }
const ZN = { rim: 'At the rim', paint: 'Paint', mid: 'Mid-range', c3: 'Corner 3', ab3: 'Above the break 3' };
const zoneOf = s => { const d = Math.hypot(s.x, s.y); return s.three ? (s.y <= 92.5 ? 'c3' : 'ab3') : d <= 40 ? 'rim' : Math.abs(s.x) <= 80 && s.y <= 142 ? 'paint' : 'mid'; };
function leagueZones(y) { const S = D.shots[y]; if (S.lz) return S.lz; const z = {}; for (const p in S.players) for (const g of S.players[p]) for (let i = 1; i < g.length; i++) { const s = decode(g[i]), k = zoneOf(s); (z[k] ??= [0, 0])[1]++; z[k][0] += s.m; } return S.lz = z; }

/* ---------- lookalikes: distance between percentile profiles */
const SIM = ['pts', 'reb', 'ast', 'stl', 'blk', 'fg3a', 'fg3p', 'ts', 'usg', 'astp', 'orebp', 'drebp', 'ftr', 'rimf', 'midf', 'ab3f', 'touch', 'drv', 'uast', 'cont', 'defl', 'postch'];
function similar(p, n = 6) {
  const v = q => SIM.map(k => pctOf(k, val(q, k, 'p36'), 'p36') ?? 50), a = v(p);
  return D.players.filter(q => q !== p && isReg(q)).map(q => { const b = v(q); return { p: q, s: Math.round(100 - Math.sqrt(sum(a.map((x, i) => (x - b[i]) ** 2)) / a.length) * 1.25) }; }).sort((x, y) => y.s - x.s).slice(0, n);
}
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('nba.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('nba.' + k, JSON.stringify(v)); } catch { } } };
const THEMES = ['auto', 'light', 'dark'];
function setTheme(t) { if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; const b = document.getElementById('thm'); if (b) { b.textContent = { auto: 'Auto', light: 'Light', dark: 'Dark' }[t]; b.setAttribute('aria-label', `Color theme: ${t}. Tap to change.`); } }
const gameRows = (L, gi) => (L.byG ??= (() => { const m = new Map(); for (const r of allRows(L)) { let a = m.get(r.gi); if (!a) m.set(r.gi, a = []); a.push(r); } return m; })()).get(gi) || [];

// Award ladders: an open formula from the numbers on this site, not a forecast of how voters will vote.
function awards() {
  if (D._aw && D._awH === !!D.hist) return D._aw; D._awH = !!D.hist;
  const tg = t => D.T[t]?.gp || teamGames(), mpg = p => p.min / p.gp, v = (p, k) => { const x = val(p, k); return x == null || !isFinite(x) ? null : x; };
  const z = (A, f) => { const X = A.map(f), ok = X.filter(x => x != null), m = sum(ok) / (ok.length || 1), sd = Math.sqrt(sum(ok.map(x => (x - m) ** 2)) / (ok.length || 1)) || 1; return new Map(A.map((p, i) => [p.id, X[i] == null ? -1 : (X[i] - m) / sd])); };
  const ladder = (A, parts, n = 10) => { if (A.length < 3) return []; const Z = parts.map(([f]) => z(A, f)), R = A.map(p => ({ p, raw: sum(parts.map(([, w], i) => w * Z[i].get(p.id))) })).sort((a, b) => b.raw - a.raw).slice(0, n), lo = R.at(-1).raw, hi = R[0].raw; R.forEach(r => r.sc = hi > 0 ? Math.max(1, Math.round(r.raw / hi * 100)) : Math.round(100 - (hi - r.raw) / ((hi - lo) || 1) * 50)); return R; };
  const P = D.players.filter(p => p.gp > 0 && p.min > 0), wp = p => { const t = D.T[p.team]; return t ? t.w / Math.max(1, t.w + t.l) : .5; };
  const mvpPool = P.filter(p => p.gp >= tg(p.team) * .7 && mpg(p) >= 28), defPool = P.filter(p => p.gp >= tg(p.team) * .7 && mpg(p) >= 24), rk = P.filter(p => p.exp === 'R' && p.gp >= tg(p.team) * .4 && mpg(p) >= 12);
  const last = p => (D.hist?.by.get(p.id) || []).filter(r => r.season === D.season - 1 && r.type === 'R' && r.team !== 'TOT'), prev = p => { const L = last(p); if (!L.length) return null; const T = {}; histTotals(L, T); return T.gp >= 25 ? T : null; };
  const imp = P.filter(p => p.exp !== 'R' && p.gp >= tg(p.team) * .6 && mpg(p) >= 22 && prev(p)).map(p => { const o = prev(p), d = k => v(p, k) - hval(o, k); return { p, o, dp: d('pts'), dr: d('reb'), da: d('ast'), db: o.bpm == null ? 0 : v(p, 'bpm') - o.bpm, dm: mpg(p) - o.min / o.gp }; });
  imp.forEach(x => x.raw = x.dp + .5 * (x.dr + x.da) + .8 * x.db); imp.sort((a, b) => b.raw - a.raw); const I = imp.slice(0, 10), ih = I[0]?.raw || 1; I.forEach(x => x.sc = Math.max(1, Math.round(x.raw / ih * 100)));
  const clt = P.filter(p => (v(p, 'clta') || 0) >= 10);
  return D._aw = [
    { k: 'mvp', n: 'Most Valuable Player', s: 'MVP', rows: ladder(mvpPool, [[p => v(p, 'bpm'), .35], [p => v(p, 'war') / p.gp, .2], [p => v(p, 'rapm'), .1], [p => v(p, 'pts'), .15], [wp, .2]]), cols: ['pts', 'reb', 'ast', 'ts', 'bpm'], note: 'Box plus-minus 35%, team winning percentage 20%, wins above replacement per game 20%, points 15%, adjusted plus-minus 10%. At least 28 minutes a game and 70% of team games, close to the league’s 65-game rule.' },
    { k: 'roy', n: 'Rookie of the Year', s: 'ROY', rows: ladder(rk, [[p => v(p, 'pts'), .4], [p => v(p, 'reb') + v(p, 'ast'), .2], [p => v(p, 'bpm'), .2], [mpg, .1], [p => v(p, 'ts'), .1]]), cols: ['pts', 'reb', 'ast', 'ts', 'bpm'], note: 'Points 40%, rebounds plus assists 20%, box plus-minus 20%, minutes 10%, true shooting 10%. First-year players with 12 or more minutes a game in 40% of team games.' },
    { k: 'dpoy', n: 'Defensive Player of the Year', s: 'DPOY', rows: ladder(defPool, [[p => v(p, 'dbpm'), .35], [p => v(p, 'drapm'), .3], [p => v(p, 'stocks'), .2], [p => { const t = D.T[p.team]; return t ? -t.def_rtg : null; }, .15]]), cols: ['stl', 'blk', 'dbpm', 'drapm', 'dreb'], note: 'Defensive box plus-minus 35%, defensive adjusted plus-minus 30%, steals plus blocks 20%, team defensive rating 15%. At least 24 minutes a game and 70% of team games.' },
    { k: 'mip', n: 'Most Improved Player', s: 'MIP', rows: I, imp: 1, cols: ['pts', 'reb', 'ast', 'bpm'], note: 'Change from last season: points, plus half the change in rebounds and assists, plus 0.8 times the change in box plus-minus. Needs 25 games last season and 22 minutes a game now. Rookies are left out.' },
    { k: 'clutch', n: 'Clutch Player of the Year', s: 'Clutch', rows: ladder(clt, [[p => v(p, 'cltp'), .6], [p => v(p, 'cltfg'), .25], [wp, .15]]), cols: ['cltp', 'cltfg', 'clta', 'pts'], note: 'Clutch points 60%, clutch field goal percentage 25%, team winning percentage 15%. Clutch means the last five minutes of the fourth quarter or overtime with the score within five. At least 10 clutch shots.' }
  ].filter(a => a.rows.length >= 3);
}

/* Milestones: career totals for everyone, then where each active player stands on the all-time lists and which round number is next. */
const MSTATS = [['pts', 'Points', 1000, 10000], ['reb', 'Rebounds', 1000, 5000], ['ast', 'Assists', 1000, 3000], ['fg3m', 'Threes', 250, 1000], ['stl', 'Steals', 250, 1000], ['blk', 'Blocks', 250, 750], ['gp', 'Games', 100, 900]];
function milestones() {
  if (D.hist.ms) return D.hist.ms;
  const ids = [...new Set([...D.hist.by.keys(), ...D.players.map(p => p.id)])], C = new Map();
  for (const id of ids) { const R = seasonsOf(id).filter(x => x.type === 'R'); if (R.length) C.set(id, histTotals(R, { id })); }
  const out = { by: {}, round: [] };
  for (const [k, n, step, min] of MSTATS) {
    const A = [...C.values()].filter(t => t[k] > 0).sort((a, b) => b[k] - a[k]), L = [];
    A.forEach((t, i) => { const p = D.P.get(t.id); if (!p || !p.gp) return; const rate = k === 'gp' ? 1 : val(p, k) || 0, left = Math.max(0, 82 - (D.T[p.team]?.gp || 0)), ahead = i ? A[i - 1] : null, gap = ahead ? ahead[k] - t[k] + 1 : null, gA = gap && rate > 0 ? gap / rate : null;
      if (i < 100) L.push({ p, rank: i + 1, tot: t[k], ahead, gap, games: gA, soon: gA != null && gA <= left, behind: A[i + 1] });
      if (t[k] >= min * .9) { const nx = Math.ceil((t[k] + 1) / step) * step, need = nx - t[k], g = rate > 0 ? need / rate : null; if (nx >= min && g != null && g <= left) out.round.push({ p, k, n, nx, need, games: g, tot: t[k] }); } });
    out.by[k] = { n, list: L, all: A };
  }
  out.round.sort((a, b) => a.games - b.games);
  return D.hist.ms = out;
}

/* ---------- live layer: scores and box scores for games played since the last data update, read from ESPN's public scoreboard by the visitor's browser.
   It only fills games the site has no score for yet. When the regular update lands, the site's own numbers take over. */
const ESPN_AB = { GS: 'GSW', NY: 'NYK', SA: 'SAS', NO: 'NOP', UTAH: 'UTA', UTH: 'UTA', WSH: 'WAS', PHO: 'PHX', BK: 'BKN', NJ: 'BKN' };
const LIVE = { days: {}, t: {}, box: {}, on: (() => { try { return !/[?&]live=0/.test(location.search) && /(^|\.)statmerchant\.net$|^localhost$|^127\.0\.0\.1$/.test(location.hostname); } catch (e) { return false; } })() };
const liveDates = () => { if (!D.schedule || !D.through) return []; const t = today(), ds = [...new Set(D.schedule.filter(g => g.date > D.through && g.date <= t && (g.hs == null || g.live)).map(g => g.date))].sort(); return ds.slice(-3); };
function applyLive(date, G) { let ch = 0; for (const g of D.schedule) { if (g.date !== date || (g.hs != null && !g.live)) continue; const x = G.find(y => y.h === g.h && y.a === g.a); if (!x || x.state === 'pre') continue; const sig = v => `${v.hs}|${v.as}|${v.detail}|${v.done}|${(v.ld || []).map(l => l ? l.n + l.v : '').join()}`, was = g.live ? sig(g.live) : ''; g.live = x; if (x.done && x.hs !== x.as) { g.hs = x.hs; g.as = x.as; } if (was !== sig(x)) ch = 1; } return ch; }
async function loadLive(date, force) {
  if (!LIVE.on || typeof fetch !== 'function') return 0; const now = Date.now(); if (!force && LIVE.t[date] && now - LIVE.t[date] < 20000) return 0; LIVE.t[date] = now;
  try { const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${date.replace(/-/g, '')}`, { cache: 'no-store' }); if (!r.ok) return 0; const j = await r.json();
    const G = (j.events || []).map(e => { const c = e.competitions?.[0], H = c?.competitors?.find(x => x.homeAway === 'home'), A = c?.competitors?.find(x => x.homeAway === 'away'); if (!H || !A) return null; const ab = x => ESPN_AB[x.team?.abbreviation] || x.team?.abbreviation, st = e.status?.type || {}, num = v => { const n = parseInt(v, 10); return isFinite(n) ? n : 0; }; return { eid: String(e.id), h: ab(H), a: ab(A), hs: num(H.score), as: num(A.score), state: st.state || 'pre', done: !!st.completed && st.state === 'post', detail: String(st.shortDetail || st.description || '').replace(/ - /, ' '), ld: [A, H].map(x => { const l = (x.leaders || []).find(y => y.name === 'points')?.leaders?.[0]; return l?.athlete ? { n: l.athlete.displayName || l.athlete.shortName || '', v: num(l.displayValue) } : null; }), hl: (H.linescores || []).map(l => num(l.value ?? l.displayValue)), al: (A.linescores || []).map(l => num(l.value ?? l.displayValue)) }; }).filter(Boolean);
    LIVE.days[date] = G; return applyLive(date, G); } catch (e) { return 0; } }
async function refreshLive(force) { let ch = 0; for (const d of liveDates()) { if (D.schedule.filter(g => g.date === d).every(g => g.hs != null)) continue; ch |= await loadLive(d, force); } return ch; }
const liveBusy = () => D.schedule?.some(g => g.live && g.live.state === 'in');
async function loadLiveBox(eid, force) {
  const c = LIVE.box[eid]; if (c && !force && Date.now() - c.t < 20000) return c.v;
  try { const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${encodeURIComponent(eid)}`, { cache: 'no-store' }); if (!r.ok) return c?.v || null; const j = await r.json(), num = v => { const n = parseInt(String(v).replace('+', ''), 10); return isFinite(n) ? n : 0; }, pair = v => { const m = String(v || '').match(/^(\d+)-(\d+)$/); return m ? [+m[1], +m[2]] : [0, 0]; };
    const teams = (j.boxscore?.players || []).map(tp => { const ab = ESPN_AB[tp.team?.abbreviation] || tp.team?.abbreviation, S = tp.statistics?.[0] || {}, L = (S.labels || S.names || []).map(x => String(x).toUpperCase()), at = k => L.indexOf(k); const players = (S.athletes || []).map(a => { const s = a.stats || [], g = k => at(k) >= 0 ? s[at(k)] : null, played = s.length > 0 && !a.didNotPlay, [fgm, fga] = pair(g('FG')), [fg3m, fg3a] = pair(g('3PT')), [ftm, fta] = pair(g('FT')); return { name: a.athlete?.displayName || '', st: !!a.starter, played, why: played ? '' : String(a.reason || 'Did not play'), min: num(g('MIN')), pts: num(g('PTS')), reb: num(g('REB')), ast: num(g('AST')), tov: num(g('TO')), stl: num(g('STL')), blk: num(g('BLK')), oreb: num(g('OREB')), dreb: num(g('DREB')), pf: num(g('PF')), pm: g('+/-') == null || g('+/-') === '' ? null : num(g('+/-')), fgm, fga, fg3m, fg3a, ftm, fta }; }); return { ab, players }; });
    const v = { teams }; LIVE.box[eid] = { t: Date.now(), v }; return v; } catch (e) { return c?.v || null; } }
const liveWho = (name, ab) => { const f = fold(name), A = D.players.filter(p => p.f === f || p.f.replace(/ (jr|sr|ii|iii|iv)\.?$/, '') === f.replace(/ (jr|sr|ii|iii|iv)\.?$/, '')); return A.find(p => p.team === ab) || (A.length === 1 ? A[0] : null); };
/* Final box scores from the live layer go into this season's game logs as soon as a game ends, so game logs, last-N splits and hit rates include it before the full update.
   A game is only added when its box score adds up to the final score. Season averages on the rest of the site still wait for the full update. */
async function mergeLiveLogs() {
  if (!LIVE.on || LIVE.merging) return 0; const L = D.logs?.[D.season]; if (!L || !D.schedule) return 0; LIVE.merged ??= new Set(); LIVE.merging = 1; let add = 0;
  try { for (const g of D.schedule) { if (!g.live || !g.live.done || g.date <= D.through || LIVE.merged.has(g.id) || L.games.some(x => x.id === g.id)) continue;
      const B = await loadLiveBox(g.live.eid, true), H = B?.teams.find(t => t.ab === g.h), A = B?.teams.find(t => t.ab === g.a); if (!H || !A) continue;
      const tot = T => T.players.filter(p => p.played).reduce((a, p) => a + p.pts, 0); if (tot(H) !== g.live.hs || tot(A) !== g.live.as || g.live.hs === g.live.as) continue;
      const gi = L.games.length, ot = Math.max(0, Math.max(g.live.hl?.length || 4, g.live.al?.length || 4) - 4); L.games.push({ i: gi, id: g.id, date: g.date, h: g.h, a: g.a, hs: g.live.hs, as: g.live.as, type: g.type === 'P' ? 'P' : 'R', y: D.season, live: 1 });
      for (const [T, side] of [[H, 0], [A, 1]]) { const tr = Object.fromEntries(F.map(k => [k, 0])); tr.gi = gi; tr.side = side;
        for (const p of T.players) { if (!p.played) continue; const o = { gi, side, min: p.min, fgm: p.fgm, fga: p.fga, fg3m: p.fg3m, fg3a: p.fg3a, ftm: p.ftm, fta: p.fta, oreb: p.oreb, dreb: p.dreb, ast: p.ast, stl: p.stl, blk: p.blk, tov: p.tov, pf: p.pf, pm: p.pm ?? 0, st: p.st ? 1 : 0, q1: null, h1: null, q3: null, q4: null };
          for (const k of ['fgm', 'fga', 'fg3m', 'fg3a', 'ftm', 'fta', 'oreb', 'dreb', 'ast', 'stl', 'blk', 'tov', 'pf']) tr[k] += o[k]; const who = liveWho(p.name, T.ab); if (who && (o.min > 0 || o.fga > 0 || o.fta > 0)) (L.players[who.id] ??= []).push(F.map(k => o[k])); }
        tr.min = 240 + 25 * ot; tr.pm = side ? g.live.as - g.live.hs : g.live.hs - g.live.as; tr.st = null; tr.q1 = tr.h1 = tr.q3 = tr.q4 = null; (L.teams[T.ab] ??= []).push(F.map(k => tr[k]));
        const prev = (L.tg[T.ab] ??= []).at(-1); L.rest[gi + T.ab] = prev != null ? dnum(g.date) - dnum(L.games[prev].date) : 9; L.tg[T.ab].push(gi); }
      LIVE.merged.add(g.id); add++; }
    if (add) { for (const k of Object.keys(L)) if (!['season', 'games', 'names', 'teams', 'players', 'rest', 'tg', 'cache'].includes(k)) delete L[k]; L.cache = new Map(); try { if (typeof V4SC !== 'undefined') V4SC.clear(); } catch (e) { } }
  } catch (e) { } finally { LIVE.merging = 0; } return add; }
