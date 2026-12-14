from playwright.sync_api import sync_playwright,expect
import sys,shutil,os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or shutil.which('chromium'))
 p=b.new_page(viewport=dict(width=1366,height=768),reduced_motion="no-preference")
 p.set_default_timeout(12000)
 errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 p.goto((sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:3049/')+'#city/vladivostok?place=railway-station',wait_until='networkidle')
 p.get_by_role('button',name='Map',exact=True).click()
 p.get_by_role('button',name='Find on map',exact=True).click()
 svg=p.locator('.ce-map svg')
 expect(svg).to_have_attribute('data-zoom','32')
 svg.scroll_into_view_if_needed()
 image=svg.locator('image')
 box=svg.bounding_box()
 x,y=box['x']+75,box['y']+100
 p.mouse.move(x,y)
 before=image.get_attribute('x')
 p.mouse.down()
 p.mouse.move(x+100,y+30,steps=6)
 p.mouse.up()
 assert float(image.get_attribute('x'))>float(before)
 p.get_by_role('button',name='Overview',exact=True).click()
 expect(svg).to_have_attribute('data-zoom','1')
 assert not errors,errors
 print('Animated zoom, drag and reset OK')
 b.close()
