"""Capture the existing ATLAS desktop home page and Chrome DevTools metrics."""
import argparse
import importlib.metadata
import json
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--url", default="http://127.0.0.1:3048/")
parser.add_argument("--output", type=Path, default=Path("qa/metrics"))
args = parser.parse_args()
args.output.mkdir(parents=True, exist_ok=True)
report = {"url": args.url, "playwright": importlib.metadata.version("playwright"), "captures": []}
with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=shutil.which("chromium")) as browser:
        for w, h in [(1920,1080),(1366,768)]:
            context = browser.new_context(viewport={"width": w, "height": h}, locale="ru-RU", reduced_motion="reduce")
            page = context.new_page()
            cdp = context.new_cdp_session(page)
            version = cdp.send("Browser.getVersion")
            report.update(browser=version["product"], protocol=version["protocolVersion"])
            cdp.send("Performance.enable")
            events = {"console_errors": [], "page_errors": [], "http_errors": [], "request_failures": []}
            page.on("console", lambda m: events["console_errors"].append({"message": m.text, "location": m.location}) if m.type == "error" else None)
            page.on("pageerror", lambda e: events["page_errors"].append(str(e)))
            page.on("response", lambda r: events["http_errors"].append([r.status, r.url]) if r.status >= 400 else None)
            page.on("requestfailed", lambda r: events["request_failures"].append([r.url, r.failure]))
            result = page.goto(args.url, wait_until="networkidle")
            title = page.get_by_role("heading", level=1).first
            title.wait_for()
            page.evaluate("document.fonts.ready")
            path = args.output / f"home-{w}x{h}.png"
            page.screenshot(path=str(path), animations="disabled")
            # Returned by the browser renderer through Chrome DevTools Protocol.
            metrics = {m["name"]: m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]}
            size = page.evaluate("({viewport: innerWidth, document: document.documentElement.scrollWidth})")
            item = {"screen":[w,h],"status":result.status,"title":page.title(), "heading":title.inner_text(),
                    "widths":size,"screenshot":path.name,"bytes":path.stat().st_size,
                    "cdp_metrics":{k: metrics[k] for k in ("Nodes","LayoutCount","ScriptDuration","TaskDuration","JSHeapUsedSize")},
                    **events}
            report["captures"].append(item)
            context.close()
(args.output / "desktop-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2)+"\n")
print(json.dumps(report, ensure_ascii=False, indent=2))
if any(v["status"] != 200 or v["widths"]["document"] > v["widths"]["viewport"] or
       any(v[key] for key in ("console_errors","page_errors","http_errors","request_failures")) for v in report["captures"]):
    raise SystemExit(1)
