import io,contextlib
with contextlib.redirect_stdout(io.StringIO()): from build import *
ORDN='First Second Third Fourth Fifth Sixth Seventh Eighth Ninth Tenth Eleventh Twelfth Thirteenth Fourteenth Fifteenth Sixteenth Seventeenth Eighteenth Nineteenth Twentieth Twenty-first Twenty-second Twenty-third Twenty-fourth'.split()
ROM={x:i for i,x in enumerate('I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX XXI XXII XXIII XXIV'.split())}
T={'Dominica Infra Octavam Nativitatis':('Sunday within the Octave of Christmas',0),'Die Octavæ Nativitatis Domini':('Octave Day of Christmas, 1 January',0),'Sanctissimi Nominis Jesu':('The Holy Name of Jesus',0),'In Epiphania Domini':('Epiphany',0),
'Sanctæ Familiæ Jesu Mariæ Joseph':('The Holy Family',0),'In Commemoratione Baptismatis Domini Nostri Jesu Christi':('The Baptism of the Lord',0),'Dominica in Septuagesima':('Septuagesima Sunday',1),'Dominica in Sexagesima':('Sexagesima Sunday',1),'Dominica in Quinquagesima':('Quinquagesima Sunday',1),
'Feria IV Cinerum':('Ash Wednesday',1),'Dominica de Passione':('Passion Sunday',1),'Dominica II Passionis seu in Palmis':('Palm Sunday',2),'Feria Secunda Hebdomadæ Sanctæ':('Monday of Holy Week',2),'Feria Tertia Hebdomadæ Sanctæ':('Tuesday of Holy Week',2),'Feria Quarta Hebdomadæ Sanctæ':('Wednesday of Holy Week',2),
'Feria Quinta in Cœna Domini':('Holy Thursday, evening Mass',2),'Dominica Resurrectionis':('Easter Sunday',2),'Die II infra octavam Paschæ':('Easter Monday',2),'Die III infra octavam Paschæ':('Easter Tuesday',2),'Die IV infra octavam Paschæ':('Easter Wednesday',2),'Die V infra octavam Paschæ':('Easter Thursday',2),'Die VI infra octavam Paschæ':('Easter Friday',2),
'Sabbato in Albis':('Easter Saturday',2),'Dominica in Albis in Octava Paschæ':('Low Sunday',3),'In Ascensione Domini':('Ascension',3),'Dominica post Ascensionem':('Sunday after the Ascension',3),'Sabbato in Vigilia Pentecostes':('Vigil of Pentecost',3),'Dominica Pentecostes':('Pentecost Sunday',3),'Die II infra octavam Pentecostes':('Pentecost Monday',3),'Die III infra octavam Pentecostes':('Pentecost Tuesday',3),
'Feria Quarta Quattuor Temporum Pentecostes':('Ember Wednesday of Pentecost',3),'Die Quinta infra octavam Pentecostes':('Pentecost Thursday',3),'Feria Sexta Quattuor temporum Pentecostes':('Ember Friday of Pentecost',3),'Sabbato Quattuor Temporum Pentecostes':('Ember Saturday of Pentecost',3),
'Dominica Sanctissimæ Trinitatis':('Trinity Sunday',4),'Festum Sanctissimi Corporis Christi':('Corpus Christi',4),'Sacratissimi Cordis Domini Nostri Jesu Christi':('The Sacred Heart of Jesus',4),'In festo Domini Nostri Jesu Christi Regis':('Christ the King',5),
'In Purificatione Beatæ Mariæ Virginis':('Candlemas, the Purification of Our Lady',5),'S. Joseph Sponsi B.M.V. Confessoris':('Saint Joseph, 19 March',5),'In Annuntiatione Beatæ Mariæ Virginis':('The Annunciation',5),'S. Joseph Opificis':('Saint Joseph the Worker',5),'In Nativitate S. Joannis Baptistæ':('Birth of Saint John the Baptist',5),
'SS. Apostolorum Petri et Pauli':('Saints Peter and Paul',5),'Pretiosissimi Sanguinis Domini Nostri Jesu Christi':('The Precious Blood',5),'In Transfiguratione Domini Nostri Jesu Christi':('The Transfiguration',5),'In Assumptione Beatæ Mariæ Virginis':('The Assumption',5),'In Exaltatione Sanctæ Crucis':('The Exaltation of the Holy Cross',5),
'In Dedicatione S. Michaëlis Archangelis':('Saint Michael, 29 September',5),'Omnium Sanctorum':('All Saints',5),'In Commemoratione Omnium Fidelium Defunctorum Ad primam Missam':('All Souls, first Mass',5),'In Commemoratione Omnium Fidelium Defunctorum Ad secundam Missam':('All Souls, second Mass',5),'In Commemoratione Omnium Fidelium Defunctorum Ad tertiam Missam':('All Souls, third Mass',5),
'In Dedicatione Basilicæ Ss. Salvatoris':('Dedication of the Lateran Basilica',5),'In Conceptione Immaculata Beatæ Mariæ Virginis':('The Immaculate Conception',5),'In Vigilia Nativitatis Domini':('Vigil of Christmas',0),'In Nativitate Domini in nocte':('Christmas, Midnight Mass',0),'In Nativitatis Domini in aurora':('Christmas, Mass at Dawn',0),'In die Nativitatis Domini':('Christmas, Mass of the Day',0)}
GROUPS=['Advent and Christmas','Before Lent and Lent','Holy Week and Easter Week','Eastertide and Pentecost','Epiphany and Pentecost Sundays','Feasts']
def en(t):
    if t in T: return T[t]
    for pat,name,g in((r'Dominica (\w+) Adventus','Sunday of Advent',0),(r'Dominica (\w+) in Quadragesima','Sunday of Lent',1),(r'Dominica (\w+) Post Pascha','Sunday after Easter',3),(r'Dominica (\w+) quæ superfuit Post Epiphaniam','Sunday after Epiphany, moved to November',4),(r'Dominica (\w+) post Epiphaniam','Sunday after Epiphany',4),(r'Dominica XXIV et ultima','',4),(r'Dominica (\w+) Post Pentecosten','Sunday after Pentecost',4)):
        m=re.match(pat,t,re.I)
        if m: return ('Last Sunday after Pentecost' if not name else f'{ORDN[ROM[m[1]]]} {name}',g)
    raise SystemExit('no English title: '+t)
F=[]
for i,f in forms.items():
    e,g=en(f['title']); x={'id':i,'title':f['title'],'en':e,'group':GROUPS[g],'class':f['class'],'parts':f['parts']}
    c=[z['ref'] for s,k in f['parts'] if s=='collect' for z in pool[k] if str(z.get('ref','')).startswith('Commem')]
    if c: x['with']=[re.sub(r'^Commemoration (of )?','',q).rstrip('.') for q in c]; x['with']=[re.sub(r' [IV]+\. of \w+$','',q).replace('S. Xystus II Pope','Saints Xystus II, Pope') for q in x['with']]
    for k in('noGloria','noCredo'):
        if f.get(k): x[k]=True
    if 'Defunctorum' in f['title']: x['requiem']=True
    if e in('Passion Sunday','Palm Sunday','Monday of Holy Week','Tuesday of Holy Week','Wednesday of Holy Week','Holy Thursday, evening Mass'): x['noJudica']=True
    F.append(x)
used={k for x in F for _,k in x['parts']}
O='/home/claude/introibo/data/'
w=lambda n,s:open(O+n,'w').write(s)
J=lambda o:json.dumps(o,ensure_ascii=False)
w('propers.json','{"schema": 1, "forms": [\n'+',\n'.join(map(J,F))+'\n], "texts": {\n'+',\n'.join(J(k)+': '+J(v) for k,v in pool.items() if k in used)+'\n}}\n')
w('calendar.json','{"schema": 1, "dates": {\n'+',\n'.join(J(k)+': '+J(v) for k,v in cal.items())+'\n}}\n')
import os,gzip; print(len(F),len(used),os.path.getsize(O+'propers.json'),len(gzip.compress(open(O+'propers.json','rb').read())),os.path.getsize(O+'calendar.json'))
ns=[x for x in F if x.get('with')]; print([(x['en'],x['with']) for x in ns][:40])
bad=[(x['id'],s) for x in F for s in('introit','collect','epistle','gospel','offertory','secret','preface','communion','postcommunion') if s not in [q for q,_ in x['parts']]]; print('missing',bad)
nogl=[x['en'] for x in F if x.get('noGloria')]; print('noGloria',nogl); print('noCredo',[x['en'] for x in F if x.get('noCredo')])
print([ (k,v) for k,v in cal.items() if k.startswith('2027-01') or k.startswith('2026-12')])
