import re,html,glob,datetime as D,collections
ROW=re.compile(r'<TR>\s*<TD([^>]*)>(.*?)</TD>\s*<TD([^>]*)>(.*?)</TD>\s*</TR>',re.S)
def cell(s):
    s=re.sub(r"<DIV ALIGN='right'>.*?</DIV>",'',s,flags=re.S)
    s=re.sub(r"<FONT SIZE='\+[12]' COLOR=\"red\"><B><I>(\S)</I></B></FONT>",r'\1',s)   # drop caps
    m=re.search(r"<FONT SIZE='\+1' COLOR=\"red\"><B><I>([^<]{2,}?)</I></B></FONT>",s)
    head=None
    if m: head=m[1].strip(); s=s[:m.start()]+s[m.end():]
    s=re.sub(r'<FONT[^>]*COLOR="?red"?[^>]*>\s*(?:<B>)?(?:<I>)?(.*?)(?:</I>)?(?:</B>)?\s*</FONT>',lambda m:'⟦'+re.sub('<[^>]*>','',m[1])+'⟧',s,flags=re.S|re.I)
    s=s.replace('\n',' ')
    ls=[html.unescape(re.sub(r'\s+',' ',re.sub(r'<(?!span)[^>]*>|</?span[^>]*>','',x))).strip() for x in re.split(r'<br\s*/?>',s)]
    return head,[x for x in ls if x]
def load(f):
    s=open(f,encoding='utf8').read()
    h=re.search(r'<P ALIGN="?CENTER"?>(.*?)</P>',s,re.S)[1]
    t=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]*>',' ',h))).strip()
    return t,[(cell(a),cell(b)) for _,a,_,b in ROW.findall(s)]
