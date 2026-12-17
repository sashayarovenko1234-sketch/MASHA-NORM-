"""Exercise the Vladivostok photo atlas from the city page and by direct link."""
import os
import shutil
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

out = Path(__file__).resolve().parents[1] / "qa/metrics"
out.mkdir(exist_ok=True)
url = sys.argv[1] + "#city/vladivostok"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium"))
    page = browser.new_page(reduced_motion="reduce")
    page.set_default_timeout(25000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    for width, height in [(1440, 900), (390, 844)]:
        page.set_viewport_size(dict(width=width, height=height))
        page.goto(url + ("?view=gallery" if width == 390 else ""))
        if width == 1440:
            page.locator(".port-album-link").click()
        gallery = page.locator(".ce-gallery")
        gallery.locator("img").first.wait_for()
        gallery.locator("img").evaluate_all("imgs => Promise.all(imgs.map(el => el.decode()))")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
        page.screenshot(path=out / f"album-{width}.jpg")
        page.locator(".ce-load").click()
        expect(gallery.locator("figure")).to_have_count(30)
        page.get_by_label("Photo season").select_option("Winter")
        expect(gallery.locator("small").first).to_contain_text("Winter")
        page.get_by_label("Photographed place",exact=True).select_option("golden-bridge")
        gallery.locator("a").first.click()
        viewer = page.locator(".ce-lightbox")
        expect(viewer.locator("h3")).to_have_text("Golden Bridge")
        page.keyboard.press("ArrowRight")
        expect(viewer.locator(".ce-filmbar")).to_contain_text("2 /")
        viewer.locator("img").evaluate("img => img.decode()")
        page.screenshot(path=out / f"viewer-{width}.jpg")
        viewer.get_by_text("View place").click()
        expect(page.locator(".ce-details h3")).to_have_text("Golden Bridge")
        page.locator(".ce-photo-open").click()
        expect(viewer).to_be_visible()
        page.keyboard.press("Escape")
        expect(viewer).to_have_count(0)
    browser.close()
    assert not errors, errors
    print("Album, pagination, season and place filters, lightbox, guide handoff OK")
