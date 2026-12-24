"""V9.1 browser fixture: real HTML/CSS/app and profile module; simulated FX/profile APIs, no WebGL."""
from pathlib import Path
import base64,re,shutil
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
url=lambda s:'data:text/javascript;base64,'+base64.b64encode(s.encode()).decode()
profile_module=url((root/'account-center.js').read_text().replace('./account-profile.js?v=9.0.8',url((root/'account-profile.js').read_text())))
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=shutil.which('chromium'),headless=True,args=['--no-sandbox'])
 for width in (320,375,768,1280):
  page=browser.new_page(viewport={'width':width,'height':800},has_touch=width<768,is_mobile=width<768);page.set_default_timeout(4000)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  html=(root/'index.html').read_text();html=re.sub(r'<script\b[^>]*>.*?</script>','',html,flags=re.S);html=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>','',html);html=re.sub(r'<link\b[^>]*>','',html);page.set_content(html)
  page.add_style_tag(content=(root/'styles.css').read_text()+'\n'+(root/'auth.css').read_text())
  page.evaluate("""()=>{const store={'cardfolio-fx':'5.00'};Object.defineProperty(window,'localStorage',{value:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v}});window.confirm=()=>true;window.fxRequests=0;window.fetch=async()=>{window.fxRequests++;return {ok:true,json:async()=>({date:'2026-12-22',rates:{BRL:5.75}})}};}""")
  page.add_script_tag(content=(root/'modal-scroll.js').read_text());page.add_script_tag(content=(root/'app.js').read_text());page.evaluate("document.getElementById('cloudGate').hidden=true;document.body.classList.remove('cloud-loading')")
  page.wait_for_function('fx===5.75');assert page.evaluate('fxRequests')==1;page.evaluate('refreshFx()');assert page.evaluate('fxRequests')==1
  assert page.locator('#fxRate').count()==0;assert page.locator('#fxStatus').text_content().find('2026-12-22')>=0
  for i in ('importButton','exportButton'):assert page.locator('#binderSection #'+i).count()==1 and page.locator('#'+i).count()==1
  assert page.locator('.section-actions button').evaluate_all('els=>els.map(e=>e.id)')==['addPagesButton','removePageButton','importButton','exportButton','renameBinderButton','shareButton']
  assert page.locator('.brand-word').text_content()=='Cardfólio'
  assert page.locator('.brand-accent').evaluate('e=>getComputedStyle(e,"::after").content')=='"o"'
  boxes=[page.locator('#'+i).bounding_box() for i in ('accountButton','collectionButton','addCardButton')]
  assert max(b['width'] for b in boxes)-min(b['width'] for b in boxes)<1,boxes
  assert max(b['height'] for b in boxes)-min(b['height'] for b in boxes)<1,boxes
  assert page.locator('.footer-credits').bounding_box()['y']>page.locator('.footer-tagline').bounding_box()['y'], 'credits should be below tagline'
  assert page.locator('footer #wishlistLink').count()==1;assert 'MYP Cards' in page.locator('footer').text_content()
  page.evaluate("document.getElementById('cloudSync').hidden=false;document.getElementById('cloudImagesMigrate').hidden=false")
  assert page.locator('#cloudSync').is_hidden();page.locator('#advancedTools summary').click();assert page.locator('#cloudSync').is_visible() and page.locator('#cloudImagesMigrate').is_visible()
  if width>=768:
   for i in ('cloudSync','cloudImagesMigrate'):
    btn=page.locator('#'+i);btn.hover();page.wait_for_timeout(200);assert btn.evaluate('e=>getComputedStyle(e).backgroundColor')=='rgb(54, 46, 84)'
  page.keyboard.press('Escape');assert page.locator('#cloudSync').is_hidden()
  page.evaluate("chooseBinder('binder-main')");page.locator('#viewPages').select_option('2');page.evaluate('addPages()');page.locator('#pageJump').fill('1');page.locator('#pageJump').press('Enter')
  for n in (3,5):
   page.locator('#pagePlus').click();assert page.locator('#pageJump').input_value()==str(n);assert page.evaluate('spreadIndex')==(n-1)//2
  for n in (3,1):
   page.locator('#pageMinus').click();assert page.locator('#pageJump').input_value()==str(n)
  assert page.locator('#pageMinus').is_disabled()
  page.locator('#pageJump').fill('4');page.locator('#pageJump').press('Enter');assert page.evaluate('spreadIndex')==1;assert page.locator('#pageJump').input_value()=='4'
  page.locator('#pageJump').press('ArrowUp');assert page.locator('#pageJump').input_value()=='5'
  page.locator('#pageJump').press('ArrowDown');assert page.locator('#pageJump').input_value()=='3'
  # Even and odd final page counts: arrows stop at visible boundaries, including a one-page tail.
  for count in (6,7):
   page.evaluate(f'activeBinder().slots=Array.from({{length:{count}*perPage(activeBinder())}},()=>null);render()')
   page.locator('#pageJump').fill(str(count));page.locator('#pageJump').press('Enter');assert page.locator('#pagePlus').is_disabled()
   page.locator('#pageMinus').click();assert page.locator('#pageJump').input_value()==str(2*((count-1)//2-1)+1)
   page.locator('#pagePlus').click();assert page.locator('#pageJump').input_value()==str(2*((count-1)//2)+1);assert page.locator('#pagePlus').is_disabled()
  page.locator('#viewPages').select_option('1');page.locator('#pageJump').fill('1');page.locator('#pageJump').press('Enter')
  for n in (2,3):
   page.locator('#pagePlus').click();assert page.locator('#pageJump').input_value()==str(n);assert page.evaluate('spreadIndex')==n-1
  page.locator('#pageMinus').click();assert page.locator('#pageJump').input_value()=='2'
  page.locator('#pageJump').press('ArrowDown');assert page.locator('#pageJump').input_value()=='1';assert page.locator('#pageMinus').is_disabled()
  page.locator('#pageJump').fill('7');page.locator('#pageJump').press('Enter');assert page.locator('#pagePlus').is_disabled()
  page.locator('#viewPages').select_option('2');assert page.locator('#pagePlus').is_disabled();page.locator('#pageMinus').click();assert page.locator('#pageJump').input_value()=='5'
  page.evaluate("activeBinder().slots[0]=cleanCard({name:'Teste preço',priceBrl:123456789.99});activeBinder().slots[1]=cleanCard({name:'Sem valor'});render()")
  assert '123.456.789,99' in page.locator('#metricValue').text_content();assert 'sem preço' in page.locator('#metricUnknown').text_content();assert '…' not in page.locator('#metricValue').text_content()
  page.locator('#customColor').fill('#aa33bb');assert page.evaluate('activeBinder().customColor')=='#aa33bb';assert page.locator('#customSwatch').evaluate('e=>e.classList.contains("selected")')
  page.locator('[data-set-color="emerald"]').click();assert not page.evaluate('activeBinder().customColor')
  page.locator('#coverUpload').set_input_files({'name':'cover.png','mimeType':'image/png','buffer':base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/vS8AAAAASUVORK5CYII=')});page.wait_for_function('!!activeBinder().coverImage');assert 'ativa' in page.locator('#coverStatus').text_content();page.locator('#clearCover').click();assert not page.evaluate('activeBinder().coverImage')
  page.evaluate('''async u=>{const {accountCenter}=await import(u);let row={display_name:'Murilo Teste',avatar_mode:'custom',avatar_data:'data:image/jpeg;base64,/9j/2Q=='}, user={id:'a',email:'a@example.test'};const q={select(){return q},eq(){return q},maybeSingle:async()=>({data:row}),upsert(v){row=v;return q},single:async()=>({data:row})};window.c=accountCenter({getSession:()=>user?{user}:null,getClient:()=>({from:()=>q}),isReady:()=>!!user,isBusy:()=>false,redirect:'https://example.test/',dialog:document.getElementById('accountDialog'),summary:()=>null});window.logoutTest=()=>{user=null;c.render()};await c.refresh();}''',profile_module)
  assert page.locator('#headerAccountName').text_content()=='Murilo Teste';assert page.locator('#headerInitials').text_content()=='MT';page.evaluate('logoutTest()');assert page.locator('#headerAvatar').get_attribute('src') is None;assert page.locator('#headerAccountName').text_content()=='Minha conta'
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),page.evaluate('[document.documentElement.scrollWidth,innerWidth]')
  assert not errors,errors
  print(f'OK {width}px: tools, footer, backups, FX cache, page +/- and keyboard, BRL subtotal, color, upload, profile and no page overflow');page.close()
 browser.close()
