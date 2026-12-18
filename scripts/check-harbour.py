"""Check the direct harbour route, every landmark, seasons and lighting."""
from pathlib import Path
import shutil
import sys
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"),
                                 args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width":1440,"height":900}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.goto(sys.argv[1] + "#city/vladivostok?view=harbour")
    stage = page.locator(".vh-stage")
    page.locator(".vh-controls").wait_for(timeout=60000)
    expect(stage).to_be_in_viewport(ratio=0.8)
    def capture(name):
        page.wait_for_timeout(450)
        if len(sys.argv)>2:
            stage.screenshot(path=Path(sys.argv[2]) / f"v7-{name}.jpg", quality=86)
        print(name, flush=True)
    capture(0)
    buttons = stage.locator(".vh-switch button")
    expect(buttons).to_have_count(7)
    for i in [1,2,3,4,5,6]:
        buttons.nth(i).click()
        expect(buttons.nth(i)).to_have_attribute("aria-pressed","true")
        expect(stage.locator(".vh-card strong")).to_be_visible()
        expect(stage.locator(".vh-pin:visible")).to_have_count(0)
        capture(i)
    for season in [0,2,3]:
        page.get_by_label("Harbour season").select_option(str(season))
        buttons.nth(3).click()
        capture("season"+str(season))
    page.get_by_label("Harbour lighting").select_option("3")
    buttons.nth(1).click()
    capture("night")
    buttons.first.click()
    stage.get_by_text("Free flight").click()
    stage.get_by_text("Exit flight").click()
    expect(stage.locator(".vh-pin:visible").first).to_be_visible()
    assert not errors, errors
    print("Harbour OK")
    browser.close()
