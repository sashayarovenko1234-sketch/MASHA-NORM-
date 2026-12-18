"""Exercise the V11 journal and photograph handoff from all harbour stops."""
import shutil
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"),
                                 args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width":1440,"height":900},reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status>=400 else None)
    page.goto(sys.argv[1]+"#city/vladivostok?view=photography")
    def capture(name):
        if len(sys.argv)>2:
            page.screenshot(path=Path(sys.argv[2])/("journal-"+name+".jpg"),quality=86)
    def loaded(selector):
        page.locator(selector).first.evaluate("img => img.decode()")
    dialog=page.locator(".pj")
    tab=dialog.locator(".pj-tabs button")
    def advance():
        dialog.get_by_label("Next view").click()
    for i in range(8):
        loaded(".pj-main")
        expect(dialog.locator(".pj-thumbs button").nth(i)).to_have_attribute("aria-current","true")
        advance()
    dialog.get_by_text("Full frame").click()
    dialog.get_by_label("Immersive view").click()
    expect(dialog.locator(".pj-bottom")).to_be_hidden()
    page.keyboard.press("Escape")
    expect(dialog.locator(".pj-bottom")).to_be_visible()
    tab.nth(1).click()
    for i in range(6):
        loaded(".pj-pan img")
        dialog.get_by_label("Pan across photograph").fill("780")
        page.wait_for_function("document.querySelector('.pj-pan').scrollLeft>0")
        dialog.get_by_label("Zoom in",exact=True).click()
        advance()
    loaded(".pj-pan img")
    capture("panorama")
    dialog.locator(".pj-archive").click()
    loaded(".sky-window img")
    page.get_by_text("Open water",exact=True).click()
    expect(page.get_by_label("Panorama angle")).to_have_value("27")
    page.keyboard.press("Escape")
    expect(dialog).to_be_visible()
    tab.nth(2).click()
    for img in dialog.locator(".pj-pair img").all():
        img.evaluate("img=>img.decode()")
    dialog.get_by_label("Daylight visible").fill("37")
    expect(dialog.locator(".pj-pair div")).to_have_css("clip-path","inset(0px 63% 0px 0px)")
    capture("comparison")
    tab.nth(3).click()
    for i in range(3):
        dialog.locator(".pj-films button").nth(i).click()
        dialog.locator("video").evaluate("v=>v.play()")
        page.wait_for_function("document.querySelector('.pj video')?.currentTime>.18")
    page.keyboard.press("Escape")
    expect(dialog).to_have_count(0)
    print("Eight views, six panoramas, historic 360, comparison and three films OK",flush=True)
    page.set_viewport_size({"width":390,"height":844})
    page.locator(".port-prints button").first.click()
    loaded(".pj-main")
    capture("mobile")
    assert dialog.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    page.get_by_label("Close photo journal").click()
    page.set_viewport_size({"width":1366,"height":768})
    page.get_by_text("Explore in 3D").click()
    page.locator(".vh-controls").wait_for(timeout=60000)
    for i in range(1,7):
        stop=page.locator(".vh-switch button").nth(i)
        stop.click()
        page.locator(".vh-real").click()
        loaded(".pj-main" if i!=6 else ".pj-pan img")
        page.keyboard.press("Escape")
        expect(stop).to_have_attribute("aria-pressed","true")
    assert not errors, errors
    print("Mobile layout and all six 3D stops OK")
    browser.close()
