from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),args=['--no-sandbox'])
    p=b.new_page(viewport={'width':1366,'height':960})
    p.set_default_timeout(3000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(Path('DEMO.html').resolve().as_uri())
    p.screenshot(path='../home.png')
    def click(s):p.get_by_text(s,exact=True).first.click()
    click('Simulate absence')
    assert '1 without' in p.locator('body').inner_text()
    click('Review priority process')
    click('Start handover')
    click('Use sample interview')
    p.get_by_role('checkbox').first.check()
    p.locator('textarea').last.fill('Replayed a mock transaction and checked that the ledger matched.')
    p.get_by_role('checkbox').last.check()
    click('Save handover')
    click('Practice recorded')
    assert 'Current 55' in p.locator('body').inner_text()
    with p.expect_download() as d:click('Export Markdown')
    assert 'Replayed' in d.value.path().read_text()
    p.reload()
    click('Simulate absence')
    p.get_by_role('button',name='Maya Chen').click()
    assert '0 without' in p.locator('body').inner_text()
    click('Knowledge map')
    click('Overview')
    p.set_viewport_size({'width':390,'height':844})
    p.screenshot(path='../mobile.png')
    assert p.evaluate('document.body.scrollWidth<=innerWidth')
    p.get_by_label('Search').fill('Vendor')
    assert p.locator('tbody tr').count()==1
    assert not errors,errors
    print('Browser OK')
