"""Offline Chromium test of the real admin UI, session rejection and safe text."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from html_fixture import fixture_html
root=Path(__file__).resolve().parents[1]
html=fixture_html((root/'admin.html').read_text())
src=(root/'admin.js').read_text()
src=src[:src.index('async function init()')]+"""
window.testStart=async()=>{client=window.fakeClient;await run();};
window.testDeny=()=>deny('Acesso administrativo restrito','Conta sem autorização.');
"""
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,args=['--no-sandbox'])
 for width in [320,900]:
  page=browser.new_page(viewport={'width':width,'height':900})
  page.set_content(html)
  page.add_style_tag(content=(root/'admin.css').read_text())
  page.evaluate("""()=>{window.confirm=()=>true;window.denied=false;window.calls=[];window.fakeClient={auth:{getSession:async()=>({data:{session:{user:{id:'owner'}}}})},rpc:async(name,args)=>{calls.push(args);if(denied)return {error:{code:'42501'}};const invites=args.p_action==='invite'?[{slot:1,email:args.p_email,enabled:true,accountExists:false}]:[{slot:2,email:'<img src=x onerror=alert(1)>',enabled:true,accountExists:false}];return {data:{environment:'staging',asOf:'2026-12-26T00:00:00Z',accounts:1,confirmedAccounts:1,libraries:1,free:9,invites,budget:[{kind:'myp',used:6,limit:80}],storage:{objects:1,limit:700,bytes:100,unknownSizes:0},events:[]}};}};}""")
  page.add_script_tag(content=src)
  page.evaluate('testStart()')
  assert page.locator('#console').is_visible()
  assert page.locator('#invites img').count()==0
  assert '<img src=x' in page.locator('#invites').inner_text()
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  page.locator('#email').fill('audit@example.invalid')
  page.locator('#add').click()
  assert 'audit@example.invalid' in page.locator('#invites').inner_text()
  assert page.evaluate("calls.at(-1).p_action")=='invite'
  page.evaluate('denied=true')
  page.locator('#refresh').click()
  assert page.locator('#console').is_hidden() and page.locator('#invites').inner_text()==''
  assert 'restrito' in page.locator('#gateTitle').inner_text()
  page.close()
 browser.close()
 print('PASS: admin responsive UI, safe text, invite action, fail-closed clearing.')
