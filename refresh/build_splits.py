"""Seasons a player split between teams (traded or waived mid-season), 1996-97 on, counted from the box scores.
history.json keeps one line per season under the last team, so a team-by-team career needs these.
Usage: python build_splits.py <data dir>     Re-run after each season; the current season is split in the page from its live box scores."""
import json, sys, os, glob, re
d = sys.argv[1] if len(sys.argv) > 1 else 'data'
cur = json.load(open(os.path.join(d, 'core.json')))['season']
COLS = ['season', 'team', 'gp', 'w', 'min', 'pts', 'oreb', 'dreb', 'ast', 'stl', 'blk', 'tov', 'pf', 'fgm', 'fga', 'fg3m', 'fg3a', 'ftm', 'fta', 'pm', 'reb']
out = {}
for f in sorted(glob.glob(os.path.join(d, 'logs-*.json'))):
    y = int(re.search(r'logs-(\d{4})', f).group(1))
    if y >= cur: continue
    L = json.load(open(f)); G = L['games']
    for pid, rows in L['players'].items():
        by = {}
        for r in rows:
            g = G[r[0]]
            if g[6] == 'P': continue
            side = r[1]; tm = g[3] if side else g[2]; win = (g[5] > g[4]) if side else (g[4] > g[5])
            o = by.setdefault(tm, dict(gp=0, w=0, min=0, pts=0, oreb=0, dreb=0, ast=0, stl=0, blk=0, tov=0, pf=0, fgm=0, fga=0, fg3m=0, fg3a=0, ftm=0, fta=0, pm=0, first=g[1]))
            v = lambda i: (r[i] or 0) if i < len(r) else 0
            o['gp'] += 1; o['w'] += int(win); o['min'] += v(2); o['fgm'] += v(3); o['fga'] += v(4); o['fg3m'] += v(5); o['fg3a'] += v(6); o['ftm'] += v(7); o['fta'] += v(8)
            o['oreb'] += v(9); o['dreb'] += v(10); o['ast'] += v(11); o['stl'] += v(12); o['blk'] += v(13); o['tov'] += v(14); o['pf'] += v(15); o['pm'] += v(16)
            o['pts'] += 2 * v(3) + v(5) + v(7)
        if len(by) < 2: continue
        for tm, o in sorted(by.items(), key=lambda kv: kv[1]['first']):
            o['reb'] = o['oreb'] + o['dreb']; o['min'] = round(o['min'])
            out.setdefault(pid, []).append([y, tm] + [o[k] for k in COLS[2:]])
json.dump(dict(cols=COLS, through=cur - 1, players=out), open(os.path.join(d, 'splits.json'), 'w'), separators=(',', ':'))
print('split seasons:', sum(len(v) for v in out.values()), 'players:', len(out))
