from parse import *
def chosen():
  files=sorted(glob.glob('/home/claude/gen/out/*.html')); recs=[]
  for f in files:
    b=f.split('/')[-1][:-5]; ymd,n=b[:10],b[-1]; t,r=load(f); recs.append((ymd,n,t,r))
  main=lambda t: re.split(r' (?:Dies Octavæ )?I{1,3}V?\. classis',t)[0]
  sun={main(t) for y,n,t,r in recs if D.date.fromisoformat(y).weekday()==6}
  out=[]
  for y,n,t,r in recs:
    if 'Feria Sexta in Passione' in t or 'Sabbato Sancto' in t or 'De missa chrismatis' in t: continue
    wk=D.date.fromisoformat(y).weekday()
    m=re.search(r' (I{1,3}V?)\. classis',t); cl=m and m[1]
    if n!='1' and not(y[5:] in('12-25','11-02','11-03') or 'Cœna Domini' in t): continue
    if wk==6 or cl=='I' or main(t) in sun: out.append((y,n,main(t),t,cl,r))
  return out
