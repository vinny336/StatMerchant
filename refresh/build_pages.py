#!/usr/bin/env python3
# Writes plain HTML pages that search engines can read: one per player and team, an A-Z index and sitemap.xml.
# Usage: python3 build_pages.py <site folder>   (reads <site>/data/core.json)
import json, os, re, shutil, sys, unicodedata, html
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    import build_cards as CARDS
except Exception as _e:
    CARDS = None; print('preview cards off:', _e)
# Optional pictures for the preview cards. refresh/card_photos.py is not part of this build: if it exists, its photo(player_id)
# and logo(team_abbreviation) may each return a PIL image (or None). Anything it raises is ignored and the card is drawn without.
try:
    import card_photos as PHOTOS
except Exception:
    PHOTOS = None
def pic(kind, key):
    try:
        f = getattr(PHOTOS, kind, None) if PHOTOS else None; return f(key) if f else None
    except Exception as x:
        print('card picture skipped', kind, key, x); return None
POS5 = {'PG': 'Point guard', 'SG': 'Shooting guard', 'SF': 'Small forward', 'PF': 'Power forward', 'C': 'Center'}
try:
    P5 = json.load(open(f"{sys.argv[1] if len(sys.argv) > 1 else '.'}/data/positions.json")).get('players', {})
except Exception:
    P5 = {}
POSN = {'G': 'Guard', 'F': 'Forward', 'C': 'Center', 'G-F': 'Guard-forward', 'F-G': 'Forward-guard', 'F-C': 'Forward-center', 'C-F': 'Center-forward'}
def card(fn, path, *a):
    """draw the link-preview image; any failure just leaves the page on the site-wide image"""
    if not CARDS or not CARDS.OK: return None
    try:
        return f'card.png?v={THR}s' if fn(f'{ROOT}/{path}/card.png', *a) else None
    except Exception as x:
        print('card failed', path, x); return None
ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
SITE = 'https://statmerchant.net'
c = json.load(open(f'{ROOT}/data/core.json', encoding='utf-8'))
BIO = c['bio']; ST = {s['k']: (i, s) for i, s in enumerate(c['stats'])}
y = c['season']; SZN = f"{y-1}-{str(y)[2:]}"; THR = c['through']
MON = ['January','February','March','April','May','June','July','August','September','October','November','December']
def nice(d): a, m, dd = d.split('-'); return f"{MON[int(m)-1]} {int(dd)}, {a}"
e = html.escape
def slug(n): s = unicodedata.normalize('NFD', n).encode('ascii', 'ignore').decode().lower(); return re.sub(r'[^a-z0-9]+', '-', s).strip('-')
P = []
for r in c['players']:
    p = dict(zip(BIO, r)); p['s'] = r[len(BIO):]; P.append(p)
def val(p, k):
    if k not in ST: return None
    i, s = ST[k]; v = p['s'][i] if i < len(p['s']) else None
    if v is None or not p['gp']: return None
    return v / p['gp'] if s['t'] == 't' else v
def f1(v): return '–' if v is None else f"{v:.1f}"
def pc(v): return '–' if v is None else f"{v*100:.1f}%"
def sg(v, d=1): return '–' if v is None else f"{v:+.{d}f}"
def ht(h): return str(h).replace('-', '′') + '″' if h else ''
def ordn(n): return f"{n}{'th' if 10 <= n % 100 <= 20 else {1:'st',2:'nd',3:'rd'}.get(n % 10, 'th')}"
T = {t['ab']: t for t in c['teams']}
seen = {}
for p in sorted(P, key=lambda p: -(p['min'] or 0)):
    s = slug(p['name']); p['slug'] = s if s not in seen else f"{s}-{p['id']}"; seen[p['slug']] = 1
for t in c['teams']: t['slug'] = slug(f"{t['city']} {t['name']}")
REG = [p for p in P if p['gp'] >= 10 and (p['min'] or 0) / p['gp'] >= 12]
def rank(p, k):
    if p not in REG or val(p, k) is None: return None
    return 1 + sum(1 for q in REG if (val(q, k) or -1e9) > val(p, k))
def trank(t, k, low=False): return 1 + sum(1 for x in c['teams'] if (x[k] < t[k] if low else x[k] > t[k]))
CSS = """@font-face{font-family:Archivo;font-weight:100 900;font-stretch:62% 125%;font-display:swap;src:url(/fonts/arv.woff2) format("woff2")}:root{color-scheme:light dark;--bg:#f6f5f1;--ink:#10192b;--mute:#566074;--line:#d6d8dc;--key:#12439e;--hot:#e4571b;--card:#fff;--sand:#0f2a5c}@media(prefers-color-scheme:dark){:root{--bg:#141210;--ink:#f4efe8;--mute:#aaa197;--line:#322d28;--key:#f0b676;--hot:#ff7a3c;--card:#1c1916;--sand:#f0b676}}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}a{color:var(--key)}header{background:#0f2a5c;border-bottom:4px solid #f0b676}header .logo,header nav a{color:#fff!important}header .logo b{color:#f0b676!important}.w{max-width:960px;margin:0 auto;padding:0 20px}header .w{display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding-top:14px;padding-bottom:14px}.logo{font:800 27px/1 Archivo,system-ui,sans-serif;font-stretch:70%;letter-spacing:.01em;text-transform:uppercase;text-decoration:none;color:var(--ink)}.logo b{color:var(--hot)}nav{display:flex;gap:16px;flex-wrap:wrap;margin-left:auto}nav a{color:var(--ink);text-decoration:none;font-weight:600}.hero{border-top:8px solid var(--tc,#0f2a5c);padding:28px 0 8px}h1{font:800 58px/.9 Archivo,system-ui,sans-serif;font-stretch:66%;text-transform:uppercase;margin:0 0 10px}h2{font:800 30px/1 Archivo,system-ui,sans-serif;font-stretch:70%;text-transform:uppercase;margin:38px 0 12px;padding-top:12px;background:linear-gradient(var(--sand),var(--sand)) 0 0/44px 5px no-repeat}.sub{color:var(--mute);margin:0 0 6px}.lead{font-size:20px;margin:14px 0 0}.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:10px;margin:18px 0}.tile{background:var(--card);border:1px solid var(--line);border-top:4px solid var(--sand);border-radius:12px;padding:12px 14px}.tile span{display:block;font-size:13px;font-weight:600;color:var(--mute)}.tile b{display:block;font:800 38px/1 Archivo,system-ui,sans-serif;font-stretch:66%}.tile small{color:var(--mute);font-size:12.5px}.cta{display:flex;gap:10px;flex-wrap:wrap;margin:22px 0}.btn{display:inline-block;padding:11px 20px;border-radius:999px;border:1px solid var(--line);text-decoration:none;font-weight:700;color:var(--ink);background:var(--card)}.btn.go{background:#0f2a5c;border-color:#0f2a5c;color:#fff}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:8px 10px;border-bottom:1px solid var(--line)}th:first-child,td:first-child{text-align:left}th{font-size:13px;color:var(--mute);border-bottom:2px solid var(--ink)}.scroll{overflow-x:auto}.links{display:flex;flex-wrap:wrap;gap:8px 16px;padding:0;list-style:none}.az{columns:3 220px;padding:0;list-style:none}.az li{padding:3px 0;break-inside:avoid}footer{border-top:1px solid var(--line);margin-top:44px;padding:22px 0 40px;color:var(--mute);font-size:14.5px}@media(max-width:600px){h1{font-size:44px}nav{margin-left:0}}"""
def hop(go):
    """People who arrive from a shared link (the Share link button adds ?s=1) or from a social app go straight to the full page in
    the app. Link-preview robots do not run scripts, so they still read this page's own title and image; search engines arrive
    without the marker and keep seeing this page."""
    if not go: return ''
    return "<script>(function(){try{var r=document.referrer||'';if(/[?&]s=1(&|$)/.test(location.search)||/^https?:\\/\\/([a-z0-9-]+\\.)*(t\\.co|x\\.com|twitter\\.com|facebook\\.com|instagram\\.com|threads\\.net|reddit\\.com|linkedin\\.com|lnkd\\.in|discord\\.com)\\//i.test(r))location.replace('/#" + go + "')}catch(e){}})()</script>"
def page(path, title, desc, body, ld=None, tc='#2146b8', img=None, go=None):
    url = f"{SITE}/{path}/" if path else SITE + '/'
    h = f"""<!doctype html><html lang="en"><head><meta charset="utf-8">{hop(go)}<meta name="viewport" content="width=device-width,initial-scale=1"><title>{e(title)}</title><meta name="description" content="{e(desc)}"><link rel="canonical" href="{url}"><meta property="og:type" content="website"><meta property="og:site_name" content="Stat Merchant"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{url}"><meta property="og:image" content="{(url + img) if img else SITE + '/og.png'}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:image" content="{(url + img) if img else SITE + '/og.png'}"><meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" type="image/png" sizes="192x192" href="/favicon.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><style>{CSS}</style>{f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>' if ld else ''}</head><body style="--tc:{tc}"><header><div class="w"><a class="logo" href="/">Stat<b>Merchant</b></a><nav><a href="/">Search any stat</a><a href="/players/">Players</a><a href="/teams/">Teams</a></nav></div></header><main class="w">{body}</main><footer><div class="w">Stats through {nice(THR)}, {SZN} regular season. Updated every day. <a href="/">Stat Merchant</a>: every NBA stat, in stock.</div></footer><script data-goatcounter="https://statmerchant.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script></body></html>"""
    d = f"{ROOT}/{path}"; os.makedirs(d, exist_ok=True); open(f"{d}/index.html", 'w', encoding='utf-8').write(h); return url
for d in ('player', 'team', 'players', 'teams'): shutil.rmtree(f"{ROOT}/{d}", ignore_errors=True)
urls = [SITE + '/']
plink = lambda p: f'<a href="/player/{p["slug"]}/">{e(p["name"])}</a>'
for p in P:
    if not p['gp']: continue
    t = T.get(p['team']); tn = f"{t['city']} {t['name']}" if t else p['team']; g = p['gp']
    v = {k: val(p, k) for k in ('pts','reb','ast','stl','blk','fg3m','fgp','fg3p','ftp','ts','usg','bpm','rapm')}; mpg = (p['min'] or 0) / g
    line = f"{f1(v['pts'])} points, {f1(v['reb'])} rebounds and {f1(v['ast'])} assists a game"
    rk = [(lab, rank(p, k)) for k, lab in (('pts','scoring'),('reb','rebounding'),('ast','assists')) if rank(p, k)]
    best = sorted(rk, key=lambda x: x[1])[:1]
    bio = ', '.join(x for x in [e(p.get('pos2') or p.get('pos') or ''), ht(p.get('ht')), f"{p['wt']} lb" if p.get('wt') else '', f"age {p['age']}" if p.get('age') else ''] if x)
    tiles = [('PTS', f1(v['pts']), rank(p,'pts')), ('REB', f1(v['reb']), rank(p,'reb')), ('AST', f1(v['ast']), rank(p,'ast')), ('STL', f1(v['stl']), None), ('BLK', f1(v['blk']), None), ('3PM', f1(v['fg3m']), None), ('FG%', pc(v['fgp']), None), ('3P%', pc(v['fg3p']), None), ('FT%', pc(v['ftp']), None), ('TS%', pc(v['ts']), None), ('MIN', f1(mpg), None), ('Games', str(g), None)]
    mates = sorted([q for q in P if q['team'] == p['team'] and q is not p and q['gp']], key=lambda q: -(q['min'] or 0))[:10]
    body = f"""<div class="hero"><h1>{e(p['name'])} stats</h1><p class="sub"><a href="/team/{t['slug']}/">{e(tn)}</a>{', ' + bio if bio else ''}</p><p class="lead">{e(p['name'])} is averaging {line} in {g} game{'s' if g != 1 else ''} for the {e(t['name'] if t else p['team'])} in {SZN}{f", {ordn(best[0][1])} in the league in {best[0][0]}" if best and best[0][1] <= 50 else ''}.</p></div>
<div class="tiles">{''.join(f'<div class="tile"><span>{l}</span><b>{x}</b>{f"<small>{ordn(r)} of {len(REG)}</small>" if r else ""}</div>' for l, x, r in tiles)}</div>
<div class="cta"><a class="btn go" href="/#p-{p['id']}">Full profile and percentiles</a><a class="btn" href="/#p-{p['id']}-log">Game log</a><a class="btn" href="/#p-{p['id']}-splits">Splits</a><a class="btn" href="/#p-{p['id']}-shots">Shot chart</a><a class="btn" href="/#p-{p['id']}-hits">Hit rates</a></div>
<h2>Impact</h2><div class="tiles"><div class="tile"><span>Usage</span><b>{pc(v['usg'])}</b></div><div class="tile"><span>BPM</span><b>{sg(v['bpm'])}</b><small>Box plus-minus</small></div><div class="tile"><span>RAPM</span><b>{sg(v['rapm'], 2)}</b><small>Adjusted plus-minus</small></div></div>
<p class="sub">Want something specific? Ask the search on the <a href="/">home page</a>, for example “{e(p['name'])} last 10 games” or “{e(p['name'])} shooting splits vs teams over .500”.</p>
<h2>{e(t['name'] if t else p['team'])} teammates</h2><ul class="links">{''.join(f'<li>{plink(q)}</li>' for q in mates)}</ul>"""
    c1 = t['c1'] if t else '#2146b8'; c2 = t['c2'] if t else '#e4571b'; rkn = lambda k: (f"{ordn(rank(p, k))} of {len(REG)}" if rank(p, k) else '')
    img = card(CARDS.player_card if CARDS else None, f"player/{p['slug']}", p['name'], tn, c1, c2, p['team'], f"{SZN}, {g} game{'s' if g != 1 else ''}", [('Points', f1(v['pts']), rkn('pts')), ('Rebounds', f1(v['reb']), rkn('reb')), ('Assists', f1(v['ast']), rkn('ast'))], [('FG%', pc(v['fgp'])), ('3P%', pc(v['fg3p'])), ('FT%', pc(v['ftp'])), ('TS%', pc(v['ts'])), ('STL', f1(v['stl'])), ('BLK', f1(v['blk']))], ', '.join(x for x in [f"No. {p['num']}" if p.get('num') not in (None, '') else '', POS5.get(P5.get(str(p['id'])) or '', '') or POSN.get(p.get('pos') or '', '')] if x), ', '.join(x for x in [str(p['ht']).replace('-', "'") + '"' if p.get('ht') else '', f"age {p['age']}" if p.get('age') else ''] if x), pic('photo', p['id']), pic('logo', p['team']))
    urls.append(page(f"player/{p['slug']}", f"{p['name']} stats {SZN}: {f1(v['pts'])} PPG, {f1(v['reb'])} RPG, {f1(v['ast'])} APG | Stat Merchant", f"{p['name']} {SZN} stats for the {tn}: {line}. Game logs, shooting splits, shot charts, percentiles and hit rates, updated daily.", body, {"@context": "https://schema.org", "@type": "Person", "name": p['name'], "url": f"{SITE}/player/{p['slug']}/", "jobTitle": "Basketball player", "memberOf": {"@type": "SportsTeam", "name": tn}}, t['c1'] if t and t['c1'] != '#000000' else '#2146b8', img, f"p-{p['id']}"))
for t in c['teams']:
    tn = f"{t['city']} {t['name']}"; R = sorted([p for p in P if p['team'] == t['ab'] and p['gp']], key=lambda p: -(val(p, 'pts') or 0))
    rows = ''.join(f"<tr><td>{plink(p)}</td><td>{p['gp']}</td><td>{f1((p['min'] or 0)/p['gp'])}</td><td>{f1(val(p,'pts'))}</td><td>{f1(val(p,'reb'))}</td><td>{f1(val(p,'ast'))}</td><td>{pc(val(p,'ts'))}</td></tr>" for p in R)
    body = f"""<div class="hero"><h1>{e(tn)} stats</h1><p class="sub">{SZN} season, {t['conf']}ern Conference</p><p class="lead">The {e(t['name'])} are {t['w']}-{t['l']}, {ordn(t['seed'])} in the {t['conf']}. They rank {ordn(trank(t,'off_rtg'))} in offense and {ordn(trank(t,'def_rtg',True))} in defense{f", led by {e(R[0]['name'])} at {f1(val(R[0],'pts'))} points a game" if R else ''}.</p></div>
<div class="tiles"><div class="tile"><span>Record</span><b>{t['w']}-{t['l']}</b><small>{ordn(t['seed'])} in the {t['conf']}</small></div><div class="tile"><span>Net rating</span><b>{sg(t['net_rtg'])}</b><small>{ordn(trank(t,'net_rtg'))} of 30</small></div><div class="tile"><span>Offense</span><b>{f1(t['off_rtg'])}</b><small>{ordn(trank(t,'off_rtg'))} of 30</small></div><div class="tile"><span>Defense</span><b>{f1(t['def_rtg'])}</b><small>{ordn(trank(t,'def_rtg',True))} of 30</small></div><div class="tile"><span>Pace</span><b>{f1(t['pace'])}</b><small>{ordn(trank(t,'pace'))} of 30</small></div><div class="tile"><span>Last 10</span><b>{e(str(t['l10']))}</b><small>Streak {e(str(t['strk']))}</small></div><div class="tile"><span>Home</span><b>{e(str(t['home']))}</b></div><div class="tile"><span>Road</span><b>{e(str(t['road']))}</b></div></div>
<div class="cta"><a class="btn go" href="/#t-{t['ab'].lower()}">Full team page</a><a class="btn" href="/#teams">Team rankings</a><a class="btn" href="/#games">Scores and schedule</a></div>
<h2>Players</h2><div class="scroll"><table><thead><tr><th>Player</th><th>GP</th><th>MIN</th><th>PTS</th><th>REB</th><th>AST</th><th>TS%</th></tr></thead><tbody>{rows}</tbody></table></div>"""
    img = card(CARDS.team_card if CARDS else None, f"team/{t['slug']}", tn, t['c1'], t['c2'], t['ab'], f"{SZN} season", [('Record', f"{t['w']}-{t['l']}", f"{ordn(t['seed'])} in the {t['conf']}"), ('Net rating', sg(t['net_rtg']), f"{ordn(trank(t,'net_rtg'))} of 30"), ('Last 10', str(t['l10']), f"Streak {t['strk']}")], [('Offense', f1(t['off_rtg'])), ('Defense', f1(t['def_rtg'])), ('Pace', f1(t['pace'])), ('Home', str(t['home'])), ('Road', str(t['road']))], f"{t['conf']}ern Conference", f"{ordn(trank(t,'off_rtg'))} offense, {ordn(trank(t,'def_rtg',True))} defense", pic('logo', t['ab']))
    urls.append(page(f"team/{t['slug']}", f"{tn} stats {SZN}: {t['w']}-{t['l']}, roster and rankings | Stat Merchant", f"{tn} {SZN}: {t['w']}-{t['l']}, {ordn(t['seed'])} in the {t['conf']}. Offense, defense and pace rankings plus every player's stats, updated daily.", body, {"@context": "https://schema.org", "@type": "SportsTeam", "name": tn, "sport": "Basketball", "url": f"{SITE}/team/{t['slug']}/"}, t['c1'] if t['c1'] != '#000000' else '#2146b8', img, f"t-{t['ab'].lower()}"))
A = sorted([p for p in P if p['gp']], key=lambda p: slug(p['name'].split(' ', 1)[-1] + ' ' + p['name']))
urls.append(page('players', f"NBA player stats {SZN}: every player A to Z | Stat Merchant", f"Stats for all {len(A)} NBA players in {SZN}: points, rebounds, assists, shooting and impact, updated daily.", f"""<div class="hero"><h1>NBA player stats, {SZN}</h1><p class="lead">All {len(A)} players who have appeared in a game this season. Open a name for his numbers, or <a href="/#players">sort the full leaderboard</a>.</p></div><ul class="az">{''.join(f'<li>{plink(p)} <span style="color:var(--mute)">{p["team"]}, {f1(val(p,"pts"))} PPG</span></li>' for p in A)}</ul>"""))
TS = sorted(c['teams'], key=lambda t: t['city'])
urls.append(page('teams', f"NBA team stats {SZN}: records and rankings | Stat Merchant", f"Records, net ratings and rosters for all 30 NBA teams in {SZN}, updated daily.", f"""<div class="hero"><h1>NBA team stats, {SZN}</h1><p class="lead">All 30 teams with records and net ratings. <a href="/#teams">Compare and rank them</a> in the full table.</p></div><div class="scroll"><table><thead><tr><th>Team</th><th>Record</th><th>Conference</th><th>Net</th><th>Offense</th><th>Defense</th></tr></thead><tbody>{''.join(f'<tr><td><a href="/team/{t["slug"]}/">{e(t["city"] + " " + t["name"])}</a></td><td>{t["w"]}-{t["l"]}</td><td>{ordn(t["seed"])} {t["conf"]}</td><td>{sg(t["net_rtg"])}</td><td>{f1(t["off_rtg"])}</td><td>{f1(t["def_rtg"])}</td></tr>' for t in TS)}</tbody></table></div>"""))
json.dump({'p': {str(p['id']): p['slug'] for p in P if p['gp']}, 't': {t['ab']: t['slug'] for t in c['teams']}}, open(f"{ROOT}/data/slugs.json", 'w'), separators=(',', ':'))
open(f"{ROOT}/sitemap.xml", 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f"  <url><loc>{u}</loc><lastmod>{THR}</lastmod></url>\n" for u in urls) + '</urlset>\n')
print(len(urls), 'pages')
