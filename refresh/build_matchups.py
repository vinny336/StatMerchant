#!/usr/bin/env python3
"""Who guarded whom, pair by pair, from the league's matchup tracking (2017-18 on).
Usage: build_matchups.py RAW OUT [--past]
  default: writes OUT/mucur.json, this season's pairs, from RAW/s/leagueseasonmatchups_regular-season_totals_<season>.parquet (the daily build downloads it).
  --past:  also downloads every earlier season, regular season and playoffs, and writes OUT/mu/00.json to OUT/mu/49.json, bucketed by the scorer's id.
           Past seasons do not change, so run this by hand once a year after the season ends.
Rows: [defender, season*2 + playoffs, games, possessions, points, FGM, FGA, 3PM, 3PA, FTM, FTA, AST, TOV, BLK]. Source: github.com/sportsdataverse/hoopR-nba-stats-data."""
import sys, os, json, urllib.request, time
import pandas as pd
RAW, OUT = sys.argv[1], sys.argv[2]; PAST = '--past' in sys.argv
CUR = json.load(open(f'{OUT}/core.json'))['season']; NB = 50
C = ['gp', 'partial_poss', 'player_pts', 'matchup_fgm', 'matchup_fga', 'matchup_fg3_m', 'matchup_fg3_a', 'matchup_ftm', 'matchup_fta', 'matchup_ast', 'matchup_tov', 'matchup_blk']
def rows(m, y, po):
    m = m[m.partial_poss > 0]
    return [[int(r.off_player_id), int(r.def_player_id), y * 2 + po, int(r.gp), round(float(r.partial_poss), 1)] + [int(round(float(getattr(r, c) or 0))) for c in C[2:]] for r in m.itertuples()]
cur = pd.read_parquet(f'{RAW}/s/leagueseasonmatchups_regular-season_totals_{CUR}.parquet'); cur = cur[cur.partial_poss >= 3]
R = rows(cur, CUR, 0); assert len(R) > 500, 'this season looks short'
by = {}
for r in R: by.setdefault(r[0], []).append(r[1:])
tmp = f'{OUT}/mucur.json.tmp'; json.dump({'season': CUR, 'min_poss': 3, 'by': by}, open(tmp, 'w'), separators=(',', ':')); os.replace(tmp, f'{OUT}/mucur.json'); print('this season:', len(R), 'pairs')
if PAST:
    os.makedirs(f'{RAW}/mu', exist_ok=True); os.makedirs(f'{OUT}/mu', exist_ok=True); A = []
    for y in range(2018, CUR):
        for t, po in (('regular-season', 0), ('playoffs', 1)):
            f = f'{RAW}/mu/mu_{t}_{y}.parquet'
            if not os.path.exists(f):
                for w in (0, 3, 10):
                    try: time.sleep(w); urllib.request.urlretrieve(f'https://raw.githubusercontent.com/sportsdataverse/hoopR-nba-stats-data/main/nba_stats/matchups/parquet/leagueseasonmatchups_{t}_totals_{y}.parquet', f + '.part'); os.replace(f + '.part', f); break
                    except Exception as e: print('fetch', y, t, e)
            A += rows(pd.read_parquet(f), y, po)
    tot = {}
    for r in A: tot[(r[0], r[1])] = tot.get((r[0], r[1]), 0) + r[4]
    B = [dict() for _ in range(NB)]; n = 0
    for r in A:
        if tot[(r[0], r[1])] < 12: continue   # pairs with fewer than 12 career possessions before this season are left out
        B[r[0] % NB].setdefault(r[0], []).append(r[1:]); n += 1
    for i, b in enumerate(B): json.dump({'through': CUR - 1, 'min_career_poss': 12, 'by': b}, open(f'{OUT}/mu/{i:02d}.json', 'w'), separators=(',', ':'))
    print('past seasons:', len(A), 'rows read,', n, 'kept in', NB, 'files')
