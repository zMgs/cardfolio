"""Browser fixture: production account center markup/CSS and module, simulated API only."""
from pathlib import Path
import shutil, base64
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text(); css=(root/'styles.css').read_text()+'\n'+(root/'auth.css').read_text()
center=html[html.index('<section id="accountCenter"'):html.index('<button type="button" class="button button-ghost" id="accountLogout"')]
center=center.replace('id="accountCenter" hidden','id="accountCenter"').replace('id="storagePanel" hidden','id="storagePanel"')
fixture='<meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style><dialog id="accountDialog" class="modal" open>'+center+'</dialog><button id="collectionButton"></button><button id="importButton"></button><button id="exportButton"></button>'
url=lambda s:'data:text/javascript;base64,'+base64.b64encode(s.encode()).decode()
module=url((root/'account-center.js').read_text().replace('./account-profile.js?v=9.0.8',url((root/'account-profile.js').read_text())))
with sync_playwright() as p:
    exe=shutil.which('chromium') or shutil.which('chromium-browser')
    browser=p.chromium.launch(headless=True,args=['--no-sandbox'],**({'executable_path':exe} if exe else {}))
    for width in (320,375,440,768,1280):
        page=browser.new_page(viewport={'width':width,'height':800});page.route('https://**/*',lambda route:route.abort());page.set_content(fixture)
        page.evaluate('''async module=>{const {accountCenter}=await import(module);let stored=null;window.resetCalls=[];window.confirm=()=>true;window.u={id:'A',email:'a@example.test',email_confirmed_at:'now',user_metadata:{name:'Teste A'},identities:[{provider:'email'},{provider:'google',identity_data:{picture:'https://lh3.googleusercontent.com/test'}}]};const client={from(t){if(t!=='cardfolio_profiles')throw Error(t);const q={select(){return q},eq(k,v){if(v!==window.u.id)throw Error('owner');return q},maybeSingle:async()=>({data:stored}),upsert(v){if(v.user_id!==window.u.id)throw Error('owner');stored=v;return q},single:async()=>({data:stored})};return q;},auth:{resetPasswordForEmail:async(email,options)=>{window.resetCalls.push({email,options});return {}}}};window.center=accountCenter({getSession:()=>({user:window.u}),getClient:()=>client,isReady:()=>!!window.u,isBusy:()=>false,redirect:'https://cardfolio-vercel.vercel.app/',dialog:document.getElementById('accountDialog'),summary:()=>({binders:2,cards:5,occupied:5,capacity:36})});await center.refresh();}''',module)
        assert page.locator('#profileName').inner_text()=='Teste A';assert page.locator('#profileCards').text_content()=='5'
        page.locator('#profileNameInput').fill('Nome editado');page.locator('#profileForm button[type=submit]').click();page.wait_for_function("document.getElementById('profileName').textContent==='Nome editado'")
        # Generate a valid PNG and use the real compression module through the file input.
        if width==375:
            data=page.evaluate("()=>{const c=document.createElement('canvas');c.width=400;c.height=300;const x=c.getContext('2d');x.fillStyle='#8b5cf6';x.fillRect(0,0,400,300);return c.toDataURL('image/png').split(',')[1]}")
            page.locator('#profileMode').select_option('custom');page.locator('#profileFile').set_input_files({'name':'foto.png','mimeType':'image/png','buffer':base64.b64decode(data)})
            page.wait_for_function("document.getElementById('profileMessage').textContent.includes('Foto pronta')")
            page.locator('#profileForm button[type=submit]').click();page.wait_for_function("document.getElementById('profileAvatar').naturalWidth===256")
            assert page.locator('#profileRemove').is_visible()
            page.locator('#profileRemove').click();assert page.locator('#profileMode').input_value()=='initials';assert page.locator('#profileRemove').is_hidden()
            assert page.locator('#profileAvatar').is_visible(), 'removal requires save'
            page.locator('#profileForm button[type=submit]').click();page.wait_for_function("document.getElementById('profileAvatar').hidden")
            page.evaluate('()=>center.refresh()');assert page.locator('#profileMode').input_value()=='initials';assert not page.locator('#profileAvatar').get_attribute('src')
        page.evaluate("()=>{document.getElementById('profileReset').closest('details').open=true;window.u.identities=[{provider:'google'}];center.render()}")
        assert page.locator('#profileReset').is_enabled()
        assert 'definir' in page.locator('#profileReset').inner_text()
        page.locator('#profileReset').click()
        page.wait_for_function("window.resetCalls.length===1 && document.getElementById('profileSecurityMessage').textContent.includes('caixa de entrada')")
        assert page.evaluate('()=>window.resetCalls[0]')=={'email':'a@example.test','options':{'redirectTo':'https://cardfolio-vercel.vercel.app/'}}
        page.evaluate("()=>{window.u.email_confirmed_at=null;center.render()}")
        assert page.locator('#profileReset').is_disabled()
        page.evaluate("()=>document.getElementById('profileReset').onclick()")
        assert page.evaluate('()=>window.resetCalls.length')==1
        page.evaluate("()=>{window.u.email_confirmed_at='now';window.u.email='';center.render()}")
        assert page.locator('#profileReset').is_disabled()
        page.evaluate("()=>{window.u.email='a@example.test';window.u.identities=[{provider:'email'},{provider:'google'}];center.render()}")
        assert page.locator('#profileReset').is_enabled()
        page.locator('#profileReset').click()
        page.wait_for_function('window.resetCalls.length===2')
        for details in page.locator('.account-section').all(): details.evaluate('(e)=>e.open=true')
        assert page.locator('#accountDialog').evaluate('(e)=>e.scrollWidth<=e.clientWidth'),width
        page.evaluate('()=>{window.u=null;center.render()}');assert page.locator('#accountCenter').is_hidden();assert not page.locator('#profileAvatar').get_attribute('src')
        print(f'OK {width}px: profile save, layout, session clearing'+(', real 256px avatar conversion and removal' if width==375 else ''))
        page.close()
    browser.close()
