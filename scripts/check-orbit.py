"""Desktop rendering, cinema, motion controls and loss of globe assets."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import os,sys,shutil
url=(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:3055/').rstrip('/')+'/#map/'
out=Path('qa/metrics')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium"),args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport=dict(width=1366,height=768), reduced_motion='no-preference')
    page.set_default_timeout(18000)
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    def btn(name):
        return page.get_by_role('button',name=name,exact=True)
    page.goto(url+'japan')
    page.locator('canvas[data-texture="day"]').wait_for()
    for w,h in [(1366,768),(1440,900),(1920,1080),(2560,1440),(3840,2160)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(650)
        for selector in ['.map-card','.orbital-tools','.map-menu','.map-actions','.earth']:
            rect=page.locator(selector).bounding_box()
            assert rect and rect['x']>=-1 and rect['y']>=-1 and rect['y']+rect['height']<=h+1 and rect['x']+rect['width']<=w+1,(w,selector,rect)
        page.screenshot(path=out/f'orbit-{w}.jpg',quality=90)
        resolution=page.locator('canvas').evaluate('el=>el.width')
        print(w, resolution,flush=True)
        assert min(w*.63,2650) <= resolution <= 2880
    page.set_viewport_size(dict(width=1440,height=900))
    btn('Clouds').click()
    page.locator('canvas[data-clouds=off]').wait_for()
    btn('Clouds').click()
    page.locator('canvas[data-clouds=on]').wait_for()
    btn('Rotate globe').click()
    page.wait_for_function("""()=>document.querySelector('[data-marker=japan] circle').cx.baseVal.value < 485""")
    btn('Pause rotation').click()
    btn('Reset view').click()
    btn('Cinema view').click()
    btn('Places').click()
    expect(page.locator('.map-card')).to_have_count(0)
    page.keyboard.press('Escape')
    expect(page.locator('.map-menu')).to_be_visible()
    page.mouse.move(650,450)
    page.goto(url+'italy?cinema=1')
    page.locator('canvas[data-texture=day]').wait_for()
    expect(page.locator('.map-menu')).to_be_hidden()
    page.wait_for_function("document.querySelector('.map-panel').dataset.idle==='true'")
    page.wait_for_timeout(550)
    page.screenshot(path=out/'orbit-cinema.jpg',quality=92)
    page.keyboard.press('Escape')
    expect(page.locator('.map-card')).to_contain_text('Lake Como')
    page.locator('canvas').evaluate("el=>el.getContext('webgl').getExtension('WEBGL_lose_context').loseContext()")
    expect(page.locator('.earth-note')).to_contain_text('Vector map')
    btn('Terrain').click()
    page.locator('canvas[data-texture=day]').wait_for()
    page.route('**/earth-clouds.webp',lambda route:route.abort())
    page.reload()
    expect(page.locator('.earth-note')).to_contain_text('Vector map')
    assert not errors,errors
    browser.close()
    print('All sizes, layers, rotation, cinema, context loss and texture failure passed.')
