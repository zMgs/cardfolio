"""Production beta HTML, CSS and module in Chromium; config simulated, no mail sent."""
from pathlib import Path
import base64,re,shutil
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
def module_url(s): return 'data:text/javascript;base64,'+base64.b64encode(s.encode()).decode()
info=(root/'beta-info.js').read_text()
config=(root/'beta-config.js').read_text()
def load(page,file,cfg):
    html=(root/file).read_text()
    # Local test environment blocks navigation to localhost; fixture uses real markup,
    # CSS and module code via data URLs. Production CSP is not evaluated here.
    html=re.sub(r'<script\b[^>]*>.*?</script>','',html,flags=re.S)
    html=re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>','',html)
    html=re.sub(r'<link\b[^>]*>','',html)
    page.set_content(html)
    page.add_style_tag(content=(root/'beta.css').read_text())
    code=module_url(info.replace('./beta-config.js?v=10.2.0',module_url(cfg)).replace('./feedback-config.js?v=10.2.1',module_url("export const feedbackFormURL='https://docs.google.com/forms/d/e/1FAIpQLTestFixture123456/viewform';")))
    page.evaluate('async code=>{await import(code)}',code)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox'],headless=True)
    for w in (320,375,768,1280):
        for file in ('beta.html','termos.html','privacidade.html'):
            page=browser.new_page(viewport={'width':w,'height':800});page.route('https://**/*',lambda r:r.abort())
            load(page,file,config)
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
                assert page.locator('#betaSend').is_enabled()
                assert page.locator('#betaFormFrame').get_attribute('src') is None
                page.locator('#betaSend').click();assert page.locator('#betaFormFrame').get_attribute('src').endswith('/viewform?embedded=true')
                assert page.locator('#betaFormLink').is_visible()
            else: assert page.locator('[data-beta-controller]').inner_text()=='Responsável de teste'
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            page.close()
        print(f'OK {w}px: draft, disabled feedback, contact config, form validation, layout')
    browser.close()
