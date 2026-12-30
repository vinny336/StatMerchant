#!/usr/bin/env python3
"""Draft history, team seasons and split win shares for Stat Merchant.
Usage: build_extra.py RAW OUT   (downloads the CSVs into RAW/x unless they are already there and --keep is given; reads OUT/history.json and OUT/core.json)
Writes OUT/draft.json, OUT/teamhist.json, OUT/adv.json (win shares, VORP, games started), OUT/onoff.json (on/off and shot distances since 1996-97) and OUT/votes.json (award voting).
Source: the open Basketball-Reference collections at github.com/sumitrodatta/bball-reference-datasets."""
import sys, os, json, re, unicodedata, urllib.request, urllib.parse, time
import pandas as pd
RAW, OUT = sys.argv[1], sys.argv[2]; KEEP = '--keep' in sys.argv
B = 'https://raw.githubusercontent.com/sumitrodatta/bball-reference-datasets/master/Data/'
NAMES = ['Player Career Info.csv', 'Draft Pick History.csv', 'Team Summaries.csv', 'Team Stats Per Game.csv', 'Opponent Stats Per Game.csv', 'Advanced.csv', 'Player Totals.csv', 'Player Play By Play.csv', 'Player Shooting.csv', 'Player Award Shares.csv']
SRC = f'{RAW}/x'; os.makedirs(SRC, exist_ok=True)
for f in NAMES:
    dst = f'{SRC}/{f}'
    if KEEP and os.path.exists(dst): continue
    for wait in (0, 3, 10, 30):
        try:
            time.sleep(wait); urllib.request.urlretrieve(B + urllib.parse.quote(f), dst + '.part'); os.replace(dst + '.part', dst); break
        except Exception as e: print('fetch', f, e)
    if not os.path.exists(dst): sys.exit(f'missing {f}')
fold = lambda n: re.sub(r'[^a-z ]', '', unicodedata.normalize('NFD', str(n)).encode('ascii', 'ignore').decode().lower()).replace(' jr', '').replace(' sr', '').replace(' iii', '').replace(' ii', '').replace(' iv', '').strip()
H = json.load(open(f'{OUT}/history.json')); C = json.load(open(f'{OUT}/core.json')); ix = {c: i for i, c in enumerate(H['cols'])}; CUR = C['season']
seas, names = {}, {int(i): n for i, n in H['names'].items()}
for r in H['rows']: seas.setdefault(r[ix['id']], set()).add(r[ix['season']])
bi = C['bio']
for p in C['players']: seas.setdefault(p[bi.index('id')], set()).add(CUR); names[p[bi.index('id')]] = p[bi.index('name')]
byname = {}
for i, n in names.items(): byname.setdefault(fold(n), []).append(i)
info = pd.read_csv(f'{SRC}/Player Career Info.csv'); info['player'] = info.player.astype(str).str.replace('*', '', regex=False)
BR = {}
for r in info.itertuples():
    c = byname.get(fold(r.player), [])
    if not c: continue
    span = set(range(int(info.at[r.Index, 'from']), int(info.at[r.Index, 'to']) + 1))
    sc = sorted(((len(span & seas.get(i, set())), i) for i in c), reverse=True)
    if sc[0][0] == 0 or (len(sc) > 1 and sc[1][0] == sc[0][0]): continue
    BR[r.player_id] = sc[0][1]
used = {}
for b, i in BR.items(): used.setdefault(i, []).append(b)
BR = {b: i for b, i in BR.items() if len(used[i]) == 1}
num = lambda v, d=1: None if pd.isna(v) else round(float(v), d)
# franchise codes: Basketball-Reference's to the site's
AB = {'BRK': 'BKN', 'CHO': 'CHA', 'PHO': 'PHX', 'NOK': 'NOH'}
# ---- draft
d = pd.read_csv(f'{SRC}/Draft Pick History.csv'); d = d[d.lg.isin(['NBA', 'BAA'])]
rows = [[int(r.season), None if pd.isna(r.overall_pick) else int(r.overall_pick), None if pd.isna(r.round) else int(r.round), AB.get(r.tm, r.tm), str(r.player), None if pd.isna(r.college) else str(r.college), BR.get(r.player_id)] for r in d.itertuples()]
rows.sort(key=lambda r: (-r[0], r[1] or 999))
OUTS = {'draft.json': {'src': 'github.com/sumitrodatta/bball-reference-datasets', 'cols': ['season', 'pick', 'round', 'team', 'player', 'college', 'id'], 'rows': rows}}
print('draft', len(rows), 'picks,', sum(1 for r in rows if r[6]), 'linked')
# ---- team seasons
s = pd.read_csv(f'{SRC}/Team Summaries.csv'); s = s[(s.lg == 'NBA') & s.abbreviation.notna() & s.w.notna() & s.l.notna() & (s.season < CUR) & (s.season >= 1950)]
g = pd.read_csv(f'{SRC}/Team Stats Per Game.csv'); g = g[(g.lg == 'NBA') & g.abbreviation.notna()].set_index(['season', 'abbreviation'])
o = pd.read_csv(f'{SRC}/Opponent Stats Per Game.csv'); o = o[(o.lg == 'NBA') & o.abbreviation.notna()].set_index(['season', 'abbreviation'])
cols = ['season', 'ab', 'team', 'w', 'l', 'po', 'ortg', 'drtg', 'nrtg', 'pace', 'srs', 'mov', 'ts', 'efg', 'tov', 'orb', 'ftr', 'oefg', 'otov', 'drb', 'oftr', 'pts', 'opts', 'fg', 'fg3', 'ft', 'reb', 'ast', 'stl', 'blk', 'to', 'fg3m', 'fg3a', 'arena', 'att']
T = []
for r in s.itertuples():
    k = (r.season, r.abbreviation); gg = g.loc[k] if k in g.index else None; oo = o.loc[k] if k in o.index else None
    gv = lambda c, d=1: None if gg is None or pd.isna(gg[c]) else round(float(gg[c]), d)
    T.append([int(r.season), 'WAS' if (r.abbreviation == 'WSB' and int(r.season) == 1997) else AB.get(r.abbreviation, r.abbreviation), r.team.replace('*', ''), int(r.w), int(r.l), 1 if str(r.playoffs).upper() == 'TRUE' else 0, num(r.o_rtg), num(r.d_rtg), num(r.n_rtg), num(r.pace), num(r.srs, 2), num(r.mov, 2), num(r.ts_percent, 3), num(r.e_fg_percent, 3), num(r.tov_percent), num(r.orb_percent), num(r.ft_fga, 3), num(r.opp_e_fg_percent, 3), num(r.opp_tov_percent), num(r.drb_percent), num(r.opp_ft_fga, 3), gv('pts_per_game'), None if oo is None or pd.isna(oo['opp_pts_per_game']) else round(float(oo['opp_pts_per_game']), 1), gv('fg_percent', 3), gv('x3p_percent', 3), gv('ft_percent', 3), gv('trb_per_game'), gv('ast_per_game'), gv('stl_per_game'), gv('blk_per_game'), gv('tov_per_game'), gv('x3p_per_game'), gv('x3pa_per_game'), None if pd.isna(r.arena) else str(r.arena), None if pd.isna(r.attend_g) else int(r.attend_g)])
OUTS['teamhist.json'] = {'src': 'github.com/sumitrodatta/bball-reference-datasets', 'cols': cols, 'rows': T}
print('team seasons', len(T), min(t[0] for t in T), max(t[0] for t in T))
# ---- offensive and defensive win shares, win shares per 48, VORP by season
a = pd.read_csv(f'{SRC}/Advanced.csv'); a = a[a.lg == 'NBA']
tcol = 'team' if 'team' in a.columns else 'tm'
A = {}
for r in a.itertuples():
    i = BR.get(r.player_id)
    if i is None: continue
    k = (i, int(r.season)); tm = getattr(r, tcol)
    row = [num(r.ows), num(r.dws), num(r.ws), num(r.ws_48, 3), num(r.vorp), None if pd.isna(r.mp) else int(r.mp), num(r.per)]
    if k not in A or str(tm) in ('TOT', '2TM', '3TM', '4TM', '5TM'): A[k] = row
    elif A[k] is not None and not A.get((k, 'tot')): pass
    if str(tm) in ('TOT', '2TM', '3TM', '4TM', '5TM'): A[(k, 'tot')] = True
R = [[i, y] + v for k, v in A.items() if isinstance(k[1], int) for i, y in [k]]
R.sort()
OUTS['adv.json'] = {'src': 'github.com/sumitrodatta/bball-reference-datasets', 'cols': ['id', 'season', 'ows', 'dws', 'ws', 'ws48', 'vorp', 'mp', 'per'], 'rows': R}
print('advanced', len(R), 'player seasons')

# ---- games and games started, added to each advanced row
MULTI = ('TOT', '2TM', '3TM', '4TM', '5TM')
def one_row(df):
    """one row per player season: the combined row when he played for several teams"""
    df = df[df.lg == 'NBA'].copy(); df['_m'] = df.team.isin(MULTI).astype(int)
    return df.sort_values('_m').drop_duplicates(['player_id', 'season'], keep='last')
t = one_row(pd.read_csv(f'{SRC}/Player Totals.csv')); GS = {(r.player_id, int(r.season)): (int(r.g), None if pd.isna(r.gs) else int(r.gs)) for r in t.itertuples()}
inv = {i: b for b, i in BR.items()}
for r in R:
    g = GS.get((inv.get(r[0]), r[1])); r.extend([g[0], g[1]] if g else [None, None])
OUTS['adv.json']['cols'] += ['g', 'gs']
# ---- on/off and shot distances, from play-by-play (1996-97 on)
p = one_row(pd.read_csv(f'{SRC}/Player Play By Play.csv')); sh = one_row(pd.read_csv(f'{SRC}/Player Shooting.csv')).set_index(['player_id', 'season'])
SC = ['avg_dist_fga', 'percent_fga_from_x0_3_range', 'percent_fga_from_x3_10_range', 'percent_fga_from_x10_16_range', 'percent_fga_from_x16_3p_range', 'percent_fga_from_x3p_range', 'fg_percent_from_x0_3_range', 'fg_percent_from_x3_10_range', 'fg_percent_from_x10_16_range', 'fg_percent_from_x16_3p_range', 'fg_percent_from_x3p_range', 'percent_assisted_x2p_fg', 'percent_assisted_x3p_fg', 'num_of_dunks', 'percent_corner_3s_of_3pa', 'corner_3_point_percent', 'num_heaves_attempted', 'num_heaves_made']
OO = []
for r in p.itertuples():
    i = BR.get(r.player_id)
    if i is None: continue
    k = (r.player_id, r.season); z = sh.loc[k] if k in sh.index else None
    OO.append([i, int(r.season), None if pd.isna(r.mp) else int(r.mp), num(r.on_court_plus_minus_per_100_poss), num(r.net_plus_minus_per_100_poss), None if pd.isna(r.and1) else int(r.and1), None if pd.isna(r.points_generated_by_assists) else int(r.points_generated_by_assists)] + [None if z is None or pd.isna(z[c]) else (int(z[c]) if c.startswith('num_') else round(float(z[c]), 3 if c != 'avg_dist_fga' else 1)) for c in SC])
OO.sort()
OUTS['onoff.json'] = {'src': 'github.com/sumitrodatta/bball-reference-datasets', 'cols': ['id', 'season', 'mp', 'on', 'net', 'and1', 'astpts', 'dist', 'a03', 'a310', 'a1016', 'a163', 'a3', 'p03', 'p310', 'p1016', 'p163', 'p3', 'ast2', 'ast3', 'dunks', 'c3share', 'c3p', 'heava', 'heavm'], 'rows': OO}
print('on/off and shooting', len(OO), 'player seasons')
# ---- award voting
v = pd.read_csv(f'{SRC}/Player Award Shares.csv'); v = v[v.award.str.startswith('nba ')]
AW = {'nba mvp': 'mvp', 'nba dpoy': 'dpoy', 'nba roy': 'roy', 'nba smoy': 'smoy', 'nba mip': 'mip', 'nba clutch_poy': 'clutch'}
VV = [[int(r.season), AW[r.award], str(r.player), BR.get(r.player_id), None if pd.isna(r.first) else int(r.first), None if pd.isna(r.pts_won) else int(r.pts_won), None if pd.isna(r.pts_max) else int(r.pts_max), num(r.share, 3), 1 if str(r.winner).upper() == 'TRUE' else 0] for r in v.itertuples() if r.award in AW]
VV.sort(key=lambda r: (-r[0], r[1], -(r[7] or 0)))
OUTS['votes.json'] = {'src': 'github.com/sumitrodatta/bball-reference-datasets', 'cols': ['season', 'award', 'player', 'id', 'first', 'pts', 'max', 'share', 'won'], 'rows': VV}
print('award votes', len(VV))
assert len(OO) > 14000 and len(VV) > 2500, 'on/off or votes look short'
# sanity checks before anything is replaced: a short or broken download must not wipe good files
assert len(rows) > 8000 and sum(1 for r in rows if r[6]) > 3000, 'draft list looks short'
assert len(T) > 1600, 'team seasons look short'
assert len(R) > 24000, 'advanced rows look short'
for name, obj in OUTS.items():
    tmp = f'{OUT}/{name}.tmp'; json.dump(obj, open(tmp, 'w'), separators=(',', ':'), ensure_ascii=False); os.replace(tmp, f'{OUT}/{name}')
print('wrote', ', '.join(OUTS))
