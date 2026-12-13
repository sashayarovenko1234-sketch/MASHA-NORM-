"""Check the real View Transition lifecycle, fallback, and back navigation."""
import os, shutil, sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
url = sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:3048/'
out = Path("qa/metrics")
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or shutil.which('chromium'))
    errors = []
    for mode in ('no-preference', 'reduce', 'unsupported'):
        page = browser.new_page(viewport=dict(width=1440,height=900),
                                reduced_motion='reduce' if mode=='reduce' else 'no-preference')
        page.on('pageerror', lambda e: errors.append(str(e)))
        if mode=='unsupported':
            page.add_init_script('document.startViewTransition = undefined')
        else:
            page.add_init_script("""const start = document.startViewTransition.bind(document);
              document.startViewTransition = (...args) => {
                const transition = start(...args);
                transition.ready.then(()=> window.seen = true);
                transition.finished.then(()=> window.done = true);
                return transition;
              }""")
        page.goto(url)
        link = page.locator('.curated .card-image[href="#place/japan"]')
        link.scroll_into_view_if_needed()
        link.locator('img').evaluate('el => el.decode()')
        link.click()
        page.locator('.guide-hero').wait_for()
        if mode == 'no-preference':
            page.wait_for_function('window.seen')
            page.wait_for_function('window.done')
            page.screenshot(path=out/'arrival.jpg',quality=84)
        else:
            assert not page.evaluate('!!window.seen')
        expect(page.locator('h1')).to_have_text('Lake Kawaguchi')
        page.go_back()
        page.locator('.curated').wait_for()
        page.close()
    assert not errors, errors
    browser.close()
    print('Shared photograph, reduced motion, fallback and browser back passed.')
