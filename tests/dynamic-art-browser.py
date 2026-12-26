"""Chromium canvas regression for dynamic recovery of an unknown Magic printing; all HTTP responses simulated."""
from pathlib import Path
import base64
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
src=(root/'binder3d.js').read_text()
loader=(root/'art-recovery.js').read_text()+'\n'+src[src.index('const imageCache='):src.index('function cover(')]
original='https://img.mypcards.com/img/1/123/magic_m21_0133/magic_m21_0133_en.jpg'
alt='https://tcgplayer-cdn.tcgplayer.com/product/215657_in_1000x1000.jpg'
origin='https://cardfoliotcg.vercel.app'
png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR2cAAAAASUVORK5CYII=')
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,args=['--no-sandbox'])
    page=browser.new_page()
    attempts=[]
    def route(r):
        u=r.request.url
        if u==origin+'/':
            r.fulfill(status=200,content_type='text/html',body='<canvas width="2" height="2"></canvas>')
        elif u in (original,alt):
            attempts.append(u)
            # An intercepted 200 can be treated as CORS-enabled by Chromium/Playwright.
            # Simulate the actual unavailable direct image deterministically.
            r.fulfill(status=502,content_type='text/plain',body='Direct image unavailable')
        elif u.startswith(origin+'/api/card-image?resolve=1'):
            q=parse_qs(urlsplit(u).query)
            assert q['game']==['magic'] and q['set']==['m21'] and q['num']==['0133'] and q['lang']==['en'],q
            attempts.append('lookup')
            r.fulfill(status=200,content_type='application/json',json={'images':[alt]})
        elif u.startswith(origin+'/api/card-image?'):
            target=parse_qs(urlsplit(u).query).get('url',[''])[0]
            attempts.append('relay:'+target)
            if target==alt:r.fulfill(status=200,content_type='image/png',body=png)
            else:r.fulfill(status=502,body='Image unavailable')
        else:r.abort()
    page.route('**/*',route)
    page.goto(origin+'/')
    page.evaluate('()=>{'+loader+'\nwindow.loadTexture=cardArt;return true;}')
    result=page.evaluate("""async original=>{
        const card={game:'Magic: The Gathering',setCode:'M21',collectorNumber:'magic_m21_0133',language:'Inglês',myp:{id:111,printing:'Normal'},imageSmall:original,imageLarge:original};
        const [a,b]=await Promise.all([loadTexture(card),loadTexture(card)]);
        const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
        ctx.drawImage(a,0,0,2,2);
        const bytes=[...ctx.getImageData(0,0,1,1).data];
        const data=canvas.toDataURL();
        await loadTexture(card);
        return {same:a===b,bytes,data,stored:card.imageLarge};
    }""",original)
    assert result['same'] and result['stored']==original
    assert result['data'].startswith('data:image/png;base64,')
    assert result['bytes'][3]>0
    assert attempts==[original,'relay:'+original,'lookup',alt,'relay:'+alt],attempts
    browser.close()
    print('PASS: real Chromium direct-image failure, exact alternate relay, canvas readback and shared texture cache.')
