"""Test migration between two browser storage origins against a deliberately mocked cloud."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import importlib.util, json, os
spec=importlib.util.spec_from_file_location('mock_browser',str(Path(__file__).with_name('mock-browser.py')))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
OLD=os.environ.get('OLD_QA_URL','http://127.0.0.1:4182')
NEW=os.environ.get('NEW_QA_URL','http://127.0.0.1:4181')
fixture=[
 {'id':'11111111-aaaa-4111-8111-111111111111','inputExpense':125.55,'category':'Food','detail':'Fictional old groceries','createdAt':'2026-12-24T12:00:00.000Z'},
 {'id':'22222222-bbbb-4222-8222-222222222222','inputExpense':2.12,'category':'Other','detail':'Fictional old receipt','createdAt':'2026-12-23T12:00:00.000Z'}]
settings={'customCategories':['Fictional custom'],'budgets':{'2026-12':15000}}
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--single-process','--disable-dev-shm-usage'])
 ctx=browser.new_context(viewport={'width':390,'height':840},accept_downloads=True);m.setup(ctx)
 page=ctx.new_page();errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
 page.goto(OLD+'/#/history')
 page.evaluate("(data)=>{localStorage.setItem('expenses',JSON.stringify(data[0]));localStorage.setItem('expenseTracker.settings.v1',JSON.stringify(data[1]))}",[fixture,settings])
 page.reload();page.get_by_text('Fictional old groceries',exact=True).wait_for()
 for w in [320,360,390,768,1024,1440]:
    page.set_viewport_size({'width':w,'height':840});page.wait_for_timeout(80);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),('old',w)
 page.set_viewport_size({'width':390,'height':840})
 original=page.evaluate("localStorage.getItem('expenses')")
 original_settings=page.evaluate("localStorage.getItem('expenseTracker.settings.v1')")
 page.get_by_label('Search transactions').fill('groceries')
 page.get_by_role('heading',name='1 transaction',exact=True).wait_for()
 with page.expect_download() as dl:
    page.get_by_role('button',name='Full backup').click()
 downloaded=dl.value; path=Path('/tmp/expense-backup-cross-origin-fixture.json');downloaded.save_as(path)
 data=json.loads(path.read_text())
 assert data['totalCents']==12767 and len(data['expenses'])==2 and data['budgets']=={'2026-12':1500000}
 assert 'Fictional custom' in data['categories']
 assert data['sourceOrigin']==OLD
 page.goto(NEW)
 page.get_by_role('heading',name='Welcome back').wait_for()
 assert page.evaluate("localStorage.getItem('expenses')") is None
 page.get_by_label('Email address').fill('a@example.invalid')
 page.get_by_label('Password').fill('mock-password')
 page.get_by_role('button',name='Sign in',exact=True).click()
 page.get_by_text('Cloud workspace loaded',exact=True).wait_for(timeout=15000)
 page.get_by_role('button',name='Review guest data').click()
 page.get_by_label('Choose backup file').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{"version":999}'})
 page.get_by_text('This is not a supported Expense Tracker backup.',exact=True).wait_for()
 assert not m.db[m.A]['expense_records']
 page.get_by_label('Choose backup file').set_input_files(path)
 page.get_by_text('Backup: 2 expense records',exact=False).wait_for()
 page.get_by_text('New expenses',exact=True).wait_for()
 assert not m.db[m.A]['expense_records'], 'Preview uploaded prematurely'
 assert page.evaluate("localStorage.getItem('expenses')") is None
 for w in [320,360,390,768,1024,1440]:
    page.set_viewport_size({'width':w,'height':840});page.wait_for_timeout(80);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),('preview',w)
 page.set_viewport_size({'width':390,'height':840})
 page.get_by_role('button',name='Confirm and import').click()
 page.get_by_text('Imported 2 expenses, 1 categories and 1 budgets.',exact=False).wait_for()
 assert len(m.db[m.A]['expense_records'])==2 and len(m.db[m.A]['expense_categories'])==1 and len(m.db[m.A]['expense_budgets'])==1
 page.get_by_role('button',name='Review again').click()
 page.get_by_text('Already processed: 4',exact=False).wait_for()
 assert page.get_by_role('button',name='Confirm and import').is_disabled()
 assert page.evaluate("localStorage.getItem('expenses')") is None
 page.goto(OLD+'/#/history')
 assert page.evaluate("localStorage.getItem('expenses')")==original
 assert page.evaluate("localStorage.getItem('expenseTracker.settings.v1')")==original_settings
 page.get_by_text('Fictional old receipt',exact=True).wait_for()
 assert not errors,errors
 path.unlink()
 browser.close()
 print('PASS two-origin browser transfer: filtered source full backup, all records/settings retained, invalid file rejection, preview without upload/storage writes, explicit cloud import, duplicate replay skipped, originals unchanged, responsive widths.')
