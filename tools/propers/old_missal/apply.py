import json,re,shutil,collections
import find as F, seq
ks=list(F.U); d=F.d; T=d['texts']
ans={}
for l in open('a1.txt'):
  if '|' in l:
    i,t=l.rstrip('\n').split('|',1); ans[int(i)]=t
def res(i):
  t=ans[i]
  return res(int(t[1:])) if t.startswith('=') else t
END=" liveth and reigneth in the unity of the Holy Ghost, God, world without end."
def concl(la):
  g="the same Holy Ghost" if 'ejúsdem' in la else "the Holy Ghost"
  e=f" liveth and reigneth in the unity of {g}, God, world without end."
  if la.startswith('Per Dó'): x="Through our Lord Jesus Christ Thy Son, who with Thee"+e
  elif la.startswith('Per eú'): x="Through the same our Lord Jesus Christ Thy Son, who with Thee"+e
  elif la.startswith('Qui tecum'): x="Who with Thee"+e
  elif la.startswith('Qui vivis'): x=f"Who livest and reignest with God the Father in the unity of {g}, God, world without end."
  else: raise Exception(la)
  return x+(" Amen." if la.rstrip().endswith('Amen.') else "")
NOTE={'+':"Not in the old missal: translated for this app.",'~':"Adapted from the old missal to match the Latin."}
cnt=collections.Counter();left=[]
ix={la:i for i,la in enumerate(ks)}
slot={k:v[0][0] for k,v in F.S.items() if v}
FIXLA={'Bapísta':'Baptísta','exsulatióne':'exsultatióne','cántimus':'cánimus','súpplici confessione':'súpplici confessióne'}
for k,rows in T.items():
  s=slot.get(k)
  if not s: continue
  for r in rows:
    la=r.get('la')
    if not la: continue
    if 'was' in r: r.pop('was');cnt['sample']+=1;continue
    if s in('collect','secret','postcommunion'):
      if la.startswith('Amen'): r['en']='Amen.';continue
      if re.match(r'(Per Dó|Per eú|Qui (tecum )?viv)',la) : r['en']=concl(la);cnt['ending']+=1;continue
      i=ix.get(la)
      if i is None or i not in ans: left.append((k,la[:50],r['en'][:50]));continue
      t=res(i); m=None
      if t[0] in '+~': m=NOTE[t[0]];t=t[1:]
      if la.startswith('Orémus'): t='Let us pray. '+t
      r['en']=t;cnt['prayer'+(' own' if m==NOTE['+'] else ' adapted' if m else '')]+=1
      if m: r['note']=m
      else: r.pop('note',None)
    elif s=='preface':
      for a,b in FIXLA.items():
        if a in la: la=la.replace(a,b);r['la']=la;cnt['latin typo']+=1
      hit=[x for x in seq.ROW if la.startswith(x[0])]
      if not hit:
        tail=la.split('ætérne Deus: ',1)[1]
        hit=[x for x in seq.PRE if tail.startswith(x[0])]
      _,en,m=hit[0]; r['en']=en;cnt['preface']+=1
      if m:r['note']=m
    elif s=='communicantes': r['en'],r['note']=seq.com(la);cnt[s]+=1
    elif s=='hancigitur': r['en'],_=seq.hanc(la);cnt[s]+=1
    elif s=='quipridie': r['en']=seq.PRID;cnt[s]+=1
    elif s=='gradual':
      for a,en in seq.SEQ.items():
        if la.startswith(a):
          r['en']=en;cnt['sequence']+=1
          if a=='Víctimæ pascháli': r['note']='The sequence is translated for this app: the verses in the old missal are too free to follow the Latin.'
          break
d['english']="Scripture: Douay-Rheims Bible, Challoner revision. Prayers: The Roman Missal adapted to the use of the laity, Burns and Oates, 1919 or later."
json.dump(d,open('/home/claude/introibo/data/propers.json','w'),ensure_ascii=False,separators=(',',':'))
print(cnt);print(len(left));[print(x) for x in left if not re.search('Lesson|Alleluia',x[2])]
