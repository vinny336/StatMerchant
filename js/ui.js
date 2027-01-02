/* Shared interface pieces: tables, percentile bars, charts, court, ask bar, pickers. */
const TB = []; // live tables, so headers can sort and buttons can export
const wowyBlock = b => { const A = D.P.get(b.a), B = D.P.get(b.b), last = p => p.name.replace(/ (Jr\.?|Sr\.?|II|III|IV)$/, '').split(' ').at(-1), la = last(A), lb = last(B), who = (p, on, l) => `<span class="wj${on ? '' : ' off'}" title="${esc(p.name)}">${avatar(p)}<b>${esc(l)}</b>${on ? '' : '<i>OFF</i>'}</span>`, dl = (v, base, goodUp) => v == null ? '' : `<small class="${(v - base) * (goodUp ? 1 : -1) >= 0 ? 'gd' : 'bd'}">${sg(v - base)}</small>`, f = v => v == null ? '–' : v.toFixed(1), pc3 = v => v == null ? '–' : (v * 100).toFixed(1) + '%';
  return `<div class="wow" role="table" aria-label="With or without: ${esc(A.name)} and ${esc(B.name)}"><div class="wr wh0" role="row"><span role="columnheader">Lineup</span><span role="columnheader">MIN</span><span role="columnheader">OFF</span><span role="columnheader">DEF</span><span role="columnheader">NET</span></div>${b.rows.map(r => `<div class="wr${r.min < 100 ? ' sm' : ''}" role="row"><span class="wl" role="cell">${who(A, r.a, la)}${who(B, r.b, lb)}</span><span role="cell"><b>${r.min.toLocaleString('en-US')}</b>${r.min < 100 ? '<small>small sample</small>' : '<small>minutes</small>'}</span><span role="cell"><b>${f(r.off)}</b>${dl(r.off, b.to, 1)}<small title="Team three-point percentage in these minutes">${r.p3 == null ? '' : pc3(r.p3) + ' from 3'}</small></span><span role="cell"><b>${f(r.def)}</b>${dl(r.def, b.td, 0)}<small title="Opponent three-point percentage in these minutes">${r.o3 == null ? '' : 'opp ' + pc3(r.o3) + ' from 3'}</small></span><span role="cell" class="wn ${r.net == null ? '' : r.net >= 0 ? 'pos' : 'neg'}"><b>${r.net == null ? '–' : sg(r.net)}</b></span></div>`).join('')}</div>`; };
const warnHTML = a => a && a.warn ? `<p class="wrn" role="note">${esc(a.warn)}</p>` : '';
// The player page's share card arrives with six plain figures. Rebuild it as the full ten-stat card with ranks, percentile bars and the player's best skills.
function cardFigs(a) { try { const p = a && (D.P.get(a.playerId) || (!a.blocks && (a.figs || []).length === 6 && D.players.find(q => q.name === a.title))); if (!p || a.blocks?.length || a.rich) return a; const K = ['pts', 'reb', 'ast', 'stl', 'blk', 'fg3m', 'fgp', 'fg3p', 'ftp', 'ts', 'min', 'pm'].filter(k => D.S[k] ? val(p, k) != null : k === 'min'), LAB = { pts: 'PTS', reb: 'REB', ast: 'AST', stl: 'STL', blk: 'BLK', fg3m: '3PM', fgp: 'FG%', fg3p: '3P%', ftp: 'FT%', ts: 'TS%', min: 'MIN', pm: '+/-' };
  const figs = K.map(k => { if (k === 'min' && !D.S.min) return { l: 'MIN', v: (p.min / p.gp).toFixed(1), n: 'Minutes' }; const r = rank(p, k), q = isReg(p) ? pct(p, k) : null; return { l: LAB[k] || D.S[k].l, v: fmt(k, val(p, k)), n: r && r.r ? `${ord(r.r)} of ${r.of}` : D.S[k].n, q: r && r.r ? q : null, b: k === 'pts' }; });
  const SK = ['pts', 'reb', 'ast', 'stl', 'blk', 'fg3m', 'fg3p', 'ts', 'rapm', 'drapm', 'tnet', 'rimp', 'drvp', 'potast', 'defl', 'cltp', 'q4', 'usg', 'orebp', 'astp', 'ftr'].filter(k => D.S[k] && val(p, k) != null && meets(p, D.S[k])), tags = isReg(p) ? SK.map(k => ({ k, q: pct(p, k) })).filter(z => z.q != null && z.q >= 85).sort((x, y) => y.q - x.q).slice(0, 3).map(z => ({ t: D.S[z.k].n.replace(/ \(.*?\)/g, '').replace('Adjusted plus-minus', 'Impact').replace('Defensive RAPM', 'Defense'), q: z.q })) : [];
  return { ...a, figs, tags, rich: 1, kicker: a.kicker || `${szn(D.season)} season` }; } catch (e) { console.error(e); return a; } }
// one player's on/off as a table: on the floor, off the floor, and the difference. Uses the shared avatar, so it shows whatever the site shows for a player.
const onoffBlock = b => { const P = D.P.get(b.p), nm = P.name.replace(/ (Jr\.?|Sr\.?|II|III|IV)$/, '').split(' ').at(-1), who = on => `<span class="wj${on ? '' : ' off'}" title="${esc(P.name)}">${avatar(P)}<b>${esc(nm)}</b>${on ? '' : '<i>OFF</i>'}</span>`, dl = (v, base, goodUp) => v == null ? '' : `<small class="${(v - base) * (goodUp ? 1 : -1) >= 0 ? 'gd' : 'bd'}">${sg(v - base)}</small>`, f = v => v == null ? '–' : v.toFixed(1), pc3 = v => v == null ? '–' : (v * 100).toFixed(1) + '%', row = (r, on) => `<div class="wr${r.min < 100 ? ' sm' : ''}" role="row"><span class="wl" role="cell">${who(on)}</span><span role="cell"><b>${r.min.toLocaleString('en-US')}</b>${r.min < 100 ? '<small>small sample</small>' : '<small>minutes</small>'}</span><span role="cell"><b>${f(r.off)}</b>${dl(r.off, b.to, 1)}<small title="Team three-point percentage in these minutes">${r.p3 == null ? '' : pc3(r.p3) + ' from 3'}</small></span><span role="cell"><b>${f(r.def)}</b>${dl(r.def, b.td, 0)}<small title="Opponent three-point percentage in these minutes">${r.o3 == null ? '' : 'opp ' + pc3(r.o3) + ' from 3'}</small></span><span role="cell" class="wn ${r.net >= 0 ? 'pos' : 'neg'}"><b>${sg(r.net)}</b></span></div>`, d = (x, goodUp) => `<b class="${x * (goodUp ? 1 : -1) >= 0 ? 'gd' : 'bd'}">${sg(x)}</b>`;
  return `<div class="wow oo1" role="table" aria-label="On/off: ${esc(P.name)}"><div class="wr wh0" role="row"><span role="columnheader">${esc(b.team)} lineup</span><span role="columnheader">MIN</span><span role="columnheader">OFF</span><span role="columnheader">DEF</span><span role="columnheader">NET</span></div>${row(b.on, 1)}${row(b.off, 0)}<div class="wr wd" role="row"><span class="wl" role="cell"><b class="wdl">ON − OFF</b></span><span role="cell"></span><span role="cell">${d(b.on.off - b.off.off, 1)}</span><span role="cell">${d(b.on.def - b.off.def, 0)}</span><span role="cell" class="wn ${b.on.net - b.off.net >= 0 ? 'pos' : 'neg'}"><b>${sg(b.on.net - b.off.net)}</b></span></div></div>`; };
// In ranked answer tables, draw a soft bar behind the bold column so the gaps between rows are visible at a glance.
new MutationObserver(() => { for (const tb of document.querySelectorAll('#ans table:not([data-bars])')) { tb.dataset.bars = 1; const rows = [...tb.querySelectorAll('tbody tr')]; if (rows.length < 4 || rows.length > 60) continue; const first = rows[0].children[0]?.textContent.trim(); if (first !== '1') continue; const n = rows[0].children.length; let col = -1, best = 0; for (let c = 1; c < n; c++) { const k = rows.filter(r => r.children[c]?.classList.contains('b')).length; if (k > best) { best = k; col = c; } } if (col < 0 || best < rows.length * .8) continue;
    const V = rows.map(r => { const t = r.children[col]?.textContent.replace(/[,%$M+]/g, '').replace('−', '-').trim(); const v = parseFloat(t); return isFinite(v) && /^-?[\d.]+$/.test(t) ? v : null; }); if (V.filter(v => v != null).length < rows.length * .8) continue; const lo = Math.min(...V.filter(v => v != null)), hi = Math.max(...V.filter(v => v != null)); if (hi === lo) continue; const base = lo >= 0 ? Math.min(lo * .9, lo - (hi - lo) * .15) : lo, span = hi - Math.max(0, base) || 1;
    rows.forEach((r, i) => { const td = r.children[col], v = V[i]; if (!td || v == null) return; const w = Math.max(4, Math.min(100, lo >= 0 ? (v - Math.max(0, base)) / span * 100 : (v - lo) / (hi - lo) * 100)); td.classList.add('brc'); td.style.setProperty('--bw', w.toFixed(1) + '%'); }); } }).observe(document.documentElement, { childList: true, subtree: true });
const money = n => n >= 1e6 ? '$' + (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + 'M' : '$' + Math.round(n / 1e3) + 'K';
// salary line under the player header, filled in once contracts.json has loaded (it is missing until the refresh has built it)
new MutationObserver(() => { const el = document.querySelector('#pcon:not([data-done])'); if (!el) return; el.dataset.done = 1; loadContracts().then(C => { const c = C?.players?.[el.dataset.p]; if (!c || !el.isConnected) return; el.innerHTML = ` <a href="#ask" data-q="${esc((D.P.get(+el.dataset.p) || {}).name || '')} contract" class="pcn">${money(c[0])} this season${c[1] > 1 ? ', signed through ' + szn(C.season + c[1] - 1) : c[1] === 1 ? ', final year of his deal' : ''}${c[4] ? ' (rookie scale)' : ''}</a>.`; }); }).observe(document.documentElement, { childList: true, subtree: true });
// clutch card on the player overview: this season, career and playoffs, with a meter per shooting percentage
new MutationObserver(() => { const el = document.querySelector('#pclu:not([data-done])'); if (!el) return; el.dataset.done = 1; const id = +el.dataset.p; loadClutch().then(M => { const R = M.get(id) || []; if (!R.length || !el.isConnected) return; const nm = (D.P.get(id) || {}).name || '', sum = Q => Q.reduce((a, r) => a.map((v, i) => v + r[i + 2]), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  rows = [['This season', R.filter(r => r[1] === 'R' && r[0] === D.season), `${nm} clutch stats`], ['Career', R.filter(r => r[1] === 'R'), `${nm} clutch career`], ['Playoffs', R.filter(r => r[1] === 'P'), `${nm} clutch stats in playoffs`]].filter(x => x[1].length), m = (mk, at) => at ? `<span class="cm" data-tip="${mk} of ${at}"><i style="width:${Math.round(mk / at * 100)}%"></i><b>${pc(mk / at)}</b></span>` : '<span class="cm no"><b>–</b></span>';
  if (!rows.length) return; el.innerHTML = `<div class="imp clu"><div class="imh"><h3>Clutch <span>last five minutes, score within five</span></h3><a href="#ask" data-q="${esc(nm)} clutch career">Every season</a></div><div class="cl1 hd"><span></span><span>G</span><span>PTS</span><span>FG%</span><span>3P%</span><span>FT%</span></div>${rows.map(([l, Q, q]) => { const T = sum(Q); return `<a class="cl1" href="#ask" data-q="${esc(q)}"><b>${l}</b><span>${T[0]}</span><strong>${T[1]}</strong>${m(T[2], T[3])}${m(T[4], T[5])}${m(T[6], T[7])}</a>`; }).join('')}<p class="note gwn" hidden></p></div>`; loadGw().then(G => { const W = G.rows.filter(r => r.pid === id), n = el.querySelector('.gwn'); if (!W.length || !n) return; const b = W.filter(r => r.buzzer).length, po = W.filter(r => r.type === 'P').length; n.hidden = false; n.innerHTML = `<a href="#ask" data-q="${esc(nm)} game winners"><b>${W.length}</b> game winner${W.length === 1 ? '' : 's'}</a> since 1996-97${b ? `, ${b} at the buzzer` : ''}${po ? `, ${po} in the playoffs` : ''}.`; }).catch(() => { }); }).catch(() => { }); }).observe(document.documentElement, { childList: true, subtree: true });
const podium = b => { // top three of a ranked player table, drawn as a podium above it
  try { const R = b.rows; if (b.cols[0] !== '#' || R.length < 5 || [0, 1, 2].some(i => R[i][0] !== i + 1 || !R[i][1]?.p)) return ''; const j = R[0].findIndex((c, i) => i > 1 && c && typeof c === 'object' && c.b); if (j < 0) return ''; const lab = typeof b.cols[j] === 'string' ? b.cols[j] : b.cols[j]?.l || '';
    const card = i => { const x = R[i][1].p, t = D.T[x.team] || {}; return `<a class="pd p${i + 1}" href="#p-${x.id}" style="--tc:${t.c1 || 'var(--ink)'}"><span class="rk">${i + 1}</span>${avatar(x)}<b>${esc(x.name)}</b><em>${esc(R[i][j].v)}</em><small>${esc(lab)}</small></a>`; };
    return `<div class="pod">${card(1)}${card(0)}${card(2)}</div>`; } catch { return ''; } };
const teamOf = h => { const m = /^#t-([a-z]{2,3})$/.exec(h || ''); return m && D.T[m[1].toUpperCase()] || null; };
function table(cols, rows, o = {}) {
  const id = TB.push({ cols, rows, o }) - 1; const left = cols.map((c, i) => typeof c === 'string' ? /^(Player|Team|Date|Game|Opponent|Season|Split|Lineup|Reason|Status|Upcoming|Head to head|East|West|Stat|Play type|Zone|Best|Second|Third|Defender|Scorer|Why|)$/.test(c) && !((c === '' || c === 'Season') && i > 0) : c.left);
  const name = cols.findIndex((c, i) => left[i]); TB[id].left = left; TB[id].name = name;
  return `<div class="scroll"><table data-t="${id}">${thead(id)}<tbody>${tbody(id)}</tbody></table></div>${o.more ? `<p class="note tmore" data-tm="${id}">Showing the top ${o.max} of ${rows.length}. Tap any column heading to re-rank all ${rows.length} by that stat. ${o.hint ? esc(o.hint) + ' ' : ''}<button class="btn" type="button" data-more="${id}">Show 25 more</button></p>` : ''}${o.csv ? `<div class="bar2"><button class="btn" data-csv="${id}">Download CSV</button><button class="btn" data-copy="${id}">Copy table</button></div>` : ''}`;
}
const thead = id => { const { cols, left, sort, name } = TB[id]; return `<thead><tr>${cols.map((c, i) => { const l = c.l ?? c; return `<th scope="col" class="${left[i] ? 'l' : ''}${i === name ? ' name' : ''}"${sort?.i === i ? ` aria-sort="${sort.d > 0 ? 'ascending' : 'descending'}"` : ''}${c.tip ? ` data-tip="${esc(c.tip)}"` : ''}>${l === '#' || l === '' ? esc(l) : `<button data-sort="${id},${i}">${esc(l)}</button>`}</th>`; }).join('')}</tr></thead>`; };
const tbody = id => { const { rows, left, name, o } = TB[id]; return rows.slice(0, o.max || 1e9).map((r, ri) => `<tr${r._hl ? ' class="hl"' : r._cut ? ' class="cut"' : ''}>${r.map((c, i) => { const x = o.renum && i === 0 ? { v: ri + 1 } : c && typeof c === 'object' ? c : { v: c }; return `<td class="${TB[id].sort?.i === i ? 'so ' : ''}${left[i] ? 'l ' : ''}${i === name ? 'name ' : ''}${x.b ? 'b ' : ''}${x.wide ? 'wide' : ''}"${x.q != null ? ` style="${tint(x.q)}"` : ''}${x.tip ? ` data-tip="${esc(x.tip)}"` : ''}>${x.html != null ? x.html : x.lg ? `<a class="pn" href="#l-${x.lg}">${legAv(x.lg, x.v)}<span class="fn">${esc(x.v)}</span><span class="sn">${esc(String(x.v).replace(/^(\S)\S*\s+(?=\S)/, '$1. '))}</span></a>` : x.p ? `<a class="pn" href="#p-${x.p.id}${x.tab || ''}">${avatar(x.p)}<span class="fn">${esc(x.v)}</span><span class="sn">${esc(String(x.v).replace(/^(\S)\S*\s+(?=\S)/, '$1. '))}</span></a>` : x.h ? `<a href="${esc(x.h)}"${x.set ? ` data-set="${esc(JSON.stringify(x.set))}"` : ''}${teamOf(x.h) ? ' class="tl"' : ''}>${teamOf(x.h) ? `<span class="tb sm" style="background:${teamOf(x.h).c1};color:${inkOn(teamOf(x.h).c1)};--c2:${teamOf(x.h).c2}">${teamOf(x.h).ab}${teamLogo(teamOf(x.h), 24)}</span>` : ''}${teamOf(x.h) ? `<span>${esc(x.v)}</span>` : esc(x.v)}</a>` : x.wq ? `<a class="wel" href="#ask" data-q="${esc(x.wq)}">${esc(x.v)}</a>` : x.ask ? `<a href="#ask" data-q="${esc(x.ask + ' career')}">${esc(x.v)}</a>` : esc(x.v ?? '–')}${x.bar != null ? `<i class="cb" style="width:${clamp(x.bar, 0, 100)}%"></i>` : ''}</td>`; }).join('')}</tr>`).join(''); };
const cv = c => { const x0 = c && typeof c === 'object' ? c.s ?? c.v : c, S0 = String(x0), mm = S0.match(/^\$([\d.,]+)([MK])?$/), ma = S0.match(/^(\d+)[-–](\d+)$/), x = mm ? parseFloat(mm[1].replace(/,/g, '')) * (mm[2] === 'M' ? 1e6 : mm[2] === 'K' ? 1e3 : 1) : ma ? +ma[1] + ma[2] / 1e4 : x0, n = parseFloat(String(x).replace(/[+,%]/g, '')); return String(x) === '–' || x == null || x === '' ? null : /^[+-]?[\d.,]+%?$/.test(String(x)) ? n : String(x); };
document.addEventListener('click', e => {
  const s = e.target.closest('[data-sort]'); if (s) { const [id, i] = s.dataset.sort.split(',').map(Number), t = TB[id]; if (t.o.onsort) return t.o.onsort(i); const d = t.sort?.i === i ? -t.sort.d : typeof cv(t.rows[0]?.[i]) === 'string' ? 1 : -1; t.sort = { i, d }; t.rows.sort((a, b) => { const x = cv(a[i]), y = cv(b[i]); return x == null ? 1 : y == null ? -1 : (typeof x === 'string' || typeof y === 'string' ? String(x).localeCompare(String(y)) : x - y) * d; }); const el = s.closest('table'); el.innerHTML = thead(id) + `<tbody>${tbody(id)}</tbody>`; $(`[data-sort="${id},${i}"]`, el)?.focus(); return; }
  const mo = e.target.closest('[data-more]'); if (mo) { const id = +mo.dataset.more, t = TB[id]; t.o.max = Math.min(t.rows.length, (t.o.max || 0) + 25); const el = document.querySelector(`table[data-t="${id}"]`); if (el) el.innerHTML = thead(id) + `<tbody>${tbody(id)}</tbody>`; const nt = mo.closest('.tmore'); if (nt && t.o.max >= t.rows.length) nt.remove(); else if (nt) nt.firstChild.textContent = `Showing the top ${t.o.max} of ${t.rows.length}. Tap any column heading to re-rank all ${t.rows.length} by that stat. ${t.o.hint ? t.o.hint + ' ' : ''}`; return; }
  const c = e.target.closest('[data-csv]'), k = e.target.closest('[data-copy]'); if (c || k) exportTable(TB[(c || k).dataset.csv ?? (c || k).dataset.copy], !!c, c || k);
});
let DL = null; const canUse = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
async function exportTable(t, file, btn) {
  const cell = c => { const v = c && typeof c === 'object' ? c.v : c; return v == null || v === '–' ? '' : String(v).replace(/^(\d+)-(\d+)$/, '$1–$2'); /* so Excel does not read 5-12 as a date */ }, say = m => { const o = btn.dataset.o ??= btn.textContent; btn.textContent = m; setTimeout(() => btn.textContent = o, 1800); };
  const H = t.cols.map(c => c.l ?? c); try { if (file && !DL && !window.claude?.use) { const q = v => /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v, u = URL.createObjectURL(new Blob(['\ufeff' + [H, ...t.rows.map(r => r.map(cell))].map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' })), l = document.createElement('a'); l.href = u; l.download = (t.o.csv === true ? 'nba-stats' : t.o.csv) + '.csv'; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); say('Saved'); } else if (file && DL) { const q = v => /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; await DL.save({ filename: (t.o.csv === true ? 'nba-stats' : t.o.csv) + '.csv', data: '\ufeff' + [H, ...t.rows.map(r => r.map(cell))].map(r => r.map(q).join(',')).join('\n') }); say('Saved'); } else { await navigator.clipboard.writeText([H, ...t.rows.map(r => r.map(cell))].map(r => r.join('\t')).join('\n')); say('Copied'); } } catch { say('Not saved'); }
}
/* tooltips */
{ const tip = $('#tip'); const show = e => { const t = e.target.closest?.('[data-tip]'); if (!t) { tip.hidden = true; return; } tip.textContent = t.dataset.tip; tip.hidden = false; const r = tip.getBoundingClientRect(), b = t.getBoundingClientRect(), x = e.clientX ?? b.x + b.width / 2, y = e.clientY ?? b.y; tip.style.left = clamp(x - r.width / 2, 8, innerWidth - r.width - 8) + 'px'; tip.style.top = (y - r.height - 14 < 8 ? y + 18 : y - r.height - 14) + 'px'; }; document.addEventListener('pointermove', show); document.addEventListener('pointerdown', show); document.addEventListener('focusin', e => { const t = e.target.closest?.('[data-tip]'); if (t && e.target.matches(':focus-visible')) show({ target: t }); else tip.hidden = true; }); document.addEventListener('scroll', () => tip.hidden = true, true); }

// Keep the fallback visible until the browser has a usable image.
const systemDark = matchMedia('(prefers-color-scheme: dark)');
const logoVariant = () => (document.documentElement.dataset.theme || (systemDark.matches ? 'dark' : 'light')) === 'dark' ? 'D' : 'L';
// The NBA team directory supplies distinct light artwork for these six marks.
const lightMarks = new Set(['BOS', 'HOU', 'LAC', 'PHI', 'SAS', 'UTA']);
const localMark = (ab, variant) => `/assets/team-logos/${variant === 'L' && lightMarks.has(ab) ? 'light/' : ''}${ab}.svg?v=primary-202627`;
const remoteMark = (id, variant) => `https://cdn.nba.com/logos/nba/${id}/primary/${variant}/logo.svg?v=2026-27`;
function refreshTeamLogos() {
  const mode = logoVariant();
  for (const img of document.querySelectorAll('.team-logo:not([data-fixed])')) {
    const { ab, teamId } = img.dataset;
    if (!lightMarks.has(ab)) continue;
    img.dataset.backup = remoteMark(teamId, mode);
    img.src = localMark(ab, mode);
  }
}
systemDark.addEventListener('change', refreshTeamLogos);
// Try the remote artwork once before falling back to the jersey or team code.
function retryArtwork(img) {
  const backup = img.dataset.backup;
  if (!backup) return img.remove();
  delete img.dataset.backup;
  img.src = backup;
}
function teamLogo(t, size, surface) {
  if (!t?.id) return '';
  const mode = surface ? (inkOn(surface) === '#fff' ? 'D' : 'L') : logoVariant();
  return `<img class="team-logo" data-ab="${esc(t.ab)}" data-team-id="${t.id}"${surface ? ' data-fixed' : ''} loading="lazy" width="${size}" height="${size}" alt="" src="${localMark(esc(t.ab), mode)}" onload="this.classList.add('ready')" data-backup="${remoteMark(t.id, mode)}" onerror="retryArtwork(this)">`;
}
const teamBadge = (t, ab = t.ab) => `<span class="tb" style="background:${t?.c1 || '#888'};color:${inkOn(t?.c1 || '#888')}">${esc(ab)}${teamLogo(t, 24)}</span>`;

const JERSEY = 'M19 3c2 7 20 7 22 0l11 4c-2 8-2 15 3 20v33H4V27c5-5 5-12 3-20z';
// Site-generated history IDs can change. Key verified NBA matches by name.
const classicPhotos = new Map(Object.entries({
  "Tiny Archibald": 76054,
  "Kareem Abdul-Jabbar": 76003,
  "Paul Arizin": 76056,
  "Rick Barry": 600013,
  "Elgin Baylor": 76127,
  "Dave Bing": 76166,
  "Larry Bird": 1449,
  "Wilt Chamberlain": 76375,
  "Bob Cousy": 600003,
  "Dave Cowens": 76462,
  "Billy Cunningham": 76487,
  "Adrian Dantley": 76504,
  "Dave DeBusschere": 76545,
  "Julius Erving": 76681,
  "Walt Frazier": 76750,
  "George Gervin": 76804,
  "Artis Gilmore": 600014,
  "Hal Greer": 76882,
  "John Havlicek": 76970,
  "Connie Hawkins": 76972,
  "Elvin Hayes": 76979,
  "Magic Johnson": 77142,
  "Sam Jones": 77196,
  "Bernard King": 77264,
  "Jerry Lucas": 77418,
  "Ed Macauley": 77429,
  "Moses Malone": 77449,
  "Pete Maravich": 77459,
  "Bob McAdoo": 77498,
  "Kevin McHale": 1450,
  "George Mikan": 600012,
  "Earl Monroe": 600006,
  "Bob Pettit": 77847,
  "Willis Reed": 77929,
  "Oscar Robertson": 600015,
  "Bill Russell": 78049,
  "Dolph Schayes": 78076,
  "Bill Sharman": 78126,
  "Isiah Thomas": 78318,
  "Nate Thurmond": 600001,
  "Wes Unseld": 78392,
  "Bill Walton": 78450,
  "Jerry West": 78497,
  "James Worthy": 1460
}));
// The NBA serves a silhouette with HTTP 200 for many retired players.
// Only request historical portraits found in the CDN coverage check.
const historicalPhotos = new Set([
  15, 17, 23, 45, 53, 56, 57, 70, 87, 89, 93, 98, 105, 107, 120,
  124, 133, 134, 136, 147, 164, 165, 183, 185, 193, 204, 208, 209, 210, 219,
  224, 247, 248, 252, 255, 258, 275, 281, 297, 302, 304, 305, 324, 330, 353,
  358, 371, 383, 389, 393, 397, 406, 422, 428, 431, 445, 448, 468, 672, 682,
  686, 688, 689, 693, 695, 696, 697, 699, 702, 708, 722, 731, 739, 754, 757,
  762, 764, 765, 782, 787, 891, 893, 901, 904, 905, 915, 922, 934, 937, 947,
  948, 949, 950, 951, 952, 953, 954, 955, 956, 959, 977, 978, 980, 1005, 1112,
  1122, 1477, 1495, 1496, 1497, 1498, 1501, 1502, 1503, 1504, 1507, 1510, 1515, 1531, 1539,
  1548, 1563, 1607, 1630, 1710, 1711, 1713, 1715, 1717, 1718, 1719, 1721, 1722, 1725, 1727,
  1731, 1737, 1739, 1742, 1747, 1749, 1802, 1863, 1882, 1883, 1884, 1887, 1889, 1891, 1897,
  1899, 1903, 1921, 1938, 2030, 2032, 2034, 2037, 2045, 2199, 2200, 2201, 2207, 2210, 2211,
  2216, 2223, 2224, 2225, 2240, 2250, 2257, 2365, 2397, 2399, 2400, 2401, 2403, 2405, 2406,
  2410, 2411, 2412, 2419, 2420, 2422, 2427, 2440, 2446, 2449, 2470, 2546, 2547, 2548, 2549,
  2550, 2551, 2555, 2561, 2563, 2564, 2570, 2571, 2572, 2574, 2581, 2585, 2588, 2590, 2592,
  2594, 2605, 2617, 2694, 2730, 2731, 2732, 2733, 2734, 2735, 2736, 2738, 2743, 2744, 2746,
  2747, 2748, 2749, 2754, 2755, 2756, 2757, 2760, 2763, 2772, 2804, 2853, 2863, 101106, 101107,
  101108, 101109, 101110, 101111, 101112, 101114, 101122, 101123, 101127, 101129, 101133, 101135, 101138, 101139, 101141,
  101145, 101150, 101161, 101162, 101179, 101181, 101187, 101198, 101223, 101235, 101236, 101249, 200081, 200745, 200746,
  200751, 200752, 200755, 200756, 200757, 200760, 200762, 200765, 200768, 200770, 200771, 200779, 200782, 200793, 200794,
  200797, 200811, 200821, 200826, 201145, 201146, 201147, 201148, 201149, 201150, 201152, 201155, 201156, 201158, 201160,
  201162, 201163, 201164, 201166, 201167, 201168, 201171, 201177, 201188, 201196, 201202, 201228, 201229, 201281, 201563,
  201564, 201565, 201566, 201567, 201568, 201569, 201571, 201573, 201574, 201575, 201577, 201578, 201579, 201580, 201581,
  201582, 201583, 201584, 201585, 201586, 201587, 201588, 201589, 201593, 201596, 201600, 201601, 201603, 201604, 201609,
  201619, 201627, 201628, 201858, 201880, 201933, 201936, 201937, 201941, 201943, 201945, 201946, 201948, 201949, 201951,
  201952, 201954, 201956, 201959, 201960, 201961, 201962, 201965, 201967, 201969, 201971, 201973, 201975, 201976, 201977,
  201978, 201980, 201988, 202066, 202068, 202083, 202087, 202130, 202322, 202323, 202324, 202325, 202326, 202327, 202328,
  202329, 202330, 202332, 202334, 202335, 202336, 202337, 202338, 202339, 202340, 202341, 202343, 202344, 202347, 202348,
  202349, 202353, 202355, 202357, 202360, 202362, 202379, 202388, 202389, 202390, 202391, 202397, 202399, 202407, 202419,
  202498, 202620, 202682, 202683, 202684, 202685, 202687, 202688, 202689, 202690, 202692, 202693, 202694, 202697, 202700,
  202702, 202703, 202704, 202705, 202708, 202709, 202710, 202711, 202712, 202713, 202714, 202718, 202719, 202720, 202721,
  202722, 202725, 202726, 202728, 202730, 202732, 202734, 202738, 202779, 202810, 202874, 202918, 202933, 202951, 202954,
  203077, 203078, 203079, 203080, 203082, 203085, 203086, 203087, 203088, 203089, 203090, 203092, 203093, 203094, 203095,
  203096, 203098, 203099, 203100, 203101, 203103, 203105, 203107, 203109, 203111, 203112, 203113, 203115, 203118, 203120,
  203121, 203122, 203123, 203124, 203128, 203130, 203133, 203135, 203138, 203141, 203142, 203143, 203145, 203146, 203148,
  203156, 203186, 203187, 203199, 203200, 203210, 203263, 203268, 203315, 203382, 203457, 203458, 203459, 203460, 203461,
  203462, 203463, 203464, 203467, 203469, 203473, 203474, 203475, 203476, 203477, 203481, 203482, 203485, 203487, 203488,
  203489, 203490, 203492, 203493, 203496, 203498, 203499, 203502, 203503, 203504, 203505, 203506, 203508, 203510, 203511,
  203512, 203515, 203516, 203518, 203519, 203521, 203524, 203526, 203527, 203530, 203546, 203552, 203564, 203569, 203580,
  203584, 203585, 203590, 203613, 203648, 203658, 203687, 203705, 203710, 203798, 203810, 203893, 203894, 203895, 203898,
  203900, 203901, 203902, 203906, 203909, 203910, 203912, 203913, 203914, 203915, 203917, 203918, 203919, 203920, 203921,
  203922, 203923, 203925, 203926, 203928, 203930, 203933, 203934, 203939, 203940, 203943, 203946, 203948, 203949, 203950,
  203951, 203953, 203956, 203957, 203960, 203961, 203962, 203963, 203966, 203967, 203995, 203996, 203998, 204001, 204002,
  204014, 204020, 204022, 204025, 204028, 204037, 204038, 204060, 204066, 204067, 204098, 204179, 204222, 1626143, 1626144,
  1626146, 1626147, 1626148, 1626149, 1626150, 1626151, 1626153, 1626154, 1626155, 1626156, 1626158, 1626159, 1626161, 1626163, 1626166,
  1626169, 1626170, 1626173, 1626174, 1626175, 1626176, 1626177, 1626178, 1626179, 1626183, 1626184, 1626185, 1626187, 1626188, 1626191,
  1626192, 1626195, 1626196, 1626199, 1626202, 1626203, 1626205, 1626208, 1626210, 1626214, 1626224, 1626242, 1626245, 1626246, 1626251,
  1626253, 1626254, 1626257, 1626259, 1626262, 1626266, 1626273, 1626296, 1626643, 1626780, 1627098, 1627215, 1627362, 1627395, 1627732,
  1627733, 1627735, 1627736, 1627737, 1627738, 1627740, 1627743, 1627744, 1627745, 1627746, 1627748, 1627753, 1627754, 1627755, 1627756,
  1627757, 1627758, 1627760, 1627761, 1627762, 1627763, 1627767, 1627770, 1627771, 1627772, 1627773, 1627774, 1627775, 1627778, 1627779,
  1627781, 1627782, 1627784, 1627785, 1627786, 1627787, 1627788, 1627789, 1627790, 1627791, 1627812, 1627814, 1627815, 1627816, 1627817,
  1627819, 1627820, 1627821, 1627822, 1627823, 1627824, 1627834, 1627835, 1627846, 1627848, 1627849, 1627850, 1627851, 1627852, 1627853,
  1627854, 1627855, 1627856, 1627858, 1627861, 1627863, 1627868, 1627875, 1627879, 1627883, 1627885, 1627982, 1627988, 1628021, 1628035,
  1628070, 1628365, 1628366, 1628367, 1628371, 1628372, 1628373, 1628382, 1628383, 1628385, 1628387, 1628388, 1628390, 1628391, 1628393,
  1628394, 1628395, 1628397, 1628399, 1628400, 1628402, 1628403, 1628405, 1628407, 1628408, 1628409, 1628410, 1628411, 1628412, 1628413,
  1628414, 1628416, 1628417, 1628419, 1628420, 1628421, 1628422, 1628424, 1628425, 1628426, 1628427, 1628429, 1628430, 1628432, 1628439,
  1628443, 1628444, 1628449, 1628450, 1628451, 1628455, 1628462, 1628463, 1628464, 1628467, 1628469, 1628470, 1628475, 1628476, 1628492,
  1628493, 1628495, 1628499, 1628500, 1628502, 1628503, 1628504, 1628505, 1628506, 1628510, 1628513, 1628515, 1628518, 1628537, 1628539,
  1628571, 1628578, 1628769, 1628778, 1628959, 1628961, 1628962, 1628966, 1628968, 1628971, 1628972, 1628977, 1628979, 1628980, 1628981,
  1628982, 1628984, 1628985, 1628987, 1628988, 1628990, 1628993, 1628994, 1628995, 1628998, 1628999, 1629002, 1629003, 1629005, 1629007,
  1629010, 1629015, 1629016, 1629017, 1629019, 1629022, 1629033, 1629034, 1629035, 1629044, 1629045, 1629052, 1629053, 1629055, 1629056,
  1629058, 1629059, 1629061, 1629065, 1629066, 1629067, 1629076, 1629083, 1629093, 1629094, 1629098, 1629102, 1629103, 1629109, 1629116,
  1629117, 1629118, 1629121, 1629122, 1629123, 1629126, 1629133, 1629134, 1629139, 1629140, 1629147, 1629150, 1629151, 1629152, 1629164,
  1629168, 1629185, 1629203, 1629232, 1629234, 1629244, 1629308, 1629312, 1629346, 1629597, 1629598, 1629599, 1629602, 1629603, 1629604,
  1629606, 1629607, 1629608, 1629610, 1629617, 1629619, 1629620, 1629621, 1629623, 1629625, 1629626, 1629629, 1629633, 1629634, 1629635,
  1629641, 1629642, 1629643, 1629644, 1629647, 1629648, 1629649, 1629650, 1629653, 1629657, 1629658, 1629659, 1629662, 1629663, 1629665,
  1629667, 1629668, 1629669, 1629670, 1629671, 1629672, 1629676, 1629677, 1629678, 1629681, 1629682, 1629683, 1629685, 1629686, 1629690,
  1629712, 1629713, 1629714, 1629716, 1629717, 1629718, 1629719, 1629723, 1629724, 1629725, 1629726, 1629729, 1629730, 1629734, 1629735,
  1629738, 1629739, 1629740, 1629741, 1629742, 1629743, 1629744, 1629745, 1629751, 1629752, 1629755, 1629760, 1629783, 1629788, 1629833,
  1629875, 1629962, 1630165, 1630175, 1630176, 1630177, 1630179, 1630181, 1630184, 1630185, 1630186, 1630187, 1630189, 1630190, 1630195,
  1630196, 1630197, 1630199, 1630201, 1630203, 1630204, 1630205, 1630206, 1630207, 1630209, 1630210, 1630211, 1630214, 1630215, 1630216,
  1630218, 1630219, 1630221, 1630222, 1630223, 1630225, 1630227, 1630231, 1630233, 1630234, 1630235, 1630237, 1630238, 1630240, 1630243,
  1630250, 1630253, 1630257, 1630259, 1630266, 1630267, 1630268, 1630270, 1630271, 1630273, 1630278, 1630283, 1630284, 1630285, 1630288,
  1630296, 1630306, 1630322, 1630346, 1630466, 1630492, 1630525, 1630526, 1630527, 1630528, 1630531, 1630534, 1630535, 1630536, 1630537,
  1630539, 1630541, 1630547, 1630548, 1630550, 1630553, 1630554, 1630555, 1630556, 1630561, 1630563, 1630564, 1630565, 1630574, 1630575,
  1630580, 1630582, 1630585, 1630586, 1630587, 1630589, 1630593, 1630600, 1630602, 1630604, 1630605, 1630606, 1630608, 1630610, 1630612,
  1630613, 1630618, 1630620, 1630621, 1630622, 1630623, 1630624, 1630625, 1630637, 1630639, 1630640, 1630641, 1630644, 1630647, 1630648,
  1630649, 1630678, 1630679, 1630686, 1630688, 1630691, 1630693, 1630698, 1630699, 1630701, 1630758, 1630792, 1630811, 1630828, 1630846,
  1630929, 1631093, 1631098, 1631100, 1631101, 1631102, 1631103, 1631109, 1631110, 1631111, 1631112, 1631113, 1631115, 1631116, 1631120,
  1631132, 1631160, 1631167, 1631173, 1631174, 1631197, 1631205, 1631209, 1631210, 1631211, 1631213, 1631214, 1631216, 1631219, 1631220,
  1631223, 1631232, 1631241, 1631243, 1631246, 1631247, 1631254, 1631257, 1631262, 1631298, 1631301, 1631303, 1631306, 1631309, 1631311,
  1631320, 1631338, 1631351, 1631367, 1631376, 1631386, 1631451, 1631466, 1631495, 1641645, 1641720, 1641721, 1641725, 1641726, 1641727,
  1641732, 1641733, 1641734, 1641735, 1641741, 1641745, 1641748, 1641749, 1641752, 1641753, 1641754, 1641755, 1641757, 1641766, 1641772,
  1641774, 1641779, 1641787, 1641788, 1641789, 1641793, 1641794, 1641798, 1641801, 1641803, 1641806, 1641810, 1641813, 1641815, 1641816,
  1641817, 1641847, 1641857, 1641877, 1641878, 1641879, 1641890, 1641926, 1641931, 1641936, 1641970, 1641998, 1642013, 1642024, 1642050,
  1642265, 1642279, 1642280, 1642282, 1642354, 1642362, 1642364, 1642368, 1642385, 1642396, 1642399, 1642402, 1642422, 1642439, 1642443,
  1642468, 1642490, 1642505, 1642530, 1642869, 1642884, 1642886, 1642917, 1642933, 1642935, 1642938, 1642939, 1642950, 1642951, 1642955,
  1642967, 1643007, 1643016, 1643047, 1643060, 1643141, 1643158
]);
const avatar = (p, big) => {
  const t = D.T[p.team] || {}, a = (big ? t.c2 : t.c1) || '#777', b = (big ? t.c1 : t.c2) || '#bbb', ink = inkOn(a), w = p.name.replace(/ (Jr\.?|Sr\.?|II|III|IV)$/, '').split(' '), txt = p.num || (w[0][0] + (w.length > 1 ? w.at(-1)[0] : '')).toUpperCase(), fs = String(txt).length > 2 ? 17 : String(txt).length > 1 ? 24 : 28;
  const jersey = `<svg width="100%" height="100%" viewBox="0 0 60 62" aria-hidden="true"><path d="${JERSEY}" fill="${a}" stroke="${big ? inkOn(t.c1 || '#444') : '#00000040'}" stroke-width="${big ? 2.2 : 1.6}" stroke-linejoin="round"/><path d="M19 3c2 7 20 7 22 0M7 7c2 8 2 15-3 20M53 7c-2 8-2 15 3 20" fill="none" stroke="${b}" stroke-width="3.4" stroke-linecap="round"/><path d="M4 53h52" stroke="${b}" stroke-width="3"/><text x="30" y="${fs > 24 ? 44 : 42}" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="${fs}" fill="${ink}">${esc(txt)}</text></svg>`;
  const size = big ? 92 : 32;
  const id = +p.id;
  // The NBA image for Akins is a placeholder. ESPN has his Knicks portrait.
  const remote = id === 1643022 ? 'https://a.espncdn.com/i/headshots/nba/players/full/4683730.png'
    : id > 0 && id < 9000000 ? `https://cdn.nba.com/headshots/nba/latest/260x190/${id}.png` : '';
  const photo = remote ? `<img loading="lazy" decoding="async" width="${size}" height="${size}" alt="" style="--club:${t.c1 || '#777'}" src=".card-cache/2026-27/${id}.png" onload="this.classList.add('ready')" data-backup="${remote}" onerror="retryArtwork(this)">` : '';
  return `<span class="jr${big ? ' big' : ''}" aria-hidden="true">${jersey}${photo}</span>`;
};
const FRAN = { BAL: 'WAS', BLB: 'WAS', BUF: 'LAC', CAP: 'WAS', CHH: 'CHA', CHP: 'WAS', CHZ: 'WAS', CIN: 'SAC', FTW: 'DET', KCK: 'SAC', KCO: 'SAC', MLH: 'ATL', MNL: 'LAL', NJN: 'BKN', NYN: 'BKN', NOH: 'NOP', NOK: 'NOP', NOJ: 'UTA', PHO: 'PHX', PHW: 'GSW', ROC: 'SAC', SDC: 'LAC', SDR: 'HOU', SEA: 'OKC', SFW: 'GSW', STL: 'ATL', SYR: 'PHI', TRI: 'ATL', VAN: 'MEM', WSB: 'WAS', GOS: 'GSW', UTH: 'UTA', SAN: 'SAS', NOR: 'NOP', NYK: 'NYK', NJ: 'BKN', NY: 'NYK', GS: 'GSW', SA: 'SAS', NO: 'NOP', UTAH: 'UTA', WSH: 'WAS', BRK: 'BKN', CHO: 'CHA', PHL: 'PHI' };
const legTeam = id => { const m = legTeam.c ||= new Map(); id = +id; if (m.has(id)) return m.get(id); const T = {}; for (const r of D.hist?.by?.get(id) || []) { const a = D.T[r.team] ? r.team : FRAN[r.team]; if (a && D.T[a]) T[a] = (T[a] || 0) + (r.gp || 1); } const t = Object.entries(T).sort((a, b) => b[1] - a[1])[0]?.[0] || ''; if (D.hist) m.set(id, t); return t; }; // the franchise a retired player spent the most games with
const legAv = (id, nm, big, team) => {
  if (D.P.has(+id)) return avatar(D.P.get(+id), big);
  const photoId = +id >= 9000000 ? classicPhotos.get(nm) : historicalPhotos.has(+id) ? +id : null;
  return avatar({ id: photoId, name: nm, team: team || legTeam(id) }, big);
};
const SKILL = [['Scoring', ['pts']], ['Shooting', ['ts', 'fg3p']], ['Playmaking', ['astp', 'potast']], ['Rebounding', ['rebp']], ['Defense', ['stl', 'blk', 'drapm', 'defl']], ['Impact', ['bpm', 'rapm']]];
const skillOf = p => SKILL.map(([n, ks]) => { const q = ks.map(k => pct(p, k)).filter(x => x != null); return q.length ? sum(q) / q.length : null; });
function radar(ps, size = 250, LAB = SKILL.map(x => x[0]), of = skillOf) { // six axes as percentiles; one shape per player or team
  const SKILL = LAB.map(n => [n]), skillOf = of;
  const c = size / 2, R = size / 2 - 46, pt = (i, v) => { const a = -Math.PI / 2 + i * Math.PI / 3; return [c + Math.cos(a) * R * v, c + Math.sin(a) * R * v * .94]; }, ring = v => SKILL.map((_, i) => pt(i, v).map(x => x.toFixed(1)).join(',')).join(' ');
  return `<svg class="radar" viewBox="-70 -6 ${size + 140} ${size + 12}" role="img" aria-label="Skill shape: ${ps.map(p => esc(p.name) + ' ' + SKILL.map(([n], i) => n + ' ' + Math.round(skillOf(p)[i] ?? 0)).join(', ')).join('; ')}">${[.25, .5, .75, 1].map(v => `<polygon points="${ring(v)}" fill="none" stroke="var(--line)" stroke-width="${v === .5 ? 1.6 : 1}"/>`).join('')}${SKILL.map((_, i) => `<line x1="${c}" y1="${c}" x2="${pt(i, 1)[0].toFixed(1)}" y2="${pt(i, 1)[1].toFixed(1)}" stroke="var(--line)"/>`).join('')}
  ${ps.map((p, n) => { const v = skillOf(p).map(x => (x ?? 0) / 100); return `<polygon points="${v.map((x, i) => pt(i, Math.max(.04, x)).map(y => y.toFixed(1)).join(',')).join(' ')}" fill="var(--c${n})" fill-opacity="${ps.length > 1 ? .16 : .28}" stroke="var(--c${n})" stroke-width="2.5" stroke-linejoin="round"/>${ps.length === 1 ? v.map((x, i) => { const [a, b] = pt(i, Math.max(.04, x)); return `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="4" fill="var(--c${n})" stroke="var(--bg)" stroke-width="2"/>`; }).join('') : ''}`; }).join('')}
  ${SKILL.map(([n], i) => { const [a, b] = pt(i, 1.2), q = ps.length === 1 ? skillOf(ps[0])[i] : null; return `<text x="${a.toFixed(1)}" y="${(b + (i === 0 ? -2 : i === 3 ? 10 : 4)).toFixed(1)}" text-anchor="${Math.abs(a - c) < 8 ? 'middle' : a > c ? 'start' : 'end'}" font-size="13" font-weight="600" fill="var(--ink)">${n}${q != null ? ` <tspan fill="var(--mute)" font-weight="500">${Math.round(q)}</tspan>` : ''}</text>`; }).join('')}</svg>`;
}
const figs = F => `<div class="figs">${F.map(f => `<${f.h ? `a href="${f.h}" data-set="${esc(JSON.stringify(f.set || null))}"${f.tip ? ` data-tip="${esc(f.tip)}"` : ''}` : 'div'} class="fig"><span>${esc(f.l)}</span><b>${esc(f.v)}</b><small>${esc(f.n || '')}</small>${f.q != null ? `<i style="background:${pcol(f.q)}" data-tip="${ord(Math.round(f.q))} percentile"></i>` : ''}</${f.h ? 'a' : 'div'}>`).join('')}</div>`;
function prow(p, k, m = 'g', pos = '') {
  const s = D.S[k], v = val(p, k, m), q = pct(p, k, m, pos), r = rank(p, k, m, pos), tip = `${s.n}${s.desc ? '\n' + s.desc : ''}${r ? `\n${ord(r.r)} of ${r.of} ${pos ? POSN[pos].toLowerCase() : 'regulars'}` : ''}${s.q && !meets(p, s) ? `\nNeeds ${s.q[1]}+ ${D.S[s.q[0]].n.toLowerCase()} to rank` : ''}`;
  return `<a class="pr${q == null ? ' off' : ''}" href="#players" data-set="${esc(JSON.stringify({ k, m, pos, hl: p.id }))}" data-tip="${esc(tip + '\nTap for the leaderboard')}"><span>${esc(s.n)}</span><span class="tr">${q != null ? `<i style="width:${q}%;background:${pcol(q)}"></i><b style="left:${clamp(q, 4, 96)}%;background:${pcol(q)}">${q}</b>` : ''}</span><span>${fmt(k, v, m)}</span></a>`;
}
/* bars by game, with a line */
function gbars(rows, k, line, hit) {
  if (!rows.length) return ''; const mx = Math.max(line || 0, ...rows.map(r => r[k]), 1) * 1.08, lab = rows.length <= 26; hit ??= r => line == null || r[k] >= line;
  return `<div class="gb" role="img" aria-label="${esc(gname(k))} by game">${rows.map(r => `<i class="${hit(r) ? '' : 'no'}" style="height:${Math.max(r[k], 0) / mx * 100}%" data-tip="${esc(`${r[k]} ${gname(k).toLowerCase()}\n${r.win ? 'W' : 'L'} ${r.ts}-${r.os} ${r.home ? 'vs' : 'at'} ${r.opp}, ${sd(r.g.date)}\n${Math.round(r.min)} min`)}">${lab ? `<em class="${rows.length > 14 ? 'sm-hide' : ''}">${k === 'min' ? Math.round(r[k]) : r[k]}</em>` : ''}</i>`).join('')}${line != null ? `<hr style="bottom:${line / mx * 100}%"><span style="bottom:${line / mx * 100}%;translate:0 0">${f1(line)}</span>` : ''}</div>${lab ? `<div class="gl">${rows.map(r => `<span class="${rows.length > 10 ? 'sm-hide' : ''}">${r.opp}</span>`).join('')}</div>` : ''}`;
}
function edge(P, ks, m = 'g') { // who leads in how many of the stats on show
  const n = P.map(() => 0); let tot = 0; for (const k of ks) { const s = D.S[k]; if (!s?.good) continue; const v = P.map(p => val(p, k, m)); if (v.some(x => x == null)) continue; const b = s.good < 0 ? Math.min(...v) : Math.max(...v), w = v.map((x, i) => x === b ? i : -1).filter(i => i >= 0); if (w.length === 1) { n[w[0]]++; tot++; } }
  if (!tot) return ''; const top = Math.max(...n), lead = P.filter((p, i) => n[i] === top);
  return `<div class="edge"><p class="hl" style="margin:0 0 8px">${lead.length === 1 ? `${esc(lead[0].name)} leads in ${top} of the ${tot} stats that have a clear leader` : `${lead.map(p => esc(p.name)).join(' and ')} are level, leading ${top} stats each of ${tot}`}</p><div class="eb" role="img" aria-label="${P.map((p, i) => `${esc(p.name)} leads ${n[i]}`).join(', ')}">${P.map((p, i) => n[i] ? `<span style="flex:${n[i]} 1 0;background:var(--c${i})" data-tip="${esc(`${p.name} leads ${n[i]} of ${tot}`)}"><b>${n[i]}</b></span>` : '').join('')}</div><div class="lg" style="margin-top:6px">${P.map((p, i) => `<span><i style="background:var(--c${i})"></i>${esc(p.name.split(' ').slice(1).join(' ') || p.name)} <b>${n[i]}</b></span>`).join('')}</div></div>`;
}
function multiLine(S, f = v => f1(v), xl = ['First game', 'Latest']) { // one line per player, direct label at the end of each
  S = S.filter(s => s.v.length > 1); if (!S.length) return '<p class="mute">Not enough games yet.</p>';
  const W = Math.min((view.clientWidth || 1000) - 40, 1160), H = 260, L = 40, Rr = W < 600 ? 104 : 190, all = S.flatMap(s => s.v), a = Math.min(...all), b = Math.max(...all), pad = (b - a) * .1 || 1, lo = a < 0 ? a - pad : Math.max(0, a - pad), hi = b + pad, n = Math.max(...S.map(s => s.v.length)), X = i => L + i * (W - L - Rr) / Math.max(1, n - 1), Y = v => 14 + (H - 44) * (1 - (v - lo) / (hi - lo)), tk = [0, 1, 2, 3].map(i => lo + (hi - lo) * (i + .5) / 4);
  const ends = S.map((s, i) => ({ i, y: Y(s.v.at(-1)), x: X(s.v.length - 1), s })).sort((p, q) => p.y - q.y); for (let j = 1; j < ends.length; j++) if (ends[j].y - ends[j - 1].y < 16) ends[j].y = ends[j - 1].y + 16;
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="${S.map(s => esc(s.name)).join(' against ')}, game by game">${tk.map(v => `<line x1="${L}" x2="${W - Rr}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="var(--line)"/><text x="${L - 6}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" font-size="12" fill="var(--mute)">${f(v)}</text>`).join('')}<text x="${L}" y="${H - 6}" font-size="12" fill="var(--mute)">${xl[0]}</text><text x="${W - Rr}" y="${H - 6}" text-anchor="end" font-size="12" fill="var(--mute)">${xl[1]}</text>
  ${lo < 0 && hi > 0 ? `<line x1="${L}" x2="${W - Rr}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" stroke="var(--mute)" stroke-width="1.5"/>` : ''}${S.map((s, i) => `<polyline fill="none" stroke="${s.c || `var(--c${i})`}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" points="${s.v.map((v, j) => `${X(j).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}"/>${s.v.map((v, j) => `<circle cx="${X(j).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="7" fill="transparent" data-tip="${esc(`${s.name}\n${s.tip?.[j] || ''}${f(v)}`)}"/>`).join('')}<circle cx="${X(s.v.length - 1).toFixed(1)}" cy="${Y(s.v.at(-1)).toFixed(1)}" r="4.5" fill="${s.c || `var(--c${i})`}" stroke="var(--bg)" stroke-width="2"/>`).join('')}
  ${ends.map(e => `<text x="${(X(n - 1) + 10).toFixed(1)}" y="${(e.y + 4).toFixed(1)}" font-size="13" font-weight="600" fill="var(--ink)">${esc(e.s.lab || (W < 600 ? e.s.name.split(' ').at(-1).slice(0, 8) : e.s.name.split(' ').slice(1).join(' ') || e.s.name))} <tspan fill="var(--mute)" font-weight="500">${f(e.s.v.at(-1))}</tspan></text>`).join('')}</svg>`;
}
function cmp(ids, ks, m = 'g') {
  const P = ids.map(i => D.P.get(i)); return `${P.length > 1 ? `<div class="rdw">${radar(P, 300)}</div>` : ''}<div class="lg">${P.map((p, i) => `<span><i style="background:var(--c${i})"></i><a href="#p-${p.id}">${teamLogo(D.T[p.team], 20)}${esc(p.name)}</a> <span class="mute">${p.team}</span></span>`).join('')}</div>${ks.map(k => { const v = P.map(p => val(p, k, m)), q = P.map(p => pct(p, k, m)), s = D.S[k], ok = v.filter(x => x != null), best = !s.good ? null : s.good < 0 ? Math.min(...ok) : Math.max(...ok); return `<div class="cm" data-tip="${esc(s.n + (s.desc ? '\n' + s.desc : ''))}"><a href="#players" data-set="${esc(JSON.stringify({ k, m }))}">${esc(s.l)}</a><span class="tr">${P.map((p, i) => q[i] == null ? '' : `<b style="left:${q[i]}%;background:var(--c${i})">${esc(p.name.split(' ').at(p.name.split(' ').length > 1 ? 1 : 0)[0])}</b>`).join('')}</span><span class="vs">${v.map(x => `<span class="${x === best && x != null ? 'b' : ''}">${fmt(k, x, m)}</span>`).join('')}</span></div>`; }).join('')}<p class="note">Dots show each player’s percentile among league regulars, low on the left and high on the right.</p>`;
}
const formDots = (ab, n = 10, big) => { const L = D.logs?.[D.season]; if (!L) return ''; const R = teamRows(L, ab).filter(r => r.g.type !== 'P').slice(-n); return `<span class="fm${big ? ' big' : ''}" role="img" aria-label="Last ${R.length}: ${R.map(r => r.pts > r.os ? 'W' : 'L').join(' ')}">${R.map(r => `<span class="fd ${r.pts > r.os ? 'won' : 'lost'}" data-tip="${r.pts > r.os ? 'Won' : 'Lost'} ${r.pts}-${r.os} against ${r.opp}, ${sd(r.g.date)}"></span>`).join('')}</span>`; };
const leadLine = id => { const L = D.logs?.[D.season], G = L?.games.find(x => x.id === id); if (!G) return ''; const R = gameRows(L, G.i), top = t => R.filter(r => r.team === t).sort((a, b) => b.pts - a.pts)[0]; return [G.a, G.h].map(top).filter(Boolean).map(r => `${esc(pname(r.pid).replace(/^\S+ /, ''))} ${r.pts}`).join(', '); };
const liveLead = g => (g.live?.ld || []).filter(Boolean).map(x => `${esc(String(x.n).replace(/^\S+ /, ''))} ${x.v}`).join(', ');
const fillLeaders = () => $$('[data-gl]:empty').forEach(e => e.innerHTML = leadLine(e.dataset.gl));
const gm = g => { const row = (t, s, o) => `<div class="${s != null && s < o ? 'lo' : ''}">${teamBadge(D.T[t], t)}<span>${esc(D.T[t]?.name || t)}</span><span${s == null ? ' class="rc"' : ''}>${s ?? (D.T[t] ? `${D.T[t].w}-${D.T[t].l}` : '')}</span></div>`; const lv = g.live && g.live.state === 'in' ? g.live : null; return `<a class="gm${lv ? ' lv' : ''}" href="#g-${g.id}">${row(g.a, lv ? lv.as : g.as, lv ? lv.hs : g.hs)}${row(g.h, lv ? lv.hs : g.hs, lv ? lv.as : g.as)}${g.hs != null || lv ? `<small class="gl" data-gl="${g.id}">${(lv ? '' : leadLine(g.id)) || liveLead(g)}</small>` : ''}<small>${lv ? `<b class="lvd">Live</b> ${esc(lv.detail)}` : g.hs != null ? (g.live ? esc(g.live.detail || 'Final') : 'Final') : g.time ? g.time + ' ET' : 'Time TBD'}${g._d ? ', ' + ld(g.date) : ''}${g.cup ? ', NBA Cup final' : ''}</small></a>`; };
const slateHTML = (G, dates) => G.length ? `<div class="cards">${G.map(g => gm({ ...g, _d: dates })).join('')}</div>` : '<p class="mute">No games.</p>';

/* half court, hoop at 0,0, in tenths of a foot */
const COURT = `<g fill="none" stroke="var(--court)" stroke-width="3"><rect x="-80" y="-47.5" width="160" height="190" fill="var(--key)"/><path d="M-60 142.5a60 60 0 0 0 120 0" /><path d="M-60 142.5a60 60 0 0 1 120 0" stroke-dasharray="9 9"/><path d="M-220 -47.5V92.5A237.5 237.5 0 0 0 220 92.5V-47.5"/><path d="M-40 -7.5V0A40 40 0 0 0 40 0V-7.5"/><path d="M-30 -7.5H30" stroke-width="4"/><circle r="7.5" stroke="#ff7a3c" stroke-width="3.5"/><path d="M-60 422.5a60 60 0 0 1 120 0"/><rect x="-250" y="-47.5" width="500" height="470"/></g>`;
function starCourt(st) {
  const made = st.shots.filter(s => s[2]), d = s => `translate(${s[0]} ${s[1]})`, planks = Array.from({ length: 24 }, (_, i) => `<path d="M${-250 + i * 21.7} -47.5v470" />`).join('');
  return `<svg viewBox="-60 -262 494 524" role="img" aria-label="Shot chart of ${esc(st.name)}, ${st.pts} points"><defs><linearGradient id="wood" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--wood1)"/><stop offset="1" stop-color="var(--wood2)"/></linearGradient><radialGradient id="lamp" cx=".5" cy=".12" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></radialGradient><linearGradient id="paint" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--key2)"/><stop offset="1" stop-color="var(--key)"/></linearGradient></defs>
  <g transform="matrix(0 1 1 0 0 0)"><rect x="-256" y="-53" width="512" height="482" rx="6" fill="#0000001f" transform="translate(5 5)"/><rect x="-250" y="-47.5" width="500" height="470" fill="url(#wood)"/><g stroke="#00000012" stroke-width="1.2">${planks}</g><rect x="-250" y="-47.5" width="500" height="470" fill="url(#lamp)"/><g style="--key:url(#paint)">${COURT.replace('fill="var(--key)"', 'fill="url(#paint)"')}</g>
  ${st.shots.filter(s => !s[2]).map(s => `<g transform="${d(s)}"><path d="M-6-6 6 6M6-6-6 6" stroke="var(--miss)" stroke-width="3.6" stroke-linecap="round"/></g>`).join('')}${made.map(s => `<g transform="${d(s)}"><ellipse cx="3" cy="3" rx="11" ry="11" fill="#0003"/><circle r="10.5" fill="#e0341f" stroke="#fff" stroke-width="3"/><circle cx="-3" cy="-3" r="3" fill="#fff" opacity=".45"/></g>`).join('')}</g></svg>`;
}
function shotDots(shots, col) { // one game: every shot as a dot, filled when made
  const ring = inkOn(col) === '#fff' ? col : 'var(--ink)';
  return `<svg viewBox="-256 -54 512 400" role="img" aria-label="Shot chart: ${shots.filter(s => s.m).length} of ${shots.length} made" style="width:100%;height:auto;background:var(--soft);border-radius:10px"><g style="--key:transparent;--court:var(--mute)">${COURT}</g>${shots.filter(s => s.y <= 330).sort((a, b) => a.m - b.m).map(s => `<circle cx="${s.x}" cy="${s.y}" r="${s.m ? 6.5 : 5.5}" fill="${s.m ? col : 'none'}" stroke="${s.m ? 'var(--soft)' : ring}" stroke-width="${s.m ? 1.5 : 2}" ${s.m ? '' : 'opacity=".55"'} data-tip="${esc(`${s.who}\n${s.m ? 'Made' : 'Missed'} ${s.three ? 'three' : 'two'}, ${Math.round(Math.hypot(s.x, s.y) / 10)} ft`)}"/>`).join('')}</svg>`;
}
function hexChart(shots, lz) {
  const R = 13, W = R * Math.sqrt(3), H = {}; for (const s of shots) { if (s.y > 330) continue; let r = Math.round(s.y / (R * 1.5)), c = Math.round(s.x / W - (r & 1) / 2); const k = r + ',' + c, h = H[k] ??= { x: (c + (r & 1) / 2) * W, y: r * R * 1.5, n: 0, m: 0, z: {} }; h.n++; h.m += s.m; const z = zoneOf(s); h.z[z] = (h.z[z] || 0) + 1; }
  const A = Object.values(H), mx = Math.max(3, ...A.map(h => h.n).sort((a, b) => a - b).slice(0, Math.ceil(A.length * .97))), zs = {}; for (const s of shots) { const z = zoneOf(s); (zs[z] ??= [0, 0])[1]++; zs[z][0] += s.m; }
  const hex = r => 'M' + [0, 1, 2, 3, 4, 5].map(i => `${(r * Math.sin(i * Math.PI / 3)).toFixed(1)} ${(r * Math.cos(i * Math.PI / 3)).toFixed(1)}`).join('L') + 'Z';
  return `<svg viewBox="-256 -54 512 400" role="img" aria-label="Shot chart by location" style="width:100%;height:auto;background:var(--soft);border-radius:10px"><g style="--key:transparent;--court:var(--mute)">${COURT}</g>${A.map(h => { const z = Object.entries(h.z).sort((a, b) => b[1] - a[1])[0][0], lg = lz[z][0] / lz[z][1], own = (zs[z][0] + lg * 8) / (zs[z][1] + 8), e = (h.m + own * 4) / (h.n + 4) - lg; return `<path transform="translate(${h.x.toFixed(1)} ${h.y.toFixed(1)})" d="${hex(clamp(Math.sqrt(h.n / mx), .32, 1) * R)}" fill="${pcol(clamp(50 + e * 300, 2, 98))}" stroke="var(--soft)" stroke-width=".7" data-tip="${esc(`${ZN[z]}\n${h.m} of ${h.n} here\nLeague ${pc(lg)} from this zone`)}"/>`; }).join('')}</svg>`;
}
/* one answer, as HTML */
function block(b) {
  if (b && b.t === 'onoff') return onoffBlock(b);
  if (!b) return ''; if (b.t === 'wowy') return wowyBlock(b); if (b.t === 'pair') return `${b.cap ? `<h3>${esc(b.cap)}</h3>` : ''}<div class="pr2"><div class="prh"><span></span>${b.names.map((x, i) => `<b class="pk${i}">${esc(x)}</b>`).join('')}</div>${b.rows.map(r => { const mx = Math.max(...r.v.map(x => x || 0)); return `<div class="prr"><span>${esc(r.l)}</span>${r.v.map((x, i) => `<div class="pm${x === mx && r.v.filter(z => z === mx).length === 1 ? ' win' : ''}" data-tip="${esc(b.names[i])}: ${esc(r.n?.[i] || '')}"><i class="pk${i}" style="width:${x == null ? 0 : Math.round(clamp(x / (r.max || 1), 0, 1) * 100)}%"></i><b>${x == null ? '–' : esc(r.f ? r.f[i] : (x * 100).toFixed(1) + '%')}</b>${r.n?.[i] ? `<small>${esc(r.n[i])}</small>` : ''}</div>`).join('')}</div>`; }).join('')}</div>`; if (b.t === 'table') return (b.cap ? `<h3>${esc(b.cap)}</h3>` : '') + podium(b) + table(b.cols, b.rows, { csv: b.rows.length > 9 && 'nba-answer', max: b.max, renum: b.renum, hint: b.hint, more: b.max && b.rows.length > b.max }); if (b.t === 'bars') return `<h3>${esc(gname(b.k))} by game</h3>${gbars(b.rows, b.k, b.line, b.hit)}`; if (b.t === 'shoot') return shootBlock(b); if (b.t === 'duel') return duelBlock(b); if (b.t === 'when') return whenBlock(b); if (b.t === 'dumb') return dumbBlock(b); if (b.t === 'netb') return `<h3>Net rating by game</h3>${netBars(b.rows)}<p class="note">Oldest game on the left. Red bars above the line are positive.</p>`;
  if (b.t === 'h') return `<h3>${esc(b.v)}</h3>`; if (b.t === 'line') return `<h3>${esc(gname(b.k))} by season</h3>${lineChart(b.P, v => hfmt(b.k, v))}`; if (b.t === 'pct') return b.ks.map(k => prow(b.p, k, b.m)).join(''); if (b.t === 'cmp') return cmp(b.ids, b.ks); if (b.t === 'slate') return slateHTML(b.G, b.dates); if (b.t === 'twin') return twinHTML(b); return '';
}
// A career answer can describe a different franchise from the current roster.
function answerPlayers(a) {
  const pair = a.blocks?.find(b => b.t === 'wowy');
  if (pair) return [D.P.get(pair.a), D.P.get(pair.b)].filter(Boolean);
  const names = String(a.title).split(':')[0].split(/ vs\.? /);
  const id = +(a.playerId ?? a.id);
  if (names.length === 1 && D.P.has(id)) {
    const p = D.P.get(id);
    return [a.stintTeam ? { ...p, team: a.stintTeam } : p];
  }
  if (names.length === 1 && D.hist?.names[id]) return [{ id, name: D.hist.names[id], team: a.stintTeam || legTeam(id) }];
  return names.map(n => {
    const name = n.trim();
    const active = D.players.find(p => p.name === name);
    if (active) return active;
    const former = D.hist?.fn?.find(p => p.name === name);
    return former && { id: former.id, name, team: legTeam(former.id) };
  }).filter(Boolean).slice(0, 4);
}
function answerPortrait(p, team) {
  const active = D.P.has(+p.id);
  const face = active ? avatar(p, true) : legAv(p.id, p.name, true, p.team);
  const link = `<a href="#${active ? 'p' : 'l'}-${p.id}" aria-label="${esc(p.name)}">${face}</a>`;
  return team ? `<span class="stint-photo">${link}<a class="stint-team" href="#t-${team.ab.toLowerCase()}" aria-label="${esc(team.city + ' ' + team.name)}">${teamBadge(team)}</a></span>` : link;
}
/* Statistical twin: the player and his closest season side by side around a ring, five numbers compared, and the next four twins one tap away */
const twinHTML = b => { const S = [['pts', 'PTS', 1], ['reb', 'REB', 1], ['ast', 'AST', 1], ['fg', 'FG%', 0], ['ts', 'TS%', 0]], fm = (v, d) => v == null ? '–' : d ? v.toFixed(1) : (v * 100).toFixed(1) + '%', me = b.me;
  const who = (o, c) => `<div class="twc ${c}">${avatar({ id: o.id, name: o.name, team: o.team, num: o.num }, 1)}<b>${esc(o.name)}</b><small>${esc(o.sub)}</small></div>`;
  const pane = (x, i) => `<div class="twp" data-twp="${i}"${i ? ' hidden' : ''}><div class="twh"><b>#${i + 1} ${esc(x.name)}</b><span>${esc(x.sub)}</span></div><div class="twr">${who(me, 'a')}<div class="twring" style="--p:${x.sim}" role="img" aria-label="${x.sim} percent similar"><b>${x.sim}%</b><span>similar</span></div>${who(x, 'z')}</div><div class="tws">${S.map(([k, l, d]) => { const va = me.st[k], vb = x.st[k], mx = Math.max(va || 0, vb || 0) || 1; return `<div><span>${l}</span><p><b>${fm(va, d)}</b><b>${fm(vb, d)}</b></p><i><u style="width:${((va || 0) / mx * 100).toFixed(1)}%"></u></i><i class="z"><u style="width:${((vb || 0) / mx * 100).toFixed(1)}%"></u></i></div>`; }).join('')}</div><p class="twn">${esc(x.next)}</p></div>`;
  const grp = T => `<span class="seg" role="group">${T.map(([l, q, on]) => `<button type="button" data-q="${esc(q)}" aria-pressed="${!!on}">${esc(l)}</button>`).join('')}</span>`;
  return `<div class="twin"><div class="twt">${grp(b.tog.slice(0, 2))}${grp(b.tog.slice(2))}</div>${b.list.map(pane).join('')}<div class="twk" role="group" aria-label="Pick a twin">${b.list.map((x, i) => `<button type="button" class="btn" data-tw="${i}" aria-pressed="${!i}">#${i + 1} ${esc(x.name.replace(/ (Jr\.?|Sr\.?|II|III|IV)$/, '').split(' ').at(-1))}</button>`).join('')}</div><p class="note">${esc(me.name)} on the left, the twin on the right, ${esc(b.unit)}.</p></div>`; };
document.addEventListener('click', e => { const t = e.target.closest?.('[data-tw]'); if (!t) return; const w = t.closest('.twin'); if (!w) return; w.querySelectorAll('[data-twp]').forEach(p => { p.hidden = p.dataset.twp !== t.dataset.tw; }); w.querySelectorAll('[data-tw]').forEach(x => x.setAttribute('aria-pressed', String(x === t))); });
const answerHTML = a => `${a.fixed ? `<p class="fxd">Showing results for <b>${esc(a.fixed)}</b></p>` : ''}${(() => { const W = answerPlayers(a), subject = String(a.title).split(':')[0], T = W.length ? null : D.teams.find(t => subject === `${t.city} ${t.name}` || subject === t.name), OS = W.length === 1 ? oldSeasonTeam(W[0], a) : null, c = W[0] ? (OS ? OS.t : D.T[W[0].team]) : T; return `${c ? `<div class="astr" style="background:linear-gradient(90deg,${c.c1} 0 78%,${c.c2} 78%)"></div>` : ''}<div class="ah">${W.map(p => answerPortrait(p, D.T[a.stintTeam] || (W.length === 2 && a.blocks?.some(b => b.t === 'cmp') ? D.T[p.team] : null))).join('')}${T ? `<a class="tb big" href="#t-${T.ab.toLowerCase()}" aria-label="${esc(T.name)}" style="background:${T.c1};color:${inkOn(T.c1)}">${T.ab}${teamLogo(T, 38)}</a>` : ''}<h1>${esc(a.title)}</h1>${a.seg ? `<div class="aseg"><span class="seg" role="group" aria-label="Time span">${a.seg.opts.map(([k, l, q]) => `<button type="button" data-q="${esc(q)}" aria-pressed="${k === a.seg.cur}">${l}</button>`).join('')}</span>${a.seg.years.length ? `<select data-qsel aria-label="Pick one season"${a.seg.cur === 'y' ? ' class="on"' : ''}><option value="">A season…</option>${a.seg.years.map(([l, q, on]) => `<option value="${esc(q)}"${on ? ' selected' : ''}>${l}</option>`).join('')}</select>` : ''}</div>` : ''}</div>`; })()}${a.who ? `<p class="wbadge"><b>Who else?</b><span>${esc(a.who.badge)}</span></p>` : ''}${a.kicker ? `<p class="kick">${esc(a.kicker[0].toUpperCase() + a.kicker.slice(1))}${(() => { const p1 = a.id != null && D.P.get(+a.id), o = p1 && String(a.title).split(':')[0].trim() === p1.name ? oldSeasonTeam(p1, a) : null; return o && o.t.name && !String(a.kicker).includes(o.t.name) ? esc(`, ${[o.t.city, o.t.name].filter(Boolean).join(' ')}${o.age ? `, age ${o.age}` : ''}`) : ''; })()}</p>` : ''}<p class="hl">${esc(a.headline)}</p>${a.figs ? figs(a.figs) : ''}${a.text && a.text !== a.headline ? `<p>${esc(a.text)}</p>` : ''}${(a.blocks || []).map(b => `<div class="blk">${block(b)}</div>`).join('')}${a.note ? `<p class="note">${esc(a.note)}</p>` : ''}${a.links?.length ? `<div class="row" style="margin-top:18px">${a.links.filter(l => l.h || l.q).map((l, i) => `<a class="btn${i ? '' : ' go'}" href="${l.h || '#ask'}"${l.q ? ` data-q="${esc(l.q)}"` : ''} data-set="${esc(JSON.stringify(l.set || null))}">${esc(l.t)}</a>`).join('')}</div>` : ''}${a.alts?.length ? `<p class="note">Meant someone else? ${a.alts.map(x => `<a href="#ask" data-q="${esc(x.q)}">${esc(x.label)}</a>`).join(', ')}</p>` : ''}`;
function answerText(a) { const T = b => b?.t === 'table' ? [b.cols.map(c => c.l ?? c), ...b.rows.slice(0, 25).map(r => r.map(c => c && typeof c === 'object' ? c.v : c))].map(r => r.join(' | ')).join('\n') : b?.t === 'cmp' ? b.ids.map(i => D.P.get(i)).map(p => p.name + ': ' + b.ks.map(k => `${D.S[k].l} ${fmt(k, val(p, k))}`).join(', ')).join('\n') : b?.t === 'pct' ? b.ks.map(k => `${D.S[k].n} ${fmt(k, val(b.p, k))} (${pct(b.p, k) ?? 'n/a'} percentile)`).join('\n') : b?.t === 'slate' ? b.G.map(g => `${g.date} ${g.a} ${g.as ?? ''} at ${g.h} ${g.hs ?? ''}`).join('\n') : ''; return [a.title, a.kicker, a.headline, a.figs?.map(f => `${f.l} ${f.v} (${f.n})`).join(', '), a.text, ...(a.blocks || []).map(T), a.note].filter(Boolean).join('\n'); }

/* ---------- ask bar: live answer while typing, names, ideas */
let Q = '';
function suggest(q) {
  const f = norm(q).trim(), out = []; if (!f) return store.get('recent', []).slice(0, 5).map(x => ({ t: x, s: 'Recent', q: x }));
  const last = f.split(' ').slice(-1)[0], full = D.players.filter(p => { const n = norm(p.name); return n.includes(' ' + f) || (f.length > 2 && f.split(' ').every(w => n.includes(' ' + w))); }).sort((a, b) => b.s[D.S.fp.i] - a.s[D.S.fp.i]).slice(0, 5);
  full.forEach(p => out.push({ t: p.name, s: `${p.team}, ${fmt('pts', val(p, 'pts'))} pts`, h: '#p-' + p.id, p }));
  if (!full.length && f.length > 1) { try { const P = parse(q); for (const id of P.players.slice(0, 2)) { const p = D.P.get(id); if (p) { full.push(p); out.push({ t: p.name, s: `${NICK[f] ? 'Nickname' : 'Did you mean'}, ${p.team}, ${fmt('pts', val(p, 'pts'))} pts`, h: '#p-' + p.id, p }); } else if (D.hist) { const h = D.hist.fn.find(x => x.id === id); if (h) out.push({ t: h.name, s: 'Did you mean, career', h: '#l-' + h.id, legend: h.id }); } } } catch { } }
  if (full[0] && full.length < 4) { const n = full[0].name; out.push({ t: `${n} last 10 games`, s: 'Ask', q: `${n} last 10 games` }, { t: `${n} playoffs`, s: 'Ask', q: `${n} playoffs` }); const g = nextGame(full[0].team); if (g) { const o = g.h === full[0].team ? g.a : g.h; out.push({ t: `${n} vs ${D.T[o].name}`, s: 'Next opponent', q: `${n} vs ${D.T[o].name}` }); } }
  if (D.hist && f.length > 2 && full.length < 3) D.hist.fn.filter(h => !D.P.has(h.id) && (' ' + h.f).includes(' ' + f)).sort((a, b) => b.w - a.w).slice(0, 4).forEach(h => out.push({ t: h.name, s: 'Career', h: '#l-' + h.id, legend: h.id }));
  D.teams.filter(t => norm(t.city + ' ' + t.name).includes(' ' + f)).slice(0, 3).forEach(t => out.push({ t: `${t.city} ${t.name}`, s: `${t.w}-${t.l}`, h: '#t-' + t.ab.toLowerCase(), team: t }));
  if (!full.length && last.length > 1) { const head = f.split(' ').slice(0, -1).join(' '); const c = D.players.filter(p => norm(p.name).includes(' ' + last)).sort((a, b) => b.s[D.S.fp.i] - a.s[D.S.fp.i]).slice(0, 3); if (head && last.length > 2) c.forEach(p => out.push({ t: `${head} ${p.name}`, s: 'Ask', q: `${head} ${p.name}` })); }
  return out.slice(0, 8);
}
function mountAsk(el, big) {
  el.innerHTML = `<form role="search" autocomplete="off"><input id="${el.id}-q" type="text" role="combobox" aria-expanded="false" aria-controls="${el.id}-l" aria-label="Ask for any NBA stat" placeholder="${big ? 'Try “Luka last 10 games”' : 'Ask for any stat'}" spellcheck="false" autocorrect="off" aria-autocomplete="list" enterkeyhint="search"><button>${big ? 'Ask' : 'Ask'}</button></form><div class="dd" id="${el.id}-l" role="listbox" hidden></div>`;
  const i = $('input', el), l = $('.dd', el); let items = [], on = -1, tk = 0, tm;
  const fitList = () => {
    const vv = window.visualViewport;
    const space = (vv ? vv.height + vv.offsetTop : innerHeight) - el.getBoundingClientRect().bottom - 16;
    l.style.setProperty('--room', Math.max(160, Math.floor(space)) + 'px');
  };
  const close = () => { clearTimeout(tm); ++tk; i.removeAttribute('aria-activedescendant'); l.hidden = true; on = -1; i.setAttribute('aria-expanded', 'false'); };
  const pick = it => { close(); i.blur(); if (it.h) { i.value = ''; go(it.h); } else runAsk(it.q); };
  const draw = pv => { l.innerHTML = (pv ? `<button type="button" class="pv" role="option" tabindex="-1" data-i="-9"><b>${esc(pv.headline)}</b><span>${esc(pv.title)}${pv.kicker ? ', ' + esc(pv.kicker) : ''}. <strong>Full answer &rarr;</strong></span></button>` : '') + items.map((x, n) => `<button type="button" role="option" tabindex="-1" id="${el.id}-opt-${n}" aria-selected="${n === on}" data-i="${n}" style="--club:${x.team?.c1 || D.T[x.p?.team]?.c1 || 'transparent'}" class="${n === on ? 'on' : ''}">${x.p ? avatar(x.p) : x.legend ? legAv(x.legend, x.t) : x.team ? teamBadge(x.team) : ''}<span>${esc(x.t)}</span><small>${esc(x.s)}</small></button>`).join(''); const none = !pv && !items.length; l.hidden = none; i.setAttribute('aria-expanded', String(!none));
    if (!none) fitList();
    const active = l.querySelector('.on');
    if (active) {
      i.setAttribute('aria-activedescendant', active.id);
      if (active.offsetTop < l.scrollTop) l.scrollTop = active.offsetTop;
      else if (active.offsetTop + active.offsetHeight > l.scrollTop + l.clientHeight)
        l.scrollTop = active.offsetTop + active.offsetHeight - l.clientHeight;
    } else { i.removeAttribute('aria-activedescendant'); l.scrollTop = 0; }
  };
  let pv = null;
  const upd = () => { const me = ++tk, q = i.value; items = suggest(q); on = -1; pv = null; draw(); clearTimeout(tm); if (q.trim().length > 2) tm = setTimeout(async () => { try { const a = await ask(q); if (me === tk && a.ok && document.activeElement === i && on < 0) { pv = a; draw(pv); } } catch { } }, 130); };
  i.addEventListener('input', upd); i.addEventListener('focus', () => { window.visualViewport?.addEventListener('resize', fitList); if (D.players) upd(); });
  i.addEventListener('keydown', e => { if (e.key === 'Escape') close(); if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && items.length) { e.preventDefault(); on = (on + (e.key === 'ArrowDown' ? 1 : -1) + items.length + (on < 0 && e.key === 'ArrowUp' ? 1 : 0)) % items.length; draw(pv); } });
  $('form', el).addEventListener('submit', e => { e.preventDefault(); if (on >= 0) return pick(items[on]); if (i.value.trim()) { close(); i.blur(); runAsk(i.value.trim()); } });
  l.addEventListener('pointerdown', e => e.preventDefault()); l.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; +b.dataset.i === -9 ? pick({ q: i.value.trim() }) : pick(items[+b.dataset.i]); });
  i.addEventListener('blur', () => {
    window.visualViewport?.removeEventListener('resize', fitList);
    setTimeout(() => { if (document.activeElement !== i) close(); }, 120);
  });
}
function runAsk(q) { Q = q; const r = store.get('recent', []).filter(x => x !== q); store.set('recent', [q, ...r].slice(0, 8)); if (location.hash === '#ask') route(); else go('#ask'); }
document.addEventListener('click', e => { const a = e.target.closest('[data-q]'); if (a) { e.preventDefault(); runAsk(a.dataset.q); } const s = e.target.closest('a[data-set]'); if (s && s.dataset.set !== 'null') presets(s.getAttribute('href'), JSON.parse(s.dataset.set)); });
document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); ($('#ask-home-q') || $('#ask-top-q'))?.focus(); } });
/* small player picker */
function picker(el, ph, cb) { el.classList.add('pick'); el.innerHTML = `<input class="inp" id="${el.id}-i" placeholder="${esc(ph)}" aria-label="${esc(ph)}" autocomplete="off"><div class="dd" hidden></div>`; const i = $('input', el), l = $('.dd', el); let A = []; const up = () => { const f = norm(i.value).trim(); A = f ? D.players.filter(p => norm(p.name).includes(' ' + f)).sort((a, b) => b.min - a.min).slice(0, 7) : []; l.hidden = !A.length; l.innerHTML = A.map((p, n) => `<button type="button" data-n="${n}">${avatar(p)}${esc(p.name)}<small>${p.team}</small></button>`).join(''); }; i.addEventListener('input', up); i.addEventListener('keydown', e => { if (e.key === 'Enter' && A[0]) { e.preventDefault(); cb(A[0]); } }); i.addEventListener('blur', () => setTimeout(() => l.hidden = true, 120)); l.addEventListener('pointerdown', e => e.preventDefault()); l.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) cb(A[+b.dataset.n]); }); }
const seg = (id, opts, v) => `<span class="seg" id="${id}" role="group">${Object.entries(opts).map(([k, l]) => `<button type="button" data-v="${esc(k)}" aria-pressed="${String(k) === String(v)}">${esc(l)}</button>`).join('')}</span>`;
const sel = (id, lab, opts, v) => `<label for="${id}">${esc(lab)}<select id="${id}">${opts.map(([k, l]) => `<option value="${esc(k)}"${String(k) === String(v) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
const statOpts = () => D.stats.map(s => [s.k, s.n]);
const onSeg = (id, f) => $('#' + id)?.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) f(b.dataset.v); });
const onCh = (id, f) => $('#' + id)?.addEventListener('change', e => f(e.target.value));

/* shooting splits: three meters with makes and attempts, and a tick for the season mark */
function shootBlock(b) {
  const a = b.a, R = [['Field goals', 'fgp', 'fgm', 'fga'], ['Threes', 'fg3p', 'fg3m', 'fg3a'], ['Free throws', 'ftp', 'ftm', 'fta']];
  const row = ([l, k, m, at]) => { const v = a[k], s = b.sea?.[k], d = v != null && s != null ? (v - s) * 100 : null; return `<div class="sh1"><b>${l}</b><strong>${v == null ? '–' : pc(v)}</strong><div class="shm" data-tip="${l}: ${v == null ? 'no attempts' : pc(v)}${s != null ? ', season ' + pc(s) : ''}"><i style="width:${v == null ? 0 : clamp(v * 100, 0, 100).toFixed(1)}%"></i>${s != null ? `<u style="left:${clamp(s * 100, 0, 100).toFixed(1)}%"></u>` : ''}</div><span>${f1(a[m])} of ${f1(a[at])} a game${d != null && Math.abs(d) >= .05 ? `, <em class="${d > 0 ? 'up' : 'dn'}">${sg(d)} vs season</em>` : ''}</span></div>`; };
  return `<h3>Shooting splits</h3><div class="shb">${R.map(row).join('')}</div><p class="note" style="margin-top:6px">True shooting ${pc(a.ts)}, effective field goal ${pc(a.efg)}${b.sea ? `. The tick on each bar is his season mark (${pc(b.sea.fgp)} / ${pc(b.sea.fg3p)} / ${pc(b.sea.ftp)}).` : '.'}</p>`;
}

/* two players, one bar pair per stat, growing out from the middle */
function duelBlock(b) {
  const logo = i => {
    const row = b.rows.find(r => r.l === 'Team');
    const code = row && String(i ? row.b : row.a).split('/').pop();
    const team = code ? D.T[code] : D.T[D.P.get(b.ids[i])?.team || legTeam(b.ids[i])];
    return teamLogo(team, 26);
  };
  const [na, nb] = b.names, t = b.tally || [0, 0];
  return `<div class="du"><div class="duh"><a href="${D.P.has(b.ids[0]) ? '#p-' : '#l-'}${b.ids[0]}"><b>${logo(0)}${esc(na)}</b><small>leads ${t[0]} of ${b.rows.length}</small></a><span>vs</span><a href="${D.P.has(b.ids[1]) ? '#p-' : '#l-'}${b.ids[1]}"><b>${logo(1)}${esc(nb)}</b><small>leads ${t[1]} of ${b.rows.length}</small></a></div>${b.rows.map(r => `<div class="dur" data-tip="${esc(r.l)}: ${esc(na)} ${r.a}, ${esc(nb)} ${r.b}"><strong class="${r.w === 0 ? 'win' : ''}">${r.a}</strong><span class="dub a"><i style="width:${(r.fa * 100).toFixed(1)}%"></i></span><em>${esc(r.l)}</em><span class="dub b"><i style="width:${(r.fb * 100).toFixed(1)}%"></i></span><strong class="${r.w === 1 ? 'win' : ''}">${r.b}</strong></div>`).join('')}</div>`;
}
document.addEventListener('change', e => { const s = e.target.closest?.('select[data-qsel]'); if (s && s.value) runAsk(s.value); });

function whenBlock(b) { // the same stats in two sets of games, as paired bars
  const cap = s => s[0].toUpperCase() + s.slice(1);
  return `<div class="wh"><p class="whk"><span><i class="wa"></i>${esc(cap(b.la))} (${b.a.n})</span><span><i class="wo"></i>${esc(b.lo)} (${b.o.n})</span></p>${b.ks.map(k => { const x = b.a[k], y = b.o[k]; if (x == null && y == null) return ''; const m = Math.max(x || 0, y || 0) || 1, up = (x ?? -1) > (y ?? -1), d = x != null && y != null ? (RATES[k] || /p$|^ts$/.test(k) && k !== 'fg3a' ? sg((x - y) * 100) : sg(x - y)) : ''; return `<div class="wh1"><b>${esc(glab(k))}</b><div class="whb"><span><i class="wa" style="width:calc((100% - 70px) * ${((x || 0) / m).toFixed(3)})"></i><em${up ? ' class="on"' : ''}>${gfmt(k, x)}</em></span><span><i class="wo" style="width:calc((100% - 70px) * ${((y || 0) / m).toFixed(3)})"></i><em${up ? '' : ' class="on"'}>${gfmt(k, y)}</em></span></div><small class="${x > y ? 'up' : x < y ? 'dn' : ''}">${d}</small></div>`; }).join('')}</div>`;
}

function dumbBlock(b) { // before and after on one track: a hollow dot for the first value, a filled one for the second
  const V = b.rows.flatMap(r => [r.x, r.z]), lo = Math.min(...V), hi = Math.max(...V), sp = (hi - lo) || 1, at = v => ((v - lo) / sp * 100).toFixed(1);
  return `<div class="db"><p class="whk"><span><i class="dbo"></i>${esc(b.la)}</span><span><i class="dbf"></i>${esc(b.lb)}</span></p>${b.rows.map((r, i) => { const up = r.z >= r.x, a = Math.min(r.x, r.z), w = Math.abs(r.z - r.x); return `<div class="db1 ${up ? 'up' : 'dn'}"><b>${i + 1}</b><a href="${esc(r.h)}">${esc(r.n)}</a><div class="dbt"><i class="dbl" style="left:${at(a)}%;width:${(w / sp * 100).toFixed(1)}%"></i><i class="dbo" style="left:${at(r.x)}%"></i><i class="dbf" style="left:${at(r.z)}%"></i><em style="left:${at(r.x)}%" class="${up ? 'lf' : 'rt'}">${esc(b.f(r.x))}</em><em style="left:${at(r.z)}%" class="${up ? 'rt' : 'lf'} on">${esc(b.f(r.z))}</em></div><small>${esc(b.df(r.z - r.x))}</small></div>`; }).join('')}</div>`;
}
// NBA ID to ESPN athlete ID. The display CDN does not allow canvas export.
// Match by roster and name, never by the player's position in a list.
const sharePhotoIds = {
  2544: 1966, 201142: 3202, 201143: 3213, 201144: 3195, 201572: 3448, 201599: 3442,
  201935: 3992, 201939: 3975, 201942: 3978, 201950: 3995, 202331: 4251, 202681: 6442,
  202691: 6475, 202695: 6450, 202696: 6478, 202699: 6440, 203076: 6583, 203081: 6606,
  203083: 6585, 203084: 6578, 203110: 6589, 203114: 6609, 203468: 2490149, 203471: 3032979,
  203484: 2581018, 203486: 2488653, 203497: 3032976, 203500: 2991235, 203501: 2528210, 203507: 3032977,
  203897: 3064440, 203903: 2528426, 203924: 2991070, 203932: 3064290, 203935: 2990992, 203937: 2993874,
  203944: 3064514, 203952: 3059319, 203954: 3059318, 203991: 3102529, 203992: 3037789, 203994: 3102530,
  203999: 3112335, 204456: 2530530, 1626145: 3135046, 1626157: 3136195, 1626162: 3133603, 1626164: 3136193,
  1626167: 3133628, 1626168: 3136196, 1626171: 3064482, 1626172: 3155535, 1626181: 2595516, 1626204: 2580365,
  1626209: 2995706, 1626220: 2583632, 1627734: 3155942, 1627739: 2991139, 1627741: 2990984, 1627742: 3913176,
  1627747: 2991043, 1627749: 3907497, 1627750: 3936299, 1627751: 3134908, 1627752: 2990962, 1627759: 3917376,
  1627777: 2990969, 1627780: 3134903, 1627783: 3149673, 1627826: 4017837, 1627827: 2578185, 1627832: 2991230,
  1627884: 3936099, 1627936: 2991350, 1628368: 4066259, 1628369: 4065648, 1628370: 4066262, 1628374: 4066336,
  1628378: 3908809, 1628379: 3913174, 1628380: 4066650, 1628381: 3908845, 1628384: 3934719, 1628386: 4066328,
  1628389: 4066261, 1628392: 4222252, 1628396: 4065673, 1628398: 3134907, 1628401: 3078576, 1628404: 3062679,
  1628415: 3155526, 1628418: 3934723, 1628436: 3064560, 1628960: 3135045, 1628963: 4277848, 1628964: 4277919,
  1628969: 3147657, 1628970: 4066383, 1628973: 3934672, 1628975: 3133635, 1628976: 4277847, 1628978: 3934673,
  1628983: 4278073, 1628989: 4066372, 1628991: 4277961, 1628997: 3138160, 1629001: 4066436, 1629004: 3133602,
  1629006: 4065663, 1629008: 4278104, 1629011: 4351852, 1629012: 4277811, 1629013: 3914044, 1629014: 4351851,
  1629018: 4277843, 1629020: 4278077, 1629021: 3150844, 1629023: 4278078, 1629026: 3133626, 1629027: 4277905,
  1629028: 4278129, 1629029: 3945274, 1629048: 4348700, 1629057: 4066211, 1629060: 4066648, 1629111: 3146557,
  1629130: 3157465, 1629162: 3134916, 1629216: 3137259, 1629605: 3904625, 1629611: 3907823, 1629614: 4395712,
  1629618: 4398390, 1629622: 4065778, 1629627: 4395628, 1629628: 4395625, 1629630: 4279888, 1629631: 4065732,
  1629632: 4395651, 1629636: 4396907, 1629637: 4397077, 1629638: 4278039, 1629639: 4395725, 1629640: 4395723,
  1629645: 4397140, 1629646: 4397886, 1629651: 4278067, 1629652: 4397020, 1629655: 4278049, 1629656: 4397014,
  1629660: 4065733, 1629661: 3138196, 1629673: 4277956, 1629674: 4397424, 1629675: 4396971, 1629680: 3907498,
  1629684: 4066218, 1629731: 3912848, 1629750: 2596112, 1630162: 4594268, 1630163: 4432816, 1630164: 4432808,
  1630166: 4683021, 1630167: 4278355, 1630168: 4431680, 1630169: 4396993, 1630170: 4395630, 1630171: 4432822,
  1630172: 4431687, 1630173: 4431679, 1630174: 4396909, 1630178: 4431678, 1630180: 4397136, 1630182: 4432811,
  1630183: 4431671, 1630188: 4397189, 1630191: 4432810, 1630192: 4431690, 1630193: 4395724, 1630194: 4278562,
  1630198: 4395702, 1630200: 4395626, 1630202: 4066354, 1630208: 4278076, 1630217: 4066320, 1630224: 4437244,
  1630228: 4433247, 1630230: 4278594, 1630241: 4066757, 1630245: 4397002, 1630249: 4578893, 1630256: 3136777,
  1630264: 2581184, 1630311: 4592714, 1630314: 4397040, 1630529: 4277813, 1630530: 4397688, 1630532: 4566434,
  1630533: 4433137, 1630538: 4592492, 1630540: 4431823, 1630543: 4432170, 1630544: 4432819, 1630545: 4432847,
  1630549: 4432194, 1630551: 4432907, 1630552: 4701230, 1630557: 4280151, 1630558: 4278053, 1630559: 4066457,
  1630560: 4432174, 1630567: 4433134, 1630568: 4277951, 1630570: 4431675, 1630572: 4278580, 1630573: 4065804,
  1630577: 4592479, 1630578: 4871144, 1630579: 4277922, 1630581: 4871145, 1630583: 4593125, 1630590: 4431785,
  1630591: 4432165, 1630592: 4431714, 1630595: 4432166, 1630596: 4432158, 1630598: 4397183, 1630611: 4997536,
  1630619: 4701208, 1630631: 4277869, 1630643: 4065731, 1630658: 4397204, 1630692: 4278402, 1630695: 4066399,
  1630696: 4066993, 1630700: 4869342, 1630702: 4868423, 1630703: 4683678, 1631094: 4432573, 1631095: 4432639,
  1631096: 4433255, 1631097: 4683634, 1631099: 4594327, 1631104: 4683935, 1631105: 4433621, 1631106: 4433192,
  1631107: 4997528, 1631108: 4432582, 1631114: 4593803, 1631117: 4433136, 1631119: 4432823, 1631121: 4576086,
  1631123: 4280245, 1631124: 4432181, 1631126: 4433144, 1631127: 4433618, 1631128: 4431767, 1631131: 4432827,
  1631133: 4432446, 1631157: 4591725, 1631159: 5044385, 1631165: 4702177, 1631166: 4431695, 1631169: 4687718,
  1631170: 4432848, 1631172: 4997526, 1631199: 4397251, 1631200: 4594326, 1631204: 4432107, 1631207: 4433159,
  1631212: 4576087, 1631215: 4997530, 1631217: 4433249, 1631218: 4431684, 1631221: 4278585, 1631222: 4592691,
  1631230: 4870562, 1631245: 4592829, 1631248: 4593841, 1631250: 4397233, 1631255: 4997538, 1631260: 4397475,
  1631288: 4278572, 1631321: 5081727, 1631323: 3899664, 1631342: 4279318, 1631457: 4593034, 1641705: 5104157,
  1641706: 4433287, 1641707: 4684806, 1641708: 4684740, 1641709: 4684742, 1641710: 4712849, 1641711: 5106258,
  1641712: 5099752, 1641713: 5105550, 1641715: 5105592, 1641716: 5106060, 1641717: 4683692, 1641718: 4433627,
  1641722: 4683750, 1641723: 4683736, 1641724: 5105806, 1641729: 5105839, 1641730: 4712896, 1641731: 5104155,
  1641736: 4432187, 1641737: 5105637, 1641738: 4431752, 1641739: 4431736, 1641740: 4432247, 1641744: 4600663,
  1641747: 4433607, 1641750: 4576060, 1641759: 5106283, 1641761: 4702670, 1641763: 5105553, 1641764: 4709138,
  1641765: 4595400, 1641767: 4433076, 1641771: 4398207, 1641775: 4683689, 1641778: 4395650, 1641780: 4433569,
  1641783: 4702382, 1641790: 4701225, 1641796: 4601025, 1641807: 4702134, 1641809: 4397689, 1641824: 4711294,
  1641842: 4683771, 1641854: 4701233, 1641869: 4397784, 1641871: 4066268, 1641989: 4397449, 1642066: 4431772,
  1642258: 5211175, 1642259: 5160992, 1642260: 5159925, 1642261: 4897943, 1642262: 4895758, 1642263: 4711272,
  1642264: 4845367, 1642266: 4684272, 1642267: 4845374, 1642268: 4683766, 1642269: 4433188, 1642270: 5105565,
  1642271: 4684793, 1642272: 4683778, 1642273: 5174563, 1642274: 5061589, 1642275: 5211176, 1642276: 5105623,
  1642277: 5157066, 1642278: 4433225, 1642281: 4683747, 1642284: 4917149, 1642285: 4433083, 1642345: 4601023,
  1642346: 4888725, 1642347: 4432241, 1642348: 4711297, 1642349: 4900671, 1642350: 4698719, 1642352: 4431786,
  1642353: 4845363, 1642355: 4683774, 1642357: 4713010, 1642358: 5170947, 1642359: 5211983, 1642363: 4702384,
  1642366: 4593016, 1642367: 5107897, 1642377: 5112087, 1642382: 4592435, 1642383: 4896372, 1642384: 4592857,
  1642389: 4592979, 1642394: 5075626, 1642400: 4431734, 1642403: 5107818, 1642404: 4700852, 1642419: 4431893,
  1642434: 5177362, 1642449: 4397882, 1642450: 5107199, 1642461: 4592427, 1642484: 4431941, 1642502: 4897449,
  1642504: 4397114, 1642578: 5106708, 1642615: 4279143, 1642843: 5041939, 1642844: 5037871, 1642845: 5124612,
  1642846: 4873138, 1642847: 5144091, 1642848: 5238230, 1642849: 5279130, 1642851: 5061575, 1642852: 4869780,
  1642853: 5105977, 1642854: 4873201, 1642855: 5242496, 1642856: 5175643, 1642857: 5214640, 1642859: 5239561,
  1642860: 5144126, 1642862: 5239590, 1642863: 5203685, 1642864: 5175647, 1642865: 5175737, 1642866: 5279133,
  1642867: 5093267, 1642868: 5061568, 1642873: 4702745, 1642874: 5107173, 1642875: 4898371, 1642876: 5060631,
  1642877: 4432185, 1642878: 5023693, 1642879: 5242502, 1642880: 4697268, 1642881: 5214989, 1642882: 4683742,
  1642883: 4602025, 1642885: 5289900, 1642889: 4873090, 1642892: 5241364, 1642905: 5217746, 1642907: 4903027,
  1642910: 4593043, 1642911: 5157587, 1642912: 5061585, 1642914: 4781746, 1642918: 4702656, 1642920: 4702352,
  1642927: 4432586, 1642928: 4433174, 1642942: 4683934, 1642948: 4433629, 1642949: 5108024, 1642954: 4897262,
  1642959: 4706557, 1642962: 5037873, 1642964: 4684208, 1643018: 4433149, 1643022: 4683730, 1643024: 4702972,
  1643052: 5174655, 1643113: 4702099, 1643133: 4596528, 1643257: 4703889, 1643265: 4684682, 1643407: 5142718,
  1643408: 5041955, 1643409: 5041935, 1643410: 5095151, 1643411: 5142620, 1643412: 5149077, 1643413: 5254165,
  1643414: 5101761, 1643415: 5082206, 1643416: 5142621, 1643417: 5164559, 1643418: 5113969, 1643419: 5281370,
  1643509: 5041951, 1643510: 5231919, 1643512: 5149115, 1643515: 5060701, 1643516: 4873153, 1643517: 4848625,
  1643520: 5041953, 1643530: 5174983, 1643536: 5258459, 1643538: 4870564, 1643542: 5105809, 1643544: 5106262,
  1643547: 5279129, 1643548: 5105626, 1643551: 5107968, 1643552: 5105854, 1643553: 5107157, 1643555: 4703115,
  1643558: 4432737, 1643567: 5106058, 1643568: 5105832, 1643570: 5105837, 1643572: 4684443, 1643576: 5105337,
  1643588: 5106040, 1643589: 4838721, 1643590: 5105841, 1643591: 5105555, 1643595: 4683860, 1643621: 4837356,
  1643624: 4565698, 1643633: 4703396, 1643637: 4898010, 1643640: 5106261, 1643717: 5105800, 1643721: 5105817,
  1643738: 4712862, 1643813: 4065813
};
async function sharePortrait(id) {
  const local = await shareImage(`/.card-cache/2026-27/${id}.png`);
  if (local) return local;
  const athlete = sharePhotoIds[id];
  if (!athlete) return null;
  const league = id === 1642578 || id === 1643572 ? 'mens-college-basketball' : 'nba';
  return shareImage(`https://a.espncdn.com/i/headshots/${league}/players/full/${athlete}.png`);
}

// Canvas exports need same-origin artwork. These are NBA primary logo.svg
// variants for the 2026-27 season, selected for the court background.
function shareTeamLogo(t) {
  return shareImage(localMark(t.ab, inkOn(t.c1) === '#fff' ? 'D' : 'L'));
}

function shareImage(url) {
  return new Promise(resolve => {
    const img = new Image();
    const finish = value => {
      clearTimeout(timer);
      img.onload = img.onerror = null;
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), 2500);
    img.crossOrigin = 'anonymous';
    img.onload = () => finish(img.naturalWidth > 1 && img.naturalHeight > 1 ? img : null);
    img.onerror = () => finish(null);
    img.src = url;
  });
}

function drawSharePortrait(x, img, p, t, HF, BF, stint) {
  x.save();
  x.beginPath();
  x.moveTo(912, 0); x.lineTo(1200, 0); x.lineTo(1200, 597); x.lineTo(832, 597); x.closePath();
  x.clip();
  x.fillStyle = t.c1; x.fillRect(830, 0, 370, 597);
  const light = x.createRadialGradient(1030, 165, 8, 1030, 165, 290);
  light.addColorStop(0, '#ffffff52'); light.addColorStop(1, '#ffffff00');
  x.fillStyle = light; x.fillRect(830, 0, 370, 597);
  const height = 416, width = height * img.naturalWidth / img.naturalHeight;
  x.drawImage(img, 1030 - width / 2, 48, width, height);
  const fade = x.createLinearGradient(0, 322, 0, 464);
  fade.addColorStop(0, '#10121800'); fade.addColorStop(1, '#101218');
  x.fillStyle = fade; x.fillRect(830, 322, 370, 275);
  x.textAlign = 'center'; x.fillStyle = '#fff';
  x.font = `800 32px ${HF}`;
  x.fillText(`${t.city} ${t.name}`.toUpperCase(), 1025, 485, 300);
  const pos = ({ PG: 'Point guard', SG: 'Shooting guard', SF: 'Small forward', PF: 'Power forward', C: 'Center' })[pos5(p)];
  x.font = `600 22px ${BF}`; x.fillStyle = '#dfe3eb';
  const details = stint ? [pos, p.ht ? String(p.ht).replace('-', '′') + '″' : ''] : [p.num != null && p.num !== '' ? '#' + p.num : '', pos, p.ht ? String(p.ht).replace('-', '′') + '″' : '', p.age ? 'Age ' + p.age : ''];
  x.fillText(details.filter(Boolean).join('  ·  '), 1025, 524, 300);
  x.restore();
}

/* ===== Pictures to post: every card is drawn from one template (black scoreboard, block capitals, amber numbers, orange percentile bars, hardwood panel).
   Drawn on a canvas. Lettering comes from the site's own font files in fonts/ar-*.woff2, with Barlow as the fallback. */
let shareFontsP = null;
const shareFonts = () => shareFontsP ||= Promise.all([['SM Cond', 'ar-c900', 900], ['SM Wide', 'ar-x600', 600], ['SM Text', 'ar-500', 500], ['SM Text', 'ar-700', 700]].map(async ([f, n, w]) => {
  try { const ff = new FontFace(f, `url(fonts/${n}.woff2)`, { weight: String(w) }); await ff.load(); document.fonts.add(ff); } catch (e) { }
})).then(() => Promise.all([document.fonts.load('800 60px "Barlow Condensed"'), document.fonts.load('600 26px Barlow')]).catch(() => { }));
function shareKit() {
  const W = 1200, H = 675, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d');
  const CF = '"SM Cond", "Barlow Condensed", Barlow, system-ui, sans-serif', XF = '"SM Wide", Barlow, system-ui, sans-serif', TF = '"SM Text", Barlow, system-ui, sans-serif';
  // Resolve light-dark() on the page before painting the standalone PNG.
  const probe = document.createElement('span');
  probe.hidden = true;
  document.body.append(probe);
  const color = key => {
    probe.style.color = 'var(--' + key + ')';
    x.fillStyle = getComputedStyle(probe).color;
    return x.fillStyle;
  };
  const K = { W, H, c, x, BG: color('bg'), INK: color('ink'), MUTE: color('mute'),
    SOFT: color('mute'), OR: color('hot'), AMB: color('sand'), TRK: color('line'),
    TILE: color('card'), LINE: color('line'), DIM: color('mute') };
  probe.remove();
  K.cf = s => `900 ${s}px ${CF}`; K.tf = (s, w = 500) => `${w} ${s}px ${TF}`; K.xf = s => `600 ${s}px ${XF}`;
  K.lum = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return .3; const n = parseInt(m[1], 16); return (.299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255)) / 255; };
  K.on = h => K.lum(h) > .6 ? '#17120e' : '#ffffff';
  K.light = K.lum(K.BG) > .5;
  K.tint = (c1, c2) => {
    if (K.light) return [c1, c2].find(c => c && K.lum(c) < .42) || K.INK;
    const color = [c1, c2].find(c => c && K.lum(c) > .3) || K.MUTE;
    if (K.lum(color) >= .55 || !/^#[0-9a-f]{6}$/i.test(color)) return color;
    const lift = (.55 - K.lum(color)) / (1 - K.lum(color));
    return color.replace(/[0-9a-f]{2}/gi, hex => Math.round(parseInt(hex, 16) * (1 - lift) + 255 * lift).toString(16).padStart(2, '0'));
  };
  K.fit = (s, w) => { s = String(s); if (x.measureText(s).width <= w) return s; while (s.length > 1 && x.measureText(s + '…').width > w) s = s.slice(0, -1); return s.trimEnd() + '…'; };
  K.wrap = (s, w, n) => { const L = []; let l = ''; for (const wd of String(s).split(' ')) { const u = l ? l + ' ' + wd : wd; if (x.measureText(u).width > w && l) { L.push(l); l = wd; } else l = u; } L.push(l); if (L.length > n) { L.length = n; L[n - 1] = K.fit(L[n - 1] + ' …', w); } return L.filter(Boolean); };
  K.txt = (s, px, py, font, col, align = 'left') => { x.font = font; x.fillStyle = col; x.textAlign = align; x.fillText(String(s), px, py); x.textAlign = 'left'; };
  K.fitFont = (s, max, min, w, mk = K.cf) => { let f = max; for (; f > min; f -= 2) { x.font = mk(f); if (x.measureText(String(s)).width <= w) break; } x.font = mk(f); return f; };
  // wide capitals with open tracking, drawn a letter at a time so it looks the same in every browser
  K.cap = (s, px, py, size, col, align = 'left', maxW) => {
    x.font = K.xf(size); s = String(s ?? '').toUpperCase(); const sp = size * .15, wd = t => [...t].reduce((a, ch) => a + x.measureText(ch).width + sp, 0) - sp;
    if (maxW && wd(s) > maxW) { while (s.length > 1 && wd(s + '…') > maxW) s = s.slice(0, -1).trimEnd(); s += '…'; }
    const w = s ? wd(s) : 0; let cx = align === 'right' ? px - w : align === 'center' ? px - w / 2 : px; x.fillStyle = col; x.textAlign = 'left';
    for (const ch of s) { x.fillText(ch, cx, py); cx += x.measureText(ch).width + sp; } return w;
  };
  K.rr = (X, Y, w, h, r) => { x.beginPath(); x.roundRect ? x.roundRect(X, Y, w, h, r) : x.rect(X, Y, w, h); };
  K.bg = () => { x.fillStyle = K.BG; x.fillRect(0, 0, W, H); x.textBaseline = 'alphabetic'; };
  // the Stat Merchant mark, the same drawing as the site header
  K.logo = (px, py, size) => {
    x.save(); x.translate(px, py); x.scale(size / 64, size / 64); x.lineCap = 'butt'; x.lineJoin = 'miter';
    x.beginPath(); x.arc(31, 34, 25, 0, 7); x.fillStyle = '#e2671d'; x.fill(); x.strokeStyle = '#17120e'; x.lineWidth = 3;
    try { x.stroke(new Path2D('M31 9v50M15 15c10 10 10 28 0 38M47 15c-10 10-10 28 0 38')); } catch (e) { }
    const z = () => { x.beginPath(); x.moveTo(7, 45); x.lineTo(21, 34); x.lineTo(30, 42); x.lineTo(44, 24); x.lineTo(53, 13); x.stroke(); };
    x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#17120e'; x.lineWidth = 9; z(); x.strokeStyle = '#fff'; x.lineWidth = 4.5; z();
    x.beginPath(); x.arc(53, 13, 8, 0, 7); x.fillStyle = '#c8281f'; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 3; x.stroke(); x.restore();
  };
  // top line: mark and name on the left, what the card covers on the right
  K.head = (kicker, right = W - 40) => {
    K.logo(38, 24, 40); x.font = K.cf(30); x.textAlign = 'left'; x.fillStyle = K.INK; x.fillText('STAT', 86, 56); const w = x.measureText('STAT').width; x.fillStyle = K.OR; x.fillText('MERCHANT', 86 + w, 56);
    const lw = 86 + w + x.measureText('MERCHANT').width; if (kicker) { const room = right - lw - 36, wd = (t, z) => { x.font = K.xf(z); return [...String(t).toUpperCase()].reduce((n, ch) => n + x.measureText(ch).width + z * .15, 0); }; let k = String(kicker), z = 12.5; if (wd(k, z) > room) k = k.replace(/,? regular season\b/i, ''); if (wd(k, 10) > room) k = k.replace(/, \d+ games? .+ missed$/i, ''); while (z > 10 && wd(k, z) > room) z -= .5; K.cap(k, right, 51, z, K.MUTE, 'right', room); }
  };
  K.foot = (left, right = W - 40) => { const w = K.cap('statmerchant.net', right, H - 27, 14, K.INK, 'right'); if (left) K.cap(left, 40, H - 27, 12.5, K.MUTE, 'left', right - w - 80); };
  K.bar = (px, py, w, q, col = K.OR, h = 6) => { x.fillStyle = K.TRK; x.fillRect(px, py, w, h); if (q != null) { x.fillStyle = col; x.fillRect(px, py, Math.max(4, w * Math.min(100, Math.max(0, q)) / 100), h); } };
  K.wood = (px, py, w, h) => { x.fillStyle = '#d8a160'; x.fillRect(px, py, w, h); x.fillStyle = 'rgba(94,52,12,.16)'; for (let i = px + 38; i < px + w; i += 78) x.fillRect(i, py, 2, h); };
  K.duo = (c1, c2) => { c1 = c1 || '#e8641b'; c2 = c2 || '#17120e'; const num = [c2, '#17120e', '#ffffff'].find(h => Math.abs(K.lum(h) - K.lum(c1)) > .22) || '#17120e'; return { key: c1, num, stroke: K.lum(num) > .8 ? '#17120e' : '#ffffff', band: [c2, c1].find(h => K.lum(h) < .32) || '#17120e' }; };
  K.shot = async id => { try { if (typeof sharePortrait !== 'function' || !id) return null; let im = await sharePortrait(+id); if (!im && typeof sharePhotoIds !== 'undefined' && sharePhotoIds[+id]) im = await sharePortrait(+id); return im || null; } catch (e) { return null; } };   // a slow first load gets one more try
  K.face = (img, cx, cy, r, bgc) => { x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.closePath(); x.fillStyle = bgc || K.TRK; x.fill(); x.clip(); const s = 2 * r / img.naturalHeight * 1.12, w = img.naturalWidth * s, h = img.naturalHeight * s; x.drawImage(img, cx - w / 2, cy - r + 1, w, h); x.restore(); x.save(); x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 1.5; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); x.restore(); };
  // a piece of hardwood with a painted key in the team's colour, the big number or letters on it, and the player in front
  K.court = (PX, PY, PW, PH, o) => {
    // real half-court proportions, baseline at the top: lane 16 ft wide and 19 ft deep, free-throw circle 6 ft, three-point arc 23.75 ft from the hoop
    const d = K.duo(o.c1, o.c2), s = PW / 390, ft = 11.5 * s * (o.img ? 1 : 1.3), mid = PX + PW / 2, kw = 16 * ft, kh = 19 * ft, FH = o.l1 ? (o.l2 ? 84 : 62) : 0, floor = PY + PH - FH;
    x.save(); x.beginPath(); x.rect(PX, PY, PW, PH); x.clip();
    const full = PW >= 360 && PH >= 500;
    if (full) {
      const wash = x.createLinearGradient(PX, PY, PX + PW, PY + PH);
      wash.addColorStop(0, d.key); wash.addColorStop(1, '#141210');
      x.fillStyle = wash; x.fillRect(PX, PY, PW, PH);
      x.save(); x.globalAlpha = .20;
    } else K.wood(PX, PY, PW, PH);
    // Low-contrast marks need the team's darker secondary color for contrast.
    x.fillStyle = o.logo && ['HOU', 'MIA', 'MEM'].includes(o.ab) ? o.c2 : d.key; x.fillRect(mid - kw / 2, PY, kw, kh); x.strokeStyle = '#fff'; x.lineWidth = Math.max(2.5, 5 * s); x.lineJoin = 'miter';
    x.beginPath(); x.moveTo(mid - kw / 2, PY); x.lineTo(mid - kw / 2, PY + kh); x.lineTo(mid + kw / 2, PY + kh); x.lineTo(mid + kw / 2, PY); x.stroke();
    x.beginPath(); x.arc(mid, PY + kh, 6 * ft, 0, Math.PI); x.stroke();
    { const R = 23.75 * ft, hy = PY + 5.25 * ft, cx = 22 * ft, a = Math.acos(Math.min(1, cx / R)); x.beginPath(); x.moveTo(mid + cx, PY); x.lineTo(mid + cx, hy + R * Math.sin(a)); x.arc(mid, hy, R, a, Math.PI - a); x.lineTo(mid - cx, PY); x.stroke(); }
    if (full) {
      x.restore();
      x.fillStyle = o.c2 || K.OR; x.fillRect(PX, PY, 6, PH);
    }
    // the number or letters painted inside the lane
    if (o.logo) {
      if (full) {
        x.fillStyle = '#141210bb';
        x.beginPath(); x.arc(mid, PY + kh / 2 - (o.img ? 10 * s : 0), kw * .48, 0, Math.PI * 2); x.fill();
      }
      const size = Math.min(kw - 24 * s, kh - 34 * s);
      const scale = size / Math.max(o.logo.naturalWidth, o.logo.naturalHeight);
      const w = o.logo.naturalWidth * scale, h = o.logo.naturalHeight * scale;
      x.save();
      x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 12 * s; x.shadowOffsetY = 3 * s;
      x.drawImage(o.logo, mid - w / 2, PY + (kh - h) / 2 - (o.img ? 10 * s : 0), w, h);
      x.restore();
    }
    const big = o.logo ? '' : String(o.big ?? ''); if (big) { const ink = K.on(d.key), edge = [o.c2, o.c1, '#17120e'].find(h => h && Math.abs(K.lum(h) - K.lum(ink)) > .4 && Math.abs(K.lum(h) - K.lum(d.key)) > .08) || null;
      const fs = Math.min(K.fitFont(big, 400 * s, 30 * s, kw - 30 * s), (kh - 44 * s) / .72); x.font = K.cf(fs); const by = PY + (kh + fs * .72) / 2 + 2 * s; x.textAlign = 'center'; x.lineJoin = 'round';
      if (edge) { x.lineWidth = Math.max(3, fs * .05); x.strokeStyle = edge; x.strokeText(big, mid, by); } x.fillStyle = ink; x.fillText(big, mid, by); x.textAlign = 'left'; }
    if (o.img) { const hh = Math.min(PH - FH - 60 * s, (o.tall ? 404 : 352) * s), ww = o.img.naturalWidth / o.img.naturalHeight * hh; x.save(); x.shadowColor = 'rgba(40,18,0,.5)'; x.shadowBlur = 26 * s; x.shadowOffsetY = 6 * s; x.drawImage(o.img, mid - ww / 2, floor - hh, ww, hh); x.restore(); }
    if (FH) { x.fillStyle = d.band; x.fillRect(PX, floor, PW, FH); const ink = K.on(d.band); K.fitFont(String(o.l1).toUpperCase(), 30, 18, PW - 36); x.fillStyle = ink; x.textAlign = 'center'; x.fillText(String(o.l1).toUpperCase(), mid, floor + (o.l2 ? 41 : 42)); if (o.l2) { x.font = K.tf(16); x.globalAlpha = .86; x.fillText(K.fit(o.l2, PW - 36), mid, floor + 64); x.globalAlpha = 1; } x.textAlign = 'left'; }
    x.restore();
  };
  // Anonymous CORS loads fail closed, so a blocked logo leaves the abbreviation.
  K.mark = t => t && !t.old ? shareTeamLogo(t) : null;
  K.done = () => new Promise(r => c.toBlob(r, 'image/png'));
  return K;
}
const SHARE_LONG = { PTS: 'Points', REB: 'Rebounds', AST: 'Assists', STL: 'Steals', BLK: 'Blocks', TOV: 'Turnovers', '3PM': 'Threes made', 'FG%': 'Field goal %', '3P%': 'Three-point %', 'FT%': 'Free throw %', 'TS%': 'True shooting %', MIN: 'Minutes', '+/-': 'Plus-minus', GP: 'Games', G: 'Games' };
/* One subject (a player, a team, or neither) with its numbers: name in block capitals, up to four big tiles, up to eight small stats, hardwood panel on the right. */
function shareSubject(K, o) {
  const { x, W, H } = K, X0 = 40, CW = o.panel ? 734 : W - 80, bot = H - 58;
  K.bg(); if (o.panel) K.court(810, 0, W - 810, H, o.panel); K.head(o.kicker, o.panel ? 774 : W - 40);
  let y = 100; if (o.over) { K.cap(o.over, X0, y, 12.5, o.tint || K.MUTE, 'left', CW); y += 14; } else y -= 8;
  // the name: one line if it fits large, else two
  const F = (o.figs || []).slice(0, 11), nH = F.length > 4 ? 3 : F.length, hero = F.slice(0, nH), small = F.slice(nH), big = !o.sub && !o.head;
  const T = String(o.title || '').toUpperCase(); x.font = K.cf(big ? 100 : 78);
  let L = [T], fs; const one = K.fitFont(T, big ? 100 : 78, 10, CW);
  if (one >= (big && T.includes(' ') ? 999 : 60)) fs = one; else { const ws = T.split(' '); let best = null; for (let i = 1; i < ws.length; i++) { const a = ws.slice(0, i).join(' '), b = ws.slice(i).join(' '); x.font = K.cf(100); const m = Math.max(x.measureText(a).width, x.measureText(b).width); if (!best || m < best.m) best = { m, a, b }; } if (best) { L = [best.a, best.b]; fs = Math.max(K.fitFont(best.a, big ? 100 : 76, 40, CW), 0); fs = Math.min(fs, K.fitFont(best.b, big ? 100 : 76, 40, CW)); } else fs = Math.max(one, 40); }
  x.font = K.cf(fs); x.fillStyle = K.INK; for (const l of L) { y += fs * (l === L[0] ? .78 : .86); x.fillText(K.fit(l, CW), X0 - 2, y); }
  y += 8;
  if (o.sub) { y += 24; K.cap(o.sub, X0, y, 14, K.AMB, 'left', CW); }
  if (o.head) { x.font = K.tf(F.length ? 22 : 30); const hl = K.wrap(o.head, CW, F.length ? 2 : 6), lh = F.length ? 30 : 42; y += F.length ? 8 : 16; for (const l of hl) { y += lh; K.txt(l, X0, y, K.tf(F.length ? 22 : 30), F.length ? K.SOFT : K.INK); } }
  let bars = false;
  if (F.length) {
    y += 22; const rowsS = Math.min(2, Math.ceil(small.length / 4)), gap = 12;
    let sRows = rowsS, sH = r => r ? r * 62 + (r - 1) * 12 + 20 : 0; if (bot - y - sH(sRows) < 112 && sRows > 1) sRows = 1; if (bot - y - sH(sRows) < 104) sRows = 0;
    const hh = Math.max(96, Math.min(small.length ? 154 : 196, bot - y - sH(sRows))), spare = Math.max(0, bot - y - hh - sH(sRows)), tw = (CW - gap * (hero.length - 1)) / hero.length, nf = Math.max(40, Math.min(small.length ? 82 : 112, hh - 72));
    y += Math.min(34, spare * .4); hero.forEach((f, i) => { const tx = X0 + i * (tw + gap); x.save(); K.rr(tx, y, tw, hh, 12); x.clip();
      x.fillStyle = K.TILE; x.fillRect(tx, y, tw, hh);
      x.fillStyle = K.OR; x.fillRect(tx, y, tw, 5); x.restore();
      K.cap(SHARE_LONG[String(f.l).toUpperCase()] || f.l, tx + 16, y + 29, 14.5, K.INK, 'left', tw - 32);
      const v = String(f.v), s = K.fitFont(v, nf, 28, tw - 32); x.fillStyle = K.AMB; x.fillText(v, tx + 14, y + 36 + nf * .76 + (nf - s) * -.2);
      const by = y + hh - 38; if (f.q != null) { K.bar(tx + 16, by, tw - 32, f.q, K.AMB); bars = true; }
      if (f.n && String(f.n).toLowerCase() !== String(SHARE_LONG[String(f.l).toUpperCase()] || f.l).toLowerCase()) K.txt(K.fit((x.font = K.tf(15), String(f.n)), tw - 32), tx + 16, y + hh - 13, K.tf(15), K.SOFT); });
    y += hh + 20 + Math.min(16, spare * .2); const rg = 74 + (sRows > 1 ? Math.min(14, spare * .25) : 0);
    const S = small.slice(0, sRows * 4), per = Math.min(4, Math.max(1, S.length)), sw = (CW - 22 * (per - 1)) / per;
    S.forEach((f, i) => { const sx = X0 + (i % per) * (sw + 22), sy = y + Math.floor(i / per) * rg; x.fillStyle = K.LINE; x.fillRect(sx, sy - 3, sw, 2); x.font = K.cf(34); const v = String(f.v), vf = K.fitFont(v, 34, 20, sw * .62), vw = x.measureText(v).width; x.fillStyle = K.INK; x.textAlign = 'right'; x.fillText(v, sx + sw, sy + 28); x.textAlign = 'left';
      { const lab = String(f.l).toUpperCase(), room = sw - vw - 10, wd = z => { x.font = K.xf(z); return [...lab].reduce((a, ch) => a + x.measureText(ch).width + z * .15, 0); }; K.cap(f.l, sx, sy + 27, [16, 14.5, 13, 11.5, 10, 9].find(z => wd(z) <= room) || 9, K.INK, 'left', room); }
      if (f.q != null) { K.bar(sx, sy + 36, sw, f.q); bars = true; }
      if (f.n) K.txt(K.fit((x.font = K.tf(12.5), String(f.n)), sw), sx, sy + 57, K.tf(12.5), K.MUTE); });
  }
  K.foot(bars ? 'Bars show league percentile' : o.foot || '', o.panel ? 774 : W - 40);
}
/* a team's game: the score on two tiles in the teams' colours over the top performers */
async function gameImage(a) {
  await shareFonts(); const K = shareKit(), { x, W, H } = K, g = a.gc;
  const T = D.T[g.tm] || { ab: g.tm, name: g.tm, city: '', c1: '#e8641b', c2: '#2146b8' }, O = D.T[g.opp] || { ab: g.opp, name: g.opp, city: '', c1: '#2146b8', c2: '#e8641b' };
  K.bg(); K.head(a.kicker);
  const TY = 80, TH = 150, tile = (left, t, score, won, rec) => { const tx = left ? 40 : W / 2 + 14, tw = W / 2 - 54, col = K.tint(t.c1, t.c2); x.fillStyle = K.TILE; x.fillRect(tx, TY, tw, TH); x.fillStyle = t.c1; x.fillRect(tx, TY, tw, 6); if (K.lum(t.c1) < .12) { x.fillStyle = col; x.fillRect(tx, TY, tw, 2); }
    K.cap(`${left ? (g.home ? 'Home' : 'Away') : (g.home ? 'Away' : 'Home')}${rec ? ', ' + rec : ''}`, tx + 20, TY + 36, 12, K.MUTE);
    const sc = String(score); x.font = K.cf(118); const sw = x.measureText(sc).width; x.fillStyle = won ? K.AMB : K.DIM; x.textAlign = 'right'; x.fillText(sc, tx + tw - 18, TY + TH - 22); x.textAlign = 'left';
    const nm = String(t.name).toUpperCase(); K.fitFont(nm, 50, 26, tw - sw - 56); x.fillStyle = K.INK; x.fillText(K.fit(nm, tw - sw - 56), tx + 18, TY + 92); if (t.city) K.txt(K.fit((x.font = K.tf(18), t.city), tw - sw - 56), tx + 20, TY + 122, K.tf(18), K.SOFT); };
  tile(true, T, g.ts, g.win, g.rec); tile(false, O, g.os, !g.win, g.orec);
  { const lab = `${g.live ? 'Live' : 'Final'}${g.ot ? '/' + (g.ot > 1 ? g.ot : '') + 'OT' : ''}`; x.font = K.xf(12); const w = K.cap(lab, -999, -999, 12, K.INK) + 26, cx = W / 2, cy = TY + TH; x.fillStyle = K.BG; K.rr(cx - w / 2, cy - 15, w, 30, 4); x.fill(); x.strokeStyle = K.LINE; x.lineWidth = 2; x.stroke(); K.cap(lab, cx, cy + 5, 12, g.live ? '#ff5a4d' : K.INK, 'center'); }
  let y = TY + TH + 52; K.txt(K.fit((x.font = K.cf(30), `${String(T.name).toUpperCase()} TOP PERFORMERS`), W - 80), 40, y, K.cf(30), K.INK);
  const R = g.rows.slice(0, 6), mx = Math.max(1, ...R.map(r => r.pts)), colx = { min: 580, pts: 684, reb: 772, ast: 856, fg: 958, f3: 1054, pm: 1160 }, FC = await Promise.all(R.map(r => K.shot(r.id))), faces = FC.some(Boolean), nx = faces ? 100 : 56;
  y += 34; K.cap('Player', nx, y, 11.5, K.MUTE); for (const [k, l] of [['min', 'MIN'], ['pts', 'PTS'], ['reb', 'REB'], ['ast', 'AST'], ['fg', 'FG'], ['f3', '3P'], ['pm', '+/-']]) K.cap(l, colx[k], y, 11.5, K.MUTE, 'right'); x.fillStyle = K.OR; x.fillRect(40, y + 10, W - 80, 3);
  const RH = 42; y += 14; R.forEach((r, i) => { const top = y + i * RH, base = top + 30; if (i % 2 === 0) { x.fillStyle = K.TILE; x.fillRect(40, top + 2, W - 80, RH - 2); }
    if (FC[i]) K.face(FC[i], 68, top + RH / 2 + 1, 17, T.c1); K.txt(K.fit((x.font = K.tf(23, i === 0 ? 700 : 500), r.name), colx.min - nx - 70), nx, base, K.tf(23, i === 0 ? 700 : 500), K.INK);
    x.fillStyle = K.OR; x.globalAlpha = .3; x.fillRect(colx.pts - 76, top + 8, 84 * r.pts / mx, RH - 14); x.globalAlpha = 1;
    K.txt(String(r.min), colx.min, base, K.tf(21), K.MUTE, 'right'); K.txt(String(r.pts), colx.pts, base + 2, K.cf(32), i === 0 ? K.AMB : K.INK, 'right'); K.txt(String(r.reb), colx.reb, base, K.tf(23, 700), K.INK, 'right'); K.txt(String(r.ast), colx.ast, base, K.tf(23, 700), K.INK, 'right');
    K.txt(`${r.fgm}-${r.fga}`, colx.fg, base, K.tf(21), K.SOFT, 'right'); K.txt(`${r.f3m}-${r.f3a}`, colx.f3, base, K.tf(21), K.SOFT, 'right'); K.txt(r.pm == null ? '–' : (r.pm > 0 ? '+' : '') + r.pm, colx.pm, base, K.tf(21, 700), r.pm > 0 ? (K.light ? '#006641' : '#63d08a') : r.pm < 0 ? (K.light ? '#b02132' : '#ff7a6e') : K.MUTE, 'right'); });
  if (g.tot) { const ty = y + R.length * RH + 34, P = v => (v * 100).toFixed(1) + '%', items = [['FG', `${g.tot.fgm}-${g.tot.fga}`, g.tot.fga ? P(g.tot.fgm / g.tot.fga) : ''], ['3P', `${g.tot.f3m}-${g.tot.f3a}`, g.tot.f3a ? P(g.tot.f3m / g.tot.f3a) : ''], ['REB', String(g.tot.reb), g.otot ? `opp ${g.otot.reb}` : ''], ['AST', String(g.tot.ast), g.otot ? `opp ${g.otot.ast}` : ''], ['TOV', String(g.tot.tov), g.otot ? `opp ${g.otot.tov}` : '']]; let tx = 40; tx += K.cap('Team', tx, ty, 12, K.OR) + 26;
    for (const [l, v, n] of items) { if (tx > W - 150) break; tx += K.cap(l, tx, ty, 11.5, K.MUTE) + 9; x.font = K.tf(22, 700); x.fillStyle = K.INK; x.fillText(v, tx, ty + 1); tx += x.measureText(v).width + 8; if (n) { x.font = K.tf(16); x.fillStyle = K.MUTE; x.fillText(n, tx, ty); tx += x.measureText(n).width; } tx += 26; } }
  K.foot(''); return K.done();
}
/* Comparisons, leaderboards and team answers. Returns null for a single player's own card, which answerImage draws. */
/* Who else? One game's line and the club it is in. */
async function whoCard(a) {
  await shareFonts(); const K = shareKit(), { x, W, H } = K, w = a.who, nm = String(a.title).split(':')[0].trim(), p = a.id != null && D.P.get(+a.id) || D.players.find(q => q.name === nm), t = p && D.T[p.team], X0 = 40;
  let panel = null; if (p && t) panel = { c1: t.c1, c2: t.c2, img: await K.shot(p.id), tall: 1, logo: await K.mark(t), big: t.ab, l1: `${t.city} ${t.name}` };
  const CW = panel ? 734 : W - 80, R = panel ? 774 : W - 40; K.bg(); if (panel) K.court(810, 0, W - 810, H, panel); K.head('Who else?', R);
  let y = 100; K.cap(w.when || '', X0, y, 12.5, K.MUTE, 'left', CW);
  const T = nm.toUpperCase(), fs = K.fitFont(T, 68, 34, CW); x.font = K.cf(fs); x.fillStyle = K.INK; y += fs * .8 + 8; x.fillText(K.fit(T, CW), X0 - 2, y);
  // the rarity pill
  { const s = String(w.badge || '').toUpperCase(), ps = K.fitFont(s, 36, 20, CW - 36), tw = x.measureText(s).width; y += 18; x.fillStyle = K.AMB; x.fillRect(X0, y, tw + 36, ps + 22); x.fillStyle = K.on(K.AMB); x.font = K.cf(ps); x.fillText(s, X0 + 18, y + ps * .78 + 11); y += ps + 22; }
  x.font = K.tf(22); const hl = K.wrap(a.headline || '', CW, 3); y += 12; for (const l of hl) { y += 30; K.txt(l, X0, y, K.tf(22), K.SOFT); }
  // his line that night
  y += 22; x.fillStyle = K.TILE; x.fillRect(X0, y, CW, 62); x.fillStyle = K.OR; x.fillRect(X0, y, 4, 62); K.cap('His line', X0 + 18, y + 22, 11.5, K.MUTE); { const ls = K.fitFont(w.line || '', 24, 14, CW - 36, s => K.tf(s, 700)); K.txt(w.line || '', X0 + 18, y + 49, K.tf(ls, 700), K.INK); } y += 62;
  const top = (w.top || []).slice(0, Math.max(0, Math.floor((H - 62 - y - 34) / 34)));
  if (top.length) { y += 30; K.cap('Also in the club', X0, y, 11.5, K.AMB); for (const m of top) { y += 34; x.font = K.tf(18, 700); const n1 = K.fit(m.n, 250); K.txt(n1, X0, y, K.tf(18, 700), K.INK); const nw = x.measureText(n1).width; x.font = K.tf(15); K.txt(m.d, X0 + nw + 12, y, K.tf(15), K.MUTE); const dw = x.measureText(m.d).width, lx = X0 + nw + dw + 30; x.font = K.tf(15); K.txt(K.fit(m.l, X0 + CW - lx), lx, y, K.tf(15), K.SOFT); } }
  K.foot('', R); return K.done();
}
/* Statistical twin: the two players either side of a ring, five numbers compared underneath. */
async function twinCard(a, b) {
  await shareFonts(); const K = shareKit(), { x, W, H } = K, tw = b.list[0], me = b.me; K.bg(); K.head(`Statistical twin, ${b.unit}`);
  const T = `#1 ${tw.name}`.toUpperCase(), fs = K.fitFont(T, 70, 36, W - 80); x.font = K.cf(fs); x.fillStyle = K.INK; x.fillText(T, 38, 96 + fs * .8); K.cap(tw.sub, 40, 96 + fs * .8 + 28, 13, K.AMB, 'left', W - 80);
  const cy = 318, r = 96, face = async (o, cx, col) => { const img = await K.shot(o.id); if (img) K.face(img, cx, cy, r, K.TILE); else { x.fillStyle = K.TILE; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.strokeStyle = K.LINE; x.lineWidth = 2; x.stroke(); const w = o.name.replace(/ (Jr\.?|Sr\.?|II|III|IV)$/, '').split(' '), ini = (w[0][0] + (w.length > 1 ? w.at(-1)[0] : '')).toUpperCase(); x.font = K.cf(72); x.fillStyle = col; x.textAlign = 'center'; x.fillText(ini, cx, cy + 26); x.textAlign = 'left'; }
    x.textAlign = 'center'; x.font = K.tf(21, 700); x.fillStyle = col; x.fillText(K.fit(o.name, 330), cx, cy + r + 34); x.font = K.tf(15); x.fillStyle = K.MUTE; x.fillText(K.fit(o.sub, 330), cx, cy + r + 56); x.textAlign = 'left'; };
  await face(me, 230, K.INK); await face(tw, W - 230, K.AMB);
  // the ring
  { const cx = W / 2, pct = Math.max(0, Math.min(100, parseFloat(tw.sim) || 0)); x.lineWidth = 16; x.strokeStyle = K.TRK; x.beginPath(); x.arc(cx, cy, 92, 0, 7); x.stroke(); x.save(); x.shadowColor = 'rgba(255,178,26,.55)'; x.shadowBlur = 22; x.strokeStyle = K.AMB; x.lineCap = 'round'; x.beginPath(); x.arc(cx, cy, 92, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct / 100); x.stroke(); x.restore(); x.textAlign = 'center'; x.font = K.cf(50); x.fillStyle = K.INK; x.fillText(`${tw.sim}%`, cx, cy + 12); x.textAlign = 'left'; K.cap('Similar', cx, cy + 38, 12, K.MUTE, 'center'); }
  // five numbers, his on the left, the twin's on the right
  const S = [['pts', 'PTS', 1], ['reb', 'REB', 1], ['ast', 'AST', 1], ['fg', 'FG%', 0], ['ts', 'TS%', 0]], fm = (v, d) => v == null ? '–' : d ? v.toFixed(1) : (v * 100).toFixed(1) + '%', gap = 16, cw = (W - 80 - gap * 4) / 5, y0 = 506;
  S.forEach(([k, l, d], i) => { const cx = 40 + i * (cw + gap), va = me.st[k], vb = tw.st[k], mx = Math.max(va || 0, vb || 0) || 1; x.fillStyle = K.TILE; x.fillRect(cx, y0, cw, 112); x.fillStyle = K.OR; x.fillRect(cx, y0, cw, 4); K.cap(l, cx + cw / 2, y0 + 27, 13, K.INK, 'center');
    x.font = K.cf(36); x.fillStyle = K.INK; x.textAlign = 'left'; x.fillText(fm(va, d), cx + 14, y0 + 70); x.fillStyle = K.AMB; x.textAlign = 'right'; x.fillText(fm(vb, d), cx + cw - 14, y0 + 70); x.textAlign = 'left';
    const bw = cw - 28; x.fillStyle = K.TRK; x.fillRect(cx + 14, y0 + 84, bw, 5); x.fillRect(cx + 14, y0 + 95, bw, 5); x.fillStyle = K.SOFT; x.fillRect(cx + 14, y0 + 84, bw * (va || 0) / mx, 5); x.fillStyle = K.AMB; x.fillRect(cx + 14, y0 + 95, bw * (vb || 0) / mx, 5); });
  K.foot(`${me.name} in white, ${tw.name} in amber`); return K.done();
}
const CARD_ROWS = 10;
async function cardAlt(a) {
  if (a.who && a.who.line) return whoCard(a); { const tw = (a.blocks || []).find(b => b?.t === 'twin' && b.list?.length); if (tw) return twinCard(a, tw); }
  const F = a.figs || [], B = a.blocks || [], tb = B.find(b => b?.t === 'table' && b.rows?.length), cmp = B.find(b => b?.t === 'cmp' && b.ids?.length === 2);
  let du = B.find(b => b?.t === 'duel' && b.names?.length === 2);
  const nm0 = String(a.title).split(':')[0].split(/ vs\.? /)[0].trim(), p0 = a.id != null && D.P.get(+a.id) || D.players.find(q => q.name === nm0) || D.P.get(a.playerId);
  if (!du && cmp) { const [pa, pb] = cmp.ids.map(i => D.P.get(i)); if (pa && pb) { const rows = [{ l: 'Games', a: String(pa.gp), b: String(pb.gp), fa: 1, fb: 1, w: -1 }]; for (const k of cmp.ks) { const s = D.S[k], va = s && val(pa, k), vb = s && val(pb, k); if (va == null || vb == null) continue; const mx = Math.max(Math.abs(va), Math.abs(vb)) || 1, good = s.good ?? 1; rows.push({ l: s.n, a: fmt(k, va), b: fmt(k, vb), fa: Math.max(.04, Math.abs(va) / mx), fb: Math.max(.04, Math.abs(vb) / mx), w: va === vb ? -1 : (va - vb) * good > 0 ? 0 : 1 }); } du = { names: [pa.name, pb.name], rows }; } }
  if (!du && tb && / vs\.? /.test(a.title)) { const cs = tb.cols.map(h => String(h.l ?? h)), two = cs.length === 3 && cs[1] && cs[2], ia = two ? 1 : cs.findIndex((h, i) => i > 0 && D.players.some(q => q.name === h)), ib = two ? 2 : cs.findIndex((h, i) => i > ia && ia > 0 && D.players.some(q => q.name === h)); if (ia > 0 && ib > ia) { const num = v => { const s = String(v && typeof v === 'object' ? v.v : v ?? '').replace(/[,%+$]/g, '').replace('−', '-'); return /^-?\d*\.?\d+$/.test(s) ? Math.abs(parseFloat(s)) : null; }, cvv = v => String(v && typeof v === 'object' ? v.v : v ?? ''), rows = [{ l: '', a: '', b: '', w: -1 }, ...tb.rows.map(r => { const na = num(r[ia]), nb = num(r[ib]), mx = Math.max(na || 0, nb || 0) || 1; return { l: cvv(r[0]), a: cvv(r[ia]), b: cvv(r[ib]), fa: na == null ? .5 : Math.max(.05, na / mx), fb: nb == null ? .5 : Math.max(.05, nb / mx), w: r[ia]?.b ? 0 : r[ib]?.b ? 1 : -1 }; })]; du = { names: [cs[ia], cs[ib]], rows, sub: a.headline }; } }
  if (!du && p0 && (F.length > 0 || !tb)) return null;
  if (!du && !F.length && !tb) return null;
  await shareFonts(); const K = shareKit(), { x, W, H } = K, cv = v => v && typeof v === 'object' ? v.v : v, numOf = v => { const s = String(cv(v) ?? '').replace(/[,%+$]/g, '').replace('−', '-'); return /^-?\d*\.?\d+$/.test(s) ? parseFloat(s) : null; };
  /* ----- two players side by side */
  if (du) { const P2 = du.names.map(n => D.players.find(q => q.name === n)), TR = du.rows.find(r => r.l === 'Team'), SR = du.rows.find(r => r.l === 'Season'), T2 = P2.map((p, i) => { const code = TR && String(i ? TR.b : TR.a).split('/').pop(), sy = SR && String(i ? SR.b : SR.a).match(/((?:19|20)\d\d)-\d\d/); if (code && /^[A-Z]{3}$/.test(code)) return histTeam(code, sy ? +sy[1] + 1 : 0); const o = p && oldSeasonTeam(p, { kicker: a.kicker, title: '' }); return o ? o.t : p && D.T[p.team]; }), SRV = SR ? [String(SR.a).replace('*', ''), String(SR.b).replace('*', '')] : null, PID = du.names.map((n, i) => P2[i]?.id || (typeof v4id === 'function' ? v4id(n) : null)), [PH, marks] = await Promise.all([Promise.all(PID.map(K.shot)), Promise.all(T2.map(K.mark))]);
    K.bg(); K.head(du.sub || a.kicker);
    const PY = 82, PS = 168, side = (left, i) => { const p = P2[i], t = T2[i], px = left ? 40 : W - 40 - PS, tx = left ? 40 + PS + 22 : W - 40 - PS - 22, al = left ? 'left' : 'right', mw = W / 2 - PS - 40 - 22 - 44;
      K.court(px, PY, PS, PS, { c1: t?.c1, c2: t?.c2, img: PH[i], big: !PH[i] && p ? String(p.num ?? t?.ab ?? '') : '', kh: PH[i] ? 1 : .86 });
      const parts = String(du.names[i]).split(' '), first = parts.length > 1 ? parts[0] : '', last = parts.length > 1 ? parts.slice(1).join(' ') : parts[0];
      const mark = marks[i], pad = mark ? 38 : 0;
      if (mark) {
        const scale = 32 / Math.max(mark.naturalWidth, mark.naturalHeight);
        const w = mark.naturalWidth * scale, h = mark.naturalHeight * scale;
        x.drawImage(mark, left ? tx : tx - w, PY + 25 - h / 2, w, h);
      }
      K.cap((SRV ? SRV[i] + ' ' : '') + (t ? [t.city, t.name].filter(Boolean).join(' ') : ''), tx + (left ? pad : -pad), PY + 30, 12, K.tint(t?.c1 || K.MUTE, t?.c2), al, mw - pad); K.txt(first, tx, PY + 68, K.tf(24), K.SOFT, al);
      const L = last.toUpperCase(); K.fitFont(L, 72, 34, mw); x.fillStyle = K.INK; x.textAlign = al; x.fillText(K.fit(L, mw), tx, PY + 134); x.textAlign = 'left'; };
    side(true, 0); side(false, 1); K.txt('VS', W / 2, PY + 104, K.cf(34), K.DIM, 'center');
    const R0 = du.rows.filter(r => r && r.a != null && r.b != null).slice(1), RW = SRV ? ['Games', 'PTS', 'REB', 'AST', 'FG%', '3P%', 'TS%'].map(l => R0.find(r => r.l === l)).filter(Boolean) : [], R = RW.length >= 5 ? RW : R0, top = PY + PS + 26, room = H - 58 - top, n = Math.max(1, Math.min(R.length, 7, Math.floor(room / 44))), RH = Math.min(52, room / n);
    R.slice(0, n).forEach((r, i) => { const y = top + i * RH, base = y + RH * .5 + 12, bw = 290, gap = 160; if (i % 2 === 0) { x.fillStyle = K.TILE; x.fillRect(40, y + 2, W - 80, RH - 4); }
      K.cap(r.l, W / 2, base - 7, 11.5, K.MUTE, 'center', gap * 2 - 24);
      [[r.a, r.fa ?? 1, 0], [r.b, r.fb ?? 1, 1]].forEach(([v, f, s]) => { const win = r.w === s, len = Math.max(6, bw * Math.min(1, Math.max(0, f))), bx = s ? W / 2 + gap : W / 2 - gap - len; x.fillStyle = win ? K.OR : K.TRK; x.fillRect(bx, y + RH / 2 - 4, len, 8); K.txt(K.fit((x.font = K.cf(34), String(v)), 150), s ? W - 56 : 56, base + 1, K.cf(34), win ? K.AMB : K.SOFT, s ? 'right' : 'left'); }); });
    K.foot(R.some(r => r.w === 0 || r.w === 1) ? 'Orange bar, better mark' : ''); return K.done(); }
  /* ----- numbers about a team or a subject that is not one current player */
  const subj = D.teams.find(t => a.title === `${t.city} ${t.name}` || a.title === t.name || nm0 === `${t.city} ${t.name}` || nm0 === t.name) || (p0 ? D.T[p0.team] : null);
  if (F.length) { const rest = String(a.title).includes(':') ? String(a.title).split(':').slice(1).join(':').trim() : '';
    shareSubject(K, { kicker: a.kicker, title: rest ? nm0 : a.title, sub: rest, head: a.headline, figs: F, panel: subj ? { c1: subj.c1, c2: subj.c2, ab: subj.ab, logo: await K.mark(subj), big: subj.ab, l1: `${subj.city} ${subj.name}` } : null }); return K.done(); }
  /* ----- a ranked or plain table */
  K.bg(); K.head(a.kicker); const compact = tb.rows.length > 7; let y = compact ? 65 : 74; { const T = String(a.title).toUpperCase(); let fs = K.fitFont(T, compact ? 56 : 68, compact ? 36 : 46, W - 80), tl = [T]; if (x.measureText(T).width > W - 80) { fs = compact ? 36 : 50; x.font = K.cf(fs); tl = K.wrap(T, W - 80, 2); } x.fillStyle = K.INK; for (const l of tl) { y += fs * .9; x.fillText(l, 38, y); } }
  { x.font = K.tf(22); const hl = K.wrap(a.headline || '', W - 80, tb.rows.length > 5 ? 1 : 2); y += compact ? 0 : 6; for (const l of hl) { y += 30; K.txt(l, 40, y, K.tf(22), K.SOFT); } }
  const bot = H - 58, cols = tb.cols.map(h => String(h.l ?? h)), R0 = tb.rows, isRank = i => /^#?$/.test(cols[i]) || cols[i] === 'Rank', txt = i => R0.slice(0, 5).some(r => { const v = r[i]; return v && typeof v === 'object' ? (v.p || v.lg || (typeof v.v === 'string' && numOf(v) == null)) : (typeof v === 'string' && numOf(v) == null && !/^\d+-\d+$/.test(v)); });
  const ri = cols.findIndex((_, i) => isRank(i)), ni = cols.findIndex((_, i) => i !== ri && txt(i)), name = ni >= 0 ? ni : (ri === 0 ? 1 : 0); let bi = cols.findIndex((_, i) => i !== name && i !== ri && R0[0][i] && typeof R0[0][i] === 'object' && R0[0][i].b); if (bi < 0) bi = cols.findIndex((_, i) => i > name && i !== ri && numOf(R0[0][i]) != null); if (bi < 0) bi = cols.length - 1 === name ? -1 : cols.length - 1;
  const lead = ri >= 0 ? ri : (name > 0 ? 0 : -1), longc = i => R0.slice(0, 6).some(r => String(cv(r[i]) ?? '').length > 16), rest = cols.map((_, i) => i).filter(i => i !== ri && i !== lead && i !== name && i !== bi && !longc(i)), after = rest.filter(i => i > name), ex = [...after.filter(i => i < bi).slice(-2), ...after.filter(i => i > bi)].slice(0, bi >= 0 ? 4 : 5), room = bot - y - 52, n = Math.max(1, Math.min(R0.length, CARD_ROWS)), RH = Math.min(54, room / n), R = R0.slice(0, n);
  x.font = K.tf(21); const ew = ex.map(i => Math.max(84, cols[i].length * 11.5 + 26, ...R.map(r => x.measureText(String(cv(r[i]) ?? '')).width + 30))); let right = W - 56; const pos = {}; ex.slice().reverse().forEach((i, k) => { pos[i] = right; right -= ew[ex.length - 1 - k]; }); const bx = bi >= 0 ? right : null; if (bi >= 0) right -= 190; x.font = K.cf(30); const lw = lead < 0 ? 0 : Math.max(30, ...R.map(r => x.measureText(String(cv(r[lead]) ?? '')).width)), nx = lead < 0 ? 58 : 58 + lw + 22, nw = Math.max(160, right - nx - 20);
  const subjects = R.map(r => {
    const v = r[name], id = v?.p?.id || v?.lg || /^#p-([0-9]+)$/.exec(v?.h)?.[1];
    const player = v?.p || D.P.get(+id);
    const team = player ? D.T[player.team] : D.teams.find(t => t.name === cv(v) || t.city + ' ' + t.name === cv(v));
    return { id, team };
  });
  const FC = await Promise.all(subjects.map(({id, team}) => id ? K.shot(id) : K.mark(team)));
  const nums = bi >= 0 ? R.map(r => numOf(r[bi])) : [], bars = nums.length && nums.every(v => v != null && v >= 0), mx = bars ? Math.max(...nums) || 1 : 1; let ty = y + 36;
  if (lead >= 0 && lead !== ri) K.cap(cols[lead], 58, ty, 11.5, K.MUTE); K.cap(cols[name], nx, ty, 11.5, K.MUTE, 'left', nw); if (bi >= 0) K.cap(cols[bi], bx, ty, 11.5, K.MUTE, 'right', 180); ex.forEach((i, k) => K.cap(cols[i], pos[i], ty, 11.5, K.MUTE, 'right', ew[k] - 10)); x.fillStyle = K.OR; x.fillRect(40, ty + 10, W - 80, 3); ty += 14;
  R.forEach((r, i) => { const top = ty + i * RH, base = top + RH / 2 + 9, nv = r[name], tm = subjects[i].team; if (i % 2 === 0) { x.fillStyle = K.TILE; x.fillRect(40, top + 2, W - 80, RH - 3); }
    if (lead >= 0) K.txt(String(cv(r[lead]) ?? ''), 58, base + 2, K.cf(lead === ri && i === 0 ? 32 : 28), i === 0 ? K.AMB : K.MUTE); let tx = nx;
    if (FC[i] && !subjects[i].id) {
      const size = Math.min(38, RH - 4);
      x.drawImage(FC[i], tx + 19 - size / 2, top + (RH - size) / 2, size, size);
      tx += 48;
    } else if (FC[i]) { K.face(FC[i], tx + 18, top + RH / 2, Math.min(19, RH / 2 - 3), tm?.c1); tx += 48; } else if (tm) { const cw = 56; x.fillStyle = tm.c1; K.rr(tx, top + RH / 2 - 13, cw, 26, 3); x.fill(); if (K.lum(tm.c1) < .12) { x.strokeStyle = K.LINE; x.lineWidth = 1.5; x.stroke(); } K.txt(tm.ab, tx + cw / 2, top + RH / 2 + 7, K.cf(19), K.on(tm.c1), 'center'); tx += cw + 12; } else if (FC.some(Boolean)) tx += 48;
    K.txt(K.fit((x.font = K.tf(24, i === 0 ? 700 : 500), String(cv(nv) ?? '')), nw - (tx - nx)), tx, base, K.tf(24, i === 0 ? 700 : 500), K.INK);
    if (bi >= 0) { if (bars) { x.fillStyle = K.OR; x.globalAlpha = .3; x.fillRect(bx - 168, top + 5, 178 * nums[i] / mx, RH - 10); x.globalAlpha = 1; } K.txt(K.fit((x.font = K.cf(i === 0 ? 36 : 32), String(cv(r[bi]) ?? '')), 180), bx, base + 3, K.cf(i === 0 ? 36 : 32), i === 0 ? K.AMB : K.INK, 'right'); }
    ex.forEach((j, k) => K.txt(K.fit((x.font = K.tf(21), String(cv(r[j]) ?? '')), ew[k] - 8), pos[j], base, K.tf(21), K.SOFT, 'right')); });
  K.foot(R0.length > n ? `Showing ${n} of ${R0.length}` : ''); return K.done();
}
// a past season of a current player: the team he played for that year and his age then, not today's
async function shareOldSeason(p, a) { try { if (typeof loadHist === 'function') await loadHist(); } catch (e) { } return oldSeasonTeam(p, a); }
function oldSeasonTeam(p, a) { try { const S = `${a.kicker || ''} ${a.title || ''}`; if (/\bto\b|career|since|–|last \d+ seasons/i.test(S)) return null; const M = [...S.matchAll(/\b((?:19|20)\d\d)-(\d\d)\b/g)]; if (M.length !== 1) return null; const y = +M[0][1] + 1; if (!(y < D.season)) return null;
    const R = (D.hist?.by?.get(p.id) || []).filter(r => r.season === y && r.team && r.team !== 'TOT'); if (!R.length) return null; const po = /playoff/i.test(S), R2 = R.filter(r => (r.type === 'P') === po), r = (R2.length ? R2 : R).slice().sort((u, v) => v.gp - u.gp)[0];
    return { t: histTeam(r.team, y), y, age: r.age || null }; } catch (e) { return null; } }
function histTeam(code, y) { const OLD = { SEA: ['Seattle', 'SuperSonics', '#00653a', '#ffc200'], NJN: ['New Jersey', 'Nets', '#002a60', '#cd1041'], NOH: ['New Orleans', 'Hornets', '#00778b', '#6b2c91'], NOK: ['New Orleans/Oklahoma City', 'Hornets', '#00778b', '#6b2c91'], VAN: ['Vancouver', 'Grizzlies', '#00b2a9', '#e43c40'], WSB: ['Washington', 'Bullets', '#002b5c', '#e31837'], PHW: ['Philadelphia', 'Warriors', '#1d428a', '#ffc72c'], SFW: ['San Francisco', 'Warriors', '#1d428a', '#ffc72c'], SDC: ['San Diego', 'Clippers', '#5a9bd4', '#e2582a'], SDR: ['San Diego', 'Rockets', '#0b6e4f', '#ffc72c'], KCK: ['Kansas City', 'Kings', '#1d428a', '#c8102e'], CIN: ['Cincinnati', 'Royals', '#1d428a', '#c8102e'], SYR: ['Syracuse', 'Nationals', '#1d428a', '#c8102e'], MNL: ['Minneapolis', 'Lakers', '#5b9bd5', '#f2c230'], STL: ['St. Louis', 'Hawks', '#c8102e', '#1d428a'], BUF: ['Buffalo', 'Braves', '#5a9bd4', '#111111'], NOJ: ['New Orleans', 'Jazz', '#582c83', '#fdb927'], BAL: ['Baltimore', 'Bullets', '#002b5c', '#e31837'], CHH: ['Charlotte', 'Hornets', '#00778b', '#280071'] };
  const bob = code === 'CHA' && y >= 2005 && y <= 2014, cur = !bob && D.T[code], o = bob ? ['Charlotte', 'Bobcats', '#1d1160', '#f26532'] : OLD[code];
  return cur || (o ? { ab: code, city: o[0], name: o[1], c1: o[2], c2: o[3], old: 1 } : { ab: code, city: '', name: code, c1: '#2b2b2b', c2: '#8a8a8a', old: 1 }); }
async function answerImage(a) {
  if (a && a.gc) { try { return await gameImage(a); } catch (e) { console.error(e); } }
  if (a && !a.gc) { try { const alt = await cardAlt(a); if (alt) return alt; } catch (e) { console.error(e); } }
  a = cardFigs(a); await shareFonts(); const K = shareKit();
  const nm = String(a.title).split(':')[0].split(/ vs\.? /)[0].trim(), p = a.id != null && D.P.get(+a.id) || D.players.find(q => q.name === nm) || D.P.get(a.playerId), stint = p && a.stintTeam, old = p && !stint ? await shareOldSeason(p, a) : null, t = p ? (old ? old.t : D.T[stint || p.team]) : D.teams.find(t => a.title === `${t.city} ${t.name}` || a.title === t.name || nm === `${t.city} ${t.name}` || nm === t.name);
  let figs = a.figs || [], head = a.headline || '', kicker = a.kicker || '', title = a.title, sub = '';
  if (p) { title = p.name; const T0 = String(a.title); sub = T0.startsWith(p.name) ? T0.slice(p.name.length).replace(/^\s*[:,]?\s*/, '') : (T0.includes(':') ? T0.split(':').slice(1).join(':').trim() : ''); }
  else if (String(a.title).includes(':')) { title = nm; sub = String(a.title).split(':').slice(1).join(':').trim(); }
  if (stint) { kicker = kicker.replace(/, (\d+) (seasons?), regular season$/i, ', $1 reg. $2'); head = figs.length ? String(head).split('. ')[0] : head; figs = figs.map(f => f.l === 'Games' && f.n?.endsWith(' in games he played') ? { ...f, n: f.n.split(' ')[0] + ' W-L' } : f.l === 'Titles' && f.n ? { ...f, n: f.n.replace(/\b(?:19|20)(\d\d)\b/g, '’$1') } : f); }
  // a plain look-up of a current player's season gets the full season card, steals and blocks included
  if (p && !a.rich && !stint && String(a.title) === p.name && a.kicker === `${szn(D.season)} season` && figs.some(f => f.l === 'PTS')) { const r = cardFigs({ title: p.name, playerId: p.id, kicker: a.kicker }); if (r.rich) { a = { ...a, rich: 1 }; figs = r.figs; } }
  if (a.rich && p) { // his season card: every number from the season table the ranks come from, so the lines agree with each other
    const mn = figs.find(f => f.l === 'MIN'); figs = figs.filter(f => f.l !== 'MIN'); { const ORD = ['PTS', 'REB', 'AST', 'FG%', '3P%', 'FT%', 'TS%', '3PM', 'STL', 'BLK', '+/-'], at = f => { const i = ORD.indexOf(f.l); return i < 0 ? 99 : i; }; figs = figs.slice().sort((u, v) => at(u) - at(v)).map(f => f.q == null && D.S && Object.values(D.S).some(z => z.n === f.n) ? { ...f, n: 'Not ranked' } : f); } head = ''; kicker = `${szn(D.season)}, ${plural(p.gp, 'game')}${mn ? `, ${mn.v} MPG` : ''}`; }
  else if (p && figs.length >= 9 && figs[0].l === 'PTS' && figs.some(f => f.l === 'MIN')) { // a game or a stretch of games: same order as the season card, shooting first, then the defensive counts; minutes go up top
    const mn = figs.find(f => f.l === 'MIN'), ORD = ['PTS', 'REB', 'AST', 'FG', '3PT', 'FT', 'FG%', '3P%', 'FT%', 'TS%', '3PM', 'STL', 'BLK', 'TOV', '+/-'], at = f => { const i = ORD.indexOf(f.l); return i < 0 ? 99 : i; };
    figs = figs.filter(f => f.l !== 'MIN').sort((u, v) => at(u) - at(v)); if (mn && String(kicker || '').length < 44) kicker = `${kicker ? kicker + ', ' : ''}${mn.v} minutes${/\./.test(String(mn.v)) ? ' a game' : ''}`; }
  const POS = { PG: 'point guard', SG: 'shooting guard', SF: 'small forward', PF: 'power forward', C: 'center' }, ht = p && p.ht ? String(p.ht).replace('-', "'") + '"' : '';
  let panel = null; if (p && t) { const [img, logo] = await Promise.all([K.shot(p.id), K.mark(t)]), pos = old ? '' : POS[pos5(p)] || '', num = !stint && !old && p.num != null && p.num !== '' ? String(p.num) : '';
    panel = { c1: t.c1, c2: t.c2, ab: t.ab, img, tall: 1, logo, big: t.ab, l1: [num ? 'No. ' + num : '', pos].filter(Boolean).join(', ') || `${t.city} ${t.name}`, l2: [ht, old ? (old.age ? 'age ' + old.age : '') : !stint && p.age ? 'age ' + p.age : ''].filter(Boolean).join(', ') }; }
  else if (t) panel = { c1: t.c1, c2: t.c2, ab: t.ab, logo: await K.mark(t), big: t.ab, l1: `${t.city} ${t.name}` };
  shareSubject(K, { kicker, over: p && t ? `${t.city} ${t.name}` : '', tint: t ? K.tint(t.c1, t.c2) : null, title, sub, head, figs, panel });
  return K.done();
}
// Static profile links have a dedicated social card. Search links replay the query.
async function profileLink(kind, id) {
  const player = kind === 'p';
  const fallback = 'https://statmerchant.net/#' + kind + '-' + String(id).toLowerCase();
  try {
    const slugs = await load('slugs.json', x => x);
    const slug = slugs[kind]?.[id];
    if (slug) {
      const path = 'https://statmerchant.net/' + (player ? 'player/' : 'team/') + encodeURIComponent(slug) + '/';
      return { url: path + '?s=1', card: path + 'card.png' };
    }
  } catch { /* Keep the app route available when the slug list cannot load. */ }
  return { url: fallback };
}

// Match the rendered result, so synonyms share a card without mixing filters.
function previewKey(a) {
  const table = a.blocks?.find(b => b.t === 'table');
  return JSON.stringify([a.title, a.kicker, a.headline, table?.cols.map(c => c.l ?? c),
    table?.rows.length, table?.rows.slice(0, CARD_ROWS).map(r => r.map(c => c?.v ?? c))]);
}
let previewIndex;
function previewCatalog() {
  return previewIndex ??= fetch('/share/catalog.json', { cache: 'no-cache' })
    .then(r => { if (!r.ok) throw Error(); return r.json(); })
    .then(rows => new Map(rows)).catch(() => { previewIndex = null; return new Map(); });
}
async function answerLink(answer, query) {
  const q = encodeURIComponent(query);
  const entry = (await previewCatalog()).get(previewKey(answer));
  if (entry) {
    const base = 'https://statmerchant.net/share/' + entry.path + '/';
    return { url: base + '?v=' + entry.version + '&q=' + q, card: base + 'card.jpg?v=' + entry.version };
  }
  return { url: 'https://statmerchant.net/?q=' + q };
}

function shareAnswer(answer, query) {
  const link = query != null
    ? answerLink(answer, query)
    : profileLink('p', answer.playerId);
  openShare(answer.title, link, answer);
}

function openShare(title, link, answer) {
  const dialog = document.createElement('dialog');
  dialog.className = 'share-sheet';
  dialog.setAttribute('aria-labelledby', 'share-title');
  dialog.innerHTML = `
    <div class="share-top"><div><small>Stat Merchant</small><h2 id="share-title"></h2></div>
      <button class="share-close" aria-label="Close preview" autofocus>×</button></div>
    <div class="share-frame"><span role="status">Preparing preview…</span><img hidden alt=""></div>
    <div class="share-detail"><span></span><button data-zoom aria-pressed="false" hidden>Enlarge</button></div>
    <div class="share-tools"><button data-download disabled>Download PNG</button><button data-image disabled>Copy image</button><button data-send hidden>Share image</button></div>
    <div class="share-url"><input aria-label="Shareable link" readonly placeholder="Preparing link…"><button data-share-copy disabled>Copy link</button><button data-link hidden>Share link</button></div>
    <div class="share-note" role="status"></div>`;
  const find = selector => dialog.querySelector(selector);
  const img = find('img'), field = find('input'), note = find('.share-note');
  const download = find('[data-download]'), copyImage = find('[data-image]'), send = find('[data-send]');
  find('h2').textContent = title;
  field.onclick = () => field.select();
  find('.share-close').onclick = () => dialog.close();
  const frame = find('.share-frame'), zoom = find('[data-zoom]');
  zoom.onclick = () => {
    const large = frame.classList.toggle('zoomed');
    zoom.setAttribute('aria-pressed', String(large));
    zoom.textContent = large ? 'Fit image' : 'Enlarge';
    frame.tabIndex = large ? 0 : -1;
    frame.scrollLeft = frame.scrollTop = 0;
  };
  img.onclick = () => zoom.click();
  dialog.onclick = e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  };
  let objectURL;
  const close = () => dialog.close();
  dialog.onclose = () => {
    window.removeEventListener('hashchange', close);
    if (objectURL) URL.revokeObjectURL(objectURL);
    dialog.remove();
  };
  window.addEventListener('hashchange', close);
  document.body.append(dialog);
  dialog.showModal();

  const nativeShare = async data => {
    try { await navigator.share(data); }
    catch (e) { if (e.name !== 'AbortError') note.textContent = 'Sharing failed. Try copying or downloading instead.'; }
  };
  const info = Promise.resolve(link).then(({url, card}) => {
    field.value = url;
    const copy = find('[data-share-copy]'), share = find('[data-link]');
    copy.disabled = false;
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(url); note.textContent = 'Link copied.'; }
      catch { field.focus(); field.select(); note.textContent = 'Link selected. Use your device’s Copy command.'; }
    };
    share.hidden = !navigator.share;
    share.onclick = () => nativeShare({ title, url });
    if (card && answer && url.includes('/share/')) note.textContent = 'Link preview includes this result in dark mode.';
    if (!card) note.textContent = answer && !url.includes('/#') ? 'The link opens this answer. Share the PNG to show these stats in the post.' : 'This link opens the profile with a general site preview.';
    return card;
  });
  copyImage.hidden = !window.ClipboardItem || !navigator.clipboard?.write;
  async function preview() {
    const card = answer ? null : await info;
    if (!answer && !card) { frame.hidden = find('.share-tools').hidden = true; return; }
    let blob;
    if (answer) blob = await answerImage(answer);
    else {
      const response = await fetch(new URL(card).pathname);
      if (!response.ok) throw Error('Card unavailable');
      blob = await response.blob();
    }
    if (!dialog.open) return;
    if (!blob || blob.type !== 'image/png') throw Error('No PNG');
    objectURL = URL.createObjectURL(blob);
    img.src = objectURL;
    img.alt = title + ' stats';
    await img.decode();
    find('.share-frame span').hidden = true;
    img.hidden = false;
    zoom.hidden = false;
    find('.share-detail span').textContent = (answer ? 'Image' : 'Link preview') + ' · PNG · ' + img.naturalWidth + ' × ' + img.naturalHeight;
    const filename = 'stat-merchant-' + norm(title).trim().replace(/[^a-z0-9]+/g, '-').slice(0, 64) + '.png';
    download.disabled = copyImage.disabled = false;
    download.onclick = () => {
      const a = document.createElement('a');
      a.href = objectURL; a.download = filename; dialog.append(a); a.click(); a.remove();
    };
    copyImage.onclick = async () => {
      try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); note.textContent = 'Image copied.'; }
      catch { note.textContent = 'Image copying is unavailable. Download the PNG instead.'; }
    };
    if (!navigator.share || !navigator.canShare || !window.File) return;
    const files = [new File([blob], filename, { type: 'image/png' })];
    if (navigator.canShare({ files })) {
      send.hidden = false;
      send.onclick = () => nativeShare({ files });
    }
  }
  preview().catch(() => {
    find('.share-frame span').textContent = 'Preview unavailable. You can still copy the link.';
    find('.share-tools').hidden = true;
  });
}

function netBars(R, link = true) { // one bar a game: above the line is a positive net rating, below is negative
  const A = R.map(r => [r, gnet(r)]).filter(x => x[1]); if (!A.length) return ''; const m = Math.max(15, ...A.map(x => Math.abs(x[1].n)));
  return `<div class="mg nt" role="img" aria-label="Net rating in each of ${A.length} games">${A.map(([r, n]) => `<a ${link && r.g.y === D.season && r.g.id ? `href="#g-${r.g.id}"` : ''} class="${n.n >= 0 ? 'up' : 'dn'}" data-tip="${esc(`Net rating ${sg(n.n)}${n.team ? `\nOffense ${f1(n.o)}, defense ${f1(n.d)}` : `\n${Math.round(r.min)} minutes, ${sg(r.pm, 0)} on the floor`}\n${r.win ? 'W' : 'L'} ${r.ts}-${r.os} ${r.home ? 'vs' : 'at'} ${r.opp}, ${sd(r.g.date)}`)}"><i style="height:${Math.max(4, Math.abs(n.n) / m * 100)}%"></i></a>`).join('')}</div>`;
}
