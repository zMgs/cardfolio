"""Production HTML, auth, collection and profile JS; all backend requests simulated."""
from pathlib import Path
import shutil, re, base64
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
url=lambda s:'data:text/javascript;base64,'+base64.b64encode(s.encode()).decode()
client='''export function createClient(){const u={id:'test-user',email:'test@example.test',email_confirmed_at:'now',identities:[{provider:'email'}]};const q={select(){return q},eq(){return q},maybeSingle:async()=>({data:null})};return {auth:{onAuthStateChange(cb){cb('INITIAL_SESSION',{user:u,access_token:'fake-token'});}},from(){return q},channel(){return {on(){return this},subscribe(){return this}}}}}'''
cloud='''export function cloudLibrary(client,bridge){return {start:async()=>{bridge.replace(bridge.guest());},dirty:()=>false,change:()=>{window.writes=(window.writes||0)+1;return true},sync:async()=>{},cleanupReady:()=>true}}'''
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=shutil.which('chromium'),headless=True,args=['--no-sandbox'])
 for width in (375,1280):
  page=browser.new_page(viewport={'width':width,'height':800},has_touch=width==375,is_mobile=width==375);page.set_default_timeout(5000)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  html=(root/'index.html').read_text();html=re.sub(r'<script\b[^>]*>.*?</script>','',html,flags=re.S);html=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>','',html);html=re.sub(r'<link\b[^>]*>','',html);page.set_content(html)
  page.add_style_tag(content=(root/'styles.css').read_text()+'\n'+(root/'auth.css').read_text())
  page.evaluate("""()=>{const store={};const storage={getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v,removeItem:k=>delete store[k]};Object.defineProperty(window,'localStorage',{value:storage});Object.defineProperty(window,'sessionStorage',{value:storage});window.confirm=()=>true;window.server={value:'none',ready:0,finish:0};window.fetch=async(path,opts)=>{const reply=body=>({ok:true,json:async()=>body});if(path==='/api/auth-config')return reply({url:'https://test.supabase.co',key:'sb_publishable_mock'});if(path==='/api/account-deletion'){const a=JSON.parse(opts.body).action,s=window.server;if(a==='send')return reply({state:'code_sent'});if(a==='begin'){s.value='waiting';s.ready=60;}if(a==='cancel')s.value='none';if(a==='finish'){s.value='deleting';s.finish++;}return reply({state:s.value,deletion_enabled:true,ready_at:new Date(Date.now()+s.ready*1000).toISOString()});}throw Error('offline fixture');};}""")
  page.add_script_tag(content=(root/'modal-scroll.js').read_text());page.add_script_tag(content=(root/'app.js').read_text())
  mocks={'cloud.js':cloud,'safe-storage.js':'export function safeStorage(){return {preview:async()=>({paths:[],revision:1,bytes:0,files:0,cardsBytes:0,coversBytes:0,unusedFiles:0,eligibleFiles:0,unusedBytes:0})}}','image-storage.js':'export function imageStorage(){return {hasUnavailable:()=>false}}'}
  def module(name):
   source=mocks.get(name) or (root/name).read_text()
   return url(re.sub(r'\./([a-z-]+\.js)\?v=[0-9.]+',lambda m:module(m[1]),source).replace('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm',url(client)))
  page.evaluate('async u=>{await import(u)}',module('auth.js'));page.wait_for_function("document.getElementById('cloudGate').hidden")
  def begin():
   page.locator('#accountDataSection').evaluate('(e)=>e.open=true');page.locator('#deleteSend').click();page.locator('#deleteCode').fill('123456');page.locator('#deleteConfirm').fill('EXCLUIR');page.locator('#deleteAck').check();page.locator('#deleteBegin').click();page.wait_for_function("document.body.classList.contains('deletion-readonly') && !document.getElementById('deleteCancel').disabled")
  page.locator('#accountButton').click();begin();assert page.locator('#deleteFinish').is_disabled(); assert page.locator('.app-shell').evaluate('(e)=>!e.inert')
  page.locator('#accountClose').click();page.wait_for_function("!document.getElementById('accountDialog').open")
  assert page.locator('#deletionReviewBanner').is_visible(); before=page.evaluate('cardfolioCloud.snapshot()'); assert page.evaluate('cardfolio.move(0,1)') is False; assert before==page.evaluate('cardfolioCloud.snapshot()');assert not page.evaluate('window.writes||0')
  page.locator('#collectionButton').click();assert page.locator('#collectionDialog').evaluate('(e)=>e.open');page.keyboard.press('Escape')
  page.locator('.shelf-item').last.click();assert page.evaluate('cardfolioCloud.snapshot().activeBinderId')!=before['activeBinderId'];assert not page.evaluate('window.writes||0')
  page.locator('.shelf-item').first.click();page.locator('.pocket-slot.is-filled').first.click();assert page.locator('#detailsDialog').evaluate('(e)=>e.open');page.keyboard.press('Escape');assert not page.evaluate('window.writes||0')
  page.locator('#deletionReview').click();page.wait_for_function("!document.getElementById('deleteCancel').disabled");page.keyboard.press('Escape');page.wait_for_function("!document.getElementById('accountDialog').open")
  page.evaluate('server.ready=-1');page.locator('#deletionReview').click();page.wait_for_function("!document.getElementById('deleteFinish').disabled");assert page.evaluate('server.finish')==0
  page.locator('#deleteCancel').click();page.wait_for_function("!document.body.classList.contains('deletion-readonly')");assert page.locator('#deletionReviewBanner').is_hidden();page.locator('#accountClose').click();assert page.locator('#addCardButton').evaluate('(e)=>getComputedStyle(e).pointerEvents')!='none'
  page.locator('#accountButton').click();begin();page.evaluate('server.ready=-1');page.locator('#deleteRefresh').click();page.wait_for_function("!document.getElementById('deleteFinish').disabled");page.locator('#deleteFinish').click();page.wait_for_function("document.querySelector('.app-shell').inert && document.getElementById('deleteCancel').hidden && !document.getElementById('deleteFinish').disabled");page.locator('#accountClose').click();assert page.locator('#accountDialog').evaluate('(e)=>e.open');assert page.evaluate('server.finish')==1
  assert not errors,errors
  print(f'OK {width}px: pending review, actual close/reopen, browse, no writes, cancel after countdown, explicit finish hard lock (mock API)');page.close()
 browser.close()
