"""Exercise actual pageTexture and projected DOM fallback when all canvas loads fail."""
from pathlib import Path
import base64
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
src=(root/'binder3d.js').read_text()
layer=src[src.index('// Browser display fallback,'):src.index('function sheet(')]
art='https://img.mypcards.com/img/2/232/pokemon_blw_113/pokemon_blw_113_en.jpg'
png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR2cAAAAASUVORK5CYII=')
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':900,'height':800})
 page.route('https://cardfoliotcg.vercel.app/',lambda r:r.fulfill(status=200,content_type='text/html',body='<div id="host" style="position:relative;width:450px;height:600px"></div>'))
 page.route(art,lambda r:r.fulfill(status=200,content_type='image/png',body=png))
 page.goto('https://cardfoliotcg.vercel.app/')
 page.evaluate("""({layer,art})=>{const host=document.getElementById('host'),W=3,H=4,camera={};let busy=false,gesture=null,pages=[];
 const card={name:'Reshiram',imageLarge:art,imageSmall:art};const api={binder:()=>({slots:[card]})};
 const perPage=()=>1,pocketRect=()=>({a:0,y:0,w:900,h:1200}),texture=c=>({image:c,needsUpdate:false});
 const T={Vector3:class{constructor(x,y,z){Object.assign(this,{x,y,z});}project(){this.x/=1.5;this.y/=2;}}};
 globalThis.CardfolioArt={display:c=>[c.imageLarge],recover:async()=>[],missing:()=>[],productArt:()=>[],identity:()=>null};
 const cardArt=async()=>{throw Error('No CORS-safe texture')};
 eval(layer+'\\nconst map=pageTexture(0);pages=[{visible:true,material:{map},localToWorld:q=>q}];window.tick=updateDisplayLayer;window.turning=v=>busy=v;window.empty=()=>pages=[];window.matrix=quadMatrix;');}""",{'layer':layer,'art':art})
 page.wait_for_function("()=>{tick();return document.querySelector('#host img')?.naturalWidth>0}")
 assert page.locator('#host img').get_attribute('src')==art
 assert page.locator('#host img').evaluate("e=>getComputedStyle(e).pointerEvents")=='none'
 rect=page.locator('#host img').bounding_box()
 assert 440<rect['width']<450 and 590<rect['height']<600,rect
 page.evaluate('turning(true);tick()');assert page.locator('#host img').count()==0
 page.evaluate('turning(false);tick()');assert page.locator('#host img').count()==1
 assert page.locator('#host img').evaluate('e=>e.style.transform.startsWith("matrix3d")')
 page.evaluate('empty();tick()');assert page.locator('#host img').count()==0
 browser.close()
 print('PASS: display-only image visible in 3D pocket, correct transform, no input interception, turn hide/restore and cleanup.')
