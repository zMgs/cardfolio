"""Offline layout regression: exact production CSS and button markup. No OAuth calls."""
from pathlib import Path
import re, shutil
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text()
css=(root/'styles.css').read_text()+'\n'+(root/'auth.css').read_text()
area=re.search(r'<div id="accountGoogleArea" hidden>.*?</button></div>',html,re.S).group().replace(' hidden','').replace(' disabled','')
fixture='<meta name="viewport" content="width=device-width, initial-scale=1"><style>'+css+'</style><dialog id="accountDialog" class="modal" open>'+area+'</dialog>'
with sync_playwright() as p:
    exe=shutil.which('chromium') or shutil.which('chromium-browser')
    browser=p.chromium.launch(headless=True, args=['--no-sandbox'], **({'executable_path':exe} if exe else {}))
    for width in (320,375,440,768,1280):
        page=browser.new_page(viewport={'width':width,'height':800})
        page.set_content(fixture)
        b=page.locator('#accountGoogle').bounding_box(); i=page.locator('#accountGoogle svg').bounding_box(); t=page.locator('#accountGoogle span').bounding_box()
        assert i and i['width']==20 and i['height']==20,(width,i)
        assert 44<=b['height']<=80,(width,b)
        assert t['x']>=b['x'] and t['x']+t['width']<=b['x']+b['width'],(width,t,b)
        assert abs((i['y']+10)-(b['y']+b['height']/2))<1,(width,b,i)
        assert page.locator('#accountDialog').evaluate('(e)=>e.scrollWidth<=e.clientWidth'),width
        print(f'OK {width}px: icon 20×20, button {b["height"]:.0f}px')
        page.close()
    browser.close()
