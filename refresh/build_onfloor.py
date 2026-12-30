"""Each rotation player's own box-score numbers split by whether one teammate was on the floor
with him, counted from this season's play-by-play (regular season). For every team it takes the
11 most-used players and, for every ordered pair (player, teammate), keeps three lines: the
teammate on the floor, the teammate on the bench in games the teammate played, and the team's
points for and against in the same minutes.
Usage: python3 build_onfloor.py <raw dir> <out dir>    (reads the files build.py --fetch downloads)"""
import pandas as pd, numpy as np, json, sys, os, re, unicodedata
RAW, OUT = sys.argv[1], sys.argv[2]
CUR = 2027
COLS = ['sec', 'pts', 'fgm', 'fga', 'fg3m', 'fg3a', 'ftm', 'fta', 'reb', 'ast', 'stl', 'blk', 'tov', 'team_pts', 'team_poss', 'opp_pts', 'opp_poss', 'games']
pb = pd.read_parquet(f'{RAW}/s/nba_play_by_play_{CUR}.parquet')
ps = pd.read_parquet(f'{RAW}/s/nba_possessions_{CUR}.parquet')
pb = pb[pb.game_id.astype(str).str.startswith('002')].reset_index(drop=True)
ps = ps[ps.game_id.astype(str).str.startswith('002')].sort_values(['game_id', 'period', 'possession_number']).reset_index(drop=True)
OC, DC = [f'off_player_{i}' for i in range(1, 6)], [f'def_player_{i}' for i in range(1, 6)]
x = pb[(pb.team_id > 0) & pb.team_tricode.notna()].drop_duplicates('team_id'); id2ab = {int(a): str(b) for a, b in zip(x.team_id, x.team_tricode)}
fd = lambda s: re.sub(r'[^a-z]', '', unicodedata.normalize('NFD', str(s)).encode('ascii', 'ignore').decode().lower())

# ---- one row per counted event: who did it, in which game, and the ten players on the floor
b = lambda c: pb[c].fillna(False).astype(bool).to_numpy()
pid = pb.person_id.fillna(0).astype('int64').to_numpy(); made, miss, ft = b('is_made_shot'), b('is_missed_shot'), b('is_free_throw')
ftm = ft & ~pb.description.fillna('').str.contains('MISS').to_numpy(); three = pb.shot_value.fillna(0).to_numpy() == 3
teamplay = b('is_team_play') if 'is_team_play' in pb else np.zeros(len(pb), bool)
ev = np.zeros((len(pb), 12), dtype='int32')     # pts fgm fga fg3m fg3a ftm fta reb ast stl blk tov
ev[:, 0] = np.where(made, pb.shot_value.fillna(0).to_numpy(), 0) + ftm
ev[:, 1] = made; ev[:, 2] = made | miss; ev[:, 3] = made & three; ev[:, 4] = (made | miss) & three; ev[:, 5] = ftm; ev[:, 6] = ft
ev[:, 7] = b('is_rebound') & ~teamplay; ev[:, 9] = b('is_steal'); ev[:, 10] = b('is_block'); ev[:, 11] = b('is_turnover') & ~teamplay
floor = pb[OC + DC].fillna(0).astype('int64').to_numpy(); gid = pb.game_id.astype(str).to_numpy()
keep = (pid > 0) & (ev.sum(axis=1) > 0) & (floor[:, 0] > 0)
E_pid, E_gid, E_ev, E_floor = [pid[keep]], [gid[keep]], [ev[keep]], [floor[keep]]
# assists name only the passer's surname: find him among the scorer's teammates on the floor, then on the roster that game
names = {}
for g_, t_, n_, i_ in zip(gid, pb.team_id.fillna(0).astype('int64'), pb.player_name, pid):
    if i_ > 0 and t_ > 0: names.setdefault((g_, int(t_), fd(n_)), set()).add(int(i_))
am = b('is_assisted') & made & pb.assist_player_name.notna().to_numpy() & (floor[:, 0] > 0)
a_pid, lost = np.zeros(am.sum(), 'int64'), 0
for k, i in enumerate(np.flatnonzero(am)):
    c = names.get((gid[i], int(pb.team_id.iat[i]), fd(pb.assist_player_name.iat[i])), set()) - {int(pid[i])}
    on = c & set(floor[i].tolist())
    pick = on if len(on) == 1 else c if len(c) == 1 else set()
    if pick: a_pid[k] = next(iter(pick))
    else: lost += 1
ok = a_pid > 0; av = np.zeros((ok.sum(), 12), 'int32'); av[:, 8] = 1
E_pid.append(a_pid[ok]); E_gid.append(gid[am][ok]); E_ev.append(av); E_floor.append(floor[am][ok])
E_pid, E_gid, E_ev, E_floor = np.concatenate(E_pid), np.concatenate(E_gid), np.concatenate(E_ev), np.concatenate(E_floor)
print('events', len(E_pid), 'assists not placed', lost, 'of', int(am.sum()))

# ---- possessions: seconds and team scoring, the same way the with-or-without table counts them
pe = ps.groupby(['game_id', 'period']).end_seconds_remaining.shift(1)
pe = pe.fillna(pd.Series(np.where(ps.period <= 4, 720.0, 300.0), index=ps.index))
dur = (pe - ps.end_seconds_remaining).clip(lower=0, upper=60).fillna(0).to_numpy()
cnt = ps.count_as_possession.fillna(False).astype(bool).to_numpy()
oc, dc = ps[OC].fillna(0).astype('int64').to_numpy(), ps[DC].fillna(0).astype('int64').to_numpy()
ot, dt, ppts, pgid = ps.offense_team_id.to_numpy(), ps.defense_team_id.to_numpy(), ps.points.fillna(0).to_numpy(), ps.game_id.astype(str).to_numpy()

out = {}
for tid in pd.unique(ot):
    ab = id2ab.get(int(tid))
    if not ab: continue
    mo, md = ot == tid, dt == tid
    ids, c = np.unique(np.concatenate([oc[mo & cnt].ravel(), dc[md & cnt].ravel()]), return_counts=True)
    top = [int(i) for i in ids[np.argsort(-c)] if i > 0][:11]
    fl = np.concatenate([oc[mo], dc[md]]); fg = np.concatenate([pgid[mo], pgid[md]]); fdur = np.concatenate([dur[mo], dur[md]])
    isoff = np.concatenate([np.ones(mo.sum(), bool), np.zeros(md.sum(), bool)]); fpts = np.concatenate([ppts[mo], ppts[md]]); fcnt = np.concatenate([cnt[mo], cnt[md]])
    P_on = {i: (fl == i).any(axis=1) for i in top}; E_on = {i: (E_floor == i).any(axis=1) for i in top}
    played = {i: set(fg[P_on[i]].tolist()) for i in top}
    S = {}; eteam = np.isin(E_pid, top)
    Et_pid, Et_gid, Et_ev, Et_on = E_pid[eteam], E_gid[eteam], E_ev[eteam], {i: E_on[i][eteam] for i in top}
    for bi, bb in enumerate(top):
        gl = list(played[bb]); gp_ = np.isin(fg, gl); ge_ = np.isin(Et_gid, gl)
        for ai, a in enumerate(top):
            if a == bb: continue
            ea = (Et_pid == a) & ge_; pa = P_on[a] & gp_; rows = []
            for state in (True, False):                     # teammate on the floor, then on the bench in a game he played
                kp = pa & (P_on[bb] == state); ke = ea & (Et_on[bb] == state)
                st = Et_ev[ke].sum(axis=0) if ke.any() else np.zeros(12, 'int64')
                o_, d_ = kp & isoff & fcnt, kp & ~isoff & fcnt
                rows.append([int(round(fdur[kp].sum()))] + [int(v) for v in st] + [int(fpts[o_].sum()), int(o_.sum()), int(fpts[d_].sum()), int(d_.sum()), len(set(fg[kp].tolist()))])
            S[f'{ai}-{bi}'] = rows
    out[ab] = dict(p=top, s=S)

assert len(out) >= 28 and all(len(v['p']) >= 8 for v in out.values()), 'too few teams or players'
doc = dict(season=CUR, games=int(pb.game_id.nunique()), cols=COLS, order=['teammate on the floor', 'teammate on the bench, in games he played'], teams=out)
tmp = f'{OUT}/onfloor.json.part'; json.dump(doc, open(tmp, 'w'), separators=(',', ':')); os.replace(tmp, f'{OUT}/onfloor.json')
print('wrote onfloor.json', os.path.getsize(f'{OUT}/onfloor.json'), 'bytes,', len(out), 'teams')
