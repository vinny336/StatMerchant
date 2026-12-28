#!/usr/bin/env python3
"""Honours, measurements and Basketball-Reference advanced stats for Stat Merchant.
Usage: build_honors.py RAW OUT   (reads OUT/history.json and OUT/core.json, writes OUT/honors.json)
Source: the open Basketball-Reference collections at github.com/sumitrodatta/bball-reference-datasets."""
import sys, os, json, re, unicodedata, urllib.request, time
import pandas as pd
RAW, OUT = sys.argv[1], sys.argv[2]
B = 'https://raw.githubusercontent.com/sumitrodatta/bball-reference-datasets/master/Data/'
FILES = {'career': 'Player%20Career%20Info.csv', 'allstar': 'All-Star%20Selections.csv', 'eos': 'End%20of%20Season%20Teams.csv', 'advanced': 'Advanced.csv'}
os.makedirs(f'{RAW}/b', exist_ok=True)
for k, f in FILES.items():
    dst = f'{RAW}/b/{k}.csv'
    for wait in (0, 3, 10, 30):
        try:
            time.sleep(wait); urllib.request.urlretrieve(B + f, dst + '.part'); os.replace(dst + '.part', dst); break
        except Exception as e: print('fetch', k, e)
    if not os.path.exists(dst): sys.exit(f'missing {k}')
fold = lambda n: re.sub(r'[^a-z ]', '', unicodedata.normalize('NFD', str(n)).encode('ascii', 'ignore').decode().lower()).replace(' jr', '').replace(' sr', '').replace(' iii', '').replace(' ii', '').replace(' iv', '').strip()
H = json.load(open(f'{OUT}/history.json')); C = json.load(open(f'{OUT}/core.json'))
ix = {c: i for i, c in enumerate(H['cols'])}; CUR = C['season']
seas, names = {}, {int(i): n for i, n in H['names'].items()}
for r in H['rows']: seas.setdefault(r[ix['id']], set()).add(r[ix['season']])
bi = C['bio']
for p in C['players']: seas.setdefault(p[bi.index('id')], set()).add(CUR); names[p[bi.index('id')]] = p[bi.index('name')]
byname = {}
for i, n in names.items(): byname.setdefault(fold(n), []).append(i)
info = pd.read_csv(f'{RAW}/b/career.csv'); info['player'] = info.player.astype(str).str.replace('*', '', regex=False)
BR, amb = {}, 0
for r in info.itertuples():
    c = byname.get(fold(r.player), [])
    if not c: continue
    span = set(range(int(r._8 if False else getattr(r, 'from')) if False else int(info.at[r.Index, 'from']), int(info.at[r.Index, 'to']) + 1))
    sc = sorted(((len(span & seas.get(i, set())), i) for i in c), reverse=True)
    if sc[0][0] == 0: continue
    if len(sc) > 1 and sc[1][0] == sc[0][0]: amb += 1; continue
    BR[r.player_id] = sc[0][1]
used = {}
for b, i in BR.items(): used.setdefault(i, []).append(b)
dup = {i for i, v in used.items() if len(v) > 1}
BR = {b: i for b, i in BR.items() if i not in dup}
print('matched', len(BR), 'of', len(info), 'ambiguous', amb, 'dropped as duplicate', len(dup))
num = lambda v, d=1: None if pd.isna(v) else round(float(v), d)
bio = {}
for r in info.itertuples():
    i = BR.get(r.player_id)
    if i is None: continue
    bio[i] = [None if pd.isna(r.ht_in_in) else int(r.ht_in_in), None if pd.isna(r.wt) else int(r.wt), None if pd.isna(r.birth_date) else str(r.birth_date)[:10], 1 if str(r.hof).upper() == 'TRUE' else 0, None if pd.isna(r.debut) else str(r.debut)[:10], int(info.at[r.Index, 'from']), int(info.at[r.Index, 'to'])]
a = pd.read_csv(f'{RAW}/b/allstar.csv'); a = a[a.lg.isin(['NBA'])]
AS = {}
for r in a.itertuples():
    i = BR.get(r.player_id)
    if i is not None: AS.setdefault(i, set()).add(int(r.season))
AS = {i: sorted(v) for i, v in AS.items()}
e = pd.read_csv(f'{RAW}/b/eos.csv'); e = e[e.lg == 'NBA']
TM = {}
code = {'All-NBA': 'N', 'All-Defense': 'D', 'All-Rookie': 'R'}
for r in e.itertuples():
    i = BR.get(r.player_id); k = code.get(r.type)
    if i is None or not k: continue
    TM.setdefault(i, []).append([k, int(r.season), int(str(r.number_tm)[0]) if str(r.number_tm)[0].isdigit() else 0])
for v in TM.values(): v.sort(key=lambda x: (x[0], x[1]))
d = pd.read_csv(f'{RAW}/b/advanced.csv'); d = d[d.lg.isin(['NBA', 'BAA'])].copy()
d['tot'] = d.team.astype(str).str.fullmatch(r'TOT|\dTM').astype(int)
d = d.sort_values(['player_id', 'season', 'tot', 'g'], ascending=[True, True, False, False]).drop_duplicates(['player_id', 'season'])   # one row a season: the combined line for traded players
d['pid'] = d.player_id.map(BR); d = d[d.pid.notna()].copy(); d['pid'] = d.pid.astype(int)
cur = {int(r.pid): [num(r.per), num(r.ws), num(r.ws_48, 3), num(r.ows), num(r.dws), None if pd.isna(r.mp) else int(r.mp)] for r in d[d.season == CUR].itertuples()}
car = {}
for pid, g in d.groupby('pid'):
    ws = g.ws.sum(min_count=1); q = g[g.mp >= 1500]; bp = q.loc[q.per.idxmax()] if len(q) and q.per.notna().any() else None
    mp = g.mp.sum(); cper = (g.per * g.mp).sum() / mp if mp and g.per.notna().all() else None
    car[int(pid)] = [num(ws), None if bp is None else num(bp.per), None if bp is None else int(bp.season), None if cper is None or mp < 5000 else num(cper)]
q = d[(d.mp >= 1500) & d.per.notna()]
top_per = [[int(r.pid), int(r.season), num(r.per), str(r.team), int(r.mp)] for r in q.sort_values('per', ascending=False).head(150).itertuples()]
top_ws = [[int(r.pid), int(r.season), num(r.ws), str(r.team), num(r.ws_48, 3)] for r in d[d.ws.notna()].sort_values('ws', ascending=False).head(150).itertuples()]
out = dict(season=CUR, src='Basketball-Reference data from github.com/sumitrodatta/bball-reference-datasets', bio=bio, allstar=AS, teams=TM, cur=cur, car=car, top_per=top_per, top_ws=top_ws)
json.dump(out, open(f'{OUT}/honors.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print('honors.json', os.path.getsize(f'{OUT}/honors.json') // 1024, 'KB', 'bio', len(bio), 'allstar', len(AS), 'teams', len(TM), 'cur', len(cur))
