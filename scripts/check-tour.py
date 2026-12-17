"""Play the complete published V6 tour, then exercise seeking and reduced motion."""
import shutil
import sys
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"),
                                 args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1366, "height": 768})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    url = sys.argv[1] + "#city/vladivostok?view=tour"
    page.goto(url)
    slider = page.get_by_label("Tour position")
    slider.wait_for()
    page.get_by_label("Harbour sound").click()
    for title in ["First light", "In the wake", "Under the span", "Across the strait",
                  "Last light", "City of lights"]:
        expect(page.locator(".voyage h2")).to_have_text(title, timeout=22000)
        print(title, slider.input_value(), flush=True)
    page.get_by_label("Replay tour").click()
    page.get_by_label("Pause tour").click()
    assert float(slider.input_value()) < 10
    page.keyboard.press("Escape")
    expect(page.locator(".voyage")).to_have_count(0)
    # Start with a fresh preference store so the OS default takes effect.
    page.evaluate("localStorage.clear()")
    page.emulate_media(reduced_motion="reduce")
    page.set_viewport_size({"width":390, "height":844})
    page.reload()
    page.get_by_text("Experience Vladivostok").click()
    page.get_by_label("Play tour", exact=True).wait_for()
    page.get_by_label("Last light").click()
    expect(slider).to_have_value("40")
    slider.fill("25")
    expect(page.locator(".voyage h2")).to_have_text("Under the span")
    assert page.locator(".voyage-deck").evaluate("el => el.scrollWidth <= el.clientWidth+1")
    page.get_by_label("Close tour").click()
    assert not errors, errors
    print("Tour OK")
