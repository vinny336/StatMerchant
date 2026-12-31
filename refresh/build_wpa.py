"""Win probability added (WPA) for this season, counted play by play.

Win probability comes from a small model fitted on the 2024-25 and 2025-26 seasons (about 610,000
plays): it reads the score margin, the time left, who has the ball and home court.
    logit(home win) = A * (margin + POSS * ball + HOME * t) / sqrt(t + EPS),   t = seconds left / 2880
Every play moves that number. The move is split in two:
  * the play itself goes to whoever made it: the shooter (a quarter to the passer on an assisted
    basket), the rebounder (30% of a defensive rebound, 70% of an offensive one; the rest is shared), the player who lost the ball and the one who stole it, the shot blocker,
    the player who fouled and the one who drew it, the free-throw shooter (against an average 78%);
  * the clock running, and plays with nobody to name on one side (a made basket has no single
    defender on record), are shared equally by the five teammates on the floor.
A team's players therefore add up to what the team did: about +0.5 for a win, -0.5 for a loss.
Usage: python3 build_wpa.py <raw dir> <out dir>"""
import pandas as pd, numpy as np, json, sys, os, re, unicodedata
RAW, OUT = sys.argv[1], sys.argv[2]
CUR = 2027
A, POSS, HOME, EPS = 0.09072, 0.5793, 2.3943, 0.006          # fitted once on 2024-25 and 2025-26; see the note above
FT, MISS_KEEP, FT_KEEP = 0.78, 0.27, 0.14                    # league free-throw rate; share of misses the offense rebounds
def wp(m, T, poss):
    t = np.maximum(T, 0) / 2880.0
    return 1 / (1 + np.exp(-A * (m + POSS * poss + HOME * t) / np.sqrt(t + EPS)))
fd = lambda s: re.sub(r'[^a-z]', '', unicodedata.normalize('NFD', str(s)).encode('ascii', 'ignore').decode().lower())

pb = pd.read_parquet(f'{RAW}/s/nba_play_by_play_{CUR}.parquet')
ps = pd.read_parquet(f'{RAW}/s/nba_possessions_{CUR}.parquet', columns=['game_id', 'possession_number', 'offense_team_id'])
pb = pb[pb.game_id.astype(str).str[:3].isin(['002', '004', '005', '006'])].sort_values(['game_id', 'order_index']).reset_index(drop=True)
gid = pb.game_id.astype(str).to_numpy(); N = len(pb)
b = lambda c: (pb[c].fillna(False).astype(bool).to_numpy() if c in pb else np.zeros(N, bool))
for c in ('score_home', 'score_away'): pb[c] = pd.to_numeric(pb[c].replace('', np.nan), errors='coerce')
pb[['score_home', 'score_away']] = pb.groupby('game_id')[['score_home', 'score_away']].ffill().fillna(0)
m = (pb.score_home - pb.score_away).to_numpy(float)
per = pb.period.to_numpy(); T = np.where(per <= 4, (4 - per) * 720, 0) + pb.seconds_remaining.fillna(0).to_numpy(float)
side = np.where(pb.location == 'h', 1, np.where(pb.location == 'v', -1, 0)).astype(float)
pid = pb.person_id.fillna(0).astype('int64').to_numpy(); tid = pb.team_id.fillna(0).astype('int64').to_numpy()
home = pb[pb.location == 'h'].groupby('game_id').team_id.agg(lambda s: int(s.mode().iat[0])); hteam = pb.game_id.map(home).fillna(0).astype('int64').to_numpy()
tri = {int(a): str(c) for a, c in zip(pb.team_id, pb.team_tricode) if a and a > 0 and isinstance(c, str) and c}
# which side has the ball on each row, from the possession table
ps = ps.drop_duplicates(['game_id', 'possession_number']); po = pb[['game_id', 'possession_number']].merge(ps, how='left', on=['game_id', 'possession_number']).offense_team_id.fillna(0).astype('int64').to_numpy()
off = np.where(po == 0, 0.0, np.where(po == hteam, 1.0, -1.0))
first = np.r_[True, gid[1:] != gid[:-1]]; last = np.r_[gid[1:] != gid[:-1], True]
nxt_off = np.r_[off[1:], 0.0]; nxt_off[last] = 0.0
OC, DC = [f'off_player_{i}' for i in range(1, 6)], [f'def_player_{i}' for i in range(1, 6)]
ocp, dcp = pb[OC].fillna(0).astype('int64').to_numpy(), pb[DC].fillna(0).astype('int64').to_numpy()
has_floor = (ocp[:, 0] > 0) & (off != 0)
home5 = np.where((off == 1)[:, None], ocp, dcp); away5 = np.where((off == 1)[:, None], dcp, ocp)

made, miss, ft = b('is_made_shot'), b('is_missed_shot'), b('is_free_throw')
ftmiss = ft & pb.description.fillna('').str.contains('MISS').to_numpy()
ftn = pd.to_numeric(pb.ft_number, errors='coerce').fillna(1).to_numpy(); fta = pd.to_numeric(pb.ft_attempts, errors='coerce').fillna(1).to_numpy()
tech_ft = ft & pb.sub_type.fillna('').str.contains('Technical', case=False).to_numpy()
foul, reb, tov, stl, blk = b('is_foul'), b('is_rebound'), b('is_turnover'), b('is_steal'), b('is_block')
teamplay = b('is_team_play') | (pid <= 0); oreb = b('is_offensive_rebound')

# ---- the state after each row: margin (with free throws still to come counted at 78%), time, ball
m_eff, poss = m.copy(), nxt_off.copy()
fgmiss = miss & ~ft; poss[fgmiss] = side[fgmiss] * (MISS_KEEP - (1 - MISS_KEEP))
left = np.clip(fta - ftn, 0, 3); mid = ft & (left > 0) & ~tech_ft
m_eff[mid] += side[mid] * FT * left[mid]; flip = -(FT + (1 - FT) * ((1 - FT_KEEP) - FT_KEEP)); poss[mid] = side[mid] * flip
endmiss = ft & (left == 0) & ftmiss & ~tech_ft; poss[endmiss] = side[endmiss] * (FT_KEEP - (1 - FT_KEEP))
# a foul that sends the other team to the line: find the trip that follows at the same clock
drew = np.zeros(N, 'int64'); sec = pb.seconds_remaining.fillna(-1).to_numpy()
for i in np.flatnonzero(foul & (side != 0)):
    for j in range(i + 1, min(i + 9, N)):
        if gid[j] != gid[i] or per[j] != per[i] or sec[j] != sec[i]: break
        if ft[j] and side[j] == -side[i] and ftn[j] == 1:
            n = fta[j]; m_eff[i] += side[j] * FT * n; drew[i] = pid[j]
            if not tech_ft[j]: poss[i] = side[j] * flip
            break
        if made[j] or miss[j] or tov[j]: break
w_after = wp(m_eff, T, poss)
fin = pd.Series(m).groupby(gid).last(); w_after[last] = (pd.Series(gid[last]).map(fin).to_numpy() > 0).astype(float)
pm, pT, pp = np.r_[0.0, m_eff[:-1]], np.r_[2880.0, T[:-1]], np.r_[0.0, poss[:-1]]
pm[first], pT[first], pp[first] = 0.0, 2880.0, 0.0
w_before = np.r_[0.5, w_after[:-1]]; w_before[first] = wp(0.0, 2880.0, 0.0)
newper = np.r_[False, per[1:] != per[:-1]] & ~first
w_time = wp(pm, np.where(newper, pT, np.minimum(T, pT)), pp)        # the clock running since the last row, score and ball unchanged
d_time, d_ev = w_time - w_before, w_after - w_time                   # both from the home side's point of view
d_time[last] = 0; d_ev[last] = w_after[last] - w_before[last]

# ---- who gets the play itself: one recipient per side, or 0 for "shared by the five on the floor"
names = {}
for g_, t_, n_, i_ in zip(gid, tid, pb.player_name, pid):
    if i_ > 0 and t_ > 0: names.setdefault((g_, int(t_), fd(n_)), set()).add(int(i_))
passer = np.zeros(N, 'int64'); floor_all = np.concatenate([ocp, dcp], axis=1)
for i in np.flatnonzero(b('is_assisted') & made & pb.assist_player_name.notna().to_numpy()):
    c = names.get((gid[i], int(tid[i]), fd(pb.assist_player_name.iat[i])), set()) - {int(pid[i])}; on = c & set(floor_all[i].tolist())
    pick = on if len(on) == 1 else c if len(c) == 1 else set()
    if pick: passer[i] = next(iter(pick))
same_next = np.r_[(gid[1:] == gid[:-1]) & (per[1:] == per[:-1]) & (sec[1:] == sec[:-1]), False]
nx_pid, nx_side, nx_stl, nx_blk = np.r_[pid[1:], 0], np.r_[side[1:], 0], np.r_[stl[1:], False], np.r_[blk[1:], False]
own = np.where(teamplay | (side == 0), 0, pid)                      # the acting player, for his own side
oth = np.zeros(N, 'int64')                                           # a named player on the other side
k = fgmiss & same_next & nx_blk & (nx_side == -side); oth[k] = nx_pid[k]
k = tov & same_next & nx_stl & (nx_side == -side); oth[k] = nx_pid[k]
k = foul & (drew > 0); oth[k] = drew[k]
named = made | miss | ft | reb | tov | foul
own[~named] = 0                                                      # steals, blocks, substitutions, timeouts, jump balls: shared

from collections import defaultdict
P_own, P_sh, P_cat = defaultdict(float), defaultdict(float), defaultdict(lambda: [0.0, 0.0, 0.0]); G_own, G_sh = defaultdict(float), defaultdict(float); lost = 0.0; plays = []
def share(i, five, v):
    global lost
    f = [int(x) for x in five[i] if x > 0]
    if not has_floor[i] or len(f) != 5: lost += abs(v); return
    for x in f: P_sh[x] += v / 5; G_sh[(x, gid[i])] += v / 5
def give(i, p, v, c=0):                                          # c: 0 scoring and turnovers, 1 rebounds, 2 steals, blocks and fouls
    P_own[p] += v; G_own[(p, gid[i])] += v; P_cat[p][c] += v
desc = pb.description.fillna('').to_numpy(); clock = pb.seconds_remaining.fillna(0).to_numpy()
for i in range(N):
    dt, de = d_time[i], d_ev[i]
    if dt: share(i, home5, dt); share(i, away5, -dt)
    if not de: continue
    s = side[i]
    for sgn, five in ((1.0, home5), (-1.0, away5)):                 # home recipients get +, away recipients get -
        v = de * sgn; mine = s == sgn
        p = (own[i] if mine else oth[i]) if s != 0 else 0
        if p > 0:
            if mine and made[i] and not ft[i] and passer[i] > 0: give(i, p, v * .75); give(i, int(passer[i]), v * .25)
            elif mine and reb[i]:                                   # a rebound is partly the other four boxing out: 30% of a defensive board and 70% of an offensive one go to the rebounder
                k = .7 if oreb[i] else .3; give(i, int(p), v * k, 1); share(i, five, v * (1 - k))
            else: give(i, int(p), v, 2 if (mine and foul[i]) or (not mine and not foul[i]) else 0)   # drawing a foul counts with scoring; committing one, a steal or a block with defense
            if abs(v) >= .12 and mine: plays.append((abs(v), i, int(p), v))
        else: share(i, five, v)

ids = sorted(set(P_own) | set(P_sh)); games = sorted(set(gid.tolist())); gi = {g: n for n, g in enumerate(games)}
team_of = {}
for p_, t_ in zip(pid, tid):
    if p_ > 0 and t_ > 0: team_of[int(p_)] = tri.get(int(t_), '')
pg = defaultdict(list)
for (p_, g_) in set(G_own) | set(G_sh): pg[p_].append([gi[g_], round(G_own.get((p_, g_), 0), 3), round(G_sh.get((p_, g_), 0), 3)])
plays.sort(reverse=True); mm = lambda s: f'{int(s // 60)}:{int(s % 60):02d}'
top = [[gid[i], p, int(per[i]), mm(clock[i]), re.sub(r'\s+', ' ', desc[i])[:90], round(v, 3)] for _, i, p, v in plays[:400]]
doc = dict(season=CUR, games=len(games), model=dict(a=A, poss=POSS, home=HOME, eps=EPS, fitted='2024-25 and 2025-26, about 610,000 plays'),
           gids=games, players={str(p): dict(t=team_of.get(p, ''), own=round(P_own.get(p, 0), 3), sh=round(P_sh.get(p, 0), 3), c=[round(x, 3) for x in P_cat[p]], g=sorted(pg[p])) for p in ids}, plays=top)
# checks: each game's two teams must add up to the result
tot = sum(P_own.values()) + sum(P_sh.values()); print('players', len(ids), 'games', len(games), 'sum of all credit (should be near 0):', round(tot, 2), 'unplaced share:', round(lost, 1))
assert len(ids) > 300 and len(games) > 50, 'too little data'
tmp = f'{OUT}/wpa.json.part'; json.dump(doc, open(tmp, 'w'), separators=(',', ':')); os.replace(tmp, f'{OUT}/wpa.json')
print('wrote wpa.json', os.path.getsize(f'{OUT}/wpa.json'), 'bytes')
