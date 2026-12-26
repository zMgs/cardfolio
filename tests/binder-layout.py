"""Real HTML/CSS and app.js, offline Chromium; no external APIs or WebGL."""
from pathlib import Path
from html_fixture import fixture_html
import re,shutil,base64
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=shutil.which('chromium'),headless=True,args=['--no-sandbox'])
 for width in (320,375,768,1280):
  page=browser.new_page(viewport={'width':width,'height':800},has_touch=width<=768,is_mobile=width<=768);page.set_default_timeout(4000)
  page.route('https://img.mypcards.com/img/2/2098/pokemon_tef_164_162/pokemon_tef_164_162_en.jpg',lambda r:r.fulfill(status=502,body='unavailable'))
  page.route('https://assets.tcgdex.net/en/sv/sv05/164/high.webp',lambda r:r.fulfill(status=200,content_type='image/png',body=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR2cAAAAASUVORK5CYII=')))
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  html=(root/'index.html').read_text();html=fixture_html(html);page.set_content(html)
  page.add_style_tag(content=(root/'styles.css').read_text()+'\n'+(root/'auth.css').read_text())
  page.evaluate("""()=>{const store={};Object.defineProperty(window,'localStorage',{value:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v}});window.confirm=()=>true;window.fetch=async()=>{throw Error('offline')};}""")
  page.add_script_tag(content=(root/'modal-scroll.js').read_text());page.add_script_tag(content=(root/'art-recovery.js').read_text());page.add_script_tag(content=(root/'app.js').read_text());page.evaluate("document.getElementById('cloudGate').hidden=true;document.body.classList.remove('cloud-loading')")
  page.locator('#binderQuery').fill('llanowar');assert page.locator('[data-binder-hit]').count()==1;page.locator('[data-binder-hit]').click();assert page.locator('#detailsDialog').evaluate('(e)=>e.open');page.keyboard.press('Escape')
  for n in (1,2,3,4):
   page.evaluate("chooseBinder('binder-main')");page.locator('#renameBinderButton').click();page.locator('#binderGridSize').select_option(str(n));page.locator('#binderFormSubmit').click();assert page.evaluate('gridSize(activeBinder())')==n
   page.locator('#viewPages').select_option('1');assert page.locator('#leftSlots .pocket-slot').count()==n*n;assert page.locator('#rightSlots .pocket-slot').count()==0
   before=page.evaluate('activeBinder().slots.length');page.locator('#addPagesButton').click();assert page.evaluate('activeBinder().slots.length')==before+n*n
   assert page.evaluate('deletePage(activeBinder().slots.length/perPage(activeBinder()))');assert page.evaluate('activeBinder().slots.length')==before
   page.locator('#viewPages').select_option('2');assert page.locator('#leftSlots .pocket-slot').count()==n*n
   page.locator('#focusBinder').click();assert page.locator('#binderSection').evaluate("e=>e.classList.contains('binder-focused')");assert page.locator('#binderSection').evaluate('e=>e.getBoundingClientRect().width')<=width+1;page.locator('#focusBinder').click()
  page.evaluate("chooseBinder('binder-demo')");before=page.evaluate('activeBinder().slots.filter(Boolean).map(x=>x.id)');page.locator('#renameBinderButton').click();page.locator('#binderGridSize').select_option('4');page.locator('#binderFormSubmit').click();assert page.evaluate('activeBinder().slots.filter(Boolean).map(x=>x.id)')==before;assert not page.evaluate('deletePage(1)');assert page.evaluate('cardfolioCloud.snapshot().version')==2
  page.evaluate("""()=>{chooseBinder('binder-main');activeBinder().slots[0]=cleanCard({name:'Grotle',game:'Pokémon',setCode:'TEF',collectorNumber:'164/162',language:'Inglês',imageLarge:'https://img.mypcards.com/img/2/2098/pokemon_tef_164_162/pokemon_tef_164_162_en.jpg',imageSmall:'https://img.mypcards.com/img/2/2098/pokemon_tef_164_162/pokemon_tef_164_162_en.jpg'});spreadIndex=0;render();}""")
  page.wait_for_function("document.querySelector('#leftSlots [data-slot=\"0\"] img')?.naturalWidth>0")
  assert page.locator('#leftSlots [data-slot="0"] img').get_attribute('src')=='https://assets.tcgdex.net/en/sv/sv05/164/high.webp'
  page.evaluate('chooseSlot(0)')
  page.wait_for_function("document.querySelector('.details-art img')?.naturalWidth>0")
  assert page.locator('.details-art img').get_attribute('src')=='https://assets.tcgdex.net/en/sv/sv05/164/high.webp'
  page.wait_for_function("document.getElementById('detailArtStatus').textContent.includes('Alternativa carregada')")
  assert page.evaluate('activeBinder().slots[0].imageLarge')=='https://img.mypcards.com/img/2/2098/pokemon_tef_164_162/pokemon_tef_164_162_en.jpg'
  page.keyboard.press('Escape')
  page.evaluate("activeBinder().slots[0]=cleanCard({name:'Sem arte',game:'Pokémon'});chooseSlot(0)")
  assert 'Nenhuma imagem' in page.locator('#detailArtStatus').inner_text()
  page.keyboard.press('Escape')
  page.route('https://example.com/unavailable.jpg',lambda r:r.fulfill(status=502,body='unavailable'))
  page.evaluate("activeBinder().slots[0]=cleanCard({name:'Arte indisponível',game:'Pokémon',imageLarge:'https://example.com/unavailable.jpg'});chooseSlot(0)")
  page.wait_for_function("document.getElementById('detailArtStatus').textContent.includes('Falha de carregamento')")
  page.keyboard.press('Escape')
  assert not errors,errors
  print(f'OK {width}px: search, grid 1–4, one/two pages, focus, add/remove, card preservation and occupied-page rejection');page.close()
 browser.close()
