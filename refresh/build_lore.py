# Builds data/lore.json: league-history answers from every game result, completed seasons only.
import json, glob, gzip, sys, pandas as pd
from collections import defaultdict
SITE='/home/claude/site/data'; OLD='/home/claude/d/bg'; LAST=2026
G=[]  # season, date, home, away, hp, ap, playoff
for y in range(1950,1997):
    d=pd.read_csv(f'{OLD}/games_{y}.csv.gz')
    for r in d.itertuples(): 
        if pd.isna(r.home_pts) or pd.isna(r.away_pts): continue
        G.append((y,r.date,r.home,r.away,int(r.home_pts),int(r.away_pts),bool(r.playoffs),int(r.ot) if not pd.isna(r.ot) else 0))
for y in range(1997,LAST+1):
    L=json.load(open(f'{SITE}/logs-{y}.json'))
    for g in L['games']:
        if g[6] not in ('R','P') or g[4] is None or g[5] is None: continue
        G.append((y,g[1],g[2],g[3],int(g[4]),int(g[5]),g[6]=='P',None))
df=pd.DataFrame(G,columns=['y','date','h','a','hp','ap','po','ot'])
df=df[(df.hp!=df.ap)&(df.hp>20)&(df.ap>20)].copy()
print(len(df), df.groupby('y').size().loc[[1950,1960,1972,1996,1997,2016,2026]].to_dict())
print(sorted(set(df.h)|set(df.a)))
df.to_pickle('/tmp/allgames.pkl')

NAME={'AND':'Anderson Packers','ATL':'Atlanta Hawks','BAL':'Baltimore Bullets','BKN':'Brooklyn Nets','BLB':'Baltimore Bullets','BOS':'Boston Celtics','BUF':'Buffalo Braves','CAP':'Capital Bullets','CHA':'Charlotte Hornets','CHH':'Charlotte Hornets','CHI':'Chicago Bulls','CHP':'Chicago Packers','CHS':'Chicago Stags','CHZ':'Chicago Zephyrs','CIN':'Cincinnati Royals','CLE':'Cleveland Cavaliers','DAL':'Dallas Mavericks','DEN':'Denver Nuggets','DET':'Detroit Pistons','DNN':'Denver Nuggets','FTW':'Fort Wayne Pistons','GSW':'Golden State Warriors','HOU':'Houston Rockets','IND':'Indiana Pacers','INO':'Indianapolis Olympians','KCK':'Kansas City Kings','KCO':'Kansas City-Omaha Kings','LAC':'Los Angeles Clippers','LAL':'Los Angeles Lakers','MEM':'Memphis Grizzlies','MIA':'Miami Heat','MIL':'Milwaukee Bucks','MIN':'Minnesota Timberwolves','MLH':'Milwaukee Hawks','MNL':'Minneapolis Lakers','NJN':'New Jersey Nets','NOH':'New Orleans Hornets','NOJ':'New Orleans Jazz','NOK':'New Orleans/Oklahoma City Hornets','NOP':'New Orleans Pelicans','NYK':'New York Knicks','NYN':'New York Nets','OKC':'Oklahoma City Thunder','ORL':'Orlando Magic','PHI':'Philadelphia 76ers','PHO':'Phoenix Suns','PHW':'Philadelphia Warriors','PHX':'Phoenix Suns','POR':'Portland Trail Blazers','ROC':'Rochester Royals','SAC':'Sacramento Kings','SAS':'San Antonio Spurs','SDC':'San Diego Clippers','SDR':'San Diego Rockets','SEA':'Seattle SuperSonics','SFW':'San Francisco Warriors','SHE':'Sheboygan Red Skins','STB':'St. Louis Bombers','STL':'St. Louis Hawks','SYR':'Syracuse Nationals','TOR':'Toronto Raptors','TRI':'Tri-Cities Blackhawks','UTA':'Utah Jazz','VAN':'Vancouver Grizzlies','WAS':'Washington Wizards','WAT':'Waterloo Hawks','WSB':'Washington Bullets','WSC':'Washington Capitols'}
def nm(t,y):
    if t=='CHA' and 2005<=y<=2014: return 'Charlotte Bobcats'
    if t=='LAC' and y<=1984 and False: return NAME[t]
    return NAME.get(t,t)
FR={'BAL':'WAS','BUF':'LAC','CAP':'WAS','CHH':'CHA','CHP':'WAS','CHZ':'WAS','CIN':'SAC','FTW':'DET','KCK':'SAC','KCO':'SAC','MLH':'ATL','MNL':'LAL','NJN':'BKN','NYN':'BKN','NOH':'NOP','NOK':'NOP','NOJ':'UTA','PHO':'PHX','PHW':'GSW','ROC':'SAC','SDC':'LAC','SDR':'HOU','SEA':'OKC','SFW':'GSW','STL':'ATL','SYR':'PHI','TRI':'ATL','VAN':'MEM','WSB':'WAS'}
szn=lambda y: f"{y-1}-{str(y)[2:]}"
MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
def dt(s): y,m,d=str(s)[:10].split('-'); return f"{MON[int(m)-1]} {int(d)}, {y}"
df['w']=df.h.where(df.hp>df.ap,df.a); df['l']=df.h.where(df.hp<df.ap,df.a); df['wp']=df[['hp','ap']].max(axis=1); df['lp']=df[['hp','ap']].min(axis=1); df['m']=df.wp-df.lp
reg=df[~df.po]; po=df[df.po]
W=reg.groupby(['y','w']).size(); Lo=reg.groupby(['y','l']).size()
REC={}
for (y,t) in set(W.index)|set(Lo.index): REC[(y,t)]=(int(W.get((y,t),0)),int(Lo.get((y,t),0)))
pct=lambda y,t: REC[(y,t)][0]/max(1,sum(REC[(y,t)])) if (y,t) in REC else None
rs=lambda y,t: '%d-%d'%REC[(y,t)] if (y,t) in REC else ''
out={}
# champions and series
SER=[]
for y,d in po.groupby('y'):
    d=d.sort_values('date'); s=defaultdict(lambda:[0,0,None])
    for g in d.itertuples():
        k=tuple(sorted((g.h,g.a))); s[k][0 if g.w==k[0] else 1]+=1; s[k][2]=g.date
    for k,(a,b,last) in s.items():
        if a==b: continue
        w,l=(k[0],k[1]) if a>b else (k[1],k[0]); SER.append((y,w,l,max(a,b),min(a,b),last))
SER=pd.DataFrame(SER,columns=['y','w','l','ww','lw','last'])
fin=SER.sort_values('last').groupby('y').tail(1).sort_values('y',ascending=False)
out['champs']={'title':'NBA champions','kicker':f'Every season, {szn(1950)} to {szn(LAST)}','cols':['Season','Champion','Record','Beat','Series'],'rows':[[szn(r.y),nm(r.w,r.y),rs(r.y,r.w),nm(r.l,r.y),f'{r.ww}-{r.lw}'] for r in fin.itertuples()],'by':{int(r.y):[nm(r.w,r.y),nm(r.l,r.y),f'{r.ww}-{r.lw}',rs(r.y,r.w)] for r in fin.itertuples()},'code':{int(r.y):r.w for r in fin.itertuples()}}
tc=defaultdict(list)
for r in fin.itertuples(): tc[FR.get(r.w,r.w)].append(r.y)
T=sorted(tc.items(),key=lambda x:(-len(x[1]),-max(x[1])))
out['titles']={'title':'Most NBA championships','kicker':f'By franchise, {szn(1950)} to {szn(LAST)}','cols':['Franchise','Titles','Most recent','Seasons'],'rows':[[NAME[t],len(ys),szn(max(ys)),', '.join(str(y) for y in sorted(ys))] for t,ys in T],'note':'Counted from 1949-50, the first season under the NBA name, so the Minneapolis Lakers’ 1949 title and the two earlier BAA champions are not included. Relocated teams are counted with their current franchise.'}
# playoff series upsets
U=[]
for r in SER.itertuples():
    a,b=pct(r.y,r.w),pct(r.y,r.l)
    if a is None or b is None or r.ww<3 or a>=b: continue
    U.append((b-a,r))
U.sort(key=lambda x:-x[0])
out['upsets']={'title':'Biggest playoff upsets','kicker':f'By regular-season record gap, {szn(1950)} to {szn(LAST)}','cols':['Season','Winner','Record','Beat','Record','Series','Wins gap'],'rows':[[szn(r.y),nm(r.w,r.y),rs(r.y,r.w),nm(r.l,r.y),rs(r.y,r.l),f'{r.ww}-{r.lw}',REC[(r.y,r.l)][0]-REC[(r.y,r.w)][0]] for g,r in U[:25]],'note':'An upset here means the team with the worse regular-season record won the series, ranked by the gap in winning percentage. There are no betting lines in the data, so this measures record, not what oddsmakers expected. Series decided by three or more wins.'}
# single-game upsets, regular season
R2=reg[reg.y>=1950].copy(); R2['pw']=[pct(y,t) for y,t in zip(R2.y,R2.w)]; R2['pl']=[pct(y,t) for y,t in zip(R2.y,R2.l)]; R2['gap']=R2.pl-R2.pw
R2['gw']=[sum(REC[(y,t)]) for y,t in zip(R2.y,R2.w)]; R2=R2[(R2.gw>=50)].sort_values(['gap','m'],ascending=False).head(25)
out['gupsets']={'title':'Biggest regular-season upsets','kicker':f'By final record gap, {szn(1950)} to {szn(LAST)}','cols':['Date','Winner','Final record','Beat','Final record','Score'],'rows':[[dt(r.date),nm(r.w,r.y),rs(r.y,r.w),nm(r.l,r.y),rs(r.y,r.l),f'{r.wp}-{r.lp}'] for r in R2.itertuples()],'note':'Ranked by the gap between the two teams’ final records that season, so it shows the worst teams beating the best ones. No betting lines are in the data.'}
def gt(d,n=25): return [[dt(r.date),nm(r.w,r.y),nm(r.l,r.y),f'{r.wp}-{r.lp}',int(r.m),'Playoffs' if r.po else 'Regular season'] for r in d.head(n).itertuples()]
C=['Date','Winner','Loser','Score','Margin','Type']
out['blowouts']={'title':'Biggest blowouts','kicker':f'Largest winning margins, {szn(1950)} to {szn(LAST)}','cols':C,'rows':gt(df.sort_values(['m','date'],ascending=[False,True]))}
df['tot']=df.hp+df.ap
C2=['Date','Winner','Loser','Score','Total','Type']
tt=lambda d,n=25: [[dt(r.date),nm(r.w,r.y),nm(r.l,r.y),f'{r.wp}-{r.lp}',int(r.tot),'Playoffs' if r.po else 'Regular season'] for r in d.head(n).itertuples()]
out['highest']={'title':'Highest-scoring games','kicker':f'Most combined points, {szn(1950)} to {szn(LAST)}','cols':C2,'rows':tt(df.sort_values(['tot','date'],ascending=[False,True])),'note':'Overtime games are included; the data does not flag overtime for every era, so it is not shown.'}
out['lowest']={'title':'Lowest-scoring games','kicker':f'Fewest combined points since the shot clock, {szn(1955)} to {szn(LAST)}','cols':C2,'rows':tt(df[df.y>=1955].sort_values(['tot','date'],ascending=[True,True])),'note':'Counted from 1954-55, the first season with the 24-second shot clock.'}
out['teamhigh']={'title':'Most points by a team in a game','kicker':f'{szn(1950)} to {szn(LAST)}','cols':['Date','Team','Opponent','Score','Type'],'rows':[[dt(r.date),nm(r.w,r.y),nm(r.l,r.y),f'{r.wp}-{r.lp}','Playoffs' if r.po else 'Regular season'] for r in df.sort_values(['wp','date'],ascending=[False,True]).head(25).itertuples()]}
# streaks within a regular season
ST={'W':[],'L':[]}
tg=pd.concat([reg.assign(t=reg.h,won=reg.hp>reg.ap),reg.assign(t=reg.a,won=reg.ap>reg.hp)]).sort_values(['y','t','date'])
for (y,t),d in tg.groupby(['y','t']):
    cur=None;n=0;s=None
    for won,date in list(zip(d.won,d.date))+[(None,None)]:
        if won==cur and won is not None: n+=1;e=date
        else:
            if cur is not None and n>=10: ST['W' if cur else 'L'].append((n,y,t,s,e))
            cur=won;n=1;s=date;e=date
for k,ti in (('W','Longest winning streaks'),('L','Longest losing streaks')):
    A=sorted(ST[k],key=lambda x:(-x[0],x[3]))[:20]
    out['wstreak' if k=='W' else 'lstreak']={'title':ti,'kicker':f'Within one regular season, {szn(1950)} to {szn(LAST)}','cols':['Team','Season','Games','From','To','Final record'],'rows':[[nm(t,y),szn(y),n,dt(s),dt(e),rs(y,t)] for n,y,t,s,e in A],'note':'Streaks are counted inside a single regular season, so runs that carried over from one season to the next are split.'}
RR=[(w/(w+l),y,t,w,l) for (y,t),(w,l) in REC.items() if w+l>=50]
for k,ti,rev in (('best','Best regular-season records',True),('worst','Worst regular-season records',False)):
    A=sorted(RR,key=lambda x:(-x[0] if rev else x[0],x[1]))[:20]
    out[k]={'title':ti,'kicker':f'By winning percentage, {szn(1950)} to {szn(LAST)}','cols':['Team','Season','Record','Win %'],'rows':[[nm(t,y),szn(y),f'{w}-{l}',f'{p:.3f}'.lstrip('0')] for p,y,t,w,l in A],'note':'Seasons of at least 50 games. A few early-1950s records include a tiebreaker game that the source files count with the regular season.'}
# every team's record in every season, keyed by today's franchise code, and all-time head-to-head by franchise
rec=defaultdict(dict)
for (y,t),(w,l) in REC.items(): rec[int(y)][FR.get(t,t)]=[w,l,nm(t,y)]
out['rec']={str(y):v for y,v in sorted(rec.items())}
H=defaultdict(lambda:[0,0,0,0])
for g in df.itertuples():
    a,b=FR.get(g.w,g.w),FR.get(g.l,g.l)
    if a==b: continue
    k='|'.join(sorted((a,b))); i=(0 if a<b else 1)+(2 if g.po else 0); H[k][i]+=1
out['h2h']=dict(H)
out['through']=szn(LAST)
json.dump(out,open(f'{SITE}/lore.json','w'),separators=(',',':'),ensure_ascii=False)
import os; print(os.path.getsize(f'{SITE}/lore.json'))
for k in ('titles','upsets','gupsets','blowouts','highest','lowest','teamhigh','wstreak','lstreak','best','worst'):
    print('==',k); [print('  ',r) for r in out[k]['rows'][:6]]
print(out['champs']['rows'][:3], out['champs']['by'][2016])
