# Birth dates for players who appear in the big-games and history files, from the open list at
# github.com/djblechn-su/nba-player-team-ids (NBA_Player_IDs.csv). Matched by NBA id first, then by a name that is unique in that list.
import csv, json, re, sys, unicodedata, collections
src = sys.argv[1] if len(sys.argv) > 1 else 'bd/ids.csv'
def norm(s): return re.sub(r'[^a-z ]', '', unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower().replace('-', ' ')).strip()
def iso(b):
    m = re.match(r'^(\d{1,2})/(\d{1,2})/(\d{4})$', b or '')
    return f'{m.group(3)}-{int(m.group(1)):02d}-{int(m.group(2)):02d}' if m else None
R = list(csv.DictReader(open(src, encoding='latin-1')))
byid, byname = {}, collections.defaultdict(set)
for r in R:
    d = iso(r['NBABirthDate']) or iso(r['BBRefBirthDate'])
    if not d: continue
    if r['NBAID'] not in ('', 'NA'): byid[r['NBAID']] = d
    for n in (r['NBAName'], r['BBRefName']):
        if n and n != 'NA': byname[norm(n)].add(d)
# newer players: the NBA player list in github.com/Data0726-nba/NBA-Dataset-Analysis-1947---Today- (data/Players_Clean.csv), keyed by NBA id
import os
for extra in ('bd/players_clean.csv', 'bd/players_2020.csv'):
    if os.path.exists(extra):
        for r in csv.DictReader(open(extra, encoding='utf-8-sig')):
            d = (r.get('birthDate') or '')[:10]
            if re.match(r'^\d{4}-\d{2}-\d{2}$', d) and r.get('personId') and r['personId'] not in byid: byid[r['personId']] = d
names = {}
for r in json.load(open('site/data/core.json'))['players']: names[str(r[0])] = r[1]
for f in ('history', 'big'):
    names.update(json.load(open(f'site/data/{f}.json'))['names'])
out = {}
for pid, n in names.items():
    d = byid.get(str(pid)) if int(pid) < 9000000 else None
    if not d:
        c = byname.get(norm(n))
        if c and len(c) == 1: d = next(iter(c))
    if d: out[pid] = d
json.dump({'src': 'github.com/djblechn-su/nba-player-team-ids and github.com/Data0726-nba/NBA-Dataset-Analysis-1947---Today-', 'players': out}, open('site/data/births.json', 'w'), separators=(',', ':'))
print(len(names), 'players,', len(out), 'with a birth date')
