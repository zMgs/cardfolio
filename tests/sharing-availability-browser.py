"""Browser regression: distinguish loading, failure and intentional disabled; recover on retry."""
from pathlib import Path
from html_fixture import fixture_html
import base64
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
code='data:text/javascript;base64,'+base64.b64encode((root/'sharing-owner.js').read_bytes()).decode()
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,args=['--no-sandbox'])
 page=browser.new_page()
 page.set_content(fixture_html((root/'index.html').read_text()))
 page.evaluate("document.getElementById('cloudGate').hidden=true;document.body.classList.remove('cloud-loading')")
 page.evaluate("""async code=>{const {sharingOwner}=await import(code);window.mode='pending';window.answer=null;window.calls=0;window.cardfolio={binder:()=>({id:'b'})};sharingOwner({getClient:()=>({rpc:(name,args)=>{if(name==='cardfolio_cover_owner_v10')return Promise.resolve({data:{enabled:true,covers:[]}});if(name==='cardfolio_card_preview_owner_v10')return Promise.resolve({data:{cards:[]}});calls++;if(mode==='pending')return new Promise(resolve=>answer=resolve);return Promise.resolve({data:{enabled:mode==='enabled',profile:null,shares:[]}});}}),getSession:()=>({user:{id:'u'}}),ready:()=>true,canPublish:()=>true,getRevision:()=>1,getBinders:()=>[{id:'b',name:'Test',slots:[]}],openAccount:()=>{}})}""",code)
 page.locator('#shareButton').click()
 assert 'Verificando' in page.locator('#shareAvailability').inner_text()
 assert page.locator('#shareVisibility').is_disabled()
 assert page.locator('#shareRetry').is_hidden()
 page.evaluate("answer({error:{code:'NETWORK'}})")
 page.wait_for_function("document.getElementById('shareAvailability').textContent.includes('Não foi possível')")
 assert page.locator('#shareRetry').is_visible()
 assert page.locator('#shareVisibility').is_disabled()
 page.evaluate("mode='enabled'");page.locator('#shareRetry').click()
 page.wait_for_function("!document.getElementById('shareVisibility').disabled")
 assert page.locator('#shareAvailability').inner_text()=='Compartilhamento disponível.'
 assert page.locator('#shareRetry').is_hidden()
 page.locator('#shareClose').click();page.wait_for_function("!document.getElementById('shareDialog').open")
 page.evaluate("mode='disabled'");page.locator('#shareButton').click()
 page.wait_for_function("document.getElementById('shareAvailability').textContent.includes('desativado pelo administrador')")
 assert page.locator('#shareVisibility').is_disabled()
 assert page.locator('#shareRetry').is_hidden()
 assert page.evaluate('calls')==3
 browser.close()
 print('PASS: loading, error, safe retry, enabled and genuine disabled states.')
