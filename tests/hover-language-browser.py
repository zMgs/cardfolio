"""Real Chromium image loads + actual hover code; simulated catalog responses."""
from pathlib import Path
import base64
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
binder=(root/'binder3d.js').read_text()
app=(root/'app.js').read_text()
loader=(root/'art-recovery.js').read_text()+'\n'+binder[binder.index('const imageCache='):binder.index('function cover(')]
layer=binder[binder.index('// Browser display fallback,'):binder.index('function sheet(')]
hover=app[app.index('let hoverState=null;'):app.index('function renderDetails()')]
origin='https://cardfoliotcg.vercel.app'
en='https://img.mypcards.com/img/2/206/pokemon_sts_019_114/pokemon_sts_019_114_en.jpg'
pt='https://assets.tcgdex.net/pt/xy/xy11/19/high.webp'
png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR2cAAAAASUVORK5CYII=')
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':1000,'height':800})
 attempts=[]
 def route(r):
  url=r.request.url
  if url==origin+'/':r.fulfill(status=200,content_type='text/html',body='<div id="host" style="position:relative;width:450px;height:600px"></div><div id="hoverPreview"><div id="hoverPreviewContent"></div></div>')
  elif url.startswith(origin+'/api/card-image?resolve=1'):
   q=parse_qs(urlsplit(url).query);assert q['lang']==['pt'] and q['set']==['sts'] and q['total']==['114'],q
   attempts.append('lookup');r.fulfill(status=200,json={'images':[pt]})
  elif url in (pt,en):attempts.append(url);r.fulfill(status=200,content_type='image/png',headers={'Access-Control-Allow-Origin':'*'},body=png)
  else:r.abort()
 page.route('**/*',route)
 page.goto(origin+'/')
 page.evaluate("""({loader,layer,hover,en})=>{
 const host=document.getElementById('host'), W=3,H=4,camera={};let busy=false,gesture=null,pages=[];
 const card={name:'Monferno',game:'Pokémon',setCode:'STS',collectorNumber:'pokemon_sts_019/114',language:'Português',myp:{id:1,printing:'Normal'},imageSmall:en,imageLarge:en};
 const perPage=()=>1,pocketRect=()=>({a:0,y:0,w:900,h:1200}),texture=c=>({image:c,needsUpdate:false});
 const T={Vector3:class{constructor(x,y,z){Object.assign(this,{x,y,z});}project(){this.x/=1.5;this.y/=2;}}};
 const $=id=>document.getElementById(id),safeUrl=v=>v||'',esc=v=>String(v),displayArt=c=>CardfolioArt.display(c),artIdentityAttr=()=>'',artNext=()=>'',brl=()=>null,price=()=>'',mypCredit='',hydrateMissingArt=()=>{};
 const api={binder:()=>({slots:[card]}),preview:(...args)=>window.show(...args)};
 eval(loader+'\\n'+layer+'\\n'+hover+'\\nwindow.show=showPreview;const map=pageTexture(0);pages=[{visible:true,userData:{side:1,first:0},material:{map},localToWorld:q=>q}];const h={side:1,index:0};window.actual=()=>visibleArt(h);window.hoverIt=()=>{const source=visibleArt(h);lastHover={h,c:card,x:10,y:10,source};showPreview(card,10,10,source);};window.tick=()=>{updateDisplayLayer();syncHoverArt();};window.card=card;');
 }""",{'loader':loader,'layer':layer,'hover':hover,'en':en})
 page.wait_for_function("()=>{tick();return !!actual()}")
 assert page.evaluate('actual()')==pt
 page.evaluate('hoverIt()')
 assert page.locator('#hoverPreviewContent img').get_attribute('src')==pt
 page.evaluate("window.firstHover=document.querySelector('#hoverPreviewContent img');hoverIt()")
 assert page.evaluate("window.firstHover===document.querySelector('#hoverPreviewContent img')")
 assert page.evaluate('card.imageLarge')==en
 assert en not in attempts,attempts
 browser.close()
 print('PASS: Portuguese exact lookup wins even when English works; hover reuses actual texture and does not rewrite the saved card.')
