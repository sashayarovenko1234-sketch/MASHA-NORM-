"""Verify both globe textures and fallback without a GPU."""
from playwright.sync_api import sync_playwright, expect
import os, shutil, sys
from pathlib import Path
base = sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:3048/'
out = Path("qa/metrics")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium"),
                                 args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport=dict(width=1440,height=900),reduced_motion="no-preference")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    def button(name):
        return page.get_by_role('button',name=name,exact=True)
    with page.expect_response('**/earth-night.webp') as response:
        page.goto(base+'#map/japan', wait_until='networkidle')
    assert response.value.ok
    def capture(name):
        page.wait_for_function("document.querySelector('canvas')?.getContext('webgl')?.getError() === 0")
        page.evaluate("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
        page.screenshot(path=out/(name+'.jpg'),quality=88)
    page.locator('canvas[data-texture="day"]').wait_for()
    capture('globe-relief')
    button('Night lights').click()
    page.locator('canvas[data-texture="night"]').wait_for()
    expect(page.locator('.earth-note')).to_contain_text('2016')
    capture('globe-night')
    button('Zoom in').click()
    button('Zoom out').click()
    button('Flat map').click()
    expect(page.locator('canvas')).to_have_count(0)
    button('Globe').click()
    expect(page.locator('canvas')).to_have_count(1)
    page.add_init_script('HTMLCanvasElement.prototype.getContext = () => null')
    page.reload()
    expect(page.locator('.earth-note')).to_contain_text('Vector map')
    expect(page.locator('.earth .marker').first).to_be_visible()
    assert not errors,errors
    browser.close()
    print('Day, historical night lights, zoom, flat mode and no-WebGL fallback passed.')
