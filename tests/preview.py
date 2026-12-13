from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':1400,'height':960})
    p.set_default_timeout(4000)
    requests=[]
    p.on("request",lambda r:requests.append(r.url) if r.url.startswith("http") else None)
    p.goto(Path("JIRA-PREVIEW.html").resolve().as_uri())
    f=p.frame_locator("iframe")
    f.get_by_label("Project key").fill("OPS")
    f.get_by_text("Scan Jira").click()
    f.get_by_text("Continuity overview").wait_for()
    f.get_by_text("Review evidence").click()
    f.get_by_text("OPS-311",exact=False).first.wait_for()
    p.get_by_text("OPS / RelayMind").click()
    f.get_by_text("Continuity overview").wait_for()
    p.screenshot(path="../project-preview.png")
    p.get_by_text("OPS-311",exact=True).click()
    p.get_by_text("Abrir RelayMind",exact=True).click()
    f.get_by_text("Critical 100").wait_for()
    assert 'Related work' in f.locator("body").inner_text()
    assert not requests
    print("Jira simulation OK")
