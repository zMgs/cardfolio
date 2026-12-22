"""Local Chromium integration with simulated provider. No real Supabase or MYP requests."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from pathlib import Path
from threading import Thread
import json
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
HEADERS=json.loads((ROOT/'vercel.json').read_text())['headers'][0]['headers']
class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        for h in HEADERS: self.send_header(h['key'],h['value'])
        super().end_headers()
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
        page=browser.new_page()
        base=f'http://127.0.0.1:{server.server_port}'
        def route(r):
            u=r.request.url
            if u.startswith(base+'/api/auth-config'): r.fulfill(status=503,body='{}')
            elif u.startswith(base+'/'): r.continue_()
            elif u=='https://mypcards.com/js/embed.js':
                r.fulfill(status=200,content_type='application/javascript',body="let a=false,b=false;try{parent.localStorage.getItem('session');a=true}catch{};try{localStorage.getItem('session');b=true}catch{};document.getElementById('widget').textContent=JSON.stringify({parentAccess:a,storageAccess:b});")
            else: r.abort()
        page.route('**/*',route)
        page.goto(base+'/',wait_until='domcontentloaded')
        page.wait_for_function("typeof mypWidget === 'function'")
        page.evaluate("localStorage.setItem('session','mock-only');const host=document.createElement('div');host.id='mypWidget';document.body.appendChild(host);mypWidget({myp:{id:65127}})")
        widget=page.frame_locator('#mypWidget iframe')
        widget.locator('#widget').wait_for()
        widget.locator('#widget').get_by_text('{"parentAccess":false,"storageAccess":false}',exact=True).wait_for(timeout=10000)
        assert page.evaluate("localStorage.getItem('session')")=='mock-only'
        page.evaluate("const s=document.createElement('script');s.textContent='window.inlineRan=true';document.body.appendChild(s)")
        assert page.evaluate('window.inlineRan!==true')
        page.goto(base+'/privacidade.html');assert 'Privacidade' in page.title()
        browser.close()
        print('OK: real Chromium sandbox prevents parent/local storage reads; inline CSP blocks execution; privacy page loads. External widget and auth simulated.')
finally: server.shutdown()
