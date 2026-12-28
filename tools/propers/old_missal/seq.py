import re
A="It is truly meet and just, right and salutary, that we should at all times and in all places give thanks to Thee, Holy Lord, Father Almighty, Everlasting God"
ID="And therefore with Angels and Archangels, with Thrones and Dominations, and with all the host of heaven, we sing the hymn of Thy glory, saying without end:"
OWN="Not in the old missal: translated for this app."
AD="Adapted from the old missal to match the Latin."
# (start of Latin after the common opening, or of the row) -> English, note
PRE=[
("Quia per incarnáti",A+": Because, by the mystery of the Word made Flesh, a new ray of Thy glory has shone upon the eyes of our minds: that while we know our God visibly, we may by Him be drawn to the love of things invisible.",None),
("Quia, cum Unigénitus",A+": Because when Thine only-begotten Son appeared in the substance of our mortality, He re-established us by the new light of His immortality.",None),
("Qui cum unigénito",A+": Who together with Thine only-begotten Son and the Holy Ghost art one God and one Lord; not in the singleness of one person, but in the trinity of one substance. For that which, by Thy revelation, we believe of Thy glory, the same also do we hold as to Thy Son, the same as to the Holy Ghost, without difference or distinction.",None),
("Qui corporáli",A+": Who by a bodily fast restrainest vices, upliftest our minds, and grantest strength and rewards: through Christ our Lord.",None),
("Qui salútem humáni",A+": Who didst establish the salvation of mankind in the wood of the Cross: that life should thence arise whence death had come: and that he who had overcome in the tree, should in the tree also be overcome, by Christ our Lord.",None),
("Et te in Festivitáte beáti Joseph",A+": And that we should bless and proclaim Thee, and magnify Thee with becoming praise on the Festival of Blessed Joseph. Who, being a just man, was given by Thee to the Virgin Mother of God, as a Spouse, and who also, as a faithful and prudent servant, was placed over Thy Family, in order that he might guard as a Father, Thine only-begotten Son, conceived by the overshadowing of the Holy Ghost, Jesus Christ our Lord.",None),
("Et te in Solemnitáte beáti Joseph",A+": And that we should bless and proclaim Thee, and magnify Thee with becoming praise on the Solemnity of Blessed Joseph. Who, being a just man, was given by Thee to the Virgin Mother of God, as a Spouse, and who also, as a faithful and prudent servant, was placed over Thy Family, in order that he might guard as a Father, Thine only-begotten Son, conceived by the overshadowing of the Holy Ghost, Jesus Christ our Lord.",None),
]
for l,e in(("Annuntiatióne beátæ","the Annunciation"),("Assumptióne beátæ","the Assumption"),("Conceptióne immaculáta","the Immaculate Conception")):
  PRE.append(("Et te in "+l,A+f": And that we should praise, bless, and extol Thee on {e} of blessed Mary ever-virgin: Who both conceived Thine only-begotten Son by the over-shadowing of the Holy Ghost; and the glory of her virginity still enduring, brought forth to the world the Everlasting Light, Jesus Christ our Lord.",None))
PRE+=[
("Qui Unigénitum tuum, in Cruce",A+": Who didst will that Thine only-begotten Son, as He hung upon the Cross, should be pierced by the soldier's lance: that His opened Heart, the sanctuary of divine bounty, might pour out upon us torrents of mercy and grace: and that what never ceased to burn with love of us, might be a rest to the devout, and to the penitent an open refuge of salvation.",OWN),
("Et tuam in beáto Joánne",A+": And that we should extol Thy magnificence in blessed John the Baptist, the Forerunner, who, not yet brought forth, perceived the voice of the Mother of the Lord, and while still enclosed in the womb, by a prophetic leaping for joy made known the coming of man's salvation. Who both by his conception took away his mother's barrenness, and by his birth loosed his father's tongue, and alone of all the prophets shewed forth the Redeemer of the world, Whom he had foretold. And that the nature of water might conceive the power of holy cleansing, in the hallowing of the streams of Jordan he bathed in baptism Him Who is the author of Baptism.",OWN),
("Qui unigénitum Fílium tuum, Dóminum",A+": Who with the oil of gladness didst anoint Thine only-begotten Son, our Lord Jesus Christ, as Eternal Priest and King of the whole world: that, offering Himself upon the altar of the Cross as an unspotted and peace-bringing Victim, He might accomplish the mysteries of man's redemption: and that, having made all creatures subject to His rule, He might deliver up to Thine infinite Majesty an everlasting and universal kingdom. A kingdom of truth and of life: a kingdom of holiness and of grace: a kingdom of justice, of love, and of peace.",OWN),
("Qui hanc oratiónis domum",A+": Who, the giver of all good things, dwellest in this house of prayer which we have built, and by Thine unceasing work dost sanctify the Church which Thou Thyself hast founded.",OWN),
("per Christum Dóminum nostrum. Qui remótis",A+": through Christ our Lord. Who, having put away the empty shadows of fleshly victims, did commend unto us His own Body and Blood as a sacrifice: that in every place there may be offered to Thy Name a clean oblation, which alone hath been well pleasing unto Thee.",OWN),
("per Christum",A+": through Christ our Lord.",None),
]
ROW=[
("Et ídeo cum",ID,None),
("Ut in confessióne","That in the confession of the true and everlasting Godhead, distinction in Persons, unity in Essence, and equality in Majesty may be adored:",None),
("Quam laudant","Which the Angels and Archangels, the Cherubim also and Seraphim praise; who cease not daily to cry out, with one voice saying:",None),
("Per quem majestátem","Through whom the Angels praise, the Dominations adore, and the Powers fear Thy Majesty: the Heavens also and the heavenly Forces, and the blessed Seraphim glorify it in common exultation.",None),
("Cum quibus","With whom, we beseech Thee, bid that our voices also be admitted in suppliant praise, saying:",None),
("Vere dignum et justum est, æquum et salutáre: Te quidem, Dómine, omni témpore, sed in hac","It is truly meet and just, right and salutary, at all times indeed to glorify Thee, O Lord, but on this day more especially when Christ our Passover is sacrificed.",None),
("Vere dignum et justum est, æquum et salutáre: Te quidem, Dómine, omni témpore, sed in hoc","It is truly meet and just, right and salutary, at all times indeed to glorify Thee, O Lord, but now more especially when Christ our Passover is sacrificed.",None),
("Ipse enim verus","For He is the true Lamb that took away the sins of the world. Who dying destroyed our death, and rising again restored us unto life. "+ID,None),
("Vere dignum et justum est, æquum et salutáre: Te, Dómine, supplíciter","It is truly meet and just, right and salutary, suppliantly to beseech Thee, Lord, the Everlasting Shepherd, not to forsake Thy flock, but through Thy blessed Apostles to keep it under Thy continued protection. That it may be governed by those rulers whom, as the Vicars of Thy work, Thou hast given to preside over it as Pastors.",None),
("Qui post resurrectiónem","Who after His Resurrection appeared openly to all His disciples, and whilst they looked on, was taken up into heaven, that He might grant us the fellowship of His Godhead.",None),
("Qui, ascéndens","Who ascending above all the heavens and sitting at Thy right hand, this day poured forth the promised Holy Ghost upon the children of adoption.",None),
("Quaprópter profúsis","Wherefore the whole world exults with exceeding joy. But the heavenly Forces also, and the Angelic Powers, sound forth the hymn of Thy glory: saying without end:",None),
("In hoc ígitur","In this mystery, therefore, of unsearchable wisdom and boundless charity, that very thing which He once accomplished upon the Cross, He ceaseth not wonderfully to do, Himself the offerer, Himself also the oblation.",OWN),
("Et nos, unam secum","And us, made one victim with Himself, He biddeth to the sacred banquet, in which He Himself is received as our food, the memory of His Passion is renewed, the mind is filled with grace, and a pledge of the glory to come is given unto us.",OWN),
("In quo nobis spes","In Whom the hope of a blessed resurrection hath shone forth unto us: that those who are saddened by the certainty of having to die, are consoled by the promise of future immortality.",None),
("Tuis enim fidélibus","For to Thy Faithful, O Lord, life is but changed, not taken away, and whilst the house of our dwelling on earth is crumbling away, an eternal habitation is being prepared in Heaven.",None),
("Hæc est enim vere","For this is truly the house of prayer, shadowed forth by the visible building, the temple where Thy glory dwelleth, the seat of unchanging truth, the sanctuary of everlasting charity.",OWN),
("Hæc est arca","This is the ark which bringeth us, rescued from the flood of this world, into the haven of salvation. This is the beloved and only Spouse, whom Christ hath purchased with His Blood, whom He quickeneth with His Spirit, in whose bosom, born again through Thy grace, we are fed with the milk of the word, strengthened with the bread of life, and cherished with the help of Thy mercy.",OWN),
("Hæc fidéliter","She, by the aid of her Spouse, faithfully fighteth upon earth, and, crowned by Him, for ever triumpheth in heaven. "+ID,OWN),
("Quem pérdito","Whom in Thy mercy and faithfulness Thou didst promise as Saviour to the lost race of men: that His truth might instruct the ignorant, His holiness justify the ungodly, His strength help the weak.",OWN),
("Dum ergo prope","Now therefore that the time is at hand for Him to come Whom Thou art to send, and the day of our deliverance dawneth, in this faith in Thy promises we rejoice with holy gladness.",OWN),
]
ST=" as also of blessed Joseph, Spouse of the same Virgin, and of Thy blessed Apostles and Martyrs, Peter and Paul, Andrew, James, John, Thomas, James, Philip, Bartholomew, Matthew, Simon and Thaddeus; Linus, Cletus, Clement, Xystus, Cornelius, Cyprian, Laurence, Chrysogonus, John and Paul, Cosmas and Damian, and of all Thy Saints: through whose merits and prayers grant that in all things we may be defended by the help of Thy protection.%s Through the same Christ our Lord. Amen."
def com(la):
  d=[("intemeráta","in which the undefiled virginity of blessed Mary brought forth the Saviour into this world"),("coætérnus","on which Thine only-begotten Son, co-eternal with Thee in Thy glory, appeared visibly as man in the reality of our flesh"),("est tráditus","on which our Lord Jesus Christ was delivered up for us"),("Resurrectiónis","of the Resurrection of our Lord Jesus Christ according to the flesh"),("fragilitátis","on which our Lord, Thine only-begotten Son, did place on the right hand of Thy glory, that substance of our frailty which He had united to Himself"),("Pentecóstes","of Pentecost, on which the Holy Ghost appeared to the Apostles in numberless tongues")]
  x=[e for k,e in d if k in la]; assert len(x)==1,la
  same="the same " if "intemeráta" in la else "the "
  return "Communicating, and celebrating the most sacred day "+x[0]+": and reverencing moreover, in the first place, the memory of "+same+"glorious and ever-virgin Mary, Mother of "+("" if "Genetrícis Dei" in la else "the same ")+"our Lord and God Jesus Christ:"+ST%(" (He joins his hands.)" if "Jungit" in la else ""), "Adapted: St Joseph's name was added to the Canon in 1962, after the old missal was printed."
def hanc(la):
  mid="which we offer Thee in memory of the day on which our Lord Jesus Christ delivered to His disciples for celebration the mysteries of His Body and Blood" if "ob diem" in la else "which we offer unto Thee for these also, whom Thou hast vouchsafed to regenerate by water and the Holy Ghost, granting them the remission of all their sins"
  return "This, then, the Oblation of our service, and of that of Thy whole family, "+mid+", we beseech Thee, O Lord, mercifully to accept; and to dispose our days in Thy peace; bid us to be preserved from everlasting damnation, and to be numbered among the flock of Thine Elect:"+(" (He joins his hands.)" if "Jungit" in la else "")+(" through the same Christ our Lord. Amen." if "eúndem" in la else " through Christ our Lord. Amen."),None
PRID="Who the day before He suffered for our salvation and that of all mankind, that is, on this day, took bread into His holy and adorable hands: and having lifted up His eyes to heaven, to Thee, God, His almighty Father, giving thanks to Thee, did bless ✠, break, and give to His disciples: saying, Take, and eat ye all of this,"
SEQ={
"Víctimæ pascháli":"To the Paschal Victim let Christians offer the sacrifice of praise.",
"Agnus rédemit oves":"The Lamb hath redeemed the sheep: Christ, the innocent, hath reconciled sinners to the Father.",
"Mors et vita":"Death and life have contended in a wondrous strife: the Prince of life, Who died, reigneth living.",
"Dic nobis":"Tell us, Mary, what sawest thou on the way?",
"Sepúlcrum Christi":"I saw the tomb of the living Christ, and the glory of Him as He rose:",
"Angélicos testes":"The Angels who bore witness, the napkin and the linen cloths.",
"Surréxit Christus, spes":"Christ, my hope, is risen: He shall go before you into Galilee.",
"Scimus Christum":"We know that Christ is truly risen from the dead: do Thou, O victorious King, have mercy on us. Amen. Alleluia.",
"Veni, Sancte Spíritus,\n":"Come, O Holy Spirit, come;\nAnd from Thy celestial home\nShed a ray of light divine;",
"Veni, pater":"Come, Thou Father of the poor,\nCome, Thou source of all our store,\nCome, within our bosoms shine:",
"Consolátor óptime":"Thou of all consolers best,\nThou the soul's most welcome guest,\nSweet refreshment here below:",
"In labóre":"In our labour rest most sweet,\nGrateful coolness in the heat,\nSolace in the midst of woe.",
"O lux beat":"O most blessed Light Divine,\nShine within these hearts of Thine,\nAnd our inmost beings fill.",
"Sine tuo":"Where Thou art not, man hath nought,\nNothing good in deed or thought,\nNothing free from taint of ill.",
"Lava quod":"Heal our wounds; our strength renew;\nOn our dryness pour Thy dew;\nWash the stains of guilt away.",
"Flecte quod":"Bend the stubborn heart and will;\nMelt the frozen, warm the chill;\nGuide the steps that go astray.",
"Da tuis":"Thou, on those who evermore\nThee confess and Thee adore,\nIn Thy sevenfold gifts descend;",
"Da virtútis":"Give them virtue's sure reward,\nGive them Thy salvation, Lord,\nGive them joys that never end.",
"Lauda, Sion":"Sion, lift thy voice and sing,\nPraise thy Saviour, praise thy King;\nPraise with hymns thy Shepherd true:",
"Quantum potes":"Strive thy best to praise Him well,\nYet doth He all praise excel;\nNone can ever reach His due.",
"Laudis thema":"See to-day before us laid\nLiving and life-giving Bread,\nTheme for praise and joy profound.",
"Quem in sacræ":"Bread which at the sacred board\nWas, by our incarnate Lord,\nGiv'n to His Apostles round.",
"Sit laus plena":"Let the praise be loud and high;\nSweet and rev'rent be the joy\nFelt to-day in every breast;",
"Dies enim sollémnis":"On this festival divine,\nWhich records the origin\nOf the glorious Eucharist.",
"In hac mensa":"On this table of the new King,\nThis, the new Law's paschal Off'ring\nBrings to end the olden Rite.",
"Vetustátem":"Here, for empty shadows fled,\nIs Reality instead;\nHere, instead of darkness, Light.",
"Quod in cœna":"What He did at supper seated,\nChrist ordained to be repeated,\nIn His memory divine;",
"Docti sacris":"Wherefore we, with adoration,\nThus the Host of our salvation\nConsecrate from bread and wine.",
"Dogma datur":"Taught by Christ the Church maintaineth,\nThat the bread its substance changeth\nInto Flesh, the wine to Blood.",
"Quod non capis":"Doth it pass thy comprehending?\nFaith, the law of sight transcending,\nLeaps to things not understood.",
"Sub divérsis":"Here, beneath these signs, are hidden\nPriceless Things, to sense forbidden:\nSigns, not things, are all we see,—",
"Caro cibus":"Flesh from bread, and Blood from wine,\nYet is Christ in either sign,\nAll entire, confess'd to be.",
"A suménte":"They, too, who of Him partake,\nSever not, nor rend, nor break,\nBut entire, their Lord receive.",
"Sumit unus":"Whether one, or thousands eat,\nAll receive the self-same meat,\nNor the less for others leave.",
"Sumunt boni":"Lo, the wicked with the good\nEat of this celestial food:\nYet with ends how opposite!",
"Mors est malis":"Life to these, 'tis death to those:\nSee how from like taking flows\nDiff'rence truly infinite.",
"Fracto demum":"Nor do thou doubts entertain\nWhen the Host is broken in twain:\nBut be sure, each part contains\nWhat was in the whole before;",
"Nulla rei":"'Tis the simple sign alone\nWhich hath changed in size and form,\nWhilst the Signified is one\nAnd the same for evermore.",
"Ecce panis":"Lo, upon the Altar lies,\nHidden deep from human eyes,\nBread of Angels from the skies,\nMade the food of mortal man:\nChildren's meat, to dogs denied;",
"In figúris":"In old types foresignified:\nIn the manna heav'n-supplied,\nIsaac, and the Paschal Lamb.",
"Bone pastor":"Jesu, Shepherd, Bread indeed,\nThou take pity on our need;\nThou Thy flock in safety feed,\nThou protect us, Thou us lead\nTo the land of heavenly grace.",
"Tu, qui cuncta":"Thou, Who feedest us below,\nSource of all we have or know,\nGrant that, at Thy feast of love,\nSitting with the Saints above,\nWe may see Thee face to face.",
"Dies iræ, dies":"Lo, the Day of Wrath, that day,\nShall the world in ashes lay;\nDavid thus and Sibyl say.",
"Quantus tremor":"Oh, how great shall be the fear,\nWhen at last, as Judge severe,\nChrist the Lord shall reappear.",
"Tuba mirum":"When the trumpet's wondrous sound,\nRinging through each burial-ground,\nAll shall call the Throne around.",
"Mors stupébit":"Death and Nature then shall quake\nAs the Dead from dust awake,\nTo their Judge reply to make.",
"Liber scriptus":"Then shall written book be brought\nShewing every deed and thought:\nFrom which judgment will be sought.",
"Judex ergo":"So, before the Judge enthroned,\nShall each hidden sin be owned,\nAught of guilt left unatoned.",
"Quid sum miser":"How shall then my life appear?",
"Quem patrónum":"Who the Saint my prayer to hear,\nWhen the Just himself shall fear?",
"Rex treméndæ":"Thou, O dread and mighty King,\nMercy's inexhausted Spring,\nNow Thy free deliverance bring.",
"Recordáre":"Think, Good Jesu, think, I pray,\nI it was that caused Thy way:\nCast me not aside that day!",
"Quærens me":"Faint in search of me hast lain;\nOn the Cross hast suffered pain:\nShall such labour be in vain!",
"Juste judex":"Who just Judge of vengeance art,\nThy forgiveness now impart,\nEre the Accepted Day depart.",
"Ingemísco":"Guilty, lo, I groan with fear,\nWhilst with shame Thy Throne I near:\nThou, O God, my crying hear!",
"Qui Maríam":"Who didst bend to Mary's grief,\nDidst accept the contrite Thief,\nWilt not grudge me Thy relief.",
"Preces meæ":"All unworthy though my prayer,\nYet be Thine the gracious care\nThat hell's fire be not my share.",
"Inter oves":"Far from that rejected band,\n'Mid Thy sheep, O bid me stand,\nSafely placed at Thy right-hand.",
"Confutátis":"When the Cursed, at Thy behest,\nGo to flames that never rest,\nCall me Thou to join the Blest.",
"Oro supplex":"Prostrate now in prayer I bend:\nContrite now my breast I rend:\nHelp me Thou at my last end.",
"Lacrimósa":"Sad indeed shall be the day\nWhen the guilty, cast away,\nFall into eternal gloom.",
"Huic ergo":"Save us, Lord, from such a doom.\nIn Thy mercy, Jesu blest,\nGrant Thy servants endless rest.",
}
