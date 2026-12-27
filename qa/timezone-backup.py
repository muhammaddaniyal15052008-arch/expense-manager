"""Full compiled browser QA using fictional data and mocked cloud; no hosted writes."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from datetime import datetime, timezone
import importlib.util,json,os
spec=importlib.util.spec_from_file_location('mock_browser',str(Path(__file__).with_name('mock-browser.py')))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
old=os.environ.get('OLD_QA_URL','http://127.0.0.1:4182')
new=os.environ.get('NEW_QA_URL','http://127.0.0.1:4181')
date='2027-01-01'
def context(browser,tz,state=None):
    args=dict(viewport={'width':390,'height':840},accept_downloads=True,timezone_id=tz)
    if state:args['storage_state']=state
    c=browser.new_context(**args);m.setup(c)
    return c
def export(page):
    page.goto(old+'/#/history')
    page.get_by_text('Fictional boundary receipt',exact=True).wait_for()
    with page.expect_download() as dl:
        page.get_by_role('button',name='Full backup').click()
    return json.loads(Path(dl.value.path()).read_text())
def assert_month(page,month,total):
    page.goto(old+'/#/totalexpense')
    page.get_by_label('Report month').fill(month)
    card=page.locator('.stat-card').filter(has_text='Total expenses')
    assert total in card.inner_text(),card.inner_text()
with sync_playwright() as p:
    def launch(): return p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--single-process','--disable-dev-shm-usage'])
    browser=launch()
    pk=context(browser,'Asia/Karachi')
    page=pk.new_page();page.clock.set_fixed_time(datetime(2027,1,2,12,tzinfo=timezone.utc));errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(old)
    page.get_by_label('Expense amount').fill('123.45')
    page.get_by_label('Expense date').fill(date)
    page.get_by_label('Expense note').fill('Fictional boundary receipt')
    page.get_by_role('button',name='Add expense',exact=True).click()
    page.get_by_text('Expense added successfully.').wait_for()
    page.get_by_role('button',name='Set budget').click()
    page.get_by_label('Monthly budget amount').fill('1000')
    page.get_by_role('button',name='Save budget').click()
    page.get_by_text('876.55',exact=False).first.wait_for()
    stored=page.evaluate("JSON.parse(localStorage.getItem('expenses'))")
    assert stored[0]['spent_on']==date and stored[0]['createdAt']=='2027-01-01T07:00:00.000Z',stored
    before=export(page)
    assert before['expenses'][0]['spent_on']==date and before['budgets']=={'2027-01':100000}
    state=pk.storage_state()
    browser.close()
    browser=launch()
    la=context(browser,'America/Los_Angeles',state)
    page=la.new_page();page.clock.set_fixed_time(datetime(2027,1,2,12,tzinfo=timezone.utc))
    page.on('pageerror',lambda e:errors.append(str(e)))
    after=export(page)
    assert '1 Jan 2027' in page.locator('.transaction').inner_text()
    assert before['expenses']==after['expenses'],(before,after)
    assert before['budgets']==after['budgets']
    assert_month(page,'2027-01','123.45')
    assert_month(page,'2026-12','0.00')
    page.get_by_role('button',name='This year',exact=True).click()
    assert '123.45' in page.locator('.stat-card').filter(has_text='Total expenses').inner_text()
    page.goto(old+'/#/history')
    page.get_by_role('button',name='Edit Fictional boundary receipt').click()
    assert page.get_by_label('Expense date').input_value()==date
    page.get_by_label('Expense note').fill('Fictional revised note')
    page.get_by_role('button',name='Save changes').click()
    page.get_by_text('Fictional revised note',exact=True).wait_for()
    edited=page.evaluate("JSON.parse(localStorage.getItem('expenses'))")[0]
    assert edited['spent_on']==date and edited['createdAt']==stored[0]['createdAt']
    page.get_by_role('button',name='Edit Fictional revised note').click()
    page.get_by_label('Expense date').fill('2026-12-31')
    page.get_by_role('button',name='Save changes').click()
    page.get_by_text('31 Dec 2026',exact=False).first.wait_for()
    assert page.evaluate("JSON.parse(localStorage.getItem('expenses'))")[0]['spent_on']=='2026-12-31'
    browser.close()
    browser=launch()
    # Import the pre-redate, correct file into a separate origin and zone.
    cloud=context(browser,'America/Los_Angeles')
    page=cloud.new_page()
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(new)
    page.get_by_label('Email address').fill('a@example.invalid')
    page.get_by_label('Password').fill('mock-password')
    page.get_by_role('button',name='Sign in',exact=True).click()
    page.get_by_text('Cloud workspace loaded',exact=True).wait_for(timeout=15000)
    page.get_by_role('button',name='Review guest data').click()
    page.get_by_label('Choose backup file').set_input_files({'name':'fictional.json','mimeType':'application/json','buffer':json.dumps(after).encode()})
    page.get_by_text('Backup: 1 expense records',exact=False).wait_for()
    assert not m.db[m.A]['expense_records']
    page.get_by_role('button',name='Confirm and import').click()
    page.get_by_text('Imported 1 expenses, 0 categories and 1 budgets.',exact=False).wait_for()
    row=m.db[m.A]['expense_records'][0]
    assert row['spent_on']==date and row['amount_cents']==12345,row
    assert m.db[m.A]['expense_budgets'][0]['month']=='2027-01-01'
    page.get_by_role('button',name='Review again').click()
    page.get_by_text('Already processed: 2',exact=False).wait_for()
    assert page.get_by_role('button',name='Confirm and import').is_disabled()
    assert len(m.db[m.A]['expense_records'])==1
    assert not errors,errors
    browser.close()
    print('PASS compiled Karachi→Los Angeles form, Jan/Dec/year reports, exact backup, edit/redate, explicit mocked-cloud import and replay.')
