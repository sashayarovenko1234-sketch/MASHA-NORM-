from playwright.sync_api import sync_playwright
import sys, shutil, os
url=sys.argv[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or shutil.which('chromium'))
 p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,reduced_motion='reduce')
 errors=[]
 p.on('response',lambda r: errors.append([r.status,r.url]) if r.status>=400 else None)
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.set_default_timeout(12000)
 try:
  p.goto(url)
  p.locator('.curated .card').first.wait_for()
  print(p.title(),flush=True)
  p.wait_for_function("document.querySelector('.curated img').naturalWidth>0")
  p.get_by_role('button',name='Search',exact=True).click()
  p.locator('.grid .card').first.wait_for()
  assert p.locator('.grid .card').count()==150
  p.goto(url+'#city/vladivostok')
  p.get_by_role('button',name='Map',exact=True).click()
  assert p.locator('.ce-marker').count()==14
  p.wait_for_function("document.querySelector('.ce-cover img').naturalWidth>0")
  p.goto(url+'#place/japan')
  p.locator('.guide-hero').wait_for()
  p.goto(url+'#map/japan')
  p.locator('.earth').wait_for()
  p.locator('footer a').last.click()
  p.locator('h1').get_by_text('Photography and sources').wait_for()
  p.locator('main a').first.click()
  p.locator('.curated .card').first.wait_for()
  print('Home, 150 destinations, map, 14 markers, photos, guide, globe, credits OK')
 finally:
  print('Errors',errors[:8])
  b.close()
 assert not errors
