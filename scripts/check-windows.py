"""Run the actual desktop launcher in an extracted Windows distribution."""
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import time
from urllib.parse import urlencode
from urllib.request import urlopen
from zipfile import ZipFile

from playwright.sync_api import sync_playwright, expect

folder = Path(os.environ["RUNNER_TEMP"]) / "Тест ATLAS & Travel"
with ZipFile(sys.argv[1]) as archive:
    archive.extractall(folder)
root = next(folder.glob("*/Start ATLAS.cmd")).parent
command = ["cmd.exe", "/d", "/c", "call", "Start ATLAS.cmd"]
log = folder / "launcher.log"


def check_site(url, width, height, motion):
    for path, mime in [("media/port-film.mp4", "video/mp4"),
                       ("media/vladivostok/relief.png", "image/png"),
                       ("media/vladivostok/blocks.bin", "application/octet-stream")]:
        with urlopen(url + path, timeout=10) as response:
            assert response.headers.get_content_type() == mime
    query = urlencode(dict(origin="Казань", id="japan", date="2099-01-15", nights=7))
    with urlopen(url + "api/airfares?" + query, timeout=10) as response:
        assert json.load(response)["status"] == "unconfigured"

    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge", args=["--enable-unsafe-swiftshader"])
        print("Microsoft Edge", browser.version, flush=True)
        page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion=motion)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
        page.goto(url)
        page.locator(".curated .card").first.wait_for()
        page.locator('a[href="#city/vladivostok"]').first.click()
        page.get_by_text("Experience Vladivostok").click()
        slider = page.get_by_label("Tour position")
        slider.wait_for()
        if motion == "reduce":
            page.get_by_label("Play tour", exact=True).click()
        page.wait_for_function("document.querySelector('.voyage input').valueAsNumber > 0.1")
        page.get_by_label("Pause tour").click()
        page.get_by_label("Harbour sound").click()
        page.get_by_label("In the wake").click()
        expect(slider).to_have_value("10")
        slider.fill("25")
        expect(page.locator(".voyage h2")).to_have_text("Under the span")
        slider.fill("60")
        page.get_by_label("Replay tour").click()
        page.keyboard.press("Escape")
        expect(page.locator(".voyage")).to_have_count(0)
        page.locator(".sky-entry").click()
        page.wait_for_function("document.querySelector('.sky-window img')?.naturalWidth === 6303")
        page.keyboard.press("Escape")
        page.get_by_text("Explore in 3D").click()
        page.wait_for_function("document.querySelector('.vh-pin')?.style.left", timeout=60000)
        stops = page.locator(".vh-switch button")
        expect(stops).to_have_count(7)
        if motion == "reduce":
            for index in (4, 5, 6):
                stops.nth(index).click()
                expect(page.locator(".vh-card strong")).to_be_visible()
                expect(page.locator(".vh-pin:visible")).to_have_count(0)
            page.get_by_label("Harbour season").select_option("3")
            page.get_by_label("Harbour lighting").select_option("1")
        stops.nth(1).click()
        page.locator(".vh-real").click()
        page.locator(".pj-main").evaluate("img=>img.decode()")
        page.locator(".pj-tabs button").nth(2).click()
        page.get_by_label("Daylight visible").fill("65")
        page.locator(".pj-tabs button").nth(1).click()
        page.locator(".pj-pan img").evaluate("img=>img.decode()")
        page.locator(".pj-tabs button").nth(3).click()
        page.locator(".pj video").evaluate("v=>v.play()")
        page.wait_for_function("document.querySelector('.pj video')?.currentTime > .1")
        page.get_by_label("Close photo journal").click()
        expect(page.locator(".pj")).to_have_count(0)
        expect(stops.nth(1)).to_have_attribute("aria-pressed","true")
        page.locator(".vh-card button").click()
        expect(page.locator(".ce-details h3")).to_have_text("Golden Bridge")
        page.locator(".ce-photo-open").click()
        page.locator(".ce-frame img").evaluate("img => img.decode()")
        page.keyboard.press("Escape")
        page.get_by_role("button", name="Map", exact=True).click()
        page.locator(".ce-marker").first.wait_for()
        browser.close()
        assert not errors, errors


with socket.socket() as busy, log.open("wb") as stream:
    busy.bind(("127.0.0.1", 3000))
    busy.listen()
    process = subprocess.Popen(command, cwd=root, stdout=stream, stderr=subprocess.STDOUT,
                               stdin=subprocess.DEVNULL)
    try:
        for _ in range(60):
            if "http://127.0.0.1:" in log.read_text(encoding="utf-8", errors="replace"):
                break
            if process.poll() is not None:
                raise RuntimeError("Launcher exited early")
            time.sleep(0.5)
        url = "http://127.0.0.1:3001/"
        assert url in log.read_text(encoding="utf-8", errors="replace")
        check_site(url, 1366, 768, "reduce")
        check_site(url, 1920, 1080, "no-preference")
        repeat = subprocess.run(command, cwd=root, capture_output=True, timeout=15, check=True)
        assert url.encode() in repeat.stdout
        print("Passed Windows launcher, occupied port, restart, Cyrillic data, Edge, 3D and map")
    finally:
        if process.poll() is None:
            subprocess.run(["taskkill", "/T", "/F", "/PID", str(process.pid)], check=False)
        print(log.read_text(encoding="utf-8", errors="replace")[-2000:])
