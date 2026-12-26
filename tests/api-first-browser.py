"""Search must prefer MYP API without requests on typing; conventional source explicitly optional."""
from pathlib import Path
from html_fixture import fixture_html
from playwright.sync_api import sync_playwright
import shutil
root=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=shutil.which('chromium'),headless=True,args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':375,'height':820})
 page.set_default_timeout(5000)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.route('https://assets.tcgdex.net/**',lambda r:r.fulfill(status=200,content_type='image/png',body=__import__('base64').b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR2cAAAAASUVORK5CYII=')))
 page.set_content(fixture_html((root/'index.html').read_text()))
 page.add_style_tag(content=(root/'styles.css').read_text()+'\n'+(root/'auth.css').read_text())
 page.evaluate("""()=>{const store={};Object.defineProperty(window,'localStorage',{value:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v}});window.confirm=()=>true;window.searchCalls=[];window.mode='success';window.fetch=async(url,opts)=>{if(String(url).startsWith('/api/card-image?resolve=1')){window.artCalls=(window.artCalls||0)+1;return {ok:true,json:async()=>({images:['https://assets.tcgdex.net/en/sv/sv05/123/high.webp']})};}if(String(url).startsWith('/api/mypcards?')){searchCalls.push('myp');if(mode==='limit')return {ok:false,status:429,json:async()=>({error:'Limite compartilhado do catálogo atingido.'})};if(mode==='empty')return {ok:true,json:async()=>({cards:[]})};return {ok:true,json:async()=>({checkedAt:'2026-12-26',cards:[{internal_code:12345,edition_code:'TEF',card_code:'pokemon_tef_123/162',name_en:'Torterra',prices:[{language:'English',printing:'Normal',min_price:'12.50'}]}]})};}throw Error('offline');};window.multiSearch=async()=>{searchCalls.push('conventional');return [{name:'Torterra',game:'Pokémon',collectorNumber:'3',setName:'Plasma Storm',language:'Inglês'}]};}""")
 for file in ('modal-scroll.js','art-recovery.js','app.js'):page.add_script_tag(content=(root/file).read_text())
 page.evaluate("document.getElementById('cloudGate').hidden=true;document.body.classList.remove('cloud-loading');chooseBinder('binder-main');openAdd(0)")
 page.locator('#catalogGame').select_option('pokemon')
 page.locator('#searchInput').fill('Torterra')
 page.wait_for_timeout(1100)
 assert page.evaluate('searchCalls.length')==0
 page.locator('#searchInput').press('Enter')
 page.wait_for_function("document.querySelector('.result-item')?.textContent.includes('MYP Cards')")
 assert page.evaluate('searchCalls')==['myp']
 assert '12,50' in page.locator('.result-item').inner_text()
 page.wait_for_function("document.querySelector('.result-img img')?.naturalWidth>0")
 assert page.evaluate('artCalls')==1
 page.locator('#filterLanguage').select_option('en')
 assert page.evaluate('searchCalls')==['myp']
 page.locator('#conventionalCatalogSearch').click()
 page.wait_for_function("document.querySelector('.result-item')?.textContent.includes('Plasma Storm')")
 assert page.evaluate('searchCalls')==['myp','conventional']
 page.evaluate("mode='limit'")
 page.locator('#mypCatalogSearch').click()
 page.wait_for_function("document.getElementById('searchResults').textContent.includes('Busca MYP indisponível')")
 assert page.evaluate('searchCalls')==['myp','conventional','myp']
 page.evaluate("mode='empty'")
 page.locator('#mypCatalogSearch').click()
 page.wait_for_function("document.getElementById('searchResults').textContent.includes('Nenhuma impressão encontrada')")
 assert page.evaluate('searchCalls')==['myp','conventional','myp','myp']
 page.locator('#catalogGame').select_option('weiss')
 assert page.locator('#mypCatalogSearch').is_visible() and page.locator('#conventionalCatalogSearch').is_hidden()
 assert not errors,errors
 browser.close()
 print('PASS: MYP API first, explicit search, alternate catalog, limit, no results, Weiss and no unnecessary calls.')
