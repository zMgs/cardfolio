"""Real HTML/CSS and app.js, offline Chromium; no external APIs or WebGL."""
from pathlib import Path
import re,shutil
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=shutil.which('chromium'),headless=True,args=['--no-sandbox'])
 for width in (320,375,768,1280):
  page=browser.new_page(viewport={'width':width,'height':800},has_touch=width<=768,is_mobile=width<=768);page.set_default_timeout(4000)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  html=(root/'index.html').read_text();html=re.sub(r'<script\b[^>]*>.*?</script>','',html,flags=re.S);html=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>','',html);html=re.sub(r'<link\b[^>]*>','',html);page.set_content(html)
  page.add_style_tag(content=(root/'styles.css').read_text()+'\n'+(root/'auth.css').read_text())
  page.evaluate("""()=>{const store={};Object.defineProperty(window,'localStorage',{value:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v}});window.confirm=()=>true;window.fetch=async()=>{throw Error('offline')};}""")
  page.add_script_tag(content=(root/'modal-scroll.js').read_text());page.add_script_tag(content=(root/'app.js').read_text());page.evaluate("document.getElementById('cloudGate').hidden=true;document.body.classList.remove('cloud-loading')")
  page.locator('#binderQuery').fill('llanowar');assert page.locator('[data-binder-hit]').count()==1;page.locator('[data-binder-hit]').click();assert page.locator('#detailsDialog').evaluate('(e)=>e.open');page.keyboard.press('Escape')
  for n in (1,2,3,4):
   page.evaluate("chooseBinder('binder-main')");page.locator('#renameBinderButton').click();page.locator('#binderGridSize').select_option(str(n));page.locator('#binderFormSubmit').click();assert page.evaluate('gridSize(activeBinder())')==n
   page.locator('#viewPages').select_option('1');assert page.locator('#leftSlots .pocket-slot').count()==n*n;assert page.locator('#rightSlots .pocket-slot').count()==0
   before=page.evaluate('activeBinder().slots.length');page.locator('#addPagesButton').click();assert page.evaluate('activeBinder().slots.length')==before+n*n
   assert page.evaluate('deletePage(activeBinder().slots.length/perPage(activeBinder()))');assert page.evaluate('activeBinder().slots.length')==before
   page.locator('#viewPages').select_option('2');assert page.locator('#leftSlots .pocket-slot').count()==n*n
   page.locator('#focusBinder').click();assert page.locator('#binderSection').evaluate("e=>e.classList.contains('binder-focused')");assert page.locator('#binderSection').evaluate('e=>e.getBoundingClientRect().width')<=width+1;page.locator('#focusBinder').click()
  page.evaluate("chooseBinder('binder-demo')");before=page.evaluate('activeBinder().slots.filter(Boolean).map(x=>x.id)');page.locator('#renameBinderButton').click();page.locator('#binderGridSize').select_option('4');page.locator('#binderFormSubmit').click();assert page.evaluate('activeBinder().slots.filter(Boolean).map(x=>x.id)')==before;assert not page.evaluate('deletePage(1)');assert page.evaluate('cardfolioCloud.snapshot().version')==2
  assert not errors,errors
  print(f'OK {width}px: search, grid 1–4, one/two pages, focus, add/remove, card preservation and occupied-page rejection');page.close()
 browser.close()
