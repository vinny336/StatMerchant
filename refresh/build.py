"""Builds the data files of the NBA stats page from the public sportsdataverse
hoopR data sets (CC BY 4.0). Usage: python3 build.py <raw dir> <out dir>"""
import pandas as pd, numpy as np, json, sys, os, warnings
warnings.filterwarnings('ignore')
RAW, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True); os.makedirs(RAW, exist_ok=True)
CUR = 2027
if '--fetch' in sys.argv:            # download everything the build reads
    import urllib.request, concurrent.futures as cf
    A, B = 'sportsdataverse/hoopR-nba-stats-data/main/nba_stats', 'sportsdataverse/hoopR-nba-data/main/nba'
    ld = lambda n: (f'{A}/leaguedash/parquet/{n}_{CUR}.parquet', f's/{n}_{CUR}.parquet')
    st = lambda d, n=None: (f'{A}/{d}/parquet/{n or d}_{CUR}.parquet', f's/{n or d}_{CUR}.parquet')
    jobs = [st(x) for x in ['standings','team_game_logs','team_strength','zone_defense','player_boxscores','player_game_logs','shots','gravity','shot_quality','leverage','dunk_scores','rosters','injury_report']]
    jobs += [ld(x) for x in ['team_master','player_master','player_tracking_speeddistance','lineups_advanced']]
    jobs += [st('possessions','nba_possessions')]
    jobs += [st('schedules','nba_schedule'), st('pbp','nba_play_by_play'), st('hustle','leaguehustlestatsplayer_regular-season_totals'), st('player_impact','nba_player_impact'), st('matchups','matchupsrollup_regular-season_totals'), st('matchups','leagueseasonmatchups_regular-season_totals')]
    jobs += [st('synergy', f'regular-season_{p}_{g}_totals') for p in ['cut','handoff','isolation','misc','offrebound','offscreen','postup','prballhandler','prrollman','spotup','transition'] for g in ('offensive','defensive')]
    jobs += [(f'{B}/{d}/parquet/{n}_{CUR}.parquet', f'e/{n}_{CUR}.parquet') for d, n in [('team_box','team_box'),('schedules','nba_schedule'),('crosswalk','nba_player_crosswalk')]]
    for y in range(1997, CUR):
        jobs += [(f'{A}/leaguedash/parquet/player_stats_{k}_{y}.parquet', f'h/{k}_{y}.parquet') for k in ('base','advanced')] + [(f'{A}/player_impact/parquet/nba_player_impact_{y}.parquet', f'h/impact_{y}.parquet')]
        jobs += [(f'{A}/{k}/parquet/{k}_{y}.parquet', f'h/{v}_{y}.parquet') for k, v in (('player_game_logs','logs'),('team_game_logs','tlogs'))]
    jobs += [(f'{A}/shots/parquet/shots_{y}.parquet', f'h/shots_{y}.parquet') for y in (CUR-2, CUR-1)]
    jobs += [('peasant98/TheNBACSV/master/nbaNew.csv', 'old/nbaNew.csv')]   # 1949-50 to 1995-96 season totals (fallback)
    jobs += [('sumitrodatta/bball-reference-datasets/master/Data/Player%20Totals.csv', 'old/totals.csv')]   # the same seasons with full names and Basketball-Reference ids
    jobs += [('TallData/NBA-Stats/master/data/Stats_Extended_Before_2013/basketball_players.csv', 'old/basketball_players.csv')]   # second source for old playoff totals, used to fill stats the box scores lack
    jobs += [(f'royan963/nba-site-remade/main/data/games/{n}_{y}.csv.gz', f'old/bg/{n}_{y}.csv.gz') for y in range(1950, 1997) for n in ('games', 'player_games')]   # box scores before 1996-97
    def get(j):
        f = f'{RAW}/{j[1]}'; os.makedirs(os.path.dirname(f), exist_ok=True)
        if j[1][0] in 'ho' and os.path.exists(f): return None       # past seasons do not change
        err = None
        for wait in (0, 3, 8, 20, 45, 90):      # the host limits how fast files can be pulled (HTTP 429), so slow down and try again
            if wait: time.sleep(wait)
            try: urllib.request.urlretrieve('https://raw.githubusercontent.com/' + j[0], f + '.part'); os.replace(f + '.part', f); return None
            except Exception as e:
                err = e
                if getattr(e, 'code', None) == 404: break
        return j[1] + ' ' + str(err)
    import time
    print('not available:', [x for x in cf.ThreadPoolExecutor(4).map(get, jobs) if x])
rd = lambda p: pd.read_parquet(f'{RAW}/{p}')
s27 = lambda n: rd(f's/{n}_{CUR}.parquet')

def cl(v, d=4):
    if v is None: return None
    if isinstance(v, (str, bool)): return v
    try:
        if pd.isna(v): return None
    except Exception: pass
    v = float(v)
    if not np.isfinite(v): return None
    if v == int(v): return int(v)
    return round(v, d)
J = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':'))
def dump(name, obj):
    """object -> one top level key per block, one record per line"""
    out = []
    for k, v in obj.items():
        if isinstance(v, list) and v and isinstance(v[0], (list, dict)): b = '[\n' + ',\n'.join(J(x) for x in v) + '\n]'
        elif isinstance(v, dict) and len(v) > 12: b = '{\n' + ',\n'.join(J(str(a)) + ':' + J(x) for a, x in v.items()) + '\n}'
        else: b = J(v)
        out.append(J(k) + ':' + b)
    open(f'{OUT}/{name}', 'w').write('{' + ',\n'.join(out) + '}')
    print(name, os.path.getsize(f'{OUT}/{name}') // 1024, 'KB')

# ---------------- Box plus-minus, computed here with the published BPM 2.0 formula
C1 = dict(pts=.860, fg3m=.389, ast=.580, tov=-.964, oreb=.613, dreb=.116, stl=1.369, blk=1.327, pf=-.367)
C5 = dict(pts=.860, fg3m=.389, ast=1.034, tov=-.964, oreb=.181, dreb=.181, stl=1.008, blk=.703, pf=-.367)
O1 = dict(pts=.605, fg3m=.477, ast=.476, tov=-.579, oreb=.606, dreb=-.112, stl=.177, blk=.725, pf=-.439)
O5 = dict(pts=.605, fg3m=.477, ast=.476, tov=-.882, oreb=.422, dreb=.103, stl=.294, blk=.097, pf=-.439)
ST = ['pts','fgm','fga','fg3m','ftm','fta','oreb','dreb','ast','stl','blk','tov','pf']
def force(v, mp, lo=1.0, hi=5.0, target=3.0):
    v = v.copy()
    for _ in range(50):
        c = np.clip(v, lo, hi); d = target - np.average(c, weights=mp)
        if abs(d) < 1e-4: break
        v = v + d
    return np.clip(v, lo, hi)
def bpm_season(pl, tl, listed=None, lead=None, sos_adj=True, bref_poss=True):
    pl = pl.copy(); tl = tl.copy(); pl['reb'] = pl.oreb + pl.dreb
    # team totals, possessions, ratings
    opp = tl[['game_id','team_id'] + ST].rename(columns={c: 'o_'+c for c in ST}).rename(columns={'team_id': 'opp_id'})
    g = tl.merge(opp, on='game_id'); g = g[g.team_id != g.opp_id]
    q = lambda p, o: lambda d: d[p+'fga'] + .4*d[p+'fta'] - 1.07*(d[p+'oreb'] / (d[p+'oreb'] + d[o+'dreb'])) * (d[p+'fga'] - d[p+'fgm']) + d[p+'tov']   # Basketball-Reference possessions
    g['poss'] = (q('', 'o_')(g) + q('o_', '')(g)) / 2 if bref_poss else (g.fga + .44*g.fta - g.oreb + g.tov + g.o_fga + .44*g.o_fta - g.o_oreb + g.o_tov) / 2
    T = g.groupby('team_id').agg(**{c: (c, 'sum') for c in ST}, o_pts=('o_pts','sum'), poss=('poss','sum'), mp=('min','sum'), gp=('game_id','nunique'))
    T['ortg'] = T.pts / T.poss * 100; T['drtg'] = T.o_pts / T.poss * 100; T['net'] = T.ortg - T.drtg
    lg = T.pts.sum() / T.poss.sum() * 100
    if sos_adj:   # schedule adjustment: a team's rating is its net rating plus the average rating of its opponents
        r = T.net.copy()
        for _ in range(60):
            o = g.assign(r=g.opp_id.map(r)).groupby('team_id').r.mean(); r = T.net + o; r -= r.mean()
        T['adj'] = r
    else: T['adj'] = T.net
    T['lead'] = pd.Series(lead).reindex(T.index).fillna(0) if lead is not None else (T.pts - T.o_pts) / T.gp * .5
    T['rate'] = T.adj + .175 * T.lead
    T['orate'] = T.ortg - lg + (T.rate - T.net) / 2
    P = pl.groupby(['player_id','team_id']).agg(**{c: (c, 'sum') for c in ST}, mp=('min','sum'), gp=('game_id','nunique'), pname=('player_name','last')).reset_index()
    P = P[P.mp > 0].join(T.add_prefix('t_'), on='team_id')
    P['pm'] = P.mp / (P.t_mp / 5)                      # share of team minutes
    P['tsa'] = P.fga + .44 * P.fta; ttsa = P.t_fga + .44 * P.t_fta
    thr = P.t_pts / ttsa - .33
    P['tp'] = P.pts - P.tsa * thr; ttp = P.t_pts - ttsa * thr
    pct = lambda a, b: a / (b * P.pm)
    pos = 2.130 + 8.668*pct(P.oreb+P.dreb, P.t_oreb+P.t_dreb) - 2.486*pct(P.stl, P.t_stl) + .992*pct(P.pf, P.t_pf) - 3.536*pct(P.ast, P.t_ast) + 1.667*pct(P.blk, P.t_blk)
    lp = P.player_id.map(listed) if listed is not None else pd.Series(np.nan, index=P.index)
    pos = np.where(lp.notna(), (pos*P.mp + lp.fillna(3)*50) / (P.mp + 50), pos)
    role = 6.00 - 6.642*pct(P.ast, P.t_ast) - 8.544*pct(P.tp, ttp); role = (role*P.mp + 4.0*50) / (P.mp + 50)
    P['pos'] = 3.0; P['role'] = 3.0
    for t, ix in P.groupby('team_id').groups.items():
        P.loc[ix, 'pos'] = force(pd.Series(pos, index=P.index)[ix].values, P.mp[ix].values); P.loc[ix, 'role'] = force(role[ix].values, P.mp[ix].values)
    k = 100 / P.t_poss * (P.t_mp / 5) / P.mp                 # per 100 team possessions
    adjpts = (P.pts - P.tsa * (P.t_pts / ttsa) + P.tsa * 1.0)
    X = dict(pts=adjpts*k, fg3m=P.fg3m*k, ast=P.ast*k, tov=P.tov*k, oreb=P.oreb*k, dreb=P.dreb*k, stl=P.stl*k, blk=P.blk*k, pf=P.pf*k)
    fp = (P.pos - 1) / 4; fr = (P.role - 1) / 4
    def raw(A, B, fga1, fga5, pc1, rc):
        v = sum((A[s] + fp*(B[s]-A[s])) * X[s] for s in A)
        fc = fga1 + fr*(fga5 - fga1); v += fc * P.fga*k + .44*fc * P.fta*k
        v += np.where(P.pos < 3, (3 - P.pos) * pc1 / 2, 0) + (3 - P.role) * (-rc / 2)
        return v
    P['rb'] = raw(C1, C5, -.560, -.780, -.818, 2.774); P['ro'] = raw(O1, O5, -.330, -.472, -1.698, .860)
    adj = P.assign(a=P.pm*P.rb, b=P.pm*P.ro).groupby('team_id')[['a','b']].sum()
    P['bpm'] = P.rb + (P.t_rate - P.team_id.map(adj.a)) / 5; P['obpm'] = P.ro + (P.t_orate - P.team_id.map(adj.b)) / 5
    # players with several teams: minutes-weighted
    w = lambda d, c: np.average(d[c], weights=d.mp)
    out = P.groupby('player_id').apply(lambda d: pd.Series(dict(name=d.pname.iloc[-1], mp=d.mp.sum(), gp=d.gp.sum(), bpm=w(d,'bpm'), obpm=w(d,'obpm'), pos=w(d,'pos'), role=w(d,'role'), vorp=((d.bpm + 2) * d.pm * d.t_gp / 82).sum())))
    out['dbpm'] = out.bpm - out.obpm; return out, T

# ---------------- next-game projections
PST = ['pts','reb','ast','fg3m','stl','blk','tov']
W = dict(recent=.35, dvp=1, pace=1, zone=1, out=1.0, gen=.35)   # raw factors; fitted coefficients are applied afterwards
def zone_of(x, y, v):
    d = np.hypot(x, y)
    return np.select([(d <= 40) & (v == 2), (v == 2) & (np.abs(x) <= 80) & (y <= 142), v == 2, (v == 3) & (y <= 92.5)], ['rim','paint','mid','c3'], 'ab3')
def project(pl, tl, sh, pos, date, games, out=(), w=W):
    """pl, tl: player and team game logs (all rows; rows on or after `date` are ignored). sh: shots with game_id, person_id, team_id, z, m.
    games: [(home_id, away_id)]. out: player ids known to be unavailable. Returns one row per projected player."""
    out = set(out); pl = pl[pl.gd < date]; tl = tl[tl.gd < date]
    if not len(pl): return pd.DataFrame()
    opp = tl[['game_id','team_id']].rename(columns={'team_id':'opp_id'}); tg = tl.merge(opp, on='game_id'); tg = tg[tg.team_id != tg.opp_id]
    tg['poss'] = tg.fga + .44*tg.fta - tg.oreb + tg.tov
    pace = tg.groupby('team_id').poss.mean(); opace = tg.groupby('opp_id').poss.mean(); tp = (pace + opace.reindex(pace.index)) / 2; lgp = tp.mean()
    tgp = tl.groupby('team_id').game_id.nunique(); tpts = tl.groupby('team_id')[PST].mean()
    g2o = tg.set_index(['game_id','team_id']).opp_id
    pl = pl[pd.MultiIndex.from_arrays([pl.game_id, pl.team_id]).isin(g2o.index)]; pl = pl.assign(opp_id=g2o.reindex(pd.MultiIndex.from_arrays([pl.game_id, pl.team_id])).values, pos=pl.player_id.map(pos).fillna('F'))
    # what each defense allows to a position, per game, against the league
    pl['opp_id'] = pl.opp_id.astype('int64'); dv = pl.groupby(['opp_id','pos'])[PST].sum(); dv = dv.div(dv.index.get_level_values(0).map(tgp).values, axis=0); lg = dv.groupby(level=1).mean(); mpg_all = pl.groupby('player_id')['min'].mean()
    # shot defense by zone
    zr = None
    if sh is not None and len(sh):
        s = sh[sh.game_id.isin(tl.game_id)]; s = s.assign(opp_id=g2o.reindex(pd.MultiIndex.from_arrays([s.game_id, s.team_id])).values)
        za = s.groupby(['opp_id','z']).m.agg(['sum','count']); zl = s.groupby('z').m.mean()
        zr = ((za['sum'] + 150*za.index.get_level_values(1).map(zl)) / (za['count'] + 150)) / za.index.get_level_values(1).map(zl)   # allowed FG% vs league, shrunk
        pz = s.groupby(['person_id','z']).size().unstack(fill_value=0); pz = pz.div(pz.sum(axis=1), axis=0)
    last_team = pl.sort_values('gd').groupby('player_id').team_id.last()
    lastg = tl.groupby('team_id').gd.max(); rows = []
    for home, away in games:
        for t, o, hm in ((home, away, 1), (away, home, 0)):
            if t not in tgp.index or o not in tgp.index: continue
            ids = last_team[last_team == t].index; T = pl[pl.player_id.isin(ids)].sort_values('gd')
            recent = set(tl[tl.team_id == t].sort_values('gd').game_id.tail(6))
            reg = T.groupby('player_id').agg(mp=('min','mean'), gp=('game_id','nunique'))
            outs = [q for q in ids if q in out and q in reg.index and reg.mp[q] >= 22 and reg.gp[q] >= 6]
            gq = {q: set(T[T.player_id == q].game_id) for q in outs}
            b2b = (pd.Timestamp(date) - pd.Timestamp(lastg[t])).days == 1
            for p, d in T.groupby('player_id'):
                if p in out or len(d) < 5 or not (set(d.game_id) & recent): continue
                d = d[d['min'] > 0]; n = len(d)
                if n < 5: continue
                mins = .5*d['min'].tail(5).mean() + .3*d['min'].tail(10).mean() + .2*d['min'].mean()
                if mins < 10: continue
                mo = 0   # minutes when teammates sit: his own with/without record, else a share of the freed minutes
                for q in outs:
                    wo = d[~d.game_id.isin(gq[q])]; wi = d[d.game_id.isin(gq[q])]; nw = len(wo); gen = .5 * mpg_all.get(q, 0) / 240
                    if nw >= 2 and len(wi) >= 2: k = nw / (nw + 8); mo += k * np.clip(wo['min'].mean() / wi['min'].mean() - 1, -.3, .5) + (1 - k) * gen
                    else: mo += gen
                ps = d.pos.iloc[0]; r = dict(player_id=p, team_id=t, opp_id=o, home=hm, min=mins, n=n, b2b=b2b, mout=float(np.clip(mo, -.25, .4)))
                for s_ in PST:
                    sr = d[s_].sum() / d['min'].sum(); l10 = d.tail(10); rr = l10[s_].sum() / max(l10['min'].sum(), 1)
                    rate = (1 - w['recent'])*sr + w['recent']*rr; base = rate * mins; f = {}
                    if (o, ps) in dv.index and lg.loc[ps, s_] > 0:
                        k = tgp[o] / (tgp[o] + 10); f['matchup'] = w['dvp'] * k * (dv.loc[(o, ps), s_] / lg.loc[ps, s_] - 1)
                    if s_ != 'tov': f['pace'] = w['pace'] * (((tp[o] + tp[t]) / 2) / lgp - 1)
                    if zr is not None and s_ in ('pts','fg3m') and p in pz.index:
                        zs = ['c3','ab3'] if s_ == 'fg3m' else list(pz.columns); sh_ = pz.loc[p, [z for z in zs if z in pz.columns]]
                        if sh_.sum() > 0: f['shots'] = w['zone'] * (.75 if s_ == 'pts' else 1) * sum(sh_[z] / sh_.sum() * (zr.get((o, z), 1) - 1) for z in sh_.index)
                    tot = 0
                    for q in outs:
                        wo = d[~d.game_id.isin(gq[q])]; wi = d[d.game_id.isin(gq[q])]; nw = len(wo); gen = 0
                        if s_ in ('pts','fg3m','ast','reb'):
                            share = T[T.player_id == q][s_].mean() / max(tpts.loc[t, s_], 1e-9); gen = w['gen'] * share
                        if nw >= 2 and wi['min'].sum() > 0 and wi[s_].sum() > 0:
                            ratio = (wo[s_].sum() / max(wo['min'].sum(), 1)) / (wi[s_].sum() / wi['min'].sum()) - 1; k = nw / (nw + 8); tot += w['out'] * (k * np.clip(ratio, -.4, .6) + (1 - k) * gen)
                        else: tot += gen
                    if outs: f['out'] = float(np.clip(tot, -.3, .45))
                    if outs: f['mins'] = r['mout']
                    f['home'] = 1 if hm else -1
                    if b2b: f['rest'] = 1
                    r[s_ + '_base'] = base; r[s_] = base * (1 + sum(f.values())); r[s_ + '_f'] = f; r[s_ + '_sd'] = float(d[s_].std(ddof=0)) if n > 3 else None; r[s_ + '_avg'] = d[s_].mean(); r[s_ + '_l10'] = l10[s_].mean()
                r['outs'] = outs; rows.append(r)
    return pd.DataFrame(rows)

PCOEF = {"pts": {"base": 0.967, "matchup": 0.166, "pace": 0.0, "shots": 0.006, "out": 0.255, "mins": 0.188}, "reb": {"base": 0.97, "matchup": 0.361, "pace": 0.024, "shots": 0.0, "out": 0.033, "mins": 0.104}, "ast": {"base": 0.966, "matchup": 0.171, "pace": 0.0, "shots": 0.0, "out": 0.236, "mins": 0.24}, "fg3m": {"base": 0.942, "matchup": 0.149, "pace": 0.028, "shots": 0.0, "out": 0.05, "mins": 0.207}, "stl": {"base": 0.907, "matchup": 0.308, "pace": 0.112, "shots": 0.0, "out": 0.0, "mins": 0.41}, "blk": {"base": 0.931, "matchup": 0.172, "pace": 0.189, "shots": 0.0, "out": 0.018, "mins": 0.0}, "tov": {"base": 0.928, "matchup": 0.368, "pace": 0.0, "shots": 0.0, "out": 0.09, "mins": 0.655}}
PTEST = {"test": {"pts": [5.08, 5.125, 5.156], "reb": [1.964, 1.977, 2.014], "ast": [1.491, 1.493, 1.514], "fg3m": [0.987, 0.99, 1.008], "stl": [0.791, 0.794, 0.814], "blk": [0.56, 0.569, 0.576], "tov": [0.992, 1.007, 1.021]}, "n": 1650, "since": "2026-12-07"}   # walk-forward check: weights fitted on earlier games, error measured on later ones [model, season average, last 10]

# ---------------- teams
FIX = {'GS': 'GSW', 'NY': 'NYK', 'SA': 'SAS', 'NO': 'NOP', 'WSH': 'WAS', 'UTAH': 'UTA'}
nab = lambda a: FIX.get(a, a)
st = s27('standings').drop_duplicates('team_id')
tb = rd(f'e/team_box_{CUR}.parquet').drop_duplicates('team_abbreviation')
col = {nab(r.team_abbreviation): (r.team_color, r.team_alternate_color) for r in tb.itertuples()}
tg = s27('team_game_logs')
id2ab = dict(zip(tg.team_id, tg.team_abbreviation))
ts = s27('team_strength').set_index('team_id'); tm = s27('team_master').set_index('team_id'); zd = s27('zone_defense')
zdef = zd[zd.type == 'defense'].set_index('team_id')
TC = ['off_rtg','def_rtg','net_rtg','adj_off_rtg','adj_def_rtg','adj_net_rtg','sos','pace','efg_pct','tov_pct','orb_pct','ft_rate','opp_efg_pct','opp_tov_pct','opp_orb_pct','opp_ft_rate']
teams = []
for r in st.itertuples():
    t = r.team_id; m = tm.loc[t]; g = m.gp; s = ts.loc[t]
    d = dict(id=int(t), ab=id2ab[t], city=r.team_city, name=r.team_name, conf=r.conference, div=r.division, seed=int(r.playoff_rank),
             w=int(r.wins), l=int(r.losses), home=r.home, road=r.road, l10=r.l10, strk=r.str_current_streak.strip(), gb=cl(r.conference_games_back),
             c1='#' + (col[id2ab[t]][0] or '444444'), c2='#' + (col[id2ab[t]][1] or '999999'), gp=int(g))
    for c in TC: d[c] = cl(s[c])
    d['ts_pct'] = cl(m.adv_ts_pct); d['ast_pct'] = cl(m.adv_ast_pct); d['dreb_pct'] = cl(m.adv_dreb_pct)
    for a, b in [('pts','pts'),('reb','reb'),('ast','ast'),('stl','stl'),('blk','blk'),('tov','tov'),('fg3m','fg3_m'),('fg3a','fg3_a'),('fta','fta'),('paint','misc_pts_paint'),('fb','misc_pts_fb'),('opaint','misc_opp_pts_paint'),('ofb','misc_opp_pts_fb')]:
        d[a] = cl(m[b] / g, 2)
    d['fg_pct'] = cl(m.fg_pct); d['fg3_pct'] = cl(m.fg3_pct); d['ft_pct'] = cl(m.ft_pct)
    if t in zdef.index: d['zone'] = cl(zdef.loc[t].pct_poss_zone)
    teams.append(d)
teams.sort(key=lambda d: d['ab'])

# ---------------- schedule
sc = s27('nba_schedule'); sc = sc[sc.season_type != 'preseason'].copy(); sc['game_date'] = sc.game_date.astype(str).str[:10]
es = rd(f'e/nba_schedule_{CUR}.parquet')
tip = {(str(r.game_date)[:10], nab(r.home_abbreviation)): pd.Timestamp(r.game_date_time).strftime('%-I:%M %p') for r in es.itertuples()}
sched = [[r.game_id, r.game_date, r.home_team_abbreviation, r.away_team_abbreviation, cl(r.home_pts), cl(r.away_pts), tip.get((r.game_date, r.home_team_abbreviation)), 'C' if r.season_type == 'nba-cup' else 'R']
         for r in sc.sort_values(['game_date', 'game_id']).itertuples()]

# ---------------- game logs, any season
TY = {'regular-season': 'R', 'playoffs': 'P', 'play-in': 'I', 'nba-cup': 'C'}
def logs(y, lg, tl, extra=None):
    lg = lg[lg.season_type.isin(TY)].copy(); tl = tl[tl.season_type.isin(TY)].copy()
    lg['game_date'] = lg.game_date.astype(str).str[:10]; tl['game_date'] = tl.game_date.astype(str).str[:10]
    games, gi = [], {}
    for gid, d in tl.sort_values(['game_date', 'game_id']).groupby('game_id', sort=False):
        if len(d) != 2: continue
        d = d.sort_values('matchup', key=lambda c: c.str.contains('@'))
        h, a = d.iloc[0], d.iloc[1]; gi[gid] = len(games)
        games.append([gid, h.game_date, h.team_abbreviation, a.team_abbreviation, cl(h.pts), cl(a.pts), TY[h.season_type]])
    C = ['fgm','fga','fg3m','fg3a','ftm','fta','oreb','dreb','ast','stl','blk','tov','pf','plus_minus']
    def row(r):
        g = gi[r['game_id']]; side = 0 if games[g][2] == r['team_abbreviation'] else 1
        return [g, side, cl(r['min'], 1)] + [cl(r[c]) for c in C]
    players, names, tmr = {}, {}, {}
    lg = lg[lg.game_id.isin(gi)].drop_duplicates(['player_id', 'game_id']).sort_values(['game_date', 'game_id'])
    for pid, d in lg.groupby('player_id'):
        rows = []
        for r in d.to_dict('records'):
            x = row(r)
            if extra: x += extra(pid, r['game_id'])
            rows.append(x)
        players[int(pid)] = rows; names[int(pid)] = d.player_name.iloc[-1]
    for ab, d in tl[tl.game_id.isin(gi)].sort_values(['game_date', 'game_id']).groupby('team_abbreviation'):
        tmr[ab] = [row(r) for r in d.to_dict('records')]
    dump(f'logs-{y}.json', dict(season=y, games=games, names=names, teams=tmr, players=players))
    return gi, games

# ---------------- play by play: quarter and clutch points
pb = s27('nba_play_by_play')
pb = pb[pb.person_id > 0]
pt = np.where(pb.is_made_shot == True, pb.shot_value, 0) + np.where((pb.is_free_throw == True) & ~pb.description.str.contains('MISS', na=False), 1, 0)
pb = pb.assign(p=pt)
q = pb.groupby(['person_id', 'game_id', 'period']).p.sum().unstack(fill_value=0)
Q1 = q[1].to_dict(); H1 = (q[1] + q[2]).to_dict(); TOTP = q.sum(axis=1)
import re, unicodedata
for _p in (1, 2, 3, 4):
    if _p not in q.columns: q[_p] = 0
Q3 = q[3].to_dict(); Q4 = q[4].to_dict()
# and-ones, shots blocked, technical and flagrant fouls, counted from the play-by-play (regular season)
_reg = pb[pb.game_id.astype(str).str.startswith('002')]
AND1 = _reg[(_reg.is_and_one == True) & (_reg.is_made_shot == True)].groupby('person_id').size()
BLKD = _reg[(_reg.is_blocked == True) & (_reg.is_missed_shot == True)].groupby('person_id').size()
_tk = _reg[(_reg.is_foul == True) & _reg.sub_type.isin(['Technical', 'Double Technical', 'Hanging Technical'])]
TECH = _tk.groupby('person_id').size()
try:      # a double technical names two players on one row; credit the second when his name is unique in that game
    _nm = {}
    for g_, n_, i_ in zip(_reg.game_id, _reg.player_name, _reg.person_id): _nm.setdefault((g_, str(n_)), set()).add(int(i_))
    _fd = lambda x: re.sub(r'[^a-z]', '', unicodedata.normalize('NFD', str(x)).encode('ascii', 'ignore').decode().lower())
    _fn = {}
    for (g_, n_), v_ in _nm.items(): _fn.setdefault((g_, _fd(n_)), set()).update(v_)
    _x = {}
    for r_ in _tk[_tk.sub_type == 'Double Technical'].itertuples():
        m_ = re.search(r'Double Technical - (.+?), (.+?) \(', str(r_.description))
        if not m_: continue
        c_ = _fn.get((r_.game_id, _fd(m_.group(2).split('. ')[-1])), set()) - {int(r_.person_id)}
        if len(c_) == 1: _x[next(iter(c_))] = _x.get(next(iter(c_)), 0) + 1
    TECH = TECH.add(pd.Series(_x, dtype=float), fill_value=0)
except Exception as e_: print('double technicals', e_)
FLAG = _reg[(_reg.is_foul == True) & (_reg.is_flagrant == True)].groupby('person_id').size()
# on/off: team points per 100 possessions with each player on and off the floor, in games he played
ONOFF = None
try:
    _ps = s27('nba_possessions'); _ps = _ps[(_ps.count_as_possession == True) & _ps.game_id.astype(str).str.startswith('002')]
    def _side(pref, tcol):
        m_ = _ps.melt(id_vars=['game_id', tcol, 'points'], value_vars=[f'{pref}_player_{i}' for i in range(1, 6)], value_name='pid').dropna(subset=['pid'])
        m_['pid'] = m_.pid.astype(int)
        on_ = m_.groupby('pid').agg(p=('points', 'sum'), n=('points', 'size'))
        gt_ = _ps.groupby(['game_id', tcol]).agg(tp=('points', 'sum'), tn=('points', 'size')).reset_index()
        pg_ = m_[['pid', 'game_id', tcol]].drop_duplicates().merge(gt_, on=['game_id', tcol]).groupby('pid').agg(tp=('tp', 'sum'), tn=('tn', 'sum'))
        return on_.join(pg_)
    _o, _d = _side('off', 'offense_team_id'), _side('def', 'defense_team_id'); _j = _o.join(_d, lsuffix='_o', rsuffix='_d').dropna()
    _offn = (_j.tn_o - _j.n_o).clip(lower=1); _dffn = (_j.tn_d - _j.n_d).clip(lower=1)
    _on = (_j.p_o / _j.n_o - _j.p_d / _j.n_d) * 100; _off = ((_j.tp_o - _j.p_o) / _offn - (_j.tp_d - _j.p_d) / _dffn) * 100
    _ok = (_j.n_o >= 300) & (_offn >= 300)
    ONOFF = pd.DataFrame({'on': _on.where(_ok), 'off': _off.where(_ok), 'diff': (_on - _off).where(_ok)})
    print('on/off players:', int(_ok.sum()))
except Exception as e_: print('on/off', e_)
# with-or-without-you: every pair among each team's main players, four on/off combinations, from the same possessions
try:
    WOWY = {}
    _ps = _ps.sort_values(['game_id', 'period', 'possession_number']).reset_index(drop=True)
    _pe = _ps.groupby(['game_id', 'period']).end_seconds_remaining.shift(1)       # the clock when the previous possession ended
    _pe = _pe.fillna(pd.Series(np.where(_ps.period <= 4, 720.0, 300.0), index=_ps.index))
    _d = (_pe - _ps.end_seconds_remaining).clip(lower=0, upper=60).fillna(0).to_numpy()
    _oc = _ps[[f'off_player_{i}' for i in range(1, 6)]].to_numpy(); _dc = _ps[[f'def_player_{i}' for i in range(1, 6)]].to_numpy()
    _pt = _ps.points.to_numpy(); _3a = _ps.fg3a.to_numpy(); _3m = _ps.fg3m.to_numpy(); _ot = _ps.offense_team_id.to_numpy(); _dt = _ps.defense_team_id.to_numpy()
    for tid in pd.unique(_ot):
        ab = id2ab.get(int(tid))
        if not ab: continue
        mo, md = _ot == tid, _dt == tid
        ids, cnt = np.unique(np.concatenate([_oc[mo].ravel(), _dc[md].ravel()]), return_counts=True)
        top = [int(i) for i in ids[np.argsort(-cnt)][:11] if i == i]
        Mo = np.stack([(_oc[mo] == i).any(axis=1) for i in top], axis=1); Md = np.stack([(_dc[md] == i).any(axis=1) for i in top], axis=1)
        vo = [_pt[mo], np.ones(mo.sum()), _3m[mo], _3a[mo], _d[mo]]; vd = [_pt[md], np.ones(md.sum()), _3m[md], _3a[md], _d[md]]
        tot = [int(vo[0].sum()), int(vo[1].sum()), int(vd[0].sum()), int(vd[1].sum())]
        C = {}
        for a_ in range(len(top)):
            for b_ in range(a_ + 1, len(top)):
                rows = []
                for sa, sb in ((1, 1), (0, 0), (1, 0), (0, 1)):
                    ko = (Mo[:, a_] == bool(sa)) & (Mo[:, b_] == bool(sb)); kd = (Md[:, a_] == bool(sa)) & (Md[:, b_] == bool(sb))
                    rows.append([int(round(vo[4][ko].sum() + vd[4][kd].sum())), int(vo[0][ko].sum()), int(ko.sum()), int(vd[0][kd].sum()), int(kd.sum()), int(vo[2][ko].sum()), int(vo[3][ko].sum()), int(vd[2][kd].sum()), int(vd[3][kd].sum())])
                C[f'{a_}-{b_}'] = rows
        WOWY[ab] = dict(p=top, t=tot, c=C)
    dump('wowy.json', dict(season=CUR, through=str(THROUGH) if 'THROUGH' in globals() else None, cols=['sec', 'pts', 'poss', 'opp_pts', 'opp_poss', 'fg3m', 'fg3a', 'opp_fg3m', 'opp_fg3a'], order=['both on', 'both off', 'first on', 'second on'], teams=WOWY))
except Exception as e_: print('wowy', e_)
cp = pb[(pb.is_clutch == True) & pb.game_id.astype(str).str.startswith('002')]
clutch = cp.groupby('person_id').apply(lambda d: pd.Series(dict(pts=d.p.sum(), fgm=(d.is_made_shot == True).sum(), fga=((d.is_made_shot == True) | (d.is_missed_shot == True)).sum(), g=d.game_id.nunique())))
bx = s27('player_boxscores'); starters = set(zip(bx[bx.position.fillna('') != ''].person_id, bx[bx.position.fillna('') != ''].game_id))
lg27 = s27('player_game_logs')
chk = lg27.set_index(['player_id', 'game_id']).pts; j = pd.concat([chk, TOTP.rename('pp')], axis=1).dropna(); print('pbp points match box:', (j.pts == j.pp).mean())
ex = lambda p, g: [1 if (p, g) in starters else 0, int(Q1.get((p, g), 0)), int(H1.get((p, g), 0)), int(Q3.get((p, g), 0)), int(Q4.get((p, g), 0))]
gi27, games27 = logs(CUR, lg27, tg, ex)
for y in range(1997, CUR):
    if os.path.exists(f'{RAW}/h/logs_{y}.parquet') and os.path.exists(f'{RAW}/h/tlogs_{y}.parquet'): logs(y, rd(f'h/logs_{y}.parquet'), rd(f'h/tlogs_{y}.parquet'))

# ---------------- shots
def zone(x, y, v):
    d = np.hypot(x, y)
    return np.select([(d <= 40) & (v == 2), (v == 2) & (np.abs(x) <= 80) & (y <= 142), v == 2, (v == 3) & (y <= 92.5)], ['rim', 'paint', 'mid', 'c3'], 'ab3')
def shots(y, sh, gi):
    sh = sh[sh.game_id.isin(gi)].drop_duplicates(['game_id', 'person_id', 'period', 'clock', 'x_legacy', 'y_legacy', 'shot_result']).copy()
    sh['v'] = ((sh.x_legacy.clip(-250, 250) + 250) * 500 + (sh.y_legacy.clip(-52, 420) + 52)) * 4 + (sh.shot_result == 'Made') + 2 * (sh.shot_value == 3)
    sh['g'] = sh.game_id.map(gi); out = {}
    for (p, g), d in sh.sort_values(['person_id', 'g']).groupby(['person_id', 'g']): out.setdefault(int(p), []).append([int(g)] + [int(v) for v in d.v])
    dump(f'shots-{y}.json', dict(season=y, players=out)); return sh
sh27 = shots(CUR, s27('shots'), gi27)
for y in (2025, 2026):
    if os.path.exists(f'{RAW}/h/shots_{y}.parquet'):
        g = json.load(open(f'{OUT}/logs-{y}.json'))['games']; shots(y, rd(f'h/shots_{y}.parquet'), {a[0]: i for i, a in enumerate(g)})
sh27['z'] = zone(sh27.x_legacy, sh27.y_legacy, sh27.shot_value.astype(int)); sh27['m'] = sh27.shot_result == 'Made'
Z = sh27.groupby(['person_id', 'z']).m.agg(['sum', 'count']).unstack(fill_value=0)

# ---------------- current players, every stat
pm = s27('player_master').set_index('player_id')
_s = lg27.drop_duplicates(['player_id','game_id']).groupby('player_id')   # totals from the logs: they carry late stat corrections first
for a, c in [('pts','pts'),('reb','reb'),('ast','ast'),('stl','stl'),('blk','blk'),('tov','tov'),('fgm','fgm'),('fga','fga'),('fg3_m','fg3m'),('fg3_a','fg3a'),('ftm','ftm'),('fta','fta'),('oreb','oreb'),('dreb','dreb'),('plus_minus','plus_minus')]:
    ok = _s.size().reindex(pm.index) == pm.gp; pm.loc[ok, a] = _s[c].sum().reindex(pm.index)[ok]
def avg_leads(pb, tl):   # each team's average lead across its games, from play-by-play
    pb = pb[['game_id','period','seconds_remaining','score_home','score_away','order_index']].copy(); pb['h'] = pd.to_numeric(pb.score_home, errors='coerce'); pb['a'] = pd.to_numeric(pb.score_away, errors='coerce'); pb = pb.sort_values(['game_id','order_index']); pb[['h','a']] = pb.groupby('game_id')[['h','a']].ffill().fillna(0)
    pb['el'] = np.where(pb.period <= 4, (pb.period-1)*720 + 720 - pb.seconds_remaining, 2880 + (pb.period-5)*300 + 300 - pb.seconds_remaining); pb['dt'] = (pb.groupby('game_id').el.shift(-1) - pb.el).clip(lower=0).fillna(0)
    gl = pb.assign(x=(pb.h-pb.a)*pb.dt).groupby('game_id').agg(x=('x','sum'), d=('dt','sum')); gl = gl.x / gl.d
    a = pd.concat([tl[tl.matchup.str.contains('vs')][['game_id','team_id']].assign(s=1), tl[tl.matchup.str.contains('@')][['game_id','team_id']].assign(s=-1)]); a['l'] = a.game_id.map(gl) * a.s
    return a.dropna().groupby('team_id').l.mean()
_ro = s27('rosters').drop_duplicates('player_id').set_index('player_id').position.map({'G':1.5,'G-F':2.5,'F-G':3,'F':3.5,'F-C':4.25,'C-F':4.5,'C':5})
BP, _ = bpm_season(lg27.drop_duplicates(['player_id','game_id']), tg.drop_duplicates(['team_id','game_id']), _ro, avg_leads(s27('nba_play_by_play'), tg))
hs = s27('leaguehustlestatsplayer_regular-season_totals').drop_duplicates('player_id').set_index('player_id')
im = s27('nba_player_impact').drop_duplicates('player_id').set_index('player_id')
gv = s27('gravity').set_index('player_id'); sq = s27('shot_quality').set_index('player_id'); lv = s27('leverage').set_index('player_id')
dk = s27('dunk_scores').groupby('player_id').dunk_score.agg(['max', 'mean', 'count'])
mu = s27('matchupsrollup_regular-season_totals'); mu = mu[mu.position == 'TOTAL'] if 'position' in mu.columns and (mu.position == 'TOTAL').any() else mu  # the file also carries a G, F and C row per defender: adding them to TOTAL counted every shot twice
mu = mu.groupby('def_player_id')[['partial_poss', 'player_pts', 'matchup_fgm', 'matchup_fga', 'matchup_fg3_m', 'matchup_fg3_a']].sum()
xw = rd(f'e/nba_player_crosswalk_{CUR}.parquet').dropna(subset=['nba_player_id']).drop_duplicates('nba_player_id').set_index('nba_player_id')
ro = s27('rosters').drop_duplicates('player_id').set_index('player_id')
adv = lambda c: pm['adv_' + c]
z = lambda k, w: Z[(w, k)].reindex(pm.index) if (w, k) in Z else None
T, R, P, CU = 't', 'r', 'p', 'c'     # total (scales per game/36/100), plain rate, percentage 0-1, cumulative
S = []
TRK = {'passing': 'trk', 'possessions': 'trk', 'drives': 'trk', 'painttouch': 'trk', 'posttouch': 'trk', 'ptdef': 'trk', 'speeddistance': 'trk', 'rebounding': 'rb'}
def add(key, lab, name, grp, kind, ser, d=1, good=1, q=None, desc='', dk=None):
    if dk is None and kind == T and getattr(ser, 'name', None): dk = next((v for k, v in TRK.items() if str(ser.name).startswith(k + '_')), None)
    S.append((dict(k=key, l=lab, n=name, g=grp, t=kind, d=d, good=good, q=q, desc=desc, **({'dk': dk} if dk else {})), ser))
G = 'Box score'
add('pts','PTS','Points',G,T,pm.pts); add('reb','REB','Rebounds',G,T,pm.reb); add('ast','AST','Assists',G,T,pm.ast)
add('stl','STL','Steals',G,T,pm.stl); add('blk','BLK','Blocks',G,T,pm.blk); add('tov','TOV','Turnovers',G,T,pm.tov,good=-1)
add('fg3m','3PM','Threes made',G,T,pm.fg3_m); add('fg3a','3PA','Threes attempted',G,T,pm.fg3_a)
add('fgm','FGM','Field goals made',G,T,pm.fgm); add('fga','FGA','Field goals attempted',G,T,pm.fga)
add('ftm','FTM','Free throws made',G,T,pm.ftm); add('fta','FTA','Free throws attempted',G,T,pm.fta)
add('oreb','OREB','Offensive rebounds',G,T,pm.oreb); add('dreb','DREB','Defensive rebounds',G,T,pm.dreb)
add('pra','PRA','Points + rebounds + assists',G,T,pm.pts+pm.reb+pm.ast); add('stocks','STK','Steals + blocks',G,T,pm.stl+pm.blk)
add('pf','PF','Personal fouls',G,T,pm.pf,good=-1); add('pfd','PFD','Fouls drawn',G,T,pm.pfd)
add('pm','+/-','Plus-minus',G,T,pm.plus_minus); add('fp','FPTS','Fantasy points',G,T,pm.nba_fantasy_pts,desc='NBA.com scoring: points 1, rebound 1.2, assist 1.5, steal and block 3, turnover -1.')
add('dd2','DD','Double-doubles',G,CU,pm.dd2,0); add('td3','TD','Triple-doubles',G,CU,pm.td3,0)
G = 'Shooting'
add('ts','TS%','True shooting',G,P,adv('ts_pct'),q=['fga',90],desc='Points per scoring attempt, counting threes and free throws at their real value. League average is usually near 58%.')
add('efg','eFG%','Effective field goal %',G,P,adv('efg_pct'),q=['fga',90],desc='Field goal percentage with a three counted as 1.5 makes.')
add('fgp','FG%','Field goal %',G,P,pm.fg_pct,q=['fga',90]); fg2m=pm.fgm-pm.fg3_m; fg2a=pm.fga-pm.fg3_a
add('fg2p','2P%','Two-point %',G,P,fg2m/fg2a.replace(0,np.nan),q=['fga',90]); add('fg3p','3P%','Three-point %',G,P,pm.fg3_pct,q=['fg3a',45])
add('ftp','FT%','Free throw %',G,P,pm.ft_pct,q=['fta',30]); add('tpar','3PAr','Three-point rate',G,P,pm.fg3_a/pm.fga.replace(0,np.nan),good=0,q=['fga',60],desc='Share of shots taken from three.')
add('ftr','FTr','Free throw rate',G,R,pm.fta/pm.fga.replace(0,np.nan),2,q=['fga',60],desc='Free throw attempts per field goal attempt.')
for k, lab, nm, mn in [('rim','Rim','At the rim (within 4 ft)',30),('paint','Paint','Paint, outside 4 ft',25),('mid','Mid','Mid-range',25),('c3','C3','Corner threes',15),('ab3','AB3','Above-the-break threes',35)]:
    m, a = z(k,'sum'), z(k,'count'); tot = Z['count'].sum(axis=1).reindex(pm.index)
    add(k+'a', lab+' FGA', nm+' attempts', G, T, a, good=0); add(k+'p', lab+' FG%', nm+' FG%', G, P, m/a.replace(0,np.nan), q=[k+'a',mn]); add(k+'f', lab+' freq', nm+' share of shots', G, P, a/tot, good=0, q=['fga',60])
add('csp','C&S PTS','Catch-and-shoot points',G,T,pm.catchshoot_catch_shoot_pts); add('cs3p','C&S 3P%','Catch-and-shoot 3P%',G,P,pm.catchshoot_catch_shoot_fg3_pct,q=['cs3a',30]); add('cs3a','C&S 3PA','Catch-and-shoot threes attempted',G,T,pm.catchshoot_catch_shoot_fg3_a)
add('pup','PU PTS','Pull-up points',G,T,pm.pullupshot_pull_up_pts); add('puefg','PU eFG%','Pull-up eFG%',G,P,pm.pullupshot_pull_up_efg_pct,q=['pua',30]); add('pua','PU FGA','Pull-up attempts',G,T,pm.pullupshot_pull_up_fga)
add('sq','SQ','Average shot quality',G,P,sq.avg_shot_quality.reindex(pm.index),good=0,desc='NBA tracking estimate of how likely an average player is to make the shots this player takes. Published for higher-volume shooters only.')
add('sqx','FG% +/-','FG% above expected',G,P,sq.fg_pct_above_expected.reindex(pm.index),desc='Actual FG% minus the FG% expected from shot quality. Shows shot making. Higher-volume shooters only.')
G = 'Playmaking'
add('usg','USG%','Usage rate',G,P,adv('usg_pct'),good=0,desc='Share of team possessions the player finishes while on the floor.')
add('astp','AST%','Assist rate',G,P,adv('ast_pct'),desc='Share of teammate field goals the player assisted while on the floor.')
add('atr','AST/TO','Assist to turnover ratio',G,R,adv('ast_to'),2,q=['tov',10]); add('tovp','TOV%','Turnovers per 100 possessions used',G,R,adv('tm_tov_pct'),good=-1)
add('potast','POT AST','Potential assists',G,T,pm.passing_potential_ast,desc='Passes to a teammate who shoots within one dribble, made or missed.'); add('astpts','AST PTS','Points created by assists',G,T,pm.passing_ast_pts_created)
add('ast2','2ND AST','Secondary assists',G,T,pm.passing_secondary_ast); add('passes','PASS','Passes made',G,T,pm.passing_passes_made,good=0)
add('touch','TCH','Touches',G,T,pm.possessions_touches,good=0); add('top','TOP','Time of possession (minutes)',G,T,pm.possessions_time_of_poss,good=0)
add('sectch','SEC/TCH','Seconds per touch',G,R,pm.possessions_avg_sec_per_touch,2,0); add('drbtch','DRB/TCH','Dribbles per touch',G,R,pm.possessions_avg_drib_per_touch,2,0)
add('drv','DRV','Drives',G,T,pm.drives_drives); add('drvp','DRV PTS','Points on drives',G,T,pm.drives_drive_pts); add('drvfg','DRV FG%','FG% on drives',G,P,pm.drives_drive_fg_pct,q=['drv',50])
add('drvfga','DRV FGA','Shots on drives',G,T,pm.drives_drive_fga); add('drvfta','DRV FTA','Free throw attempts on drives',G,T,pm.drives_drive_fta); add('drvast','DRV AST','Assists on drives',G,T,pm.drives_drive_ast)
add('drvtov','DRV TOV','Turnovers on drives',G,T,pm.drives_drive_tov,good=-1); add('drvpass','DRV PASS','Passes out of drives',G,T,pm.drives_drive_passes)
add('drvft','DRV FT%','FT% on drives',G,P,pm.drives_drive_ft_pct,q=['drvfta',20]); add('drvppd','PTS/DRV','Points per drive',G,R,pm.drives_drive_pts/pm.drives_drives.replace(0,np.nan),2,q=['drv',50],desc='Points scored on drives divided by drives. Needs 50 drives.')
add('drvastp','DRV AST%','Assist rate on drives',G,P,pm.drives_drive_ast_pct,q=['drv',50],desc='Share of drives that end in an assist. Needs 50 drives.'); add('drvtovp','DRV TOV%','Turnover rate on drives',G,P,pm.drives_drive_tov_pct,good=-1,q=['drv',50],desc='Share of drives that end in a turnover. Needs 50 drives.')
add('ptch','PNT TCH','Paint touches',G,T,pm.painttouch_paint_touches,good=0); add('postch','POST','Post touches',G,T,pm.posttouch_post_touches,good=0)
G = 'Scoring profile'
add('ptsp','PITP','Points in the paint',G,T,pm.misc_pts_paint); add('ptsfb','FB PTS','Fast break points',G,T,pm.misc_pts_fb); add('pts2c','2ND PTS','Second chance points',G,T,pm.misc_pts_2_nd_chance); add('ptsto','PTS/TO','Points off turnovers',G,T,pm.misc_pts_off_tov)
add('uast','UAST%','Unassisted share of makes',G,P,pm.scor_pct_uast_fgm,good=0,q=['fgm',30]); 
c = clutch.reindex(pm.index); add('cltp','CLT PTS','Clutch points (total)',G,CU,c.pts.fillna(0),0,desc='Points in the last five minutes of the fourth quarter or overtime with the score within five.'); add('cltfg','CLT FG%','Clutch FG%',G,P,c.fgm/c.fga.replace(0,np.nan),q=['clta',10]); add('clta','CLT FGA','Clutch attempts (total)',G,CU,c.fga.fillna(0),0,0)
try:      # the full clutch line for this season (regular season and playoffs), plus clutch 3P% and FT%
    from build_clutch import lines as _cl, COLS as _CC, team_lines as _tl, TCOLS as _TC
    _a = _cl(s27('nba_play_by_play')); _t = _tl(s27('nba_play_by_play'))
    dump('clutch-cur.json', dict(cols=['season', 'type'] + _CC, tcols=['season', 'type', 'team'] + _TC, season=CUR, teams=[[CUR, r_.ty, r_.tm] + [int(getattr(r_, k_)) for k_ in _TC] for r_ in _t.itertuples()], players={int(p_): [[CUR, r_.ty] + [int(getattr(r_, k_)) for k_ in _CC] for r_ in g_.itertuples()] for p_, g_ in _a.groupby('pid')}))
    _r = _a[_a.ty == 'R'].set_index('pid').reindex(pm.index)
    add('clt3','CLT 3P%','Clutch 3P%',G,P,_r.fg3m/_r.fg3a.replace(0,np.nan),q=['clt3a',8],desc='Three-point percentage in the last five minutes of the fourth quarter or overtime with the score within five. Needs 8 attempts.')
    add('clt3a','CLT 3PA','Clutch three-point attempts (total)',G,CU,_r.fg3a.fillna(0),0,0)
    add('cltft','CLT FT%','Clutch FT%',G,P,_r.ftm/_r.fta.replace(0,np.nan),q=['cltfta',8],desc='Free throw percentage in the last five minutes of the fourth quarter or overtime with the score within five. Needs 8 attempts.')
    add('cltfta','CLT FTA','Clutch free throw attempts (total)',G,CU,_r.fta.fillna(0),0,0)
except Exception as e_: print('clutch lines', e_)
try:      # this season's game-winning shots (see build_gw.py for the definition)
    from build_gw import winners as _gw, GC as _GC
    dump('gw-cur.json', dict(cols=_GC, season=CUR, rows=_gw(s27('nba_play_by_play'), CUR)))
except Exception as e_: print('game winners', e_)
qr = q[q.index.get_level_values('game_id').astype(str).str.startswith('002')]      # season totals count regular-season games only (the Cup final does not count)
q1t = qr[1].groupby(level=0).sum().reindex(pm.index); h1t=(qr[1]+qr[2]).groupby(level=0).sum().reindex(pm.index)
add('q1','1Q PTS','First-quarter points',G,T,q1t); add('h1','1H PTS','First-half points',G,T,h1t)
_qs = lambda c: c.groupby(level=0).sum().reindex(pm.index)
add('q2','2Q PTS','Second-quarter points',G,T,_qs(qr[2])); add('q3','3Q PTS','Third-quarter points',G,T,_qs(qr[3])); add('q4','4Q PTS','Fourth-quarter points',G,T,_qs(qr[4])); add('h2','2H PTS','Second-half points',G,T,_qs(qr[3] + qr[4]),desc='Third and fourth quarters, not counting overtime.')
add('and1','AND-1','And-ones (total)',G,CU,AND1.reindex(pm.index).fillna(0),0,desc='Made baskets on which the shooter was fouled, counted from the play-by-play.')
add('blkd','BLKD','Shots blocked (total)',G,CU,BLKD.reindex(pm.index).fillna(0),0,good=-1,desc='His own shot attempts that were blocked, counted from the play-by-play.')
add('dunks','DUNKS','Dunks (total)',G,CU,dk['count'].reindex(pm.index).fillna(0),0); add('dunkb','BEST DUNK','Best dunk score',G,R,dk['max'].reindex(pm.index),1,desc='NBA tracking score for a dunk, from jump, power, style and contest.')
G = 'Rebounding'
add('orebp','OREB%','Offensive rebound rate',G,P,adv('oreb_pct'),desc='Share of available offensive rebounds grabbed while on the floor.'); add('drebp','DREB%','Defensive rebound rate',G,P,adv('dreb_pct')); add('rebp','REB%','Total rebound rate',G,P,adv('reb_pct'))
add('rebch','REB CH','Rebound chances',G,T,pm.rebounding_reb_chances,desc='Times the player was within 3.5 feet of a rebound.'); add('rebchp','REB CH%','Rebound chances converted',G,P,pm.rebounding_reb_chance_pct,q=['rebch',60]); add('crebp','CREB%','Contested share of rebounds',G,P,pm.rebounding_reb_contest_pct,good=0,q=['reb',40]); add('box','BOX','Box outs',G,T,hs.box_outs.reindex(pm.index), dk='hus')
G = 'Defense'
H = lambda c: hs[c].reindex(pm.index)
add('defl','DEFL','Deflections',G,T,H('deflections'), dk='hus'); add('cont','CONT','Contested shots',G,T,H('contested_shots'), dk='hus'); add('chrg','CHRG','Charges drawn (total)',G,CU,H('charges_drawn'),0); add('loose','LOOSE','Loose balls recovered',G,T,H('loose_balls_recovered'), dk='hus')
add('rimfg','RIM DFG%','Opponent FG% at the rim',G,P,pm.ptdef_def_rim_fg_pct,good=-1,q=['rimfga',45],desc='What opponents shoot within six feet when this player defends the shot.'); add('rimfga','RIM DFGA','Rim shots defended',G,T,pm.ptdef_def_rim_fga)
M = mu.reindex(pm.index); add('mufg','MU FG%','Matchup FG% allowed',G,P,M.matchup_fgm/M.matchup_fga.replace(0,np.nan),good=-1,q=['mufga',60],desc='What opponents shoot while this player is their matchup.'); add('mufga','MU FGA','Shots faced as primary defender',G,T,M.matchup_fga,good=0); add('mu3','MU 3P%','Matchup 3PT% allowed',G,P,M.matchup_fg3_m/M.matchup_fg3_a.replace(0,np.nan),good=-1,q=['mu3a',100],desc='What opponents shoot from three while this player is their matchup (the defender the tracking data assigns to the shooter).'); add('mu3a','MU 3PA','Threes faced as primary defender',G,T,M.matchup_fg3_a,good=0); add('mupts','MU PTS','Matchup points allowed per 100',G,R,M.player_pts/M.partial_poss.replace(0,np.nan)*100,1,-1,q=['mufga',60],desc='Points the matched-up opponent scores per 100 matchup possessions.')
add('drtg','DRTG','Defensive rating',G,R,adv('def_rating'),good=-1,desc='Points the team allows per 100 possessions with the player on the floor.'); add('scr','SCR AST','Screen assists',G,T,H('screen_assists'), dk='hus')
G = 'Impact'
if ONOFF is not None:
    add('onoff','ON-OFF','On-off net rating swing',G,R,ONOFF['diff'].reindex(pm.index),desc='His team’s net rating with him on the floor minus its net rating with him on the bench, in games he played. Counted from play-by-play possessions; needs 300 possessions each way. It depends heavily on who replaces him, so read it next to adjusted plus-minus.')
    add('offnet','OFF NET','Team net rating with him off the floor',G,R,ONOFF['off'].reindex(pm.index),good=0,desc='His team’s points scored minus points allowed per 100 possessions while he sat, in games he played.')
    add('onnet','ON NET','Team net rating with him on the floor',G,R,ONOFF['on'].reindex(pm.index),desc='Counted from play-by-play possessions, so it can differ slightly from the official net rating.')
add('tech','TECH','Technical fouls (total)','Defense',CU,TECH.reindex(pm.index).fillna(0),0,good=-1,desc='Player technical fouls counted from the play-by-play, including double technicals. Defensive three seconds, delay of game and flopping are not counted.')
add('flag','FLAG','Flagrant fouls (total)','Defense',CU,FLAG.reindex(pm.index).fillna(0),0,good=-1,desc='Flagrant fouls counted from the play-by-play.')
I = lambda c: im[c].reindex(pm.index)
add('ortg','ORTG','Offensive rating',G,R,adv('off_rating'),desc='Points the team scores per 100 possessions with the player on the floor.'); add('nrtg','NET','Net rating',G,R,adv('net_rating'),desc='Offensive minus defensive rating with the player on the floor.')
add('bpm','BPM','Box plus-minus',G,R,BP.bpm.reindex(pm.index),desc='Points per 100 possessions above an average player, estimated from the box score and team results. Computed here with Daniel Myers’ published BPM 2.0 formula; it lands within about 0.2 of Basketball-Reference’s figure for most players, a little more for a few.'); add('obpm','OBPM','Offensive BPM',G,R,BP.obpm.reindex(pm.index),desc='Offensive half of box plus-minus, same BPM 2.0 formula.'); add('dbpm','DBPM','Defensive BPM',G,R,BP.dbpm.reindex(pm.index),desc='BPM minus offensive BPM.'); add('vorp','VORP','Value over replacement player',G,CU,BP.vorp.reindex(pm.index),1,desc='BPM above a replacement-level player (-2.0), scaled by share of team minutes and games played. About 2.7 VORP is one win.')
add('rapm','RAPM','Adjusted plus-minus (EPM-style)',G,R,I('adj_rapm'),2,desc='Lineup-adjusted plus-minus: points per 100 possessions a player adds to his team’s margin, after accounting for teammates and opponents, steadied with a box score prior. It is the same kind of metric as EPM (estimated plus-minus). EPM itself is Dunks & Threes’ own model and is not open data, so this is the data source’s open equivalent and the numbers will differ from theirs.'); add('orapm','O-RAPM','Offensive RAPM',G,R,I('o_adj_rapm'),2,desc='Offensive half of adjusted plus-minus: points per 100 possessions added on offense. The open equivalent of offensive EPM.'); add('drapm','D-RAPM','Defensive RAPM',G,R,I('d_adj_rapm'),2,desc='Defensive half of adjusted plus-minus: points per 100 possessions saved on defense, so higher is better. The open equivalent of defensive EPM.')
add('war','WAR','Wins above replacement (estimate)',G,CU,I('war'),1,desc='The data source’s own model, not a published standard. Built from lineup results alone, so it swings a lot early in a season and can undersell a good player on a bad team.'); add('pie','PIE','Player impact estimate',G,P,adv('pie'),desc='NBA.com share of all game events a player accounts for.')
add('grav','GRAV','Gravity score',G,R,gv.gravity_score.reindex(pm.index),1,desc='NBA tracking measure of how much defensive attention a player pulls. Published for regulars only.'); add('lev','LEV','Leverage',G,R,lv.full.reindex(pm.index),2,desc='NBA tracking value of a player’s actions weighted by how much they moved win probability.')
add('mi','MI','Miles run',G,T,pm.speeddistance_dist_miles if 'speeddistance_dist_miles' in pm else s27('player_tracking_speeddistance').set_index('player_id').dist_miles.reindex(pm.index),2,0, dk='trk'); add('spd','MPH','Average speed',G,R,s27('player_tracking_speeddistance').set_index('player_id').avg_speed.reindex(pm.index),2,0)

pos = {}
for p in pm.index:
    a = ro.position.get(p); b = xw.espn_position.get(p) if p in xw.index else None
    pos[p] = (b if b in ('G', 'F', 'C') else None) or (a[0] if isinstance(a, str) and a else 'F')
players = []
for p in pm.index:
    r = pm.loc[p]; inr = p in ro.index
    tid = int(ro.team_id[p]) if inr else int(r.team_id)
    bio = [int(p), r.player_name, id2ab[tid], pos[p], (ro.position[p] if inr else pos[p]), cl(r.age), r.bio_player_height, cl(float(r.bio_player_weight)) if r.bio_player_weight else None,
           r.bio_college if r.bio_college not in (None, 'None') else None, r.bio_country, str(r.bio_draft_year), str(r.bio_draft_round), str(r.bio_draft_number), (str(ro.num[p]) if inr and pd.notna(ro.num[p]) else None), (str(ro.exp[p]) if inr else None),
           int(r.gp), int(r.w), cl(r['min'], 1), int(r.adv_poss), int(r.adv_team_count) if 'adv_team_count' in r else 1]
    dn = {}
    for k, (g_, m_) in {'trk': (r.get('passing_gp'), r.get('passing_min')), 'rb': (r.get('rebounding_gp'), r.get('rebounding_min')), 'hus': (hs.g.get(p), hs['min'].get(p))}.items():
        if g_ is not None and pd.notna(g_) and g_ > 0 and (g_ != r.gp): dn[k] = [int(g_), cl(m_, 1)]
    bio.append(dn)
    players.append(bio + [cl(sr.get(p)) if sr is not None else None for _, sr in S])
BIO = ['id','name','team','pos','pos2','age','ht','wt','college','country','dy','dr','dp','num','exp','gp','w','min','poss','tc','dn']

# ---------------- injuries: the latest report of each team
# ---------------- injury news: every change of status on the league injury report over the last two weeks
def inj_news(raw, id2ab, fl, days=14, cap=260):
    try:
        import pandas as pd
        x = raw[raw.report_player_name.notna() & raw.person_id.notna() & raw.team_id.notna()].copy()
        x = x[x.reason.astype(str).str.contains('Injury/Illness|Rest', case=False, na=False)]
        x = x.sort_values('report_datetime').drop_duplicates(['person_id', 'game_date'], keep='last').sort_values(['person_id', 'game_date'])
        last = pd.Timestamp(x.game_date.max()); out = []
        tdates = {t: sorted(pd.Timestamp(d) for d in g.game_date.unique()) for t, g in raw[raw.team_id.notna()].groupby('team_id')}
        for pid, g in x.groupby('person_id'):
            prev = None; prev_d = None
            for r in g.itertuples():
                st = r.current_status; d = pd.Timestamp(r.game_date)
                gap = prev_d is not None and ((d - prev_d).days > 12 or any(prev_d < t < d for t in tdates.get(r.team_id, [])))      # his team played in between and he was not listed: a fresh listing
                if st != prev or gap:
                    if d >= last - pd.Timedelta(days=days) and not ((prev is None or gap) and st in ('Available', 'Probable')):
                        out.append([str(r.game_date)[:10], int(pid), fl(r.report_player_name), id2ab.get(r.team_id), None if gap else prev, st, str(r.reason).replace('Injury/Illness - ', '').replace('Injury/Illness-', '').strip()])
                prev = st; prev_d = d
        out.sort(key=lambda e: e[0], reverse=True)
        return [e for e in out if e[3]][:cap]
    except Exception as e:
        print('injury news skipped:', e); return []

try: ijraw = s27('injury_report')
except Exception as _e: ijraw = None
ij = ijraw.copy(); ij = ij[ij.report_player_name.notna()]
ij = ij[ij.report_datetime == ij.groupby('team').report_datetime.transform('max')]
ij = ij.sort_values('game_date').drop_duplicates(['team', 'report_player_name'], keep='last')
def fl(n):
    a = [x.strip() for x in str(n).split(',')]; return ' '.join(a[::-1]) if len(a) == 2 else n
last = pd.Timestamp(games27[-1][1])
injnews = inj_news(ijraw, id2ab, fl) if ijraw is not None else []
inj = [[int(r.person_id) if pd.notna(r.person_id) else None, fl(r.report_player_name), id2ab.get(r.team_id), r.current_status, str(r.reason).replace('Injury/Illness - ', ''), str(r.game_date)[:10], str(r.report_datetime)[:16]]
       for r in ij.itertuples() if pd.Timestamp(r.game_date) >= last - pd.Timedelta(days=4) and pd.notna(r.team_id)]

# ---------------- star of the latest game day, with every shot
ld = games27[-1][1]; day = lg27[lg27.game_date.astype(str).str[:10] == ld].copy()
day['gs'] = day.pts + .4*day.fgm - .7*day.fga - .4*(day.fta-day.ftm) + .7*day.oreb + .3*day.dreb + day.stl + .7*day.ast + .7*day.blk - .4*day.pf - day.tov
b = day.sort_values('gs').iloc[-1]; bs = sh27[(sh27.person_id == b.player_id) & (sh27.game_id == b.game_id)]
star = dict(id=int(b.player_id), name=b.player_name, game=b.game_id, date=ld, matchup=b.matchup, wl=b.wl, pts=int(b.pts), reb=int(b.reb), ast=int(b.ast), shots=[[int(x), int(y), int(m), int(v)] for x, y, m, v in zip(bs.x_legacy, bs.y_legacy, bs.m, bs.shot_value)])
# ---------------- projections for the next slates
def make_proj():
    L_ = lg27.drop_duplicates(['player_id','game_id']).copy(); L_['gd'] = L_.game_date.astype(str).str[:10]; T_ = tg.drop_duplicates(['team_id','game_id']).copy(); T_['gd'] = T_.game_date.astype(str).str[:10]
    S_ = sh27[['game_id','person_id','team_id','z','m']].assign(m=sh27.m.astype(int)); ab2id = {v: k for k, v in id2ab.items()}
    stat = {int(i[0]): i[3] for i in inj if i[0]}; outs = {i for i, v in stat.items() if v in ('Out', 'Doubtful')}
    lastp = L_.groupby('player_id').gd.max(); tdates = T_.groupby('team_id').gd.apply(lambda s: sorted(s)); lt = L_.sort_values('gd').groupby('player_id').team_id.last()
    for p, d in lastp.items():   # has missed his team's last four games and is not on the report: treat as unavailable
        if sum(1 for x in tdates.get(lt[p], []) if x > d) >= 4: outs.add(int(p))
    up = sorted({g[1] for g in sched if g[4] is None and g[1] > ld})[:4]; res = {}; K = ['matchup','pace','shots','out','mins']
    for d in up:
        games = [(ab2id[g[2]], ab2id[g[3]]) for g in sched if g[1] == d and g[4] is None and g[2] in ab2id and g[3] in ab2id]
        P = project(L_, T_, S_, pos, d, games, outs); rows = []
        if not len(P): continue
        prasd = L_.assign(pra=L_.pts + L_.reb + L_.ast).groupby('player_id').pra.std(ddof=0)
        for r in P.to_dict('records'):
            o = []
            for s_ in PST:
                c = PCOEF[s_]; f = r[s_ + '_f']; b = r[s_ + '_base']; dl = [b * c[k] * f.get(k, 0) for k in K]; o += [cl(b * c['base'] + sum(dl), 2), cl(r[s_ + '_sd'], 2)] + [cl(x, 2) for x in dl]
            rows.append([int(r['player_id']), id2ab[r['team_id']], id2ab[r['opp_id']], int(r['home']), cl(r['min'] * (1 + .2 * r['mout']), 1), [int(q) for q in r['outs']], 1 if r['b2b'] else 0, cl(prasd.get(r['player_id']), 2), o])
        res[d] = rows
    return dict(stats=PST, factors=K, test=PTEST, slates=res)
try: PROJ = make_proj()
except Exception as e: print('projections failed:', e); PROJ = None
import datetime
# trades the box-score source has not caught up with: refresh/moves.json holds [player id, old team, new team, note]. A line does nothing once the source shows the new team.
try:
    _mp = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'moves.json')
    if os.path.exists(_mp): _mv = json.load(open(_mp))
    else:      # a copy of this script run away from the repo (the Claude copy's refresh) reads the site's own list
        import urllib.request
        _mv = json.loads(urllib.request.urlopen('https://raw.githubusercontent.com/vinny336/StatMerchant/main/refresh/moves.json', timeout=30).read())
    for _m in _mv:
        for _r in players:
            if _r[0] == _m[0] and _r[2] == _m[1]: _r[2] = _m[2]; print('move applied:', _r[1], _m[1], '->', _m[2])
        for _r in inj:
            if _r[0] == _m[0] and _r[2] == _m[1]: _r[2] = _m[2]
except FileNotFoundError: pass
except Exception as e_: print('moves.json skipped:', e_)
dump('core.json', dict(season=CUR, through=ld, proj=PROJ, built=datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%MZ'), bio=BIO, stats=[d for d, _ in S], star=star, injuries=inj, injnews=injnews, teams=teams, schedule=sched, players=players))

# ---------------- extras: play types, matchups, lineups
import glob
pts = {}
for f in sorted(glob.glob(f'{RAW}/s/regular-season_*_totals_{CUR}.parquet')):
    d = pd.read_parquet(f)
    if 'player_id' not in d: continue
    for r in d.itertuples(): pts.setdefault(int(r.player_id), []).append([r.play_type, 'D' if r.type_grouping.lower().startswith('def') else 'O', cl(r.poss), cl(r.poss_pct, 3), cl(r.ppp, 3), cl(r.percentile, 3), cl(r.efg_pct, 3), cl(r.tov_poss_pct, 3)])
m = s27('leagueseasonmatchups_regular-season_totals'); m = m[m.partial_poss >= 6].sort_values('partial_poss', ascending=False)
mc = ['gp','partial_poss','player_pts','matchup_fgm','matchup_fga','matchup_fg3_m','matchup_fg3_a','matchup_ast','matchup_tov']
def mt(a, b): return {int(p): [[int(r[b])] + [cl(r[c], 1) for c in mc] for r in d.head(15).to_dict('records')] for p, d in m.groupby(a)}
la = s27('lineups_advanced'); la['tm'] = la.sum_time_played / 600 if la.sum_time_played.max() > 1e5 else la['min']
lu = []
for (t, k), d in la.groupby(['team_id', 'group_quantity']):
    if k in (2, 3, 5):
        for r in d.sort_values('sum_time_played', ascending=False).head(12).itertuples():
            lu.append([id2ab[t], int(k), [int(x) for x in r.group_id.strip('-').split('-')], int(r.gp), int(r.w), cl(r.sum_time_played, 0), cl(r.poss), cl(r.off_rating), cl(r.def_rating), cl(r.net_rating), cl(r.efg_pct, 3)])
# best games of current players, all seasons on file, regular season and playoffs
hc = []
for y in range(1997, CUR + 1):
    f = f'h/logs_{y}.parquet' if y < CUR else f's/player_game_logs_{CUR}.parquet'
    if os.path.exists(f'{RAW}/{f}'): d = rd(f); hc.append(d[d.player_id.isin(pm.index)][['player_id','game_date','matchup','pts','reb','ast','stl','blk','fg3m','season_type']].assign(y=y))
hc = pd.concat(hc); hc['game_date'] = hc.game_date.astype(str).str[:10]; highs = {}
for p, d in hc.groupby('player_id'):
    highs[int(p)] = {k: [[int(r[k]), r['game_date'], r['matchup'][4:].replace('vs. ', 'vs ').replace('@ ', 'at ').strip(), int(r['y'])] for r in d.sort_values([k, 'game_date'], ascending=[False, True]).head(3).to_dict('records') if r[k] > 0] for k in ['pts','reb','ast','fg3m','stl','blk']}
dump('extras.json', dict(highs=highs, playtypes=pts, guardedby=mt('off_player_id', 'def_player_id'), guards=mt('def_player_id', 'off_player_id'), lineups=lu))

# ---------------- thirty seasons of player averages
hn, hr = {}, []
HC = ['gp','w','min','pts','oreb','dreb','ast','stl','blk','tov','pf','fgm','fga','fg3m','fg3a','ftm','fta','pm','ts','usg','astp','rebp','ortg','drtg','pie','bpm','war','age']
for y in range(1997, CUR):
    if not os.path.exists(f'{RAW}/h/base_{y}.parquet'): continue
    b = rd(f'h/base_{y}.parquet').rename(columns={'fg3_m': 'fg3m', 'fg3_a': 'fg3a'}); a = rd(f'h/advanced_{y}.parquet').drop_duplicates(['player_id', 'season_type']).set_index(['player_id', 'season_type'])
    b = b.drop_duplicates(['player_id', 'season_type'])
    try: i = rd(f'h/impact_{y}.parquet').drop_duplicates(['player_id', 'season_type']).set_index(['player_id', 'season_type'])[['bpm', 'war']]
    except Exception: i = pd.DataFrame(columns=['bpm', 'war'])
    mine = {}
    if os.path.exists(f'{RAW}/h/logs_{y}.parquet') and os.path.exists(f'{RAW}/h/tlogs_{y}.parquet'):
        _l = rd(f'h/logs_{y}.parquet').drop_duplicates(['player_id','game_id']); _t = rd(f'h/tlogs_{y}.parquet').drop_duplicates(['team_id','game_id'])
        for st_, lab in (('regular-season', 'Regular Season'), ('playoffs', 'Playoffs')):
            try:
                o_, _ = bpm_season(_l[_l.season_type == st_], _t[_t.season_type == st_], sos_adj=st_ != 'playoffs')
                for pid_, v_ in o_.bpm.items(): mine[(pid_, lab)] = v_
            except Exception as e_: print('bpm', y, st_, e_)
    for r in b.to_dict('records'):
        k = (r['player_id'], r['season_type']); v = a.loc[k] if k in a.index else {}; w = i.loc[k] if k in i.index else {}
        if k in mine: w = {'bpm': mine[k], 'war': w.get('war') if hasattr(w, 'get') else None}
        hn[int(r['player_id'])] = r['player_name']
        hr.append([int(r['player_id']), y, 'P' if r['season_type'] == 'Playoffs' else 'R', r['team_abbreviation'], cl(r['gp']), cl(r['w']), cl(r['min'], 0)] + [cl(r[c]) for c in ['pts','oreb','dreb','ast','stl','blk','tov','pf','fgm','fga','fg3m','fg3a','ftm','fta','plus_minus']]
                  + [cl(v.get(c), 3) for c in ['ts_pct','usg_pct','ast_pct','reb_pct','off_rating','def_rating','pie']] + [cl(w.get('bpm'), 1), cl(w.get('war'), 1), cl(r['age'], 0)])
# ---------------- 1949-50 to 1995-96: regular-season totals (public Basketball-Reference export)
import unicodedata, re
fold = lambda n: re.sub(r'[^a-z ]', '', unicodedata.normalize('NFD', str(n)).encode('ascii', 'ignore').decode().lower()).strip()
OLD = f'{RAW}/old/nbaNew.csv'; TOT = f'{RAW}/old/totals.csv'; BREF = {}
if os.path.exists(TOT) or os.path.exists(OLD):
  if os.path.exists(TOT):      # preferred: full names and one id per player
    t_ = pd.read_csv(TOT); t_ = t_[t_.lg.isin(['NBA', 'BAA']) & (t_.season >= 1950) & (t_.season <= 1996) & (t_.g > 0)].copy()
    o = pd.DataFrame({'y': t_.season.astype(int), 'name': t_.player.astype(str).str.replace('*', '', regex=False).str.strip(), 'who': t_.player_id.astype(str), 'Age': pd.to_numeric(t_.age, errors='coerce'),
                      'Tm': t_.team.astype(str).where(~t_.team.astype(str).str.fullmatch(r'TOT|\dTM'), 'TOT'), 'G': t_.g, 'MP': t_.mp, 'PTS': t_.pts, 'ORB': t_.orb, 'DRB': t_.drb, 'TRB': t_.trb, 'AST': t_.ast, 'STL': t_.stl, 'BLK': t_.blk,
                      'TOV': t_.tov, 'PF': t_.pf, 'FG': t_.fg, 'FGA': t_.fga, '3P': t_.x3p, '3PA': t_.x3pa, 'FT': t_.ft, 'FTA': t_.fta})
    o['TS%'] = (o.PTS / (2 * (o.FGA + .44 * o.FTA))).where((o.FGA + o.FTA) > 0); o['by'] = o.y - o.Age
  else:
    o = pd.read_csv(OLD); o = o[o.SeasonStart.notna() & o.G.notna()].copy(); o['y'] = o.SeasonStart.astype(int); o = o[(o.y <= 1996) & (o.G > 0)]
    o['name'] = o.PlayerName.astype(str).str.replace('*', '', regex=False).str.strip(); o['by'] = o.y - o.Age
    key = {}
    for n, d in o.groupby('name'):
        last, c = None, 0
        for b in sorted(d.by.dropna().unique()):
            if last is not None and b - last > 1: c += 1
            key[(n, b)] = c; last = b
    o['who'] = [f'{n}|{key.get((n, b), 0)}' for n, b in zip(o.name, o.by)]
  if True:
    o['tot'] = (o.Tm == 'TOT').astype(int); o = o.sort_values(['who', 'y', 'tot', 'G'], ascending=[True, True, False, False]).drop_duplicates(['who', 'y'])
    first = {}; 
    for r in hr: first[r[0]] = min(first.get(r[0], 9999), r[1])
    modern = {}
    for i, n in hn.items():
        if first.get(i) == 1997: modern.setdefault(fold(n), []).append(i)
    FULL = {('Hot Rod', 1935): 'Hot Rod Hundley', ('Hot Rod', 1963): 'Hot Rod Williams', ('Jo Jo', 1947): 'Jo Jo White', ('Jo Jo', 1971): 'Jo Jo English', 'World B.': 'World B. Free', 'Micheal Ray': 'Micheal Ray Richardson', 'Billy Ray': 'Billy Ray Bates', 'Dick Van': 'Dick Van Arsdale', 'Tom Van': 'Tom Van Arsdale', 'Norm Van': 'Norm Van Lier', 'Jan Van': 'Jan van Breda Kolff', 'Butch Van': 'Butch van Breda Kolff', 'Whitey Von': 'Whitey Von Nieda', 'Logan Vander': 'Logan Vander Velden'}   # the export cuts names to two words
    ALIAS = {'penny hardaway': 'anfernee hardaway'}
    agef = {}
    for r in hr:
        if r[1] == first.get(r[0]) and r[-1] is not None: agef[r[0]] = r[-1]
    age97 = {i: a for i, a in agef.items() if first.get(i) == 1997}; m97 = [(i, fold(n)) for i, n in hn.items() if first.get(i) == 1997]
    later = {}
    for i, n in hn.items():
        if 1997 < first.get(i, 0) <= 2002: later.setdefault(fold(n), []).append(i)
    pc = lambda v: None if pd.isna(v) else cl(float(str(v).replace('%', '')) / (100 if '%' in str(v) or float(str(v).replace('%', '')) > 1.5 else 1), 3)
    taken = set(hn.values()); nid = 9000000; unl = []
    for who, d in o.groupby('who'):
        n = d.name.iloc[0]; m = modern.get(fold(n)) or modern.get(ALIAS.get(fold(n), '~'))
        if not (m and len(m) == 1) and d.y.max() >= 1995 and d.Age.notna().any():   # same person under a slightly different name: surname or prefix, first initial and age must agree
            fn = fold(n); a = d.Age.iloc[-1] + 1997 - d.y.max()
            c = [i for i, f2 in m97 if f2 and fn and f2[0] == fn[0] and (f2.split(' ')[-1] == fn.split(' ')[-1] or f2.startswith(fn + ' ')) and age97.get(i) is not None and abs(age97[i] - a) <= 1]
            m = c if len(c) == 1 else None
        if not (m and len(m) == 1) and d.y.max() >= 1991 and d.Age.notna().any():   # came back after missing 1996-97 or more
            c = [i for i in later.get(fold(n), []) if i in agef and abs(agef[i] - (d.Age.iloc[-1] + first[i] - d.y.max())) <= 1]
            if len(c) == 1: m = c; d = d.assign(y=d.y)  # link
            gap = len(c) == 1
        else: gap = False
        n = FULL.get((n, int(d.by.dropna().iloc[0]) if d.by.notna().any() else 0)) or FULL.get(n) or n
        if m and len(m) == 1 and (d.y.max() >= 1995 or gap): pid = m[0]
        else:
            nid += 1; pid = nid
            if d.y.max() == 1996 and d.G.iloc[-1] > 40: unl.append(n)
            by = d.by.dropna(); hn[pid] = n if n not in taken else f'{n} (born {int(by.iloc[0])})' if len(by) else f'{n} ({int(d.y.min())})'; taken.add(n)
        BREF[who] = pid
        for r in d.to_dict('records'):
            g = lambda c: cl(r[c])
            hr.append([pid, r['y'], 'R', r['Tm'], g('G'), None, g('MP'), g('PTS'), g('ORB'), g('DRB'), g('AST'), g('STL'), g('BLK'), g('TOV'), g('PF'), g('FG'), g('FGA'), g('3P'), g('3PA'), g('FT'), g('FTA'), None, pc(r['TS%']), None, None, None, None, None, None, None, None, cl(r['Age'], 0), g('TRB')])
    print('pre-1997 seasons added:', len(o), 'players', o.who.nunique(), 'ended 1996 without a modern match:', len(unl), unl[:25])
    # ---- playoffs before 1996-97, added up from Basketball-Reference box scores. A stat is only shown when every game has it.
    BG = f'{RAW}/old/bg'; OLDBIG = []; pk = 0; skip = set(); fills = 0; OSS = {}
    if os.path.exists(f'{RAW}/old/basketball_players.csv'):
        b_ = pd.read_csv(f'{RAW}/old/basketball_players.csv', low_memory=False); b_ = b_[b_.lgID.isin(['NBA', 'BAA']) & (b_.PostGP > 0)]
        FM = dict(mp='PostMinutes', trb='PostRebounds', ast='PostAssists', fga='PostfgAttempted', fta='PostftAttempted', pf='PostPF', orb='PostoRebounds', drb='PostdRebounds', stl='PostSteals', blk='PostBlocks', tov='PostTurnovers')
        OSS = b_.groupby([b_.year + 1, 'playerID'])[['PostGP', 'PostPoints'] + list(FM.values())].sum().to_dict('index')
    agey = {(w, int(y)): a for w, y, a in zip(o.who, o.y, o.Age)}
    for y in range(1950, 1997):
        if not (os.path.exists(f'{BG}/games_{y}.csv.gz') and os.path.exists(f'{BG}/player_games_{y}.csv.gz')): continue
        G = pd.read_csv(f'{BG}/games_{y}.csv.gz').set_index('game_ref'); P = pd.read_csv(f'{BG}/player_games_{y}.csv.gz')
        if y == 1954:      # that year's round-robin playoff round is filed as regular season in the source: anything past a team's 72nd game is a playoff game
            G = G.sort_values('date'); cnt = {}; fl = []
            for r_ in G.itertuples():
                if r_.playoffs: fl.append(True); continue
                cnt[r_.home] = cnt.get(r_.home, 0) + 1; cnt[r_.away] = cnt.get(r_.away, 0) + 1; fl.append(cnt[r_.home] > 72 or cnt[r_.away] > 72)
            G['playoffs'] = fl
        P = P[P.game_ref.isin(G.index)].copy(); P['po'] = P.game_ref.map(G.playoffs).astype(bool); P['pid'] = P.player_id.map(BREF)
        skip |= set(P[P.pid.isna()].player_id); P = P[P.pid.notna()].copy(); P['pid'] = P.pid.astype(int)
        tot = lambda c: (lambda x: None if x.isna().any() else float(x.sum()))
        for (pid, bid), d in P[P.po].groupby(['pid', 'player_id']):
            v = {c: tot(c)(d[c]) for c in ['mp','pts','orb','drb','trb','ast','stl','blk','tov','pf','fg','fga','x3p','x3pa','ft','fta']}
            if y < 1980: v['x3p'] = v['x3pa'] = None
            x_ = OSS.get((y, bid))       # fill what the box scores lack from the second source, but only when it agrees with them on games and points
            if x_ and x_['PostGP'] == len(d) and x_['PostPoints'] == v['pts']:
                for c_, k_ in FM.items():
                    if v[c_] is None and x_[k_] > 0 and not (c_ in ('orb', 'drb', 'stl', 'blk') and y < 1974) and not (c_ == 'tov' and y < 1978): v[c_] = float(x_[k_]); fills += 1
            ts = v['pts'] / (2 * (v['fga'] + .44 * v['fta'])) if v['fga'] is not None and v['fta'] is not None and v['fga'] + v['fta'] > 0 else None
            g2 = G.loc[d.game_ref]; w = int(((d.team.values == g2.home.values) == (g2.home_pts.values > g2.away_pts.values)).sum())
            hr.append([pid, y, 'P', d.team.mode().iloc[0], len(d), w, cl(v['mp'], 0)] + [cl(v[c]) for c in ['pts','orb','drb','ast','stl','blk','tov','pf','fg','fga','x3p','x3pa','ft','fta']] + [None, cl(ts, 3), None, None, None, None, None, None, None, None, cl(agey.get((bid, y)), 0), cl(v['trb'])]); pk += 1
        # ---- big single games of those seasons
        n0 = lambda c: P[c].fillna(-1)
        td = (pd.concat([P.pts, P.trb, P.ast, P.stl, P.blk], axis=1).fillna(0) >= 10).sum(axis=1) >= 3
        keep = td | (n0('pts') >= 30) | (n0('trb') >= 15) | (n0('ast') >= 12) | (n0('stl') >= 5) | (n0('blk') >= 5) | (n0('x3p') >= 6)
        for r in P[keep].to_dict('records'):
            g = G.loc[r['game_ref']]; home = 1 if r['team'] == g.home else 0; win = 1 if (g.home_pts > g.away_pts) == bool(home) else 0
            OLDBIG.append([r['pid'], y, int(str(g.date)[:10].replace('-', '')), 1 if g.playoffs else 0, r['team'], g.away if home else g.home, home, win, cl(r['mp'], 0)] + [cl(r[c]) for c in ['fg','fga','x3p','x3pa','ft','fta','orb','drb','ast','stl','blk','tov','pf','pm']] + [1, cl(r['trb']), cl(r['pts'])])
    print('stats filled from the second source:', fills)
    print('pre-1997 playoff seasons added:', pk, 'big games:', len(OLDBIG), 'box-score players not in the season file:', len(skip))
    hr.sort(key=lambda r: (r[1], r[0]))

# ---------------- big single games of every season on file, for all-time questions
TH = dict(pts=30, reb=15, ast=12, stl=5, blk=5, fg3m=6); big = []; bn = {}
for y in range(1997, CUR + 1):
    f = f'h/logs_{y}.parquet' if y < CUR else f's/player_game_logs_{CUR}.parquet'
    if not os.path.exists(f'{RAW}/{f}'): continue
    d = rd(f); d = d[d.season_type.isin(['regular-season', 'playoffs', 'nba-cup'])].drop_duplicates(['player_id', 'game_id'])
    td = (d[['pts', 'reb', 'ast', 'stl', 'blk']] >= 10).sum(axis=1) >= 3
    keep = td.copy()
    for k, v in TH.items(): keep |= d[k] >= v
    for r in d[keep].to_dict('records'):
        mu = r['matchup']; home = 0 if '@' in mu else 1; bn[int(r['player_id'])] = r['player_name']
        big.append([int(r['player_id']), y, int(str(r['game_date'])[:10].replace('-', '')), 1 if r['season_type'] == 'playoffs' else 0, r['team_abbreviation'], mu.split(' ')[-1], home, 1 if r['wl'] == 'W' else 0, cl(r['min'], 0)] + [cl(r[c]) for c in ['fgm','fga','fg3m','fg3a','ftm','fta','oreb','dreb','ast','stl','blk','tov','pf','plus_minus']])
big = (OLDBIG if 'OLDBIG' in dir() else []) + big
dump('big.json', dict(th=TH, names={i: n for i, n in bn.items() if i not in hn}, rows=big))
# ---------------- on this day: the biggest scoring games in history for each of the next few dates
OTD = {}
_now = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=5)
for _d in range(-1, 6):
    _k = (_now + datetime.timedelta(days=_d)).strftime('%m%d'); _c = []
    for r in big:
        if str(r[2])[4:] != _k or r[1] >= CUR and str(r[2])[:4] == _now.strftime('%Y'): continue
        old_ = len(r) > 23 and r[23]; pts = r[25] if old_ else 2 * r[9] + r[11] + r[13]; reb = r[24] if old_ else r[15] + r[16]
        _c.append([hn.get(r[0]) or bn.get(r[0]), r[0], r[2], r[4], r[5], r[6], pts, reb, r[17], r[3]])
    OTD[_k[:2] + '-' + _k[2:]] = sorted([c for c in _c if c[0]], key=lambda c: -c[6])[:6]
# lineup-adjusted plus-minus by season, 1996-97 on (the same model as the current-season RAPM columns)
RP = {}
for y in range(1997, CUR):
    try:
        _i = rd(f'h/impact_{y}.parquet').drop_duplicates(['player_id', 'season_type'])
        for r in _i.to_dict('records'): RP[(int(r['player_id']), y, 'P' if r['season_type'] == 'Playoffs' else 'R')] = [cl(r.get('adj_rapm'), 2), cl(r.get('o_adj_rapm'), 2), cl(r.get('d_adj_rapm'), 2)]
    except Exception as e_: print('rapm history', y, e_)
_n = 4 + len(HC) + 1  # rows from 1996-97 on are stored without the trailing total-rebounds column
hr = [r + [None] * (_n - len(r)) + RP.get((r[0], r[1], r[2]), [None, None, None]) for r in hr]
dump('history.json', dict(cols=['id', 'season', 'type', 'team'] + HC + ['reb', 'rapm', 'orapm', 'drapm'], names=hn, otd=OTD, rows=hr))
