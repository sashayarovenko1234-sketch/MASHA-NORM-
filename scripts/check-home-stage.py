"""Check home composition, globe links, back navigation and search in Chromium."""
import os
import shutil
import sys
from playwright.sync_api import expect, sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:3048/'
sizes = [(1366, 768), (1440, 900), (1920, 1080), (2560, 1440), (3840, 2160)]
regions = ['header', '.hero-body', '.hero-foot', '.searchbar']
errors = []


def check_layout(page, width, height, scene):
    page.evaluate('document.fonts.ready')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), (width, scene)
    previous = 0
    for selector in regions:
        box = page.locator(selector).first.bounding_box()
        details = (width, height, scene, selector, previous, box)
        assert box and box['width'] > 0 and box['height'] > 0, details
        assert box['x'] >= -1 and box['x'] + box['width'] <= width + 1, details
        assert box['y'] >= previous - 1, details
        previous = box['y'] + box['height']
        assert previous <= height + 1, details


with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv('CHROMIUM_PATH') or shutil.which('chromium'),
        args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(reduced_motion='reduce')
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url)
    page.locator('.curated .card').first.wait_for()
    for w, h in sizes:
        page.set_viewport_size(dict(width=w, height=h))
        for name in ('Japan', 'Italy', 'Norway'):
            page.get_by_role('button', name='Show ' + name, exact=True).click()
            expect(page.locator('.hero')).to_have_attribute('data-scene', name.lower())
            expect(page.locator('.location')).to_contain_text(name)
            expect(page.locator('.viewpoint')).to_have_attribute('href', '#map/' + name.lower())
            check_layout(page, w, h, name)
        print(w, h, 'all three compositions passed', flush=True)

    page.set_viewport_size(dict(width=1440, height=900))
    page.emulate_media(reduced_motion='no-preference')
    page.reload()
    page.get_by_role('button', name='Show Italy', exact=True).click()
    page.locator('.viewpoint').click()
    page.locator('.earth').wait_for()
    assert page.url.endswith('#map/italy'), page.url
    expect(page.locator('.map-card')).to_contain_text('Lake Como')
    page.go_back()
    page.locator('.hero').wait_for()
    page.locator('.searchbar input[placeholder="Anywhere"]').fill('Lake Kawaguchi')
    page.get_by_role('button', name='Search', exact=True).click()
    expect(page.locator('.grid .card')).to_have_count(1)
    expect(page.locator('.grid .card')).to_contain_text('Lake Kawaguchi')
    assert not errors, errors
    browser.close()
    print('Globe, browser back and targeted search passed.')
