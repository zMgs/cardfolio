"""Cross-origin integration test with simulated HTTPS sites, no real account or provider.
Run: python tests/browser-security.py PATH_TO_EXTRACTED_WIDGET
Requires Python Playwright and Chromium. The widget is a separate project.
"""
from pathlib import Path
import json, sys, shutil, mimetypes
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
WIDGET=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else ROOT.parent/'Cardfolio_MYP_Widget_V1_1'
PARENT=sys.argv[2] if len(sys.argv)>2 else 'https://cardfoliotcg.vercel.app'
ORIGIN='https://cardfolio-myp-widget.vercel.app'
PROVIDER='https://mypcards.com'
def headers(root):
    return {x['key']:x['value'] for x in json.loads((root/'vercel.json').read_text())['headers'][0]['headers']}
parent_headers=headers(ROOT); widget_headers=headers(WIDGET)
# Use the exact production function but not the full binder or real auth.
app=(ROOT/'app.js').read_text()
fn=app[app.index('const MYP_WIDGET_ORIGIN ='):app.index('\n',app.index('\n}',app.index('function mypWidget(c)'))+2)]
bootstrap="const $=id=>document.getElementById(id);localStorage.setItem('session','mock-only');"+fn+"\nmypWidget({myp:{id:65127}});"
with sync_playwright() as p:
    executable=shutil.which('chromium') or shutil.which('chromium-browser')
    browser=p.chromium.launch(**({'executable_path':executable} if executable else {}),headless=True,args=['--no-sandbox'])
    page=browser.new_page()
    def fulfill(r):
        u=urlsplit(r.request.url); origin=f'{u.scheme}://{u.netloc}'
        if origin==PARENT:
            if u.path=='/':r.fulfill(status=200,headers=parent_headers,content_type='text/html',body='<div id="mypWidget"></div><script src="/fixture.js"></script>')
            elif u.path=='/fixture.js':r.fulfill(status=200,headers=parent_headers,content_type='application/javascript',body=bootstrap)
            else:r.fulfill(status=404,headers=parent_headers,body='not found')
        elif origin==ORIGIN:
            file=WIDGET/('index.html' if u.path=='/' else u.path.lstrip('/'))
            if file.name in ('index.html','widget.css','widget.js') and file.is_file():r.fulfill(status=200,headers=widget_headers,content_type=mimetypes.guess_type(file.name)[0],body=file.read_bytes())
            else:r.fulfill(status=404,body='not found')
        elif origin==PROVIDER and u.path=='/js/embed.js':
            r.fulfill(status=200,content_type='application/javascript',body="let blocked=false;try{parent.localStorage.getItem('session')}catch{blocked=true};const h=document.getElementById('widget');h.dataset.blocked=String(blocked);const f=document.createElement('iframe');f.src='https://mypcards.com/embed-fixture';f.width='360';f.height='136';h.append(f);")
        elif origin==PROVIDER and u.path=='/embed-fixture':
            r.fulfill(status=200,headers={'Content-Security-Policy':'frame-ancestors *'},content_type='text/html',body='<p id="price">Cotação simulada</p><a id="market" target="_blank" rel="noopener noreferrer" href="https://mypcards.com/magic/produto/65127">Ver no MYP Cards</a>')
        elif origin==PROVIDER and u.path=='/magic/produto/65127':
            r.fulfill(status=200,content_type='text/html',body='<p>Marketplace simulado</p>')
        else:r.abort()
    page.context.route('**/*',fulfill)
    page.goto(PARENT+'/',wait_until='domcontentloaded',timeout=10000)
    outer=page.frame_locator('#mypWidget iframe')
    outer.locator('#widget[data-blocked="true"]').wait_for(timeout=10000)
    outer.frame_locator('iframe').locator('#price').wait_for(timeout=10000)
    assert page.evaluate("localStorage.getItem('session')")=='mock-only'
    assert page.locator('#mypWidget iframe').get_attribute('src')==ORIGIN+'/?id=65127&v=1.2'
    assert page.locator('#mypWidget iframe').get_attribute('sandbox')=='allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox'
    page.wait_for_function("document.querySelector('#mypWidget iframe').style.height==='136px'",timeout=10000)
    bounds=outer.locator('#widget iframe').bounding_box(); wrapper=outer.locator('#widget').bounding_box()
    assert abs((bounds['x']+bounds['width']/2)-(wrapper['x']+wrapper['width']/2))<=1
    with page.expect_popup(timeout=10000) as popup:
        outer.frame_locator('iframe').locator('#market').click()
    popup.value.wait_for_url(PROVIDER+'/magic/produto/65127',timeout=10000)
    assert page.url==PARENT+'/'
    assert page.evaluate("localStorage.getItem('session')")=='mock-only'
    browser.close()
    print('OK: nested provider CSP frame-ancestors * allows HTTPS ancestors; external script cannot read parent storage; only public ID is sent; centered height and marketplace popup work (real Chromium, simulated provider).')
