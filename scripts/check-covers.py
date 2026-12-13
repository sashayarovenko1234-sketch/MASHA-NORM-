from playwright.sync_api import sync_playwright
from pathlib import Path
import json, os, shutil, sys
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or shutil.which('chromium'))
 page=b.new_page(viewport=dict(width=1440,height=900), reduced_motion='reduce')
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.on('response', lambda r: errors.append(r.url) if r.status>=400 else None)
 base=(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:3048/')+'#'
 colors=set()
 for iso in sorted({p['iso'] for p in json.load(open('public/data/destinations-en.json'))}):
  page.goto(base+'country/'+iso)
  hero=page.locator(f'main[data-country="{iso}"] .country-cover img')
  hero.evaluate('el=>el.decode()')
  colors.add(hero.evaluate('el=>getComputedStyle(el).getPropertyValue("--destination").trim()'))
  if iso=="MV":
   assert page.locator('a[href="#place/maafushi"]').count()>0
   assert not page.locator('a[href="#city/vladivostok"]').count()
  if iso in ['RU','IT','JP','MV']:
   page.screenshot(path='qa/metrics/country-'+iso+'.jpg',quality=84)
 assert len(colors)==59 and '' not in colors, colors
 page.goto(base+'city/vladivostok')
 page.locator('.ce-cover img').evaluate('el=>el.decode()')
 page.screenshot(path='qa/metrics/city-vlad.jpg',quality=86)
 assert not errors, errors
 print('59 palettes and covers, Vladivostok city OK')
 b.close()
