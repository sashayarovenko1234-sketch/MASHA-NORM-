"""Regression checks for the ATLAS globe. Run against the local build or Pages."""
import os
import shutil
import sys
from playwright.sync_api import expect, sync_playwright

base = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:3055/').rstrip('/') + '/'
url = base + '#map/japan'
errors = []


def open_map(browser, motion, no_gpu=False):
    page = browser.new_page(viewport={'width': 1366, 'height': 768}, reduced_motion=motion)
    page.set_default_timeout(12000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append(f'{r.status} {r.url}')
            if r.status >= 400 and r.url.startswith(base) else None)
    if no_gpu:
        page.add_init_script("""const context = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function(kind, ...args) {
              return kind.includes('webgl') ? null : context.call(this, kind, ...args);
            };""")
    page.goto(url)
    page.locator('.earth').wait_for()
    expect(page.locator('.map-card')).to_contain_text('Lake Kawaguchi')
    return page


def control(page, name):
    return page.get_by_role('button', name=name, exact=True)


# Compare rendered marker positions, not just button states or internal camera values.
positions = """() => Array.from(document.querySelectorAll('.earth [data-marker]'), el => {
    const rect = el.getBoundingClientRect();
    return [Math.round(rect.x), Math.round(rect.y)];
})"""


def changes_projection(page, action, label='pointer drag'):
    print('Checking', label, flush=True)
    before = page.evaluate(positions)
    assert before, 'No globe markers before interaction'
    action()
    page.wait_for_function(
        'before => JSON.stringify((' + positions + ')()) !== JSON.stringify(before)',
        arg=before, timeout=4000)


def drag(page):
    globe = page.locator('.earth')
    globe.scroll_into_view_if_needed()
    box = globe.bounding_box()
    x, y = box['x'] + box['width'] * .61, box['y'] + box['height'] * .64
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 76, y + 34, steps=4)
    page.mouse.up()


def navigation(page):
    globe = page.locator('.earth')
    for button in ['Zoom in', 'Zoom out']:
        changes_projection(page, lambda: control(page, button).click(), button)
    changes_projection(page, lambda: drag(page))
    globe.focus()
    for key in ['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown', '+', '-']:
        changes_projection(page, lambda: page.keyboard.press(key), key)
    print('Drag, zoom controls and keyboard projection changes passed.', flush=True)


def filters(page):
    page.get_by_label('Country', exact=True).select_option('Italy')
    search = page.locator('.map-menu .quick input')
    search.fill('  rOmE  ')
    results = page.locator('.map-list button')
    expect(results).to_have_count(1)
    results.first.click()
    expect(page.locator('.map-card')).to_have_attribute('href', '#place/rome')
    expect(page.locator('.earth [data-marker]')).to_have_count(1)
    search.fill('no-such-atlas-destination')
    expect(results).to_have_count(0)
    expect(page.locator('.map-card')).to_have_count(0)
    expect(page.locator('.earth [data-marker]')).to_have_count(0)
    search.fill('')
    page.get_by_label('Country', exact=True).select_option('')
    expect(results).to_have_count(150)
    page.locator('.map-menu input[type=number]').fill('1')
    expect(results).to_have_count(0)  # Clean profile has no completed budgets.
    page.locator('.map-menu input[type=number]').fill('')
    expect(results).to_have_count(150)
    print('Country, search, empty selection and missing budgets passed.', flush=True)


with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv('CHROMIUM_PATH') or shutil.which('chromium'),
        args=['--enable-unsafe-swiftshader'])
    page = open_map(browser, 'reduce')
    navigation(page)
    filters(page)
    page.close()

    page = open_map(browser, 'no-preference')
    page.locator('canvas[data-texture="day"]').wait_for()
    control(page, 'Night lights').click()
    page.locator('canvas[data-texture="night"]').wait_for()
    control(page, 'Night lights').click()
    page.locator('canvas[data-texture="day"]').wait_for()
    control(page, 'Terrain').click()
    expect(page.locator('.earth canvas')).to_have_count(0)
    control(page, 'Flat map').click()
    control(page, 'Globe').click()
    control(page, 'Terrain').click()
    page.locator('canvas[data-texture="day"]').wait_for()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
    page.close()
    print('Day, night, vector, flat and restored globe passed.', flush=True)

    page = open_map(browser, 'no-preference', no_gpu=True)
    expect(page.locator('.earth-note')).to_contain_text('Vector map')
    expect(page.locator('.earth canvas')).to_have_count(0)
    changes_projection(page, lambda: drag(page))
    page.locator('.map-list button').filter(has_text='Lake Como').first.click()
    expect(page.locator('.map-card')).to_have_attribute('href', '#place/italy')
    page.locator('.map-card').click()
    expect(page.locator('.guide-hero')).to_be_visible()
    browser.close()
    assert not errors, errors[:10]
    print('WebGL fallback, drag and guide navigation passed.')
