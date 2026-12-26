"""Chromium native-dialog scroll regression, offline; real CSS and scroll-lock script.
Uses production dialog IDs with intentionally tall fixture content to test scrolling."""
from pathlib import Path
import re, shutil
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text()
css=(root/'styles.css').read_text()+'\n'+(root/'auth.css').read_text()
ids=re.findall(r'<dialog\b[^>]*\bid="([^"]+)"',html)
assert set(ids)=={'addDialog','detailsDialog','binderDialog','editDialog','collectionDialog','accountDialog','shareDialog'} and len(ids)==7,ids
fixture='<meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style><main id="background" style="height:3000px"><button id="trigger" style="position:absolute;top:510px">Abrir</button></main>'+''.join(f'<dialog class="modal" id="{i}"><button autofocus>Fechar</button><div style="height:1600px">Conteúdo</div></dialog>' for i in ids)
with sync_playwright() as p:
    exe=shutil.which('chromium') or shutil.which('chromium-browser')
    browser=p.chromium.launch(headless=True,args=['--no-sandbox'],**({'executable_path':exe} if exe else {}))
    for width,height,touch in [(375,760,True),(844,390,True),(1280,800,False)]:
        page=browser.new_page(viewport={'width':width,'height':height},has_touch=touch,is_mobile=touch,device_scale_factor=1)
        page.set_content(fixture)
        page.add_script_tag(content=(root/'modal-scroll.js').read_text())
        page.evaluate("()=>{document.querySelectorAll('dialog').forEach(d=>{d.addEventListener('click',e=>{if(e.target===d||e.target.tagName==='BUTTON')d.close()})})}")
        cdp=page.context.new_cdp_session(page)
        def swipe(x,y,dy):
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
            for k in range(1,9):
                cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y+dy*k/8}]})
                page.wait_for_timeout(15)
            cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
            page.wait_for_timeout(200)
        for id in ids:
            page.evaluate("()=>window.scrollTo({top:500,behavior:'instant'})")
            page.evaluate("id=>document.getElementById(id).showModal()",id)
            page.wait_for_function("document.documentElement.classList.contains('modal-scroll-locked')")
            assert page.locator('#background').bounding_box()['y']==-500,(width,id)
            if touch: swipe(3,int(height*.8),-int(height*.55))
            else:
                page.mouse.move(3,height//2);page.mouse.wheel(0,600);page.wait_for_timeout(200)
            assert page.locator('#'+id).evaluate('(d)=>d.open'),(width,id,'backdrop drag closed dialog')
            assert page.locator('#background').bounding_box()['y']==-500,(width,id,'background moved')
            if touch: swipe(width//2,int(height*.75),-int(height*.45))
            else:
                page.mouse.move(width//2,height//2);page.mouse.wheel(0,600);page.wait_for_timeout(200)
            assert page.locator('#'+id).evaluate('(d)=>d.scrollTop')>0,(width,id,'internal scroll failed')
            assert page.locator('#background').bounding_box()['y']==-500
            page.evaluate("id=>document.getElementById(id).close()",id)
            page.wait_for_function("!document.documentElement.classList.contains('modal-scroll-locked')")
            assert page.evaluate('scrollY')==500,(width,id,'position not restored')
        # Stack two dialogs and close in order; background must remain locked.
        page.evaluate("()=>{document.getElementById('detailsDialog').showModal();document.getElementById('editDialog').showModal()}")
        page.wait_for_function("document.documentElement.classList.contains('modal-scroll-locked')")
        page.keyboard.press('Escape');page.wait_for_function("!document.getElementById('editDialog').open")
        assert page.evaluate("document.documentElement.classList.contains('modal-scroll-locked')")
        page.keyboard.press('Escape');page.wait_for_function("!document.documentElement.classList.contains('modal-scroll-locked')")
        assert page.evaluate('scrollY')==500
        page.evaluate("()=>document.getElementById('accountDialog').showModal()")
        page.wait_for_function("document.documentElement.classList.contains('modal-scroll-locked')")
        if touch: page.touchscreen.tap(3,height//2)
        else: page.mouse.click(3,height//2)
        page.wait_for_function("!document.documentElement.classList.contains('modal-scroll-locked')")
        assert page.evaluate('scrollY')==500
        print(f'OK {width}x{height}: {len(ids)} dialogs, background gesture blocked, internal scroll, stacked Escape, outside dismissal and restored scroll position')
        page.close()
    browser.close()
