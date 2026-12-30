"""Compiled browser import recovery: fake 201-entry backup, no hosted API."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import importlib.util,json,os
spec=importlib.util.spec_from_file_location('mock_browser',str(Path(__file__).with_name('mock-browser.py')))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
fixture={'format':'expense-tracker-workspace','version':1,'sourceOrigin':'https://fictional-old.example.invalid','exportedAt':'2026-12-27T00:00:00.000Z','expenses':[{'id':'fixture-'+str(i),'amount_cents':100+i,'category':'Food','note':'Fictional '+str(i),'spent_on':'2026-12-25'} for i in range(201)],'categories':[],'budgets':{}}
blob=json.dumps(fixture).encode()
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for scenario in ('fail-before-commit','lost-after-commit'):
  for u in (m.A,m.B):
   for rows in m.db[u].values():rows.clear()
  state={'attempts':0,'triggered':False,'block_refresh':False}
  def fail(stage,req):
   if stage=='before':
    state['attempts']+=1
    if state['attempts']==2 and scenario=='fail-before-commit':
     state['triggered']=True;state['block_refresh']=True;return True
   if stage=='after' and state['attempts']==2 and scenario=='lost-after-commit' and not state['triggered']:
    state['triggered']=True;state['block_refresh']=True;return True
   if stage=='refresh' and state['block_refresh']:return True
   return False
  ctx=browser.new_context(viewport={'width':390,'height':840});m.setup(ctx,fail);page=ctx.new_page()
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto('http://127.0.0.1:4181')
  page.get_by_label('Email address').fill('a@example.invalid');page.get_by_label('Password').fill('mock-password')
  page.get_by_role('button',name='Sign in',exact=True).click()
  page.get_by_text('Cloud workspace loaded',exact=True).wait_for()
  page.get_by_role('button',name='Review guest data').click()
  page.get_by_label('Choose backup file').set_input_files({'name':'fixture.json','mimeType':'application/json','buffer':blob})
  page.get_by_text('New expenses',exact=True).wait_for()
  assert state['attempts']==0
  page.get_by_role('button',name='Confirm and import').click()
  page.get_by_text('The import may be partially complete',exact=False).wait_for(timeout=20000)
  assert len(m.db[m.A]['expense_records'])==(200 if scenario=='fail-before-commit' else 201)
  assert state['attempts']==2
  page.get_by_text('Last acknowledged: 200 of 201 items.',exact=False).wait_for()
  page.get_by_role('button',name='Refresh and review this backup').click()
  page.get_by_text('Cloud refresh could not be confirmed.',exact=False).wait_for()
  assert not page.get_by_role('button',name='Confirm and import').count() and state['attempts']==2
  state['block_refresh']=False
  page.get_by_role('button',name='Refresh and review this backup').click()
  processed=200 if scenario=='fail-before-commit' else 201
  page.get_by_text('Already processed: '+str(processed),exact=False).wait_for(timeout=15000)
  assert state['attempts']==2, 'fresh review must never retry automatically'
  assert page.get_by_text('Backup: 201 expense records',exact=False).is_visible()
  if scenario=='fail-before-commit':
   assert page.locator('.import-counts > div').first.inner_text().startswith('1\n')
   page.get_by_role('button',name='Confirm and import').click()
   page.get_by_text('Imported 1 expenses',exact=False).wait_for()
   assert state['attempts']==3
  else:
   page.get_by_text('No new supported guest data',exact=False).wait_for()
   assert page.get_by_role('button',name='Confirm and import').is_disabled() and state['attempts']==2
  assert len(m.db[m.A]['expense_records'])==201
  assert len({r['source_key'] for r in m.db[m.A]['expense_import_receipts']})==201
  assert not m.db[m.B]['expense_records']
  assert page.evaluate("localStorage.getItem('expenses')") is None
  assert not errors,errors
  ctx.close();print('PASS',scenario,flush=True)
 browser.close()
