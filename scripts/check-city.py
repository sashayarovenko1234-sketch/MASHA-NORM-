"""Check the city index, shared selection and map against the local catalogue."""
from pathlib import Path
import os,json,shutil,sys
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
stops=json.loads((root/'src/data/vladivostok-places.json').read_text(encoding='utf-8'))
names={s['name'] for s in stops}
assert len(names)==len(stops)==len(set(s['id'] for s in stops))
for s in stops:
    assert s['source'].startswith("https://") and all(s[k] for k in stops[0])
url=(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:3049/')+'#city/vladivostok'
out=root/'qa/metrics'
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or shutil.which('chromium'))
    p=b.new_page(viewport=dict(width=1440,height=900),reduced_motion='reduce')
    p.set_default_timeout(6000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('response',lambda r: errors.append(r.url) if r.status>=400 else None)
    p.goto(url,wait_until='networkidle')
    def snap(key):
        p.locator('.ce-content').evaluate('n=>n.scrollIntoView()')
        p.screenshot(path=out/('vl-'+key+'.jpg'),quality=85)
    def btn(name):return p.get_by_role('button',name=name,exact=True)
    expect(p.locator('.ce-place-list button')).to_have_count(len(names))
    snap('list')
    btn('Gallery').click()
    p.locator('.ce-gallery img').evaluate_all("els=>Promise.all(els.map(e=>e.decode()))")
    snap('gallery')
    p.locator('.ce-gallery button').nth(1).click()
    expect(p.locator('.ce-details h3')).to_contain_text('Funicular')
    p.get_by_label('Setting',exact=True).select_option('Outdoors')
    expect(p.locator('.ce-place-list button')).to_have_count(sum(s['setting']=='Outdoors' for s in stops))
    field=p.get_by_role('searchbox')
    field.fill('xyz-123-none')
    expect(p.locator('.ce-details')).to_have_count(0)
    btn('Reset filters').click()
    field.fill('Glass Bay')
    expect(p.locator('.ce-details h3')).to_have_text('Glass Bay')
    btn('Reset filters').click()
    btn('Map').click()
    p.locator('.ce-marker').first.wait_for()
    p.wait_for_load_state('networkidle')
    snap('map')
    found=set()
    for marker in p.locator('.ce-marker').all():
        marker.click()
        if int(marker.get_attribute('data-count'))==1:
            found.add(p.locator('.ce-details h3').inner_text())
        else:
            for button in p.locator('.ce-group>button').all():
                button.click()
                expect(p.locator('.ce-details h3')).to_have_text(button.inner_text())
                found.add(button.inner_text())
            btn('Close').click()
    assert found==names,names-found
    chart=p.locator('.ce-map svg')
    btn('Centre').click()
    expect(chart).to_have_attribute('data-zoom','16')
    snap('centre')
    btn('Zoom in').click()
    expect(chart).to_have_attribute('data-zoom','32')
    chart.focus()
    before=chart.locator('image').get_attribute('x')
    p.keyboard.press('ArrowRight')
    assert before!=chart.locator('image').get_attribute('x')
    btn('Overview').click()
    field.fill('Vladivostok Railway Station')
    btn('Find on map').click()
    expect(chart).to_have_attribute('data-zoom','32')
    expect(chart.locator('.ce-marker circle')).to_have_attribute('cx','340')
    snap('street')
    btn('Reset filters').click()
    expect(chart).to_have_attribute('data-zoom','1')
    for w,h in [(1366,768),(1440,900),(1920,1080),(2560,1440),(3840,2160)]:
        p.set_viewport_size(dict(width=w,height=h))
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    p.goto(url+'?place=rikord')
    expect(p.locator('.ce-details h3')).to_have_text('Rikord Island')
    assert not errors,errors
    b.close()
    print(len(names),'places reachable, gallery, settings, search, map groups and deep links passed')
