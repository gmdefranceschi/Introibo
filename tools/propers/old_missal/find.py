import json,re,math,collections,sys,pickle
from difflib import SequenceMatcher
d=json.load(open('/home/claude/introibo/data/propers.json'));T=d['texts']
S=collections.defaultdict(list)
for f in d['forms']:
  for s,k in f['parts']: S[k].append((s,f['id']))
U={}
for k,rows in T.items():
  s=S[k][0][0] if S[k] else ''
  if s not in('collect','secret','postcommunion'): continue
  for i,r in enumerate(rows):
    if 'was' in r or 'la' not in r or re.match(r'(Per Dó|Per eú|Qui (tecum )?viv|Amen)',r['la']): continue
    U.setdefault(r['la'],dict(slot=s,form=S[k][0][1],old=r['en'],ref=r.get('ref'),keys=[]))['keys'].append((k,i))
SYN=dict(you='thee',your='thy',yours='thine',has='hath',does='doth',everlasting='eternal',ask='beseech')
def tk(s): return [SYN.get(w,w)[:5] for w in re.findall('[a-z]+',s.lower())]
import os;P=[(open(f'ocr/{n}.txt').read() if os.path.exists(f'ocr/{n}.txt') else '') for n in range(961)]
W=[];PG=[]
for n,t in enumerate(P):
  t=t.replace('-\n','')
  for w in re.findall(r'\S+',t): W.append(w);PG.append(n)
N=[(tk(w) or [''])[0] for w in W]
df=collections.Counter(N);tot=len(N)
idf={w:math.log(tot/(1+c)) for w,c in df.items()}
pos=collections.defaultdict(list)
for i,w in enumerate(N): pos[w].append(i)
# also lexicon from Latin
import sys;sys.path.insert(0,'/home/claude/drb/work')
Tl=pickle.load(open('/home/claude/drb/work/T.pkl','rb'))
import unicodedata
def nl(s):
    s=unicodedata.normalize('NFD',s.lower().replace('æ','ae').replace('ǽ','ae').replace('œ','oe')); s=''.join(c for c in s if c.isalpha() or c==' ')
    return [w.replace('j','i').replace('v','u')[:6] for w in s.split()]
byf=collections.defaultdict(list)
for (e,f),v in Tl.items():
  if v>.12 and len(e)>2: byf[f].append((e[:5],v))
def score(la,en):
  q=collections.defaultdict(float)
  for w in tk(en): 
    if idf.get(w,0)>4: q[w]=max(q[w],1)
  for f in nl(la):
    for e,v in byf.get(f,()):
      if idf.get(e,0)>4: q[e]=max(q[e],v)
  L=max(25,int(len(en.split())*1.15)); ev=[]
  for w,v in q.items():
    if len(pos[w])>4000: continue
    ev+=[(i,w,v*idf[w]) for i in pos[w]]
  ev.sort();cnt=collections.Counter();c=0;j=0;best=[]
  for a in range(len(ev)):
    i,w,v=ev[a]
    if cnt[w]==0:c+=v
    cnt[w]+=1
    while ev[j][0]<i-L:
      cnt[ev[j][1]]-=1
      if cnt[ev[j][1]]==0:c-=ev[j][2]
      j+=1
    best.append((c,ev[j][0],i))
  best.sort(reverse=True);full=sum(v*idf[w] for w,v in q.items() if w in idf) or 1
  out=[]
  for c,a,b in best:
    if all(abs(a-x[1])>60 for x in out): out.append((round(c/full,2),a,b,PG[a],PG[b]))
    if len(out)>=4: break
  return out
if __name__=='__main__':
  R={la:score(la,u['old']) for la,u in U.items()}
  pickle.dump((U,R,W,PG),open('hits2.pkl','wb'))
  h=collections.Counter(int(r[0][0]*10) for r in R.values() if r);print(len(R),sorted(h.items()))
  pages={p for r in R.values() for x in r[:2] if x[0]>r[0][0]*.75 for p in x[3:5]};print(len(pages))
