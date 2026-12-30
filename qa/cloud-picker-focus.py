"""Compiled cloud-only keyboard, delayed API and touch regression. All accounts/rows mocked."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import importlib.util, os, json, re
spec=importlib.util.spec_from_file_location('mock_browser',str(Path(__file__).with_name('mock-browser.py')))
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
URL=os.environ.get('QA_URL','http://127.0.0.1:4181')
def focus(pg):return pg.evaluate("document.activeElement.getAttribute('aria-label') || document.activeElement.textContent.trim().slice(0,100)")
def cat(pg):return pg.get_by_role('button',name=re.compile('^Expense category:'))
def currency(pg):
    d=pg.get_by_role('button',name=re.compile('^Display currency:'))
    return d if d.is_visible() else pg.get_by_role('button',name=re.compile('^Navbar currency:'))
def login(ctx):
    m.setup(ctx);pg=ctx.new_page();pg.goto(URL)
    pg.get_by_label('Email address').fill('a@example.invalid');pg.get_by_label('Password').fill('mock-password')
    pg.get_by_role('button',name='Sign in',exact=True).click();pg.get_by_text('Cloud workspace loaded',exact=True).wait_for(timeout=15000)
    return pg
def bounds(panel,pg):
    box=panel.bounding_box()
    assert box and box['x']>=0 and box['y']>=0 and box['x']+box['width']<=pg.viewport_size['width']+1 and box['y']+box['height']<=pg.viewport_size['height']+1,box
    assert box['width']<=320.1 and box['height']<=380.1,box
def contrast(pg):
    data=pg.evaluate("""()=>{const rgb=s=>s.match(/[0-9.]+/g).slice(0,3).map(Number);
      const lum=s=>rgb(s).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);
      const ratio=(a,b)=>{const [h,l]=[lum(a),lum(b)].sort((x,y)=>y-x);return (h+.05)/(l+.05)};
      const cs=(s,p)=>getComputedStyle(document.querySelector(s),p);
      return {subtitle:ratio(cs('.subtitle').color,cs('body').backgroundColor==='rgba(0, 0, 0, 0)'?cs('html').backgroundColor:cs('body').backgroundColor),stat:ratio(cs('.stat-card:not(.featured) p').color,cs('.stat-card:not(.featured)').backgroundColor),placeholder:ratio(cs('.amount-input input','::placeholder').color,cs('.amount-input').backgroundColor)};}""")
    print('contrast', data);assert all(x>=4.5 for x in data.values()),data
headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,PATCH,DELETE,OPTIONS','Content-Type':'application/json'}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=b.new_context(viewport={'width':1440,'height':900});ctx.set_default_timeout(10000)
    a=login(ctx);errors=[];a.on('pageerror',lambda e:errors.append(str(e)))
    c=currency(a);pane=a.get_by_role('dialog',name='Choose display currency');search=a.get_by_label('Search currencies')
    c.focus();a.keyboard.press('Enter');search.wait_for()
    opts=pane.locator('[data-currency-option]'); assert opts.count()>100 and opts.evaluate_all('(els)=>els.filter(x=>x.tabIndex===0).length')==1
    assert focus(a)=='Search currencies';a.keyboard.press('Tab');assert pane.locator('[data-currency-option]:focus').count()==1
    a.keyboard.press('Tab');assert not pane.is_visible()
    c.focus();a.keyboard.press('Enter');a.keyboard.press('Shift+Tab');assert focus(a)=='Close currency picker';a.keyboard.press('Shift+Tab');assert not pane.is_visible()
    c.focus();a.keyboard.press('Enter');search.fill('USD');a.keyboard.press('ArrowDown');a.keyboard.press('Enter');assert focus(a)=='Display currency: USD'
    c.focus();a.keyboard.press('Enter');search.fill('no such currency fixture');assert pane.get_by_text('No matching currencies').is_visible()
    a.get_by_label('Expense note').focus();assert not pane.is_visible();a.keyboard.press('Escape');assert focus(a)=='Expense note'
    cp=a.get_by_role('dialog',name='Choose expense category');cs=a.get_by_label('Search categories')
    cat(a).focus();a.keyboard.press('Enter');assert focus(a)=='Search categories'
    assert cp.locator('.category-option').evaluate_all('(els)=>els.filter(x=>x.tabIndex===0).length')==1
    cs.fill('Food');a.keyboard.press('ArrowDown');a.keyboard.press('Enter');assert focus(a)=='Expense category: Food'
    def start(name):
        cat(a).focus();a.keyboard.press('Enter');cp.get_by_role('button',name='Create custom category').click()
        entry=a.get_by_label('New category name');entry.fill(name);entry.press('Enter')
        return entry
    entry=start('All');cp.get_by_role('alert').wait_for();assert entry.input_value()=='All'
    cp.get_by_role('button',name='Cancel').click();assert focus(a)=='Search categories';a.keyboard.press('Escape')
    entry=start('Keyboard cloud fixture');a.get_by_role('button',name='Expense category: Keyboard cloud fixture').wait_for();assert focus(a)=='Expense category: Keyboard cloud fixture'
    # Keep a real pending mocked POST route while exercising the UI. No sleeps inside route handler.
    pending=[];post_names=[]
    def delayed(r):
        if r.request.method!='POST':return r.fallback()
        payload=r.request.post_data_json
        assert payload['user_id']==m.A
        post_names.append(payload['name']);pending.append((r,payload))
    a.route('https://expense-dev.example.test/rest/v1/expense_categories*',delayed)
    def wait_pending(name):
        for i in range(50):
            if pending:break
            a.wait_for_timeout(50)
        assert len(pending)==1 and pending[0][1]['name']==name,post_names
    def finish(success=True):
        r,payload=pending.pop()
        if success:
            row=payload|{'name_key':payload['name'].lower()}
            m.db[m.A]['expense_categories'].append(row)
            r.fulfill(status=201,headers=headers,body=json.dumps(row))
        else:r.fulfill(status=503,headers=headers,body=json.dumps({'message':'synthetic network failure'}))
    start('Delayed cloud one');wait_pending('Delayed cloud one')
    a.get_by_label('Expense note').focus();assert not cp.is_visible();finish()
    a.wait_for_timeout(200);assert focus(a)=='Expense note' and cat(a).get_attribute('aria-label')=='Expense category: Keyboard cloud fixture'
    cat(a).focus();a.keyboard.press('Enter');cs.fill('Delayed cloud one');cp.get_by_role('button',name='Delayed cloud one',exact=True).wait_for();a.keyboard.press('Escape')
    start('Delayed cloud two');wait_pending('Delayed cloud two')
    a.get_by_label('Expense note').focus();cat(a).focus();a.keyboard.press('Enter');cs.fill('Transport')
    assert cp.get_by_role('button',name='Create custom category').is_disabled()
    finish();cp.get_by_role('button',name='Create custom category').wait_for()
    for _ in range(50):
        if cp.get_by_role('button',name='Create custom category').is_enabled():break
        a.wait_for_timeout(50)
    assert cs.input_value()=='Transport' and focus(a)=='Search categories' and cat(a).get_attribute('aria-label')=='Expense category: Keyboard cloud fixture'
    a.keyboard.press('Escape');assert focus(a)=='Expense category: Keyboard cloud fixture'
    start('Cloud error fixture');wait_pending('Cloud error fixture');finish(False)
    cp.get_by_role('alert').wait_for();assert a.get_by_label('New category name').input_value()=='Cloud error fixture'
    assert cp.get_by_role('button',name='Add category').is_enabled();cp.get_by_role('button',name='Cancel').click();a.keyboard.press('Escape')
    assert post_names==['Delayed cloud one','Delayed cloud two','Cloud error fixture'],post_names
    names=[r['name'] for r in m.db[m.A]['expense_categories']]
    assert names.count('Delayed cloud one')==names.count('Delayed cloud two')==1 and 'Cloud error fixture' not in names
    assert not m.db[m.B]['expense_categories'] and a.evaluate("localStorage.getItem('expenses')") is None and not errors,errors
    print('delayed network, stale picker, error draft and exactly-once: PASS')
    for w,h in [(320,800),(390,800),(640,800),(1440,900),(390,340)]:
        a.set_viewport_size({'width':w,'height':h});a.get_by_role('heading',name='Add expense').wait_for()
        assert a.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
        currency(a).click();pane.wait_for();bounds(pane,a);pane.get_by_role('button',name='Close currency picker').click()
        cat(a).click();cp.wait_for();bounds(cp,a);cp.get_by_role('button',name='Close category picker').click()
        if h>400:contrast(a)
    ctx.close();b.close()
    for w in [320,390]:
        b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
        ctx=b.new_context(viewport={'width':w,'height':800},is_mobile=True,has_touch=True);a=login(ctx)
        c=currency(a);c.tap();pane=a.get_by_role('dialog',name='Choose display currency');pane.wait_for();bounds(pane,a);assert focus(a)!='Search currencies'
        pane.get_by_label('Search currencies').tap();pane.get_by_label('Search currencies').fill('USD');pane.locator('[data-currency-option]').tap();assert not pane.is_visible()
        cat(a).tap();cp=a.get_by_role('dialog',name='Choose expense category');cp.wait_for();bounds(cp,a);assert focus(a)!='Search categories'
        cp.get_by_role('button',name='Close category picker').tap()
        cat(a).focus();a.keyboard.press('Enter');assert focus(a)=='Search categories';a.keyboard.press('Escape');ctx.close();b.close()
    print('cloud keyboard, contrast, sizes and touch: PASS')
