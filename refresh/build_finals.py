#!/usr/bin/env python3
"""Every player's line in every NBA Finals since 1997, from the site's own game logs.
Usage: build_finals.py DATA. Reads DATA/logs-<Y>.json, writes DATA/finals.json. The Finals are the last playoff series of a season:
every playoff game between the two teams that played the season's last playoff game. Run by hand once a season ends."""
import sys, json, os, glob
D = sys.argv[1]; F = ['gi', 'side', 'min', 'fgm', 'fga', 'fg3m', 'fg3a', 'ftm', 'fta', 'oreb', 'dreb', 'ast', 'stl', 'blk', 'tov']
COLS = ['g', 'w', 'min', 'pts', 'fgm', 'fga', 'fg3m', 'fg3a', 'ftm', 'fta', 'reb', 'ast', 'stl', 'blk', 'tov']
out = {}; series = {}
for f in sorted(glob.glob(f'{D}/logs-*.json')):
    L = json.load(open(f)); y = int(L['season']); G = L['games']; po = [i for i, g in enumerate(G) if g[6] == 'P']
    if not po: continue
    last = G[max(po, key=lambda i: (G[i][1], G[i][0]))]; pair = {last[2], last[3]}
    fin = {i for i in po if {G[i][2], G[i][3]} == pair}
    if len(fin) < 4 or len(fin) > 7: print('skip', y, len(fin)); continue
    wins = {t: 0 for t in pair}
    for i in fin: g = G[i]; wins[g[2] if g[4] > g[5] else g[3]] += 1
    if max(wins.values()) != 4: print('unfinished', y, wins); continue
    ch = max(wins, key=wins.get); lo = min(wins, key=wins.get); series[y] = [ch, lo, wins[ch], wins[lo]]
    for pid, R in L['players'].items():
        T = None
        for r in R:
            if r[0] not in fin: continue
            g = G[r[0]]; x = dict(zip(F, r)); tm = g[2] if x['side'] == 0 else g[3]
            if T is None: T = [0] * len(COLS); team = tm
            pts = 2 * x['fgm'] + x['fg3m'] + x['ftm']; won = (g[4] > g[5]) == (tm == g[2])
            for k, v in zip(COLS, [1, int(won), x['min'], pts, x['fgm'], x['fga'], x['fg3m'], x['fg3a'], x['ftm'], x['fta'], x['oreb'] + x['dreb'], x['ast'], x['stl'], x['blk'], x['tov']]): T[COLS.index(k)] += v
        if T and T[2] > 0: out.setdefault(pid, []).append([y, team] + T)
json.dump(dict(cols=['season', 'team'] + COLS, first=min(series), last=max(series), series=series, players=out), open(f'{D}/finals.json', 'w'), separators=(',', ':'))
print('finals.json', os.path.getsize(f'{D}/finals.json') // 1024, 'KB', len(out), 'players', len(series), 'Finals')
if __name__ == '__main__' and len(sys.argv) > 2:
    for y, s in series.items(): print(y, s)
