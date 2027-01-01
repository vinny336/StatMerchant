"""Makes and attempts by kind of shot (layup, dunk, floater, hook, pull-up, step back...), from the shot records' own labels.
Regular season and playoffs, this season and the two before it. Usage: python build_shottypes.py <raw dir> <out dir>"""
import pandas as pd, json, sys, os
RAW, OUT = sys.argv[1], sys.argv[2]
CUR = json.load(open(os.path.join(OUT, 'core.json')))['season']
types, seasons, last, teams = [], {}, {}, {}
for y in (CUR - 2, CUR - 1, CUR):
    f = f'{RAW}/s/shots_{y}.parquet' if y == CUR else f'{RAW}/h/shots_{y}.parquet'
    if not os.path.exists(f): continue
    sh = pd.read_parquet(f)
    sh = sh.drop_duplicates(['game_id', 'person_id', 'period', 'clock', 'x_legacy', 'y_legacy', 'shot_result'])
    sh = sh[sh.sub_type.fillna('').str.strip() != '']
    for code, tag in (('2', ''), ('4', 'P')):
        d = sh[sh.season_type_id.astype(str) == code]
        if not len(d): continue
        d = d.assign(m=(d.shot_result == 'Made').astype(int), t3=(d.shot_value.astype(int) == 3).astype(int), st=d.sub_type.str.strip())
        g = d.groupby(['person_id', 'st', 't3']).m.agg(['sum', 'count']).reset_index()
        out = {}
        for pid, st, t3, m, a in g.itertuples(index=False):
            if st not in types: types.append(st)
            out.setdefault(str(int(pid)), []).extend([types.index(st), int(t3), int(m), int(a)])
        seasons[f'{y}{tag}'] = out
        last[f'{y}{tag}'] = int(d.game_id.astype(int).max())
        if y == CUR and not tag:  # by team: what each team takes, and what is taken against it (the other team in the same game)
            pair = d.groupby('game_id').team_tricode.unique()
            pair = {g: list(v) for g, v in pair.items() if len(v) == 2}
            d2 = d[d.game_id.isin(pair)]
            d2 = d2.assign(opp=[pair[g][1] if pair[g][0] == t else pair[g][0] for g, t in zip(d2.game_id, d2.team_tricode)])
            def pack(col):
                o = {}
                for tm, st, t3, m, a in d2.groupby([col, 'st', 't3']).m.agg(['sum', 'count']).reset_index().itertuples(index=False):
                    o.setdefault(tm, []).extend([types.index(st), int(t3), int(m), int(a)])
                return o
            teams = dict(own=pack('team_tricode'), opp=pack('opp'), gp={t: int(n) for t, n in d2.groupby('team_tricode').game_id.nunique().items()}, through=int(d2.game_id.astype(int).max()))
assert str(CUR) in seasons and len(seasons[str(CUR)]) > 300, 'no shots for the current season'
json.dump(dict(season=CUR, types=types, seasons=seasons, teams=teams), open(os.path.join(OUT, 'shottypes.json'), 'w'), separators=(',', ':'))
print('shottypes', len(types), {k: len(v) for k, v in seasons.items()})
