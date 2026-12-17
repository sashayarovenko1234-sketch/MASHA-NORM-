"""Exercise the Vladivostok film, photography, 3D chapters and map hand-off."""
import os
import shutil
import sys
from playwright.sync_api import sync_playwright, expect

url = sys.argv[1] + "#city/vladivostok"
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM_PATH") or shutil.which("chromium"),
        args=["--enable-unsafe-swiftshader"],
    )
    page = browser.new_page(viewport={"width": 1440, "height": 900})
    page.set_default_timeout(30000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.goto(url)
    cover = page.locator(".ce-cover")
    cover.locator(".sky-entry").click()
    panorama = page.locator(".sky-window")
    page.wait_for_function("document.querySelector('.sky-window img').naturalWidth === 6303")
    page.get_by_label("Pause panorama").click()
    before = panorama.evaluate("el => el.style.backgroundPositionX")
    panorama.press("ArrowRight")
    assert before != panorama.evaluate("el => el.style.backgroundPositionX")
    page.get_by_label("Magnify panorama").click()
    page.keyboard.press("Escape")
    expect(page.locator(".skyline")).to_have_count(0)
    for mode, scenes in [("Seasons", ["spring", "summer", "autumn", "winter"]),
                         ("Time of day", ["dawn", "morning", "sunset", "lights"])]:
        cover.get_by_text(mode).click()
        for index, scene in enumerate(scenes):
            cover.locator(".port-reel button").nth(index).click()
            page.wait_for_function(
                """name => { const photo = document.querySelector('.ce-cover img');
                return photo.src.endsWith(name + '.webp') && photo.naturalWidth > 0 }""",
                arg=scene,
            )
    cover.get_by_text("Watch film").click()
    page.wait_for_function("document.querySelector('dialog video')?.currentTime > .1")
    page.keyboard.press("ArrowRight")
    expect(page.locator("dialog .port-caption")).to_contain_text("Admirala Fokina")
    page.keyboard.press("Escape")
    cover.get_by_text("Explore in 3D").click()
    page.wait_for_function("document.querySelector('.vh-pin')?.style.left")
    page.get_by_label("Harbour lighting").select_option("1")
    page.get_by_label("Harbour season").select_option("3")
    page.locator(".vh-switch button").nth(1).click()
    expect(page.locator(".vh-card strong")).to_contain_text("Golden Bridge")
    page.locator(".vh-card button").click()
    expect(page.locator(".ce-details h3")).to_contain_text("Golden Bridge")
    page.locator("#port-models").evaluate("el => el.scrollIntoView()")
    models = page.locator(".pm-list button")
    expect(models).to_have_count(5)
    for model in models.all():
        model.click()
        expect(page.locator(".port-models canvas")).to_be_visible()
    page.get_by_role("button", name="Map", exact=True).click()
    page.get_by_text("Bridge drive", exact=True).click()
    expect(page.locator(".ce-car")).to_be_visible()
    assert not errors, errors
    browser.close()
    print("Eight scenes, film, 3D harbour, guide selection, five models, bridge drive OK")
