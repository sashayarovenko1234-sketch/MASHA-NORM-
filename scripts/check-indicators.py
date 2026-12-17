"""Verify every score and alternate country against the local WDI snapshot."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os, shutil, sys
from statistics import median
from math import floor

data=json.loads(Path('src/data/indicators.json').read_text(encoding='utf-8'))
out=Path('qa/metrics')
out.mkdir(parents=True,exist_ok=True)
url=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:3048/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or shutil.which('chromium'))
    p=browser.new_page(viewport=dict(width=1440,height=900), reduced_motion='reduce')
    p.goto(url+'#country/RU')
    section=p.locator('.signals')
    section.wait_for()
    p.locator('.signals select').select_option('IT')
    section.screenshot(path=out/'indicators.jpg',quality=90)
    for code in data['countries']:
        if code=='RU':continue
        p.locator('.signals select').select_option(code)
        rows=section.evaluate("""s=>Array.from(s.querySelectorAll('.signal-value'), el=>[el.dataset.signal,el.querySelectorAll('.lit').length])""")
        assert len(rows)==8
        for i,(name,score) in enumerate(rows):
            values=data['indicators'][name]['values']
            order=sorted(values.values())
            v=values[code if i%2 else 'RU']
            rank=median(j for j,x in enumerate(order) if x==v)
            assert score==1+floor(9*rank/(len(order)-1)+.5)
    section.locator('summary').click()
    for w,h in [(1366,768),(1440,900),(1920,1080),(2560,1440),(3840,2160)]:
        p.set_viewport_size(dict(width=w,height=h))
        assert section.evaluate('s=>s.scrollWidth<=s.clientWidth')
    print('All national indicator ranks, comparison options and desktop widths passed.')
    browser.close()
