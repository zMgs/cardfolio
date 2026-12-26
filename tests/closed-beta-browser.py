"""Production beta HTML, CSS and module in Chromium; config simulated, no mail sent."""
from pathlib import Path
from html_fixture import fixture_html
import base64,re,shutil
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
def module_url(s): return 'data:text/javascript;base64,'+base64.b64encode(s.encode()).decode()
info=(root/'beta-info.js').read_text()
config=(root/'beta-config.js').read_text()
draft_config="export const betaConfig={controllerName:'',contactEmail:'',reviewed:false};"
def load(page,file,cfg):
    html=(root/file).read_text()
    # Local test environment blocks navigation to localhost; fixture uses real markup,
    # CSS and module code via data URLs. Production CSP is not evaluated here.
    html=fixture_html(html)
    page.set_content(html)
    page.add_style_tag(content=(root/'beta.css').read_text())
    code=module_url(info.replace('./beta-config.js?v=10.2.0',module_url(cfg)).replace('./feedback-config.js?v=10.2.2',module_url("export const feedbackFormURL='https://docs.google.com/forms/d/e/1FAIpQLTestFixture123456/viewform';")))
    page.evaluate('async code=>{await import(code)}',code)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox'],headless=True)
    for w in (320,375,768,1280):
        for file in ('beta.html','termos.html','privacidade.html'):
            page=browser.new_page(viewport={'width':w,'height':800});page.route('https://**/*',lambda r:r.abort())
            load(page,file,draft_config)
            assert page.locator('[data-beta-draft]').is_visible(),file
            assert page.locator('[data-beta-contact]').get_attribute('href') is None
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,file)
            if file=='beta.html': assert page.locator('#betaSend').is_disabled()
            page.close()
        for file in ('beta.html','privacidade.html'):
            page=browser.new_page(viewport={'width':w,'height':800});page.route('https://**/*',lambda r:r.abort())
            load(page,file,"export const betaConfig={controllerName:'Responsável de teste',contactEmail:'teste@example.invalid',reviewed:true};")
            assert page.locator('[data-beta-draft]').is_hidden()
            assert page.locator('[data-beta-contact]').get_attribute('href')=='mailto:teste@example.invalid'
            if file=='beta.html':
                assert page.locator('#betaFormLink').is_visible()
                assert page.locator('#betaFormLink').get_attribute('href').endswith('/viewform')
                assert page.locator('#betaFormLink').get_attribute('target') is None
                assert page.locator('#betaFormFrame').get_attribute('src') is None
                if w<768:
                    assert page.locator('#betaSend').is_hidden()
                    assert page.locator('#betaFormFrame').is_hidden()
                else:
                    assert page.locator('#betaSend').is_enabled()
                    page.locator('#betaSend').click();assert page.locator('#betaFormFrame').get_attribute('src').endswith('/viewform?embedded=true')
                    assert page.locator('#betaFormLink').is_visible()
            else: assert page.locator('[data-beta-controller]').inner_text()=='Responsável de teste'
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            page.close()
        print(f'OK {w}px: draft, disabled feedback, contact config, form validation, layout')
    # The actual reviewed configuration must also render a nonempty public contact.
    page=browser.new_page(viewport={'width':1280,'height':800});page.route('https://**/*',lambda r:r.abort())
    load(page,'privacidade.html',config)
    assert page.locator('[data-beta-draft]').is_hidden()
    assert page.locator('[data-beta-contact]').get_attribute('href').startswith('mailto:')
    assert page.locator('[data-beta-controller]').inner_text().strip()
    page.close()
    # A landscape touch device still gets the direct link, not an iframe.
    page=browser.new_page(viewport={'width':900,'height':500},has_touch=True,is_mobile=True)
    page.route('https://**/*',lambda r:r.fulfill(status=200,content_type='text/html',body='<h1>Form fixture</h1>'))
    load(page,'beta.html',"export const betaConfig={controllerName:'Teste',contactEmail:'teste@example.invalid',reviewed:true};")
    assert page.locator('#betaSend').is_hidden()
    assert page.locator('#betaFormFrame').get_attribute('src') is None
    assert page.locator('#betaFormLink').is_visible()
    assert page.locator('#betaFormLink').get_attribute('href')=='https://docs.google.com/forms/d/e/1FAIpQLTestFixture123456/viewform'
    assert page.locator('#betaFormLink').get_attribute('target') is None
    # This environment blocks external main-frame navigation; verify the actual link target and absence of iframe instead.
    page.close()
    print('OK: landscape touch device, direct same-tab link, no iframe')
    browser.close()
