#!/usr/bin/env python3
"""Build data/ordinary.json, data/prefaces.json and data/prayers.json from the pinned
Divinum Officium files in tools/source/ (commit 16808d09, MIT licence).

The liturgical text is never retyped here. A recipe below names source lines by number, and
SPLITS name the words at which a long prayer is cut into parallel verses. Every departure from
the source is listed in FIXES, so it can be checked against a printed missal.

    python3 tools/import_texts.py
"""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "tools" / "source"
raw = lambda lang, name: (SRC / lang / f"{name}.txt").read_text(encoding="utf-8")
LA = [""] + raw("Latin", "Ordo").split("\n")      # 1-based, to match line numbers in an editor
EN = [""] + raw("English", "Ordo").split("\n")

# (language, wrong in source, right). Accents and slips only; no wording is changed.
FIXES = [
    ("la", "ad laudem et glóriam nominis sui", "ad laudem et glóriam nóminis sui"),
    ("la", "súpplici confessione", "súpplici confessióne"),
    ("la", "in invisibílium amorem", "in invisibílium amórem"),
    ("la", "famularúmque tuarum", "famularúmque tuárum"),
    ("la", "beáti Joannis Baptistæ, et sanctórum Apostolórum", "beáti Joánnis Baptístæ, et sanctórum Apostolórum"),
    ("la", "dulcis Virgo Mária", "dulcis Virgo María"),
    ("en", "the middle of the alter", "the middle of the altar"),
    ("en", "genuflects and rises; than bowing", "genuflects and rises; then bowing"),
    # The three crosses stand in the source's English line but were lost from its Latin.
    ("la", "Pax Dómini sit semper vobíscum", "Pax ✠ Dómini sit ✠ semper vobís✠cum"),
    ("en", "holy Gospel according to John", "holy Gospel according to John."),
    ("en", "through Jesus Christ; Thy Son", "through Jesus Christ, Thy Son"),
]
used = set()

def clean(s, lang):
    s = re.sub(r"\{:.*?:\}", "", s)
    s = re.sub(r"^\s*(?:Ant|Ps|[A-Za-z])\.\s*", "", s.strip())
    s = re.sub(r"wait\d+", " ", s).replace("~", " ").replace("†", "+").replace("*", "")
    s = re.sub(r"\bN\.[pb]\b", "N.", s)
    s = s.replace("/:", "(").replace(":/", ")")
    # A cross inside a word (bene + díctam) stays inside the word; elsewhere it stands alone.
    if lang == "la":
        s = re.sub(r"\b(béne|bene|adscríp|ra|Cor|San|Sán|sanctí|viví|Ip|ip) \+ ?(?=[a-zé])", r"\1✠", s)
    s = re.sub(r"\s*\++\s*", " ✠ ", s)
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"\s+([,.;:!?)])", r"\1", s)
    s = re.sub(r"(?<=[:,.;])\(", " (", s)
    s = re.sub(r"\s_$", "", s)
    for i, (l, a, b) in enumerate(FIXES):
        if l == lang and a in s:
            s = s.replace(a, b); used.add(i)
    return s

def cut(text, marks, tag):
    """Split text where each mark begins. Every mark must be found, in order."""
    pos, at = [0], 0
    for m in marks:
        i = text.find(m, at + 1)
        assert i > 0, f"{tag}: cannot find {m!r}"
        pos.append(i); at = i
    return [text[a:b].strip() for a, b in zip(pos, pos[1:] + [None])]

def pair(la, en, marks=(), tag=""):
    a = cut(la, [m[0] for m in marks], tag + "/la")
    b = cut(en, [m[1] for m in marks], tag + "/en")
    return list(zip(a, b))

SPLIT = {
 "confiteor": [("quia peccávi", "that I have sinned"), ("mea culpa", "through my fault"), ("Ideo precor|Ídeo precor", "Therefore")],
 "gloria": [("Et in terra", "and on earth"), ("Laudámus te", "We praise"), ("Benedícimus", "We bless"), ("Adorámus", "We adore"),
   ("Glorificámus", "We glorify"), ("Grátias ágimus", "We give Thee"), ("Dómine Deus, Rex", "O Lord God, heavenly"),
   ("Dómine Fili", "O Lord Jesus"), ("Dómine Deus, Agnus", "O Lord God, Lamb"), ("Qui tollis", "Who takest"), ("Qui tollis", "Who takest"),
   ("Qui sedes", "Who sittest"), ("Quóniam", "For Thou"), ("Tu solus Dóminus", "Thou only art the Lord"), ("Tu solus Altíssimus", "Thou only art most"),
   ("Cum Sancto", "Together")],
 "credo": [("Et in unum", "And in one Lord"), ("Et ex Patre", "And born"), ("Deum de Deo", "God of God"), ("Génitum", "Begotten"),
   ("Qui propter", "Who, for us"), ("(Hic", "(Here"), ("Crucifíxus", "He was crucified"), ("Et resurréxit", "And the third"),
   ("Et ascéndit", "And ascended"), ("Et íterum", "And He shall"), ("Et in Spíritum", "And in the Holy"), ("Qui cum Patre", "Who together"),
   ("Et unam", "And in one, holy"), ("Confíteor", "I confess"), ("Et exspécto", "And I look"), ("Et vitam", "And the life")],
 "pater": [("anctificétur", "allowed be"), ("dvéniat", "hy kingdom"), ("iat volúntas", "hy will"), ("Panem", "Give us"), ("t dimítte", "nd forgive"), ("t ne nos", "nd lead")],
 "sanctus": [("Pleni", "Heaven"), ("Hosánna", "Hosanna"), ("Benedíctus", "Blessed"), ("Hosánna", "Hosanna")],
 "ave": [("Sancta María", "Holy Mary")],
 "salve": [("Ad te clamámus", "To thee do we"), ("Ad te suspirámus", "To thee do we send"), ("Eia ergo|Eja ergo", "Turn then"),
   ("Et Jesum", "And after"), ("O clemens", "O clement")],
 "apostles": [("Et in Jesum", "And in Jesus"), ("qui concéptus", "who was conceived"), ("passus", "suffered"), ("descéndit", "he descended"), ("ascéndit", "he ascended"),
   ("inde ventúrus", "from thence"), ("Credo in Spíritum", "I believe in the Holy"), ("sanctam Ecclésiam", "the holy Catholic"), ("Sanctórum", "the communion"),
   ("remissiónem", "the forgiveness"), ("carnis", "The resurrection"), ("vitam", "And life")],
 "lastgospel": [("Hoc erat", "The same"), ("Omnia per", "All things"), ("in ipso vita", "in Him was life"), ("et lux in", "and the Light shineth"),
   ("Fuit homo", "There was"), ("Hic venit", "This man"), ("Non erat", "He was not"), ("Erat lux", "That was"), ("In mundo", "He was in"),
   ("In própria", "He came unto"), ("Quotquot", "But as many"), ("qui non ex", "who are born"), ("(Genuflectit", "(Here"), ("et habitávit", "and dwelt"), ("et vídimus", "and we saw")],
 "michael": [("Imperet", "-- May God"), ("tuque", "and do thou")],
 "adorote": [], 
}
def marks(key, la, en):
    out = []
    for a, b in SPLIT.get(key, []):
        a = next(x for x in a.split("|") if x in la) if "|" in a else a
        out.append((a, b))
    # "anctificétur" style marks skip the first letter so case may differ; step back one character.
    return out

def verses(key, la, en):
    if key == "pater":
        up = lambda m, t: t[t.lower().find(m.lower()) - 1] + m
        ms = [(up(a, la), up(b, en)) for a, b in SPLIT[key]]
    else:
        ms = marks(key, la, en)
    res = pair(la, en, ms, key)
    return [(a, b.lstrip("- ")) for a, b in res]

# ---------- Ordinary ----------
parts = []
def part(id, title, en, note=None):
    parts.append({"id": id, "title": title, "en": en, **({"note": note} if note else {}), "lines": []})
def add(kind, **k):
    p = parts[-1]; p["lines"].append({"id": f"{p['id']}-{len(p['lines'])+1}", "kind": kind, **k})
def R(*nums):                       # rubric, from the English file
    for n in nums: add("rubric", en=clean(EN[n].lstrip("! "), "en"))
def rub(t): add("rubric", en=t)     # rubric in our own words
def T(who, l, e, split=None, extra=None):
    la = " ".join(clean(LA[i], "la") for i in ([l] if isinstance(l, int) else l))
    en = " ".join(clean(EN[i], "en") for i in ([e] if isinstance(e, int) else e))
    text(who, la, en, split, extra)
def text(who, la, en, split=None, extra=None):
    assert la and en, (who, la, en)
    for i, (a, b) in enumerate(verses(split, la, en) if split else [(la, en)]):
        add("text", who=who, la=a, en=b, **({"cont": True} if i else {}), **(extra or {}))
def run(pairs):
    for who, l, e in pairs: T(who, l, e)
def slot(name, la, en): add("proper", slot=name, la=la, en=en)

def section(lang, file, name):
    m = re.search(rf"^\[{re.escape(name)}\]\n(.*?)(?=^\[|\Z)", raw(lang, file), re.S | re.M)
    return [x for x in m[1].split("\n") if x.strip()]
def P(name, lang): return section({"la": "Latin", "en": "English"}[lang], "Prayers", name)

part("foot", "Oratiónes ad pedem altáris", "Prayers at the foot of the altar")
R(4); T("P", 5, 5); R(10); run([("P", 11, 11), ("R", 12, 12)])
R(8); run([("P" if i % 2 == 0 else "R", 16+i, 16+i) for i in range(8)])
R(24); run([("P", 25, 25), ("R", 26, 26)]); R(28); run([("P", 29, 29), ("R", 30, 30)])
R(31); T("P", 32, 32, "confiteor"); T("R", 33, 33); T("P", 35, 35)
R(36); T("R", 37, 37, "confiteor"); R(38); run([("P", 39, 39), ("R", 40, 40)]); R(41); run([("P", 42, 42), ("R", 43, 43)])
R(45); run([("P" if i % 2 == 0 else "R", 46+i, 46+i) for i in range(8)])
R(54); text("P", "Orémus.", "Let us pray."); T("P", 56, 56); R(57); T("P", 58, 58)

part("introit", "Intróitus", "Introit"); slot("introit", "Intróitus", "The Introit changes with each Mass.")
part("kyrie", "Kýrie", "Kyrie"); run([("P" if i % 2 == 0 else "R", 76+i, 71+i) for i in range(9)])
part("gloria", "Glória in excélsis", "Gloria"); R(83); T("P", 89, 84, "gloria")
part("collect", "Orátio", "Collect"); R(87)
V = lambda: (text("P", clean(P("Dominus vobiscum","la")[0],"la"), clean(P("Dominus vobiscum","en")[0],"en")), text("R", clean(P("Dominus vobiscum","la")[1],"la"), clean(P("Dominus vobiscum","en")[1],"en")))
OREMUS = lambda: text("P", clean(P("Oremus","la")[0],"la"), clean(P("Oremus","en")[0],"en"))
V(); OREMUS(); slot("collect", "Orátio", "The Collect changes with each Mass. It ends “Per ómnia sǽcula sæculórum,” and we answer Amen.")
part("epistle", "Léctio et Graduále", "Epistle and Gradual"); slot("epistle", "Léctio", "The Epistle or Lesson of the day.")
rub("At the end of the Epistle the server answers:"); text("R", clean(P("Deo gratias","la")[0],"la"), clean(P("Deo gratias","en")[0],"en"))
slot("gradual", "Graduále, Allelúja, Tractus", "The chants between the readings.")
part("gospel", "Evangélium", "Gospel"); R(114); T("P", 121, 115); T("P", 122, 116); V()
text("P", "Sequéntia sancti Evangélii secúndum N.", "The continuation of the holy Gospel according to N.")
text("R", clean(P("Gloria tibi","la")[0],"la"), clean(P("Gloria tibi","en")[0],"en"))
slot("gospel", "Evangélium", "The Gospel of the day.")
text("R", clean(P("Laus tibi","la")[0],"la"), clean(P("Laus tibi","en")[0],"en"))
rub("The priest kisses the book, saying quietly:"); text("P", clean(P("Laus tibi","la")[1],"la"), clean(P("Laus tibi","en")[1],"en"))
part("credo", "Credo", "Creed"); rub("Said on Sundays and on certain feasts."); T("P", 142, (133, 134, 135), "credo")
part("offertory", "Offertórium", "Offertory"); R(138); V(); OREMUS(); slot("offertory", "Offertórium", "The Offertory verse of the day.")
rub("The priest offers the host on the paten:"); T("P", 153, 146); R(148); T("P", 156, 149); R(154); T("P", 162, 155); R(156); T("P", 164, 157); R(158); T("P", 166, 159)
R(175); T("P", 183, 177); text("P", clean(P("Gloria","la")[0],"la")+" "+clean(P("Gloria","la")[1],"la"), clean(P("Gloria","en")[0],"en")+" "+clean(P("Gloria","en")[1],"en"))
rub("The Glória Patri is omitted in Passiontide and in Masses for the Dead.")
R(181); T("P", 188, 182); R(184); T("P", 191, 185); R(186); T("R", 193, 187); R(188); T("P", 195, 189)
slot("secret", "Secréta", "The Secret prayer of the day, said silently.")
part("preface", "Præfátio et Sanctus", "Preface and Sanctus")
rub("The priest ends the Secret aloud:"); T("P", 271, 264); T("R", 272, 265)
run([("P" if i % 2 == 0 else "R", 203+i, 197+i) for i in range(6)])
slot("preface", "Præfátio", "The Preface changes with the season and the feast."); T("P", 212, 206, "sanctus")
part("canon", "Canon Missæ", "Canon of the Mass")
T("P", 216, 209); rub("Commemoration of the living:"); T("P", 219, 212)
C = lambda lang: section(lang, "Prefationes", "C-common1962")[0]
text("P", clean(C("Latin"), "la") + " " + clean(LA[222], "la"), clean(C("English"), "en") + " " + clean(EN[215], "en"))
rub("Spreading his hands over the oblation:"); T("P", (225, 227), (218, 220)); T("P", 229, 222); T("P", 231, 224)
W = {"solemn": True}
add("text", who="P", la=LA[235].strip("! "), en=EN[228].strip("! "), **W)
rub("The priest genuflects, elevates the Sacred Host, and genuflects again. Then, uncovering the chalice:"); T("P", 241, 234)
add("text", who="P", la=LA[245].strip("! "), en=EN[238].strip("! "), **W)
R(241); T("P", 249, 242); R(243); T("P", 253, 246); rub("Extending his hands:"); T("P", 256, 249); R(251); T("P", 259, 252)
rub("Commemoration of the dead:"); T("P", 262, 255); R(257); T("P", 265, 258); T("P", 267, 260); R(261); T("P", 269, 262); R(263); run([("P", 271, 264), ("R", 272, 265)])
part("communion", "Pater noster et Commúnio", "Our Father and Communion")
la = clean(LA[276], "la").replace(": Præcéptis", ". Præcéptis"); text("P", la, clean(EN[268], "en"))
T("P", 277, 269, "pater"); T("R", 278, 270); rub("The priest answers silently: Amen.")
R(273); T("P", 282, 274); rub("He breaks the Host over the chalice, saying:"); T("P", (284, 286), (276, 278)); run([("P", 288, 280), ("R", 289, 281)])
R(282); run([("P", 291, 283), ("R", 292, 284)]); R(286); T("P", 295, 287); R(288)
run([("P", 299, 291), ("P", 300, 292), ("P", 301, 293)]); R(297, 302); T("P", 312, 304); T("P", 322, 314); T("P", 324, 316); R(318); T("P", 327, 319); R(320)
for i in range(3): T("P", 329+i, 321+i)
R(325); T("P", 334, 326); R(329); T("P", 338, 330); R(331); T("P", 340, 332)
rub("For the Communion of the faithful the priest turns with a Host, saying the words below. The 1962 rubrics omit the Confiteor that was formerly said at this point; many places keep it by custom.")
cl = raw("Latin", "Communio").split("\n"); ce = raw("English", "Communio").split("\n")
f = lambda L, s: next(x for x in L if s in x)
text("P", clean(f(cl, "Ecce Agnus"), "la"), clean(f(ce, "Behold the Lamb"), "en"))
rub("Then, three times. In many places the people say it with him:"); text("A", clean(f(cl, "Dómine, non sum"), "la"), clean(f(ce, "Lord, I am not"), "en"))
rub("To each communicant:"); text("P", clean(f(cl, "Corpus Dómini"), "la"), clean(f(ce, "The Body of our"), "en"))
rub("At the ablutions:"); T("P", 347, 339); T("P", 349, 341)
part("postcommunion", "Commúnio et Postcommúnio", "Communion verse and Postcommunion")
slot("communion", "Commúnio", "The Communion verse of the day."); R(348); V(); OREMUS(); slot("postcommunion", "Postcommúnio", "The Postcommunion prayer of the day.")
part("dismissal", "Ite, Missa est", "Dismissal, blessing and Last Gospel"); V()
im, ie = P("IteMissa", "la"), P("IteMissa", "en")
text("P", clean(im[0], "la"), clean(ie[0], "en")); text("R", clean(im[1], "la"), clean(ie[1], "en"))
rub("Bowing before the altar, silently:"); T("P", 373, 361); R(364); T("P", (377,379), 365); T("R", 380, 366)
R(372); run([("P", 387, 373), ("R", 388, 374)]); R(375)
u, v = P("Ultima Evangelium", "la"), P("Ultima Evangelium", "en")
text("P", clean(u[0], "la"), clean(v[0], "en")); text("R", clean(P("Gloria tibi","la")[0],"la"), clean(P("Gloria tibi","en")[0],"en"))
text("P", clean(" ".join(u[3:]), "la"), clean(" ".join(v[2:]), "en"), "lastgospel")
text("R", clean(P("Deo gratias","la")[0],"la"), clean(P("Deo gratias","en")[0],"en"))
part("leonine", "Preces post Missam", "Leonine prayers after Low Mass"); R(380); rub("The Hail Mary is said three times.")
T("P", 395, 381); T("A", 396, 382); T("A", 402, 388, "salve"); T("P", 403, 389); T("A", 404, 390); T("P", 406, 392); T("A", 408, 394, "michael")
rub("Three times:"); T("P", 410, 396); T("A", 411, 397)

ordinary = {"schema": 1, "id": "ordinary-1962", "title": "Ordo Missæ", "en": "Ordinary of the Mass, 1962 Missal", "parts": parts}

# ---------- Prefaces: the first filled "proper" slot ----------
prefaces = []
for key, la, en in [("Trinitate", "De Sanctíssima Trinitáte", "Holy Trinity (most Sundays)"), ("Communis", "Commúnis", "Common"), ("Nat", "De Nativitáte Dómini", "Nativity"),
                    ("Epi", "De Epiphanía Dómini", "Epiphany"), ("Defunctorum", "Defunctórum", "Masses for the Dead")]:
    a = clean(section("Latin", "Prefationes", key)[1], "la"); b = clean(section("English", "Prefationes", key)[1], "en")
    prefaces.append({"id": key.lower(), "title": la, "en": en, "lines": [{"id": f"preface-{key.lower()}-1", "kind": "text", "who": "P", "la": a, "en": b}]})

# ---------- Prayer library ----------
prayers = []
def prayer(id, title, en, group, lines, note=None):
    prayers.append({"id": id, "title": title, "en": en, "group": group, **({"note": note} if note else {}),
        "lines": [{"id": f"prayer-{id}-{i+1}", "kind": "text", **l} for i, l in enumerate(lines)]})
L = lambda ps, who=None: [{**({"who": who} if who else {}), "la": a, "en": b} for a, b in ps]
def simple(name, key=None):
    a, b = clean(" ".join(P(name, "la")), "la"), clean(" ".join(P(name, "en")), "en")
    return L(verses(key, a, b) if key else [(a, b)])
def vr(name, n=None):
    return [{"who": "P" if a[0] == "V" else "R", "la": clean(a, "la"), "en": clean(b, "en")} for a, b in list(zip(P(name, "la"), P(name, "en")))[:n]]
def from_mass(pid, start, count):
    ls = [l for p in parts if p["id"] == pid for l in p["lines"] if l["kind"] == "text"]
    i = next(i for i, l in enumerate(ls) if l["la"].startswith(start))
    return [{"la": l["la"], "en": l["en"]} for l in ls[i:i+count]]

E, M, X, D = "Everyday prayers", "From the Mass", "To Our Lady", "Praise and devotion"
prayer("signum-crucis", "Signum Crucis", "Sign of the Cross", E, from_mass("foot", "In nómine", 1))
prayer("pater-noster", "Pater noster", "Our Father", E, simple("Pater noster", "pater"))
prayer("ave-maria", "Ave María", "Hail Mary", E, simple("Ave Maria", "ave"))
prayer("gloria-patri", "Glória Patri", "Glory be", E, vr("Gloria"))
prayer("symbolum-apostolorum", "Sýmbolum Apostolórum", "Apostles’ Creed", E, simple("Credo", "apostles"))
prayer("confiteor", "Confíteor", "I confess", E, simple("Confiteor", "confiteor"), "The form said outside Mass. At Mass the server adds “et tibi, pater … et te, pater.”")
prayer("ante-cibum", "Benedíctio mensæ", "Grace before meals", E, L([("Bénedic, Dómine, nos, et hæc tua dona, quæ de tua largitáte sumus sumptúri. Per Christum Dóminum nostrum. Amen.",
    clean(section("English", "Mensa", "Oratio Ante")[-2], "en") + " Amen.")]))
prayer("requiem", "Réquiem ætérnam", "Eternal rest", E, vr("Requiem"))
prayer("sancte-michael", "Sancte Míchaël Archángele", "Saint Michael", E, L(verses("michael", clean(LA[408], "la"), clean(EN[394], "en"))))
prayer("gloria", "Glória in excélsis Deo", "Gloria", M, from_mass("gloria", "Glória", 17))
prayer("credo", "Credo in unum Deum", "Nicene Creed", M, from_mass("credo", "Credo", 17))
prayer("sanctus", "Sanctus", "Holy, holy, holy", M, from_mass("preface", "Sanctus,", 5))
prayer("agnus-dei", "Agnus Dei", "Lamb of God", M, from_mass("communion", "Agnus Dei", 3))
prayer("domine-non-sum-dignus", "Dómine, non sum dignus", "Lord, I am not worthy", M, [from_mass("communion", "Dómine, non sum dignus, ut", 1)[0]], "Said three times.")
prayer("asperges", "Aspérges me", "Sprinkling with holy water", M, L([(clean(P("Asperges me","la")[i],"la"), clean(P("Asperges me","en")[i],"en")) for i in (1, 2)]), "Sung before the principal Mass on Sundays outside Paschaltide.")
prayer("vidi-aquam", "Vidi aquam", "Sprinkling in Paschaltide", M, L([(clean(P("Vidi aquam","la")[i],"la"), clean(P("Vidi aquam","en")[i],"en")) for i in (1, 2)]))

def marian(id, sec, title, en, note, key=None, bylines=None):
    a, b = section("Latin", "Mariaant", sec), section("English", "Mariaant", sec)
    sp = lambda ls: ([x for x in ls[:next(i for i, x in enumerate(ls) if re.match(r"V\.", x))] if x.strip() != "_"], ls[next(i for i, x in enumerate(ls) if re.match(r"V\.", x)):])
    (ha, ta), (hb, tb) = sp(a), sp(b)
    la, eng = clean(" ".join(ha), "la"), clean(" ".join(hb), "en")
    if key: head = verses(key, la, eng)
    elif bylines:
        g = lambda ls, lang: [clean(" ".join(ls[i:j]), lang) for i, j in bylines]
        assert len(ha) == len(hb), id
        head = list(zip(g(ha, "la"), g(hb, "en")))
    else: head = [(la, eng)]
    val = lambda ls, c: next(x for x in ls if x.startswith(c + "."))
    lines = L(head) + [{"who": "P", "la": clean(val(ta, "V"), "la"), "en": clean(val(tb, "V"), "en")}, {"who": "R", "la": clean(val(ta, "R"), "la"), "en": clean(val(tb, "R"), "en")},
        {"who": "P", "la": "Orémus. " + clean(ta[-1], "la"), "en": "Let us pray. " + clean(tb[-1], "en")}]
    prayer(id, title, en, X, lines, note)
marian("salve-regina", "Postpentecost", "Salve Regína", "Hail, Holy Queen", "From Trinity Sunday until Advent.", key="salve")
marian("alma-redemptoris", "Advent", "Alma Redemptóris Mater", "Mother of Christ", "From Advent until Candlemas. The versicle and collect here are those of Advent. The English is a verse rendering.")
marian("ave-regina-caelorum", "Quadragesimae", "Ave Regína cælórum", "Hail, Queen of Heaven", "From Candlemas until Holy Week. The English is a verse rendering.", bylines=[(0, 2), (2, 4), (4, 6), (6, 8)])
marian("regina-caeli", "Paschalis", "Regína cæli", "Queen of Heaven", "In Paschaltide, also in place of the Angelus.", bylines=[(0, 1), (1, 2), (2, 3), (3, 4)])
ave = simple("Ave Maria", "ave"); adv = next(p for p in prayers if p["id"] == "alma-redemptoris")["lines"]
strip = lambda l: {k: l[k] for k in ("who", "la", "en") if k in l}
reg = next(p for p in prayers if p["id"] == "salve-regina")["lines"]
A = lambda: [{"who": "P", **ave[0]}, {"who": "R", **ave[1]}]
prayer("angelus", "Angelus Dómini", "The Angelus", X, [strip(adv[-3]), strip(adv[-2])] + A()
  + [{"who": "P", "la": "Ecce ancílla Dómini.", "en": "Behold the handmaid of the Lord."}, {"who": "R", "la": "Fiat mihi secúndum verbum tuum.", "en": "Be it done unto me according to thy word."}] + A()
  + [{"who": "P", "la": "Et Verbum caro factum est.", "en": "And the Word was made flesh."}, {"who": "R", "la": "Et habitávit in nobis.", "en": "And dwelt among us."}] + A()
  + [strip(reg[-3]), strip(reg[-2]), strip(adv[-1])], "Morning, noon and evening.")

TD = [("Te ætérnum", "All the earth"), ("Tibi omnes", "To thee all"), ("Tibi Chérubim", "To thee Cherubim"), ("Sanctus, Sanctus", "Holy, Holy"), ("Pleni", "Heaven and"),
  ("Te gloriósus", "The glorious"), ("Te Prophetárum", "The goodly"), ("Te Mártyrum", "The noble"), ("Te per orbem", "The holy Church"), ("Patrem imm", "The Father of"), ("Venerándum", "Thine honourable"),
  ("Sanctum quoque", "Also the"), ("Tu Rex", "Thou art the King"), ("Tu Patris", "Thou art the everlasting"), ("Tu, ad", "When thou took"), ("Tu, devícto", "When thou hadst"), ("Tu ad déx", "Thou sittest"),
  ("Judex", "We believe"), ("Te ergo", "We therefore"), ("Ætérna fac", "Make them"), ("Salvum", "O Lord, save"), ("Et rege", "Govern"), ("Per síngulos", "Day by day"), ("Et laudámus", "And we worship"),
  ("Dignáre", "Vouchsafe"), ("Miserére", "O Lord, have"), ("Fiat", "O Lord, let"), ("In te", "O Lord, in thee")]
SPLIT["tedeum"] = TD
nr = lambda ls: [x for x in ls if x[0] not in "!_"]
ta, tb = clean(" ".join(nr(P("Te Deum","la"))).replace("/:(Fit reverentia):/", ""), "la"), clean(" ".join(nr(P("Te Deum","en"))), "en")
prayer("te-deum", "Te Deum", "We praise thee, O God", D, L(verses("tedeum", ta, tb)))
def stanzas(lang):
    t = raw(lang, "Post"); t = t[t.index("Adóro te" if lang == "Latin" else "v. 1. Godhead"):]
    return [clean(re.sub(r"\b\d\. ", "", " ".join(s.strip() for s in b.split("\n"))), "la" if lang == "Latin" else "en").replace("---", "—") for b in re.split(r"\n_\n", t.strip())]
sa, sb = stanzas("Latin"), stanzas("English"); assert len(sa) == len(sb) == 7, (len(sa), len(sb))
prayer("adoro-te", "Adóro te devóte", "Godhead here in hiding", D, L(list(zip(sa, sb))), "Saint Thomas Aquinas. The English is the verse rendering by Gerard Manley Hopkins.")
MEMORARE = ROOT / "tools" / "source" / "memorare.json"
if MEMORARE.exists():
    prayer("memorare", "Memoráre", "Remember, O most gracious Virgin", X, json.loads(MEMORARE.read_text("utf-8")))

for i, f_ in enumerate(FIXES):
    if i not in used: print("unused fix:", f_)
out = ROOT / "data"
for name, obj in [("ordinary", ordinary), ("prefaces", {"schema": 1, "slot": "preface", "items": prefaces}), ("prayers", {"schema": 1, "items": prayers})]:
    (out / f"{name}.json").write_text(json.dumps(obj, ensure_ascii=False, indent=1) + "\n", "utf-8")
print(len(parts), "parts,", sum(l["kind"] == "text" for p in parts for l in p["lines"]), "verses,", len(prayers), "prayers")
