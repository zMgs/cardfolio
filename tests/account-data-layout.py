"""Real markup and module, mocked deletion service; never contacts a live provider."""
from pathlib import Path
import base64, shutil
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text(); css=(root/'styles.css').read_text()+'\n'+(root/'auth.css').read_text()
section=html[html.index('<details class="account-section" id="accountDataSection"'):html.index('</section><button type="button" class="button button-ghost" id="accountLogout"')]
fixture='<meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style><dialog id="accountDialog" class="modal" open><section id="accountCenter">'+section+'</section></dialog>'
module='data:text/javascript;base64,'+base64.b64encode((root/'account-data.js').read_bytes()).decode()
with sync_playwright() as p:
 exe=shutil.which('chromium') or shutil.which('chromium-browser')
 browser=p.chromium.launch(headless=True,args=['--no-sandbox'],**({'executable_path':exe} if exe else {}))
 for width in [320,375,1280]:
  page=browser.new_page(viewport={'width':width,'height':800});page.set_content(fixture)
  page.evaluate('''async module=>{const {accountData}=await import(module);window.state='none';window.expiry=0;window.enabled=true;window.locked=false;window.deleted=false;window.confirm=()=>true;const user={id:'test',email:'test@example.test',email_confirmed_at:'now',identities:[{provider:'google'}]};window.fetch=async(url,opts)=>{if(url!=='/api/account-deletion')throw Error('Unexpected');let b=JSON.parse(opts.body);if(b.action==='send')return {ok:true,json:async()=>({state:'code_sent'})};if(b.action==='begin'){if(b.code!=='123456'||b.confirmation!=='EXCLUIR')throw Error('Invalid');state='waiting';}if(b.action==='cancel')state='none';if(b.action==='status'&&expiry&&Date.now()>=expiry)state='none';if(b.action==='finish')state='deleted';return {ok:true,json:async()=>({state,deletion_enabled:enabled,ready_at:new Date(Date.now()-1000).toISOString(),expires_at:expiry?new Date(expiry).toISOString():null})};};window.data=accountData({getSession:()=>({user,access_token:'mock'}),getClient:()=>({}),ready:()=>true,isBusy:()=>false,canBegin:()=>!locked,freeze:x=>{locked=x},onDeleted:id=>{deleted=id==='test'},snapshot:()=>({version:1,binders:[]}),pending:()=>false,dialog:document.querySelector('dialog')});document.getElementById('accountDataSection').open=true;await data.refresh();}''',module)
  page.locator('#deleteSend').click();page.locator('#deleteCode').fill('123456');assert page.locator('#deleteBegin').is_disabled()
  page.locator('#deleteConfirm').fill('EXCLUIR');assert page.locator('#deleteBegin').is_disabled();page.locator('#deleteAck').check();page.locator('#deleteBegin').click();page.wait_for_function('locked===true');assert page.locator('#deleteCancel').is_visible();page.locator('#deleteCancel').click();page.wait_for_function('locked===false')
  page.locator('#deleteSend').click();page.locator('#deleteCode').fill('123456');page.locator('#deleteConfirm').fill('EXCLUIR');page.locator('#deleteAck').check();page.locator('#deleteBegin').click();page.wait_for_function('locked===true');assert page.locator('dialog').evaluate('(e)=>e.scrollWidth<=e.clientWidth'),width
  # Central pause preserves the waiting state and allows cancel, but never finish.
  page.evaluate('enabled=false');page.locator('#deleteRefresh').click();page.wait_for_function("document.getElementById('deleteState').textContent.includes('pausada')");assert page.locator('#deleteFinish').is_disabled();assert page.locator('#deleteCancel').is_enabled();assert page.evaluate('locked');page.evaluate('enabled=true');page.locator('#deleteRefresh').click();page.wait_for_function("!document.getElementById('deleteFinish').disabled")
  # Expiry is server-authoritative: simulate an expiring request and wait for status refresh.
  page.evaluate('expiry=Date.now()+1800');page.locator('#deleteRefresh').click();page.wait_for_function('locked===false',timeout=6000);assert not page.evaluate('deleted');assert page.locator('#deleteSend').is_visible()
  page.evaluate('expiry=0');page.locator('#deleteSend').click();page.locator('#deleteCode').fill('123456');page.locator('#deleteConfirm').fill('EXCLUIR');page.locator('#deleteAck').check();page.locator('#deleteBegin').click();page.wait_for_function('locked===true');page.locator('#deleteFinish').click();page.wait_for_function('deleted===true');page.close();print(f'OK {width}px: confirmation, cancellation, expiration refresh, final confirmation and responsive layout (mock API)')
 browser.close()
