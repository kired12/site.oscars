"""Readable route URLs and server-rendered share previews. No network calls."""
from collections import defaultdict, deque
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlsplit
import html, io, json, re, unicodedata
ROOT=Path(__file__).resolve().parents[1]
G=json.loads((ROOT/'research/oscars-output/graph.json').read_text()); ACTORS=G['actors']; FILMS=G['films']; NAMES=json.loads((ROOT/'media/catalog/names.json').read_text()); MEDIA=json.loads((ROOT/'media/catalog/actors.json').read_text())
BUCKETS=defaultdict(list); BY_ID={r[0]:i for i,r in enumerate(ACTORS)}
for i,(id,name,*_) in enumerate(ACTORS):
    n=''.join(c for c in unicodedata.normalize('NFKD',name) if not unicodedata.combining(c)).lower(); key=re.sub(r'[^a-z0-9]+','-',n).strip('-') or id; BUCKETS[key].append(i)
SLUGS={key if len(values)==1 else key+'-'+ACTORS[i][0]:i for key,values in BUCKETS.items() for i in values}
CREDITS=[[] for _ in ACTORS]
for i,f in enumerate(FILMS):
    for a in f[3]:CREDITS[a].append(i)
def parse(path, prefix='route'):
    parts=path.strip('/').split('/')
    if len(parts) not in (3,4) or parts[0]!=prefix or (len(parts)==4 and parts[3]!='chronological'):return None
    a,b=SLUGS.get(parts[1]),SLUGS.get(parts[2]);return (a,b,len(parts)==4) if a is not None and b is not None and a!=b else None
@lru_cache(maxsize=256)
def distance(a,b,chrono):
    queue=deque([(a,0,0)]); seen={(a,0)}; films_seen=set()
    while queue:
        i,last,d=queue.popleft()
        for fi in CREDITS[i]:
            f=FILMS[fi]; year=f[2]
            if chrono and year<last:continue
            # A film at BFS depth d need only expand once; its release year is fixed.
            if fi in films_seen:continue
            films_seen.add(fi)
            for j in f[3]:
                if j==b:return d+1
                key=(j,year if chrono else 0)
                if key not in seen:seen.add(key);queue.append((j,key[1],d+1))
    return None

def name(i):return NAMES.get(ACTORS[i][0],{}).get('name') or ACTORS[i][1]
def summary(a,b,chrono):
    d=distance(a,b,chrono)
    if d is None:return 'В исследуемом графе маршрут не найден.'
    suffix='фильм' if d%10==1 and d%100!=11 else 'фильма' if d%10 in (2,3,4) and d%100 not in (12,13,14) else 'фильмов'
    return f'{d} {suffix} — кратчайшая связь'+(' по порядку выхода.' if chrono else '.')

def page(path, route):
    a,b,chrono=route; title=f'{name(a)} и {name(b)}'; desc=summary(*route); url='https://oscars.kired.media'+path.rstrip('/')
    img='https://oscars.kired.media/preview'+path.removeprefix('/route').rstrip('/')
    esc=lambda s:html.escape(s,quote=True)
    meta=f'<meta property="og:type" content="website"><meta property="og:site_name" content="Как связаны звёзды «Оскара»?"><meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}"><meta property="og:url" content="{esc(url)}"><meta property="og:image" content="{esc(img)}"><meta property="og:image:type" content="image/png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><link rel="canonical" href="{esc(url)}">'
    src=(ROOT/'index.html').read_text().replace('<head>','<head>\n'+meta,1)
    return re.sub(r'<title>.*?</title>',lambda _:f'<title>{esc(title)} — звёзды «Оскара»</title>',src,count=1).encode()
@lru_cache(maxsize=64)
def image(a,b,chrono):
    from PIL import Image, ImageDraw, ImageFont, ImageOps
    c=Image.new('RGB',(1200,630),'#171717'); d=ImageDraw.Draw(c); gold='#c8b17a'; white='#f7f7f7'
    def font(size,bold=False):
        paths=['/usr/share/fonts/truetype/dejavu/DejaVuSans'+('-Bold' if bold else '')+'.ttf','/System/Library/Fonts/Supplemental/Arial'+(' Bold' if bold else '')+'.ttf']
        for p in paths:
            try:return ImageFont.truetype(p,size)
            except OSError:pass
        return ImageFont.load_default(size=size)
    def fit(text,x,y,width,size,color=white):
        while size>14 and d.textlength(text,font=font(size,True))>width:size-=1
        d.text((x,y),text,font=font(size,True),fill=color,anchor='mt')
    fit('Как связаны звёзды «Оскара»?',600,35,1100,40,gold)
    for i,x in [(a,165),(b,795)]:
        item=MEDIA.get(ACTORS[i][0],{}); local=item.get('local'); box=(x,105,x+240,405)
        if local and (ROOT/local).is_file() and (ROOT/local).resolve().is_relative_to(ROOT):
            try:c.paste(ImageOps.fit(Image.open(ROOT/local).convert('RGB'),(240,300),centering=(.5,.25)),box[:2])
            except OSError:d.rectangle(box,fill='#39352d')
        else:d.rectangle(box,fill='#39352d');fit(' '.join(t[0] for t in name(i).split()[:2]),x+120,235,210,56,gold)
        fit(name(i),x+120,428,370,31)
    d.line((405,255,795,255),fill=gold,width=2);d.ellipse((591,246,609,264),fill=gold)
    fit(summary(a,b,chrono),600,515,1100,32,gold)
    d.text((600,580),'oscars.kired.media',font=font(22),fill='#c5bca9',anchor='mt')
    buf=io.BytesIO();c.save(buf,'PNG',optimize=True);return buf.getvalue()
