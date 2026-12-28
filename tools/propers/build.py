import sys,json,hashlib,math,unicodedata
sys.path.insert(0,'/home/claude/gen')
from choose import *
SLOT={'Introitus':'introit','Oratio':'collect','Lectio':'epistle','Graduale':'gradual','Allelúja.':'gradual','Evangelium':'gospel','Offertorium':'offertory','Secreta':'secret','Prefatio':'preface','Communio':'communion','Postcommunio':'postcommunion'}
stats=collections.Counter(); warn=[]
def fix(s,la):
    s=re.sub(r'\s*✠\s*',' ✠ ',re.sub(r'(?<!\w)\+(?!\w)','✠',s)); s=re.sub(r'\s+',' ',s).strip()
    s=re.sub(r'\s+([,.;:!?])',r'\1',s)
    return s.replace('* ','').replace('†','').replace('_','').replace('~','')
def lines(ls,la):
    """-> list of (who, ref, text)"""
    out=[];ref=None
    for x in ls:
        m=re.fullmatch(r'((?:⟦[^⟧]*⟧\s*)+)',x)
        if m:
            r=' '.join(re.findall(r'⟦\s*([^⟧]*?)\s*⟧',x)); ref=(ref+'. ' if ref else '')+r; continue
        who=None
        m=re.match(r'⟦(℣\.|℟\.|S\.|Ant\. ?|V\.|R\.)⟧\s*',x)
        if m: who={'℣':'V','V':'V','℟':'R','R':'R'}.get(m[1][0]); x=x[m.end():]
        if re.fullmatch(r'(?:[1-4] )?[A-Z][a-z]+\.? \d+[:.][\d,;: -]+\.?',x): ref=x; continue
        x=re.sub(r'⟦\s*([^⟧]*?)\s*⟧',r'(\1)',x)
        out.append([who,ref,fix(x,la)]); ref=None
    if ref: out.append([None,ref,''])
    return out
norm=lambda w:''.join(c for c in unicodedata.normalize('NFD',w.lower()) if not unicodedata.combining(c)).replace('j','i')
def names(s):
    return {norm(w)[:4] for w in re.findall(r"(?<![.?!:“‘«] )(?<!^)\b[A-ZÆŒ][\w]{3,}",s)}-{'lord','thou','whom','domi','deus','chri','iesu','your','spir'}
def sents(s):
    p=re.split(r'(?:(?<=[.?!])|(?<=[.?!][”’»]))\s+(?=[“‘«(]?[A-ZÆŒÁÉÍÓÚÝǼ])',s)
    return [x for x in p if x.strip()]
MARKS={'In diébus illis: Ecce, ego Joánnes vidi':[('Et audívi númerum','And I heard the number'),('Post hæc vidi','After this I saw'),('Et omnes Angeli','And all the angels')],'Fratres: Grátias ágimus Deo Patri, qui dignos':[('Et ipse est caput','Again, He is')]}
def align(a,b):
    for k,ms in MARKS.items():
        if a.startswith(k):
            A=[0]+[a.index(x) for x,_ in ms]+[len(a)]; B=[0]+[b.index(y) for _,y in ms]+[len(b)]
            return [(a[A[i]:A[i+1]].strip(),b[B[i]:B[i+1]].strip()) for i in range(len(A)-1)]
    return align0(a,b)
def align0(a,b):
    """Match two long texts passage by passage by relative length and shared names."""
    A,B=sents(a),sents(b); n,m=len(A),len(B)
    if n<2 or m<2: return [(a,b)]
    r=len(b)/len(a); best={(0,0):(0,None)}
    NA=[names(x) for x in A]; NB=[names(x) for x in B]
    for i in range(n+1):
        for j in range(m+1):
            if (i,j) not in best: continue
            c0=best[(i,j)][0]
            for di,dj,pen in((1,1,0),(1,2,1.2),(2,1,1.2),(2,2,2.4),(1,3,3),(3,1,3),(2,3,3.6),(3,2,3.6),(1,4,5),(4,1,5)):
                if i+di>n or j+dj>m: continue
                x=sum(map(len,A[i:i+di]))*r; y=sum(map(len,B[j:j+dj]))
                d=(x-y)/math.sqrt((x+y)/2*6+1)
                na=set().union(*NA[i:i+di]); nb=set().union(*NB[j:j+dj])
                c=c0+min(d*d/2,12)+pen-1.5*len(na&nb)+0.6*len(na^nb)
                k=(i+di,j+dj)
                if k not in best or c<best[k][0]: best[k]=(c,(i,j))
    if (n,m) not in best: return [(a,b)]
    path=[];k=(n,m)
    while best[k][1] is not None: p=best[k][1]; path.append((p,k)); k=p
    out=[(' '.join(A[p[0]:q[0]]),' '.join(B[p[1]:q[1]])) for p,q in reversed(path)]
    # a passage whose two sides differ too much in length joins its better neighbour
    bad=lambda p:not .55<len(p[1])/max(1,len(p[0])*r)<1.8 and len(p[0])>25 or not p[0] or not p[1]
    while len(out)>1 and any(map(bad,out)):
        i=next(i for i,p in enumerate(out) if bad(p)); c=[]
        for j in(i-1,i+1):
            if 0<=j<len(out):
                lo,hi=min(i,j),max(i,j); g=(out[lo][0]+' '+out[hi][0],out[lo][1]+' '+out[hi][1]); c.append((abs(math.log(len(g[1])/(len(g[0])*r))),lo,g))
        _,lo,g=min(c); out[lo:lo+2]=[g]
    # keep passages long enough to follow
    res=[]
    for x,y in out:
        if res and (len(res[-1][0])<130 or len(x)<45): res[-1]=(res[-1][0]+' '+x,res[-1][1]+' '+y)
        else: res.append((x,y))
    return res
def pairup(a,b,tag):
    a,b=lines(a,1),lines(b,0)
    drop=lambda L:[x for x in L if x[2] or x[1]]
    a,b=drop(a),drop(b)
    b=[x for x in b if not(len(x[2])>25 and any(x[2]==q[2] for q in a))]
    for x in b:
        x[2]=re.sub('[Aa]llelúja',lambda m:'Alleluia' if m[0][0]=='A' else 'alleluia',x[2])
        if x[2].strip()=='per Dominum': x[2]=PERDOM
    # a rubric with no text after it stands alone
    if 'Quarta Hebdomadæ Sanctæ|Oratio' in tag:
        i=next(i for i,x in enumerate(b) if x[2].startswith('Thus sayeth')); b.insert(i+1,['R',None,'Thanks be to God.'])
    i=next((i for i,x in enumerate(b) if x[2].startswith('Praise the Lord, all you nations;') and ' For steadfast' in x[2]),None)
    if i is not None and any(x[2].startswith('Quóniam confirmáta') for x in a):
        p,q=b[i][2].split(' For steadfast'); b[i][2]=p; b.insert(i+1,['V',None,'For steadfast'+q])
    tx=lambda L:[x for x in L if x[2]]
    if tx(a) and tx(b) and re.match('Allel',tx(b)[0][2]) and len(tx(b)[0][2])<22 and not re.search('allel',tx(a)[0][2],re.I): b.remove(tx(b)[0])
    if len(tx(a))!=len(tx(b)):
        stats['uneven']+=1
        ra=[x for x in a if not x[2]]
        for l in(a,b): l[:]=tx(l)
        while abs(len(a)-len(b)) and len(max(a,b,key=len)[-1][2])<9: l=max(a,b,key=len); l[-2][2]+=' '+l[-1][2]; l.pop()
    if len(a)!=len(b):
        for s,l in((a,b),(b,a)):
            while len(l)>len(s) and len(s)>1 and len(l[-1][2])<9: l[-2][2]+=' '+l[-1][2]; l.pop()
        while len(a)!=len(b):
            l=a if len(a)>len(b) else b
            i=next((i for i,x in enumerate(l) if not x[2] and len(l)>1),None)
            if i is None: break
            l.pop(i)
    if len(a)!=len(b):
        stats['uneven']+=1; warn.append((tag,len(a),len(b)))
        a,b=[x for x in a if x[2]],[x for x in b if x[2]]
        seg=linealign(a,b); J=lambda L:'\n'.join(x[2] for x in L); F=lambda L,i:next((x[i] for x in L if x[i]),None)
        a,b=[[F(p,0),F(p,1),J(p)] for p,q in seg],[[F(q,0),F(q,1),J(q)] for p,q in seg]
    rows=[]
    for (w,r,x),(w2,r2,y) in zip(a,b):
        ref=r2 or r
        if not x and not y: rows.append({'kind':'rubric','en':ref}); continue
        for k,(p,q) in enumerate(align(x,y) if len(x)>330 and '\n' not in x else [(x,y)]):
            rows.append({'who':w or w2,'ref':ref if k==0 else None,'la':p,'en':q})
    rows2=[]
    for z in rows:
        q=rows2[-1] if rows2 else None
        if q and q.get('la','') in('Orémus.','Orémus') and z.get('la'): z['la']='Orémus. '+z['la']; z['en']='Let us pray. '+z['en']; rows2[-1]=z
        else: rows2.append(z)
    rows=rows2
    # join the short lines of a sequence into stanzas
    out=[]
    for z in rows:
        q=out[-1] if out else None
        if q and z.get('la') and q.get('la') and not z['who'] and not q['who'] and not z['ref'] and len(z['la'])<48 and len(q['la'].split('\n')[-1])<48 and not re.search(r'[.!?]$',q['la']) and q['la'].count('\n')<5 and z['la']!='Amen.':
            q['la']+='\n'+z['la']; q['en']+='\n'+z['en']
        else: out.append(z)
    return [{k:v for k,v in z.items() if v} for z in out]
def linealign(a,b):
    n,m=len(a),len(b); R=sum(len(x[2]) for x in b)/max(1,sum(len(x[2]) for x in a)); best={(0,0):(0,None)}
    dg=lambda x:set(re.findall(r'\d+',x[1] or ''))
    for i in range(n+1):
        for j in range(m+1):
            if (i,j) not in best: continue
            for di in(1,2,3):
                for dj in(1,2,3):
                    if i+di>n or j+dj>m or (di>1 and dj>1): continue
                    x=sum(len(t[2]) for t in a[i:i+di])*R; y=sum(len(t[2]) for t in b[j:j+dj])
                    alle=lambda t:len(re.findall('allel',t,re.I))
                    c=best[(i,j)][0]+min((x-y)**2/((x+y)*3+1),15)+1.0*(di+dj-2)+1.5*(a[i][0]!=b[j][0])+4*(('Sequentia' in (a[i][1] or ''))!=('Sequentia' in (b[j][1] or '')))-1.5*len(dg(a[i])&dg(b[j]))+1.5*abs(sum(alle(t[2]) for t in a[i:i+di])-sum(alle(t[2]) for t in b[j:j+dj]))
                    k=(i+di,j+dj)
                    if k not in best or c<best[k][0]: best[k]=(c,(i,j))
    if (n,m) not in best: return [(a,b)]
    k=(n,m);out=[]
    while best[k][1] is not None: p=best[k][1]; out.append((a[p[0]:k[0]],b[p[1]:k[1]])); k=p
    return out[::-1]
PERDOM='Through Jesus Christ, thy Son our Lord, Who liveth and reigneth with thee, in the unity of the Holy Ghost, God, world without end.'
pool={}
def put(rows):
    k=hashlib.sha1(json.dumps(rows,ensure_ascii=False,sort_keys=True).encode()).hexdigest()[:8]; pool[k]=rows; return k
ORD=[l for p in json.load(open('/home/claude/introibo/data/ordinary.json'))['parts'] if p['id']=='canon' for l in p['lines'] if l['kind']=='text']
def splice(s,a,b):
    """Set the proper insertion into the full prayer of the Canon."""
    bare=lambda L:' '.join(x[2] for x in lines(L,1) if x[2])
    x,y=bare(a),bare(b)
    if s=='communicantes':
        o=next(l for l in ORD if l['la'].startswith('Communicántes'))
        i,j=o['la'].index('et beatórum Apostolórum'),o['en'].index('as also of the blessed Apostles') if 'as also of the blessed Apostles' in o['en'] else o['en'].index('blessed Apostles')
        tail=o['en'][j:]; tail=tail if tail.startswith('as also') else 'and of Thy '+tail
        return [{'la':x+' '+o['la'][i:],'en':y+' '+tail}]
    o=next(l for l in ORD if l['la'].startswith('Hanc ígitur'))
    k='famíliæ tuæ,'; i=o['la'].index(k)+len(k); e='Thy whole family'; j=o['en'].index(e)+len(e)
    return [{'la':o['la'][:i]+' '+x.rstrip(' ,:')+','+o['la'][i:],'en':o['en'][:j]+', '+y.rstrip(' ,:;')+o['en'][j:]}]
def cleantitle(t):
    t=re.sub(r'\s+(I{1,3}|IV|V)\. (Augusti|Septembris|Octobris|Novembris)$','',t); return t.strip()
def formulary(m,r):
    f={'parts':[]};last=None
    for (h,a),(k,b) in r:
        if h in('Gloria','Credo'):
            if any('omit' in x for x in a): f['no'+h]=True
            continue
        if h=='Oratio' and k=='COLLECT': continue
        if h in SLOT:
            s=SLOT[h]
            if 'Cœna Domini' in m and s=='gospel':
                i=next(i for i,x in enumerate(a) if x.startswith('⟦S.⟧')); a,b=a[:i+1],b[:i+1]
            if s in('collect','postcommunion','secret') and a and a[0].startswith('Orémus'): pass
            f['parts'].append([s,put(pairup(a,b,m+'|'+h))]); last=s
        elif h is None and last=='preface' and a:
            t=re.sub('⟦[^⟧]*⟧','',' '.join(a)).strip()
            if 'Cœna Domini' in m: continue
            if 'in primis gloriósæ' in t and 'diem' not in t[:60] and 'noctem' not in t[:60]: continue
            s='communicantes' if 'Communicántes' in t else 'hancigitur' if ('Hanc' in t or 'quam tibi offérimus' in t) else None
            if s: f['parts'].append([s,put(splice(s,a,b))])
            else: warn.append(('UNPLACED '+m,t[:80],''))
        elif h=='Pange Lingua' and 'Cœna Domini' in m:
            g=lambda L,p:next(fix(x,1) for x in L if x.startswith(p))
            f['parts'].append(['communicantes',put([{'la':fix(' '.join(a[:3]),1).replace('beati Ioseph, eiusdem Virginis','beáti Joseph, ejúsdem Vírginis'),'en':fix(' '.join(b[:3]),0)}])])
            f['parts'].append(['hancigitur',put([{'la':g(a,'Hanc ígitur'),'en':g(b,'We therefore')}])])
            f['parts'].append(['quipridie',put([{'la':g(a,'Qui prídie'),'en':g(b,'Who, the day')}])])
        else: stats['skipped '+str(h)]+=1
    if 'Cœna Domini' in m:
        X='Through Jesus Christ, thy Son our Lord, Who liveth and reigneth with thee, in the unity of the Holy Ghost, God, world without end.'
        P='Per Dóminum nostrum Jesum Christum, Fílium tuum: qui tecum vivit et regnat in unitáte Spíritus Sancti, Deus, per ómnia sǽcula sæculórum.'
        q=lambda l,n:[x.strip() for x in re.search(r'^\['+n+r'\]\n(.*?)(?=^\[|\Z)',open(f'/home/claude/gen/web/www/missa/{l}/Tempora/Quad6-4.txt',encoding='utf8').read(),re.S|re.M)[1].split('\n') if x.strip()]
        f['parts'].append(['communion',put([{'ref':'John 13:12, 13, 15','la':q('Latin','Communio')[1],'en':q('English','Communio')[1]}])])
        f['parts'].append(['postcommunion',put([{'la':'Orémus. '+q('Latin','Postcommunio')[0],'en':'Let us pray. '+q('English','Postcommunio')[0]},{'la':P,'en':X},{'who':'R','la':'Amen.','en':'Amen.'}])])
    return f
C=chosen(); forms=collections.OrderedDict(); cal=collections.OrderedDict(); sig={}
for y,n,m,t,cl,r in C:
    mt=cleantitle(m); com=re.search(r'Commemoratio: (.*)$',t); f=formulary(mt,r); f['class']=cl
    base=norm(mt); base=re.sub(r'[^a-z0-9]+','-',base.replace('æ','ae').replace('œ','oe')).strip('-')
    key=json.dumps(f,sort_keys=True)
    if (base,key) not in sig:
        k=sum(1 for x in sig if x[0]==base); i=base+(f'-{k+1}' if k else ''); sig[(base,key)]=i
        f['title']=mt
        forms[i]=f
    cal.setdefault(y,[]).append(sig[(base,key)])
if __name__=='__main__':
    print(len(forms),'formularies',len(pool),'texts',len(cal),'dates'); print(stats)
    json.dump({'forms':forms,'pool':pool,'cal':cal},open('/home/claude/gen/built.json','w'),ensure_ascii=False)
    al=lambda t:len(re.findall('allel',t or '',re.I)); dg=lambda t:re.findall(r'\d+',t or '')
    where={k:(i,s) for i,f in forms.items() for s,k in f['parts']}
    for k,rows in pool.items():
        for n,z in enumerate(rows):
            x,y=z.get('la',''),z.get('en','')
            if z.get('kind'): print('RUBRIC',where[k],y[:90]); continue
            if not x or not y: print('EMPTY',where[k],z)
            q=len(y)/max(1,len(x))
            if (len(x)>40 and not .62<q<2.1) or abs(al(x)-al(y))>1 or (al(x)>0)!=(al(y)>0): print('CHECK',where[k],n,round(q,2),x[:80].replace('\n','/'),'||',y[:80].replace('\n','/'))
            if x==y and len(x)>12: print('SAME',where[k],x[:60])
    for i in ['dominica-resurrectionis']:
        for s,k in forms[i]['parts']:
            if s in('gradual','communicantes','hancigitur'): [print('  ',s,z.get('who','-'),z.get('ref',''),'|',z['la'],'||',z['en']) for z in pool[k]]
