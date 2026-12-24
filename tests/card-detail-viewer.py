"""Real card viewer with local test artwork, sticky scrolling and mobile layout; simulated services."""
from pathlib import Path
import re, shutil
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('chromium'), headless=True,args=['--no-sandbox'])
    for width,height in ((320,640),(375,800),(540,800),(700,800),(760,820),(844,390),(1280,800),(1280,480)):
        page=browser.new_page(viewport={'width':width,'height':height},has_touch=width<768,is_mobile=width<768)
        page.set_default_timeout(5000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('https://example.com/card.svg',lambda route:route.fulfill(status=200,content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg" width="488" height="680"><rect width="488" height="680" rx="20" fill="#8b7daf"/><rect x="20" y="20" width="448" height="640" rx="15" fill="#292942"/></svg>'))
        page.route('https://cardfolio-myp-widget.vercel.app/**',lambda route:route.fulfill(status=200,content_type='text/html',body='<html><body>Widget simulado MYP Cards</body></html>'))
        html=(root/'index.html').read_text()
        html=re.sub(r'<script\b[^>]*>.*?</script>','',html,flags=re.S)
        html=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>','',html)
        html=re.sub(r'<link\b[^>]*>','',html)
        page.set_content(html)
        page.add_style_tag(content=(root/'styles.css').read_text()+'\n'+(root/'auth.css').read_text())
        page.evaluate("""()=>{const store={'cardfolio-fx':'5.00'};Object.defineProperty(window,'localStorage',{value:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v}});window.fetch=async()=>({ok:true,json:async()=>({date:'2026-12-22',rates:{BRL:5.75}})});}""")
        page.add_script_tag(content=(root/'modal-scroll.js').read_text());page.add_script_tag(content=(root/'app.js').read_text())
        page.evaluate("document.getElementById('cloudGate').hidden=true;document.body.classList.remove('cloud-loading');chooseBinder('binder-main')")
        for kind in ('linked','unlinked','other','demo'):
            page.evaluate("""kind=>{activeBinder().slots[0]=cleanCard({name:'Path to Exile',game:kind==='other'?'Pokémon':'Magic: The Gathering',setName:'Reality Fracture Commander',collectorNumber:'30',rarity:'Incomum',priceBrl:10,acquisitionBrl:100,imageLarge:kind==='demo'?'':'https://example.com/card.svg',myp:kind==='linked'?{id:461849}:null,demo:kind==='demo'});if(kind==='demo')activeBinder().slots[0].demo=true;chooseSlot(0)}""",kind)
            dialog=page.locator('#detailsDialog');assert dialog.is_visible()
            art=page.locator('#detailsDialog .details-art')
            card=art.locator('.card-fallback' if kind=='demo' else 'img')
            if kind!='demo': page.wait_for_function("document.querySelector('#detailsDialog .details-art img').naturalWidth>0")
            dialog.evaluate('e=>e.scrollTop=0')
            page.wait_for_timeout(120)
            start=card.bounding_box(); bounds=dialog.bounding_box()
            assert start['y']>=bounds['y'] and start['y']+start['height']<=bounds['y']+bounds['height']+1,(width,height,kind,start,bounds)
            assert start['width']>50 and start['height']>60
            assert dialog.evaluate('e=>getComputedStyle(e).scrollbarColor')=='rgb(118, 97, 173) rgb(20, 24, 39)'
            assert dialog.evaluate('e=>getComputedStyle(e).scrollbarWidth')=='thin'
            if kind=='linked':
                dialog.evaluate('e=>e.scrollTop=Math.min(350,e.scrollHeight-e.clientHeight)')
                page.wait_for_timeout(100)
                after=card.bounding_box()
                assert dialog.evaluate('e=>e.scrollTop')>50
                if width>700:
                    assert art.evaluate('e=>getComputedStyle(e).position')=='sticky'
                    assert abs(after['y']-start['y'])<=2,(width,height,start,after)
                else:
                    assert art.evaluate('e=>getComputedStyle(e).position')=='static'
                    assert after['y']<start['y']-50,(width,height,start,after)
                    assert art.evaluate('e=>e.getBoundingClientRect().bottom<=e.nextElementSibling.getBoundingClientRect().top+1')
                dialog.evaluate('e=>e.scrollTop=0')
            # Major groups are separated even when optional sections are absent.
            gaps=page.locator('#detailsDialog .details-data').evaluate('e=>Array.from(e.children).slice(1).map((el,i)=>el.getBoundingClientRect().top-e.children[i].getBoundingClientRect().bottom)')
            assert all(g>=19 for g in gaps), (width,kind,gaps)
            assert dialog.evaluate('e=>e.scrollWidth<=e.clientWidth+1'),(width,kind,dialog.evaluate('e=>[e.scrollWidth,e.clientWidth]'))
            if kind=='linked': assert dialog.evaluate('e=>e.scrollHeight>e.clientHeight'),(width,kind)
            assert dialog.evaluate('e=>["auto","scroll"].includes(getComputedStyle(e).overflowY)')
            assert page.locator('#detailsDialog .detail-grid').evaluate('e=>parseFloat(getComputedStyle(e).rowGap)>=20')
            if kind in ('linked','unlinked'):
                assert page.locator('#mypLookup').count()==1 and page.locator('#mypManual').count()==1
                assert page.locator('#mypLookup').evaluate('e=>e.getBoundingClientRect().height>=42')
                assert page.locator('#mypLookup').evaluate('e=>parseFloat(getComputedStyle(e.parentElement).gap)>=10')
            if kind=='linked':
                f=page.locator('#mypWidget iframe');assert f.count()==1
                assert 'cardfolio-myp-widget.vercel.app' in f.get_attribute('src')
                assert f.get_attribute('sandbox')=='allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox'
                assert page.locator('#mypWidget').evaluate('e=>parseFloat(getComputedStyle(e).gap)>=10')
                page.locator('#mypShowWidget').click();assert f.count()==1
            else: assert page.locator('#mypWidget').count()==0
            page.locator('#removeCardButton').scroll_into_view_if_needed();assert page.locator('#removeCardButton').is_visible()
            page.locator('#detailsDialog .close-button').click();assert not dialog.is_visible()
        assert not errors,errors
        print(f'OK {width}x{height}: artwork, scroll, spacing, widget reload, fallback and no horizontal overflow')
        page.close()
    browser.close()
