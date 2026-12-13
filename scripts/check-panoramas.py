"""Capture all desktop compositions and exercise the panorama controls."""
from pathlib import Path
import argparse, os, shutil
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--url", default="http://127.0.0.1:3048/")
parser.add_argument("--output", type=Path, default=Path("qa/metrics/panoramas"))
args = parser.parse_args()
args.output.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium"))
    page = browser.new_page(reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.goto(args.url, wait_until="networkidle")
    page.locator(".curated .card").first.wait_for()
    page.evaluate("document.fonts.ready")
    for w,h in [(1366,768),(1440,900),(1920,1080),(2560,1440),(3840,2160)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.screenshot(path=args.output / f"home-{w}.jpg",quality=86)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1"), w
        def bottom(selector):
            box = page.locator(selector).bounding_box()
            return box["y"] + box["height"]
        assert bottom(".hero-body") < page.locator(".hero-foot").bounding_box()["y"], w
        assert bottom(".hero-foot") < page.locator(".searchbar").bounding_box()["y"], w
        assert bottom(".searchbar") <= h, w
    page.set_viewport_size(dict(width=1440,height=900))
    for name in ["Italy","Norway","Japan"]:
        button = page.get_by_role("button", name="Show "+name, exact=True)
        button.focus()
        page.keyboard.press("Enter")
        expect(button).to_have_attribute("aria-pressed","true")
        expect(page.locator(".location")).to_contain_text(name)
        assert not page.locator(".hero video").count()
        page.screenshot(path=args.output / f"{name}.jpg",quality=86)
    page.locator(".location").click()
    page.locator(".guide-hero").wait_for()
    film = browser.new_page(viewport=dict(width=1440,height=900), reduced_motion="no-preference")
    film.on("pageerror", lambda e: errors.append(str(e)))
    film.goto(args.url, wait_until="networkidle")
    film.get_by_role("button", name="Show Italy").click()
    film.wait_for_function("document.querySelector('.live video')?.currentTime > 1")
    assert film.locator(".strip [aria-pressed=true]").evaluate("(el) => getComputedStyle(el, '::after').animationName") == "atlas-clock"
    film.screenshot(path=args.output / "motion.jpg",quality=86)
    film.get_by_role("button",name="Pause slideshow").click()
    expect(film.locator("video")).to_have_count(0)
    film.get_by_role("button",name="Resume slideshow").click()
    film.locator(".viewpoint").click()
    film.locator(".earth").wait_for()
    assert film.url.endswith("#map/italy")
    assert not errors, errors
    browser.close()
    print("Five desktops, keyboard selection, reduced motion and guide navigation passed.")
