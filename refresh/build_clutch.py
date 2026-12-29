#!/usr/bin/env python3
"""Clutch lines for every player, past seasons (1996-97 on), regular season and playoffs, from play-by-play.
Usage: build_clutch.py RAW OUT [first_year last_year]. Writes OUT/clutch.json. Past seasons do not change, so this is run by hand, not daily."""
import sys, os, json, urllib.request, time
import numpy as np, pandas as pd
RAW, OUT = sys.argv[1], sys.argv[2]; Y0, Y1 = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (1997, 2026)
U = 'https://raw.githubusercontent.com/sportsdataverse/hoopR-nba-stats-data/main/nba_stats/pbp/parquet/nba_play_by_play_%d.parquet'
PCOLS = COLS = ['g', 'pts', 'fgm', 'fga', 'fg3m', 'fg3a', 'ftm', 'fta', 'reb', 'tov']
def lines(pb):
    """clutch box score per (player, R|P): last five minutes of the fourth quarter or overtime, score within five"""
    pb = pb[(pb.person_id > 0) & (pb.is_clutch == True)]
    gid = pb.game_id.astype(str).str.zfill(10); ty = np.where(gid.str.startswith('002'), 'R', np.where(gid.str.startswith('004'), 'P', ''))
    pb = pb.assign(ty=ty); pb = pb[pb.ty != '']
    made, miss, ft = pb.is_made_shot == True, pb.is_missed_shot == True, pb.is_free_throw == True
    ftm = ft & ~pb.description.astype(str).str.contains('MISS', na=False); three = pb.shot_value == 3
    d = pd.DataFrame(dict(pid=pb.person_id.astype(int), ty=pb.ty, gid=gid, pts=np.where(made, pb.shot_value, 0) + ftm.astype(int), fgm=made.astype(int), fga=(made | miss).astype(int), fg3m=(made & three).astype(int), fg3a=((made | miss) & three).astype(int), ftm=ftm.astype(int), fta=ft.astype(int), reb=((pb.is_rebound == True) & (pb.is_team_play != True)).astype(int), tov=((pb.is_turnover == True) & (pb.is_team_turnover != True)).astype(int)))
    a = d.groupby(['pid', 'ty']).agg(g=('gid', 'nunique'), **{k: (k, 'sum') for k in COLS[1:]}).reset_index()
    return a[(a.fga + a.fta + a.reb + a.tov) > 0]
TCOLS = ['g', 'w', 'pts', 'opp', 'fgm', 'fga', 'fg3m', 'fg3a', 'ftm', 'fta', 'tov']
def team_lines(pb):
    """clutch totals per (team, R|P): games with clutch time, wins in them, points for and against, shooting, turnovers"""
    gid = pb.game_id.astype(str).str.zfill(10); pb = pb.assign(gid=gid, ty=np.where(gid.str.startswith('002'), 'R', np.where(gid.str.startswith('004'), 'P', ''))); pb = pb[pb.ty != '']
    sh = pd.to_numeric(pb.score_home, errors='coerce'); sa = pd.to_numeric(pb.score_away, errors='coerce'); fin = pd.DataFrame(dict(gid=pb.gid, sh=sh, sa=sa)).groupby('gid').max()
    home = pb[(pb.location == 'h') & pb.team_tricode.notna() & (pb.team_tricode != '')].groupby('gid').team_tricode.agg(lambda x: x.mode().iat[0])
    c = pb[(pb.is_clutch == True) & pb.team_tricode.notna() & (pb.team_tricode != '')]
    made, miss, ft = c.is_made_shot == True, c.is_missed_shot == True, c.is_free_throw == True
    ftm = ft & ~c.description.astype(str).str.contains('MISS', na=False); three = c.shot_value == 3
    d = pd.DataFrame(dict(gid=c.gid, ty=c.ty, tm=c.team_tricode, pts=np.where(made, c.shot_value, 0) + ftm.astype(int), fgm=made.astype(int), fga=(made | miss).astype(int), fg3m=(made & three).astype(int), fg3a=((made | miss) & three).astype(int), ftm=ftm.astype(int), fta=ft.astype(int), tov=(c.is_turnover == True).astype(int)))
    g = d.groupby(['gid', 'ty', 'tm']).sum().reset_index(); tot = g.groupby('gid').pts.transform('sum'); g['opp'] = tot - g.pts
    both = g.groupby('gid').tm.transform('nunique'); g = g[both == 2]     # keep games where both teams have a clutch event
    g['w'] = [int((fin.sh.get(i, 0) > fin.sa.get(i, 0)) == (home.get(i) == t)) for i, t in zip(g.gid, g.tm)]; g['g'] = 1
    return g.groupby(['tm', 'ty'])[TCOLS].sum().reset_index()
if __name__ == '__main__':
    os.makedirs(f'{RAW}/pbp', exist_ok=True); rows = {}; trows = []
    for y in range(Y0, Y1 + 1):
        f = f'{RAW}/pbp/{y}.parquet'
        if not os.path.exists(f):
            for w in (0, 5, 20):
                try: time.sleep(w); urllib.request.urlretrieve(U % y, f + '.part'); os.replace(f + '.part', f); break
                except Exception as e: print('fetch', y, e)
        pb = pd.read_parquet(f, columns=['person_id', 'is_clutch', 'game_id', 'is_made_shot', 'is_missed_shot', 'is_free_throw', 'description', 'shot_value', 'is_rebound', 'is_team_play', 'is_turnover', 'is_team_turnover', 'team_tricode', 'location', 'score_home', 'score_away']); a = lines(pb)
        for r in team_lines(pb).itertuples(): trows.append([y, r.ty, r.tm] + [int(getattr(r, k)) for k in TCOLS])
        for r in a.itertuples(): rows.setdefault(int(r.pid), []).append([y, r.ty] + [int(getattr(r, k)) for k in COLS])
        print(y, len(a), flush=True)
    json.dump(dict(cols=['season', 'type'] + COLS, tcols=['season', 'type', 'team'] + TCOLS, first=Y0, last=Y1, players=rows, teams=trows), open(f'{OUT}/clutch.json', 'w'), separators=(',', ':'))
    print('clutch.json', os.path.getsize(f'{OUT}/clutch.json') // 1024, 'KB', len(rows), 'players')
