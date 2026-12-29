#!/usr/bin/env python3
"""Game-winning shots from play-by-play, 1996-97 on, regular season and playoffs.
A game winner here is the last go-ahead score of a game (from tied or behind to ahead), made in the final 24 seconds of the
fourth quarter or overtime by the team that won. 'buzzer' marks one made with 2 seconds or less left and no shot attempt after it.
Usage: build_gw.py RAW OUT [first last]. Writes OUT/gw.json. Past seasons do not change; run by hand after a season ends."""
import sys, os, json, re
import numpy as np, pandas as pd
COLS = ['game_id', 'order_index', 'period', 'clock', 'person_id', 'team_tricode', 'location', 'score_home', 'score_away', 'is_made_shot', 'is_missed_shot', 'is_free_throw', 'shot_value', 'description', 'shot_distance']
def secs(c):
    m = re.match(r'PT(\d+)M([\d.]+)S', str(c)); return int(m.group(1)) * 60 + float(m.group(2)) if m else np.nan
def winners(pb, season):
    pb = pb[COLS].copy(); pb['gid'] = pb.game_id.astype(str).str.zfill(10); pb = pb[pb.gid.str[:3].isin(['002', '004'])]
    pb['sh'] = pd.to_numeric(pb.score_home, errors='coerce'); pb['sa'] = pd.to_numeric(pb.score_away, errors='coerce')
    out = []
    for gid, g in pb.sort_values(['gid', 'order_index']).groupby('gid', sort=False):
        s = g[g.sh.notna() & g.sa.notna() & ((g.is_made_shot == True) | ((g.is_free_throw == True) & ~g.description.astype(str).str.contains('MISS', na=False)))]; s = s[s.sh + s.sa > 0]
        if len(s) < 20: continue
        fh, fa = s.sh.iloc[-1], s.sa.iloc[-1]
        if fh == fa: continue
        if (s.sh.diff().fillna(0) < 0).any() or (s.sa.diff().fillna(0) < 0).any(): continue   # scores out of order in the source: skip the game
        ph = s.sh.shift(1).fillna(0); pa = s.sa.shift(1).fillna(0); sc = s[(s.sh != ph) | (s.sa != pa)]
        if not len(sc): continue
        mb = (ph - pa)[sc.index].values; ma = (sc.sh - sc.sa).values; home_scored = (sc.sh.values != ph[sc.index].values)
        side_b = np.where(home_scored, mb, -mb); side_a = np.where(home_scored, ma, -ma); go = np.where((side_b <= 0) & (side_a > 0))[0]
        if not len(go): continue
        i = go[-1]; r = sc.iloc[i]; hw = fh > fa
        if bool(home_scored[i]) != hw or r.period < 4: continue
        t = secs(r.clock)
        if not (t <= 24) or not r.person_id or r.person_id <= 0: continue
        if not (r.is_made_shot == True or r.is_free_throw == True): continue
        after = g[(g.order_index > r.order_index) & ((g.is_made_shot == True) | (g.is_missed_shot == True)) & (g.is_free_throw != True)]
        ft = bool(r.is_free_throw == True); pts = int(side_a[i] - side_b[i])
        out.append([int(r.person_id), season, gid[:3] == '004' and 'P' or 'R', gid, str(r.team_tricode or ''), int(r.period), round(float(t), 1), int(side_b[i]), 'F' if ft else str(int(r.shot_value or pts)), int(t <= 2 and not ft and not len(after)), int(max(fh, fa)), int(min(fh, fa)), re.sub(r'\s+', ' ', str(r.description or ''))[:70]])
    return out
GC = ['pid', 'season', 'type', 'game', 'team', 'period', 'secs', 'before', 'kind', 'buzzer', 'ws', 'ls', 'desc']
if __name__ == '__main__':
    RAW, OUT = sys.argv[1], sys.argv[2]; Y0, Y1 = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (1997, 2026); A = []
    for y in range(Y0, Y1 + 1):
        a = winners(pd.read_parquet(f'{RAW}/pbp/{y}.parquet', columns=COLS), y); A += a; print(y, len(a), sum(x[9] for x in a), flush=True)
    json.dump(dict(cols=GC, first=Y0, last=Y1, rows=A), open(f'{OUT}/gw.json', 'w'), separators=(',', ':'), ensure_ascii=False)
    print('gw.json', os.path.getsize(f'{OUT}/gw.json') // 1024, 'KB', len(A))
    # add the date and opponent from the site's game logs, when they sit next to the output
    try:
        g = json.load(open(f'{OUT}/gw.json')); M = {}
        for y in range(Y0, Y1 + 1):
            for x in json.load(open(f'{OUT}/logs-{y}.json'))['games']: M[x[0]] = (x[1], x[2], x[3])
        for r in g['rows']: m = M.get(r[3]); r += [m[0], m[2] if r[4] == m[1] else m[1]] if m else [None, None]
        g['cols'] += ['date', 'opp']; json.dump(g, open(f'{OUT}/gw.json', 'w'), separators=(',', ':'), ensure_ascii=False)
    except Exception as e: print('dates not added', e)
