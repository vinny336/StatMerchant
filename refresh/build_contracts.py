#!/usr/bin/env python3
"""This season's salary and contract length for current players, from ESPN's public athlete data.
Usage: build_contracts.py RAW OUT. Reads OUT/core.json and RAW/e/nba_player_crosswalk_<season>.parquet (NBA id to ESPN id), writes OUT/contracts.json.
Contracts change rarely, so the file is rebuilt at most every 5 days; on any failure the last file is kept."""
import sys, os, json, time, urllib.request, urllib.error, datetime
from concurrent.futures import ThreadPoolExecutor
import pandas as pd
RAW, OUT = sys.argv[1], sys.argv[2]; dst = f'{OUT}/contracts.json'
C = json.load(open(f'{OUT}/core.json')); CUR = C['season']; bi = C['bio']
old = json.load(open(dst)) if os.path.exists(dst) else None
today = datetime.date.today().isoformat()
if old and old.get('season') == CUR and '--force' not in sys.argv and (datetime.date.today() - datetime.date.fromisoformat(old['built'])).days < 5:
    print('contracts.json is', old['built'], '- fresh enough'); sys.exit(0)
x = pd.read_parquet(f'{RAW}/e/nba_player_crosswalk_{CUR}.parquet', columns=['nba_player_id', 'espn_athlete_id']).dropna().drop_duplicates('nba_player_id')
e = dict(zip(x.nba_player_id.astype(int), x.espn_athlete_id.astype(int))); ii = bi.index('id')
pairs = [(p[ii], e[p[ii]]) for p in C['players'] if p[ii] in e]
print('players', len(C['players']), 'matched to ESPN', len(pairs))
def get(pair):
    pid, eid = pair
    u = f'https://sports.core.api.espn.com/v2/sports/basketball/leagues/nba/athletes/{eid}/contracts/{CUR}?lang=en&region=us'
    for w in (0, 2, 6):
        try:
            time.sleep(w)
            j = json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'statmerchant.net stats refresh'}), timeout=20))
            s = j.get('salary')
            if not s: return None
            return pid, [int(s), int(j.get('yearsRemaining') or 0), int(j.get('optionType') or 0), 1 if (j.get('tradeKicker') or {}).get('active') else 0]
        except urllib.error.HTTPError as x:
            if x.code == 404: return None
        except Exception: pass
    return 'fail'
with ThreadPoolExecutor(6) as ex: res = list(ex.map(get, pairs))
fails = sum(1 for r in res if r == 'fail'); out = {r[0]: r[1] for r in res if r and r != 'fail'}
print('contracts found', len(out), 'failed requests', fails)
# First-round picks of the 2026 draft: ESPN has no figure, so use the league's fixed rookie scale for the pick (120% of scale, what
# first-rounders almost always sign for; four years, the last two team options). Marked with a 5th value of 1 so the site can say so.
SCALE_2027 = [14748000, 13195320, 11849760, 10683720, 9674760, 8787000, 8021640, 7348680, 6754800, 6417360, 6096240, 5791680, 5502000, 5227200, 4965480, 4717320, 4481280, 4257480, 4065720, 3902760, 3746760, 3597120, 3453360, 3315360, 3182280, 3076920, 2988120, 2969520, 2948280, 2926800]
if CUR == 2027:
    iy, ip, n = bi.index('dy'), bi.index('dp'), 0
    for p in C['players']:
        try: pick = int(str(p[ip]).split('.')[0])
        except Exception: continue
        if str(p[iy]) == '2026' and 1 <= pick <= 30 and p[ii] not in out: out[p[ii]] = [SCALE_2027[pick - 1], 4, 0, 0, 1]; n += 1
    print('rookie scale salaries added', n)
if len(out) < 200:
    print('too few contracts came back; keeping the last file'); sys.exit(0)
json.dump(dict(season=CUR, built=today, src='ESPN', cols=['salary', 'years_remaining', 'option_type', 'trade_kicker', 'rookie_scale'], players=out), open(dst, 'w'), separators=(',', ':'))
print('contracts.json', os.path.getsize(dst) // 1024, 'KB')
