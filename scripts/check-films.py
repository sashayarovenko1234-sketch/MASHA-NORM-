"""Test foreground films, motion preferences, keyboard, video failure and recovery."""
import shutil, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:3063/'
out=Path('qa/metrics')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or shutil.which('chromium'))
    p=browser.new_page(viewport=dict(width=1440,height=900), reduced_motion='no-preference')
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.goto(url)
    p.locator('.hero').wait_for()
    p.set_default_timeout(16000)
    for name in ['Japan','Italy','Norway']:
        p.get_by_role('button',name='Show '+name,exact=True).click()
        p.wait_for_function("document.querySelector('.live video.running')?.currentTime > .9")
        p.screenshot(path=out/('scene-'+name+'.jpg'),quality=87)
        p.get_by_role('button',name='Watch film').click()
        p.wait_for_function("document.querySelector('dialog[open] video')?.currentTime > .3")
        expect(p.locator('.hero')).to_have_attribute('data-playing','false')
        if name=='Italy':
            p.get_by_role('button',name='Close film').click()
        else:
            p.keyboard.press('Escape')
        expect(p.locator('dialog')).to_be_hidden()
        expect(p.locator('video')).to_have_count(0)
        print(name,'passed',flush=True)
    p.locator('.strip button').last.focus()
    p.keyboard.press('ArrowRight')
    expect(p.locator('.hero')).to_have_attribute('data-scene','japan')
    p.route('**/pagoda.mp4',lambda r:r.abort())
    p.reload()
    p.locator('.hero').wait_for()
    p.locator('.screening').click()
    expect(p.locator('dialog')).to_contain_text('Film unavailable')
    p.keyboard.press('Escape')
    expect(p.locator('.hero .location')).to_be_visible()
    p.get_by_role('button',name='Show Italy').click()
    expect(p.locator('.screening')).to_be_visible()
    assert not errors,errors
    browser.close()
    print('Playback, keyboard, missing media and recovery passed.')
