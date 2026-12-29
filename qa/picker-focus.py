"""Isolated browser checks, with only fictional records and local build assets."""
import os,sys,re,json,mimetypes
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1]).resolve()
mode=sys.argv[2]
prefix=sys.argv[3] if len(sys.argv)>3 else ''
base='http://localhost:4183'+prefix+'/'
def route(r):
    if not r.request.url.startswith(base): return r.abort()
    path=root/(urlparse(r.request.url).path[len(prefix):].lstrip('/') or 'index.html')
    if path.is_file(): return r.fulfill(path=path,content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')
    return r.fulfill(status=404,body='missing')
def focus(pg): return pg.evaluate("document.activeElement.getAttribute('aria-label') || document.activeElement.textContent.trim().slice(0,100)")
def check_bounds(panel,pg):
    box=panel.bounding_box()
    assert box and box['x']>=0 and box['y']>=0 and box['x']+box['width']<=pg.viewport_size['width']+1 and box['y']+box['height']<=pg.viewport_size['height']+1,box
    assert box['width']<=320.1 and box['height']<=380.1,box
def contrast(pg):
    data=pg.evaluate("""()=>{const rgb=s=>s.match(/[0-9.]+/g).slice(0,3).map(Number);
      const lum=s=>rgb(s).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);
      const ratio=(a,b)=>{const [h,l]=[lum(a),lum(b)].sort((x,y)=>y-x);return (h+.05)/(l+.05)};
      const cs=(s,p)=>getComputedStyle(document.querySelector(s),p);
      return {subtitle:ratio(cs('.subtitle').color,cs('body').backgroundColor==='rgba(0, 0, 0, 0)'?cs('html').backgroundColor:cs('body').backgroundColor),stat:ratio(cs('.stat-card:not(.featured) p').color,cs('.stat-card:not(.featured)').backgroundColor),placeholder:ratio(cs('.amount-input input','::placeholder').color,cs('.amount-input').backgroundColor),featured:cs('.stat-card.featured p').color,button:cs('.primary-button').color};}""")
    print('contrast', data)
    if mode=='fixed': assert all(data[k]>=4.5 for k in ['subtitle','stat','placeholder']),data
    return data
def openpg(ctx):
    pg=ctx.new_page();pg.goto(base);pg.get_by_role('heading',name='Add expense').wait_for();return pg
def categories(pg): return pg.get_by_role('button',name=re.compile('^Expense category:'))
def currency(pg):
    d=pg.get_by_role('button',name=re.compile('^Display currency:'))
    return d if d.is_visible() else pg.get_by_role('button',name=re.compile('^Navbar currency:'))
def setup_lock(z):
    z.evaluate("()=>{navigator.locks.request('expenseTracker.guest-write.v1',()=>new Promise(resolve=>window.unlockFixture=resolve))}")
    z.wait_for_function("typeof window.unlockFixture==='function'")
def unlock(z):
    z.evaluate("window.unlockFixture();window.unlockFixture=null")
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
    ctx=b.new_context(viewport={'width':1440,'height':900});ctx.set_default_timeout(10000);ctx.route('**/*',route)
    a=openpg(ctx);z=openpg(ctx)
    a.bring_to_front()
    print('baseline' if mode=='baseline' else 'fixed');contrast(a)
    c=currency(a);c.focus();a.keyboard.press('Enter')
    pane=a.get_by_role('dialog',name='Choose display currency')
    search=a.get_by_label('Search currencies');search.wait_for()
    total=pane.locator('[data-currency-option]').count(); stops=pane.locator('[data-currency-option]').evaluate_all('(els)=>els.filter(x=>x.tabIndex===0).length')
    print('currency options',total,'tab stops',stops)
    if mode=='baseline':
        assert stops>100
        a.get_by_label('Expense note').focus()
        a.keyboard.press('Escape')
        assert focus(a).startswith('Display currency:')
        b.close();sys.exit()
    assert total>100 and stops==1 and focus(a)=='Search currencies'
    a.keyboard.press('Tab');assert pane.locator('[data-currency-option]:focus').count()==1
    a.keyboard.press('Tab');assert not pane.is_visible()
    print('forward boundary',focus(a))
    c.focus();a.keyboard.press('Enter');a.keyboard.press('Shift+Tab');assert focus(a)=='Close currency picker';a.keyboard.press('Shift+Tab');assert not pane.is_visible()
    print('backward boundary',focus(a))
    c.focus();a.keyboard.press('Enter');search.fill('USD');a.keyboard.press('ArrowDown');assert pane.locator('[data-currency-option]:focus').count()==1;a.keyboard.press('Enter')
    assert focus(a).startswith('Display currency: USD');assert not pane.is_visible()
    c.focus();a.keyboard.press('Enter');search.fill('no matching currency fixture');assert pane.get_by_text('No matching currencies').is_visible();a.keyboard.press('Tab');assert not pane.is_visible()
    c.focus();a.keyboard.press('Enter');a.get_by_label('Expense note').focus();assert not pane.is_visible();a.keyboard.press('Escape');assert focus(a)=='Expense note'
    # Category custom create, errors, cancellation and regular keyboard selection
    cat=categories(a);cat.focus();a.keyboard.press('Enter')
    cp=a.get_by_role('dialog',name='Choose expense category');cs=a.get_by_label('Search categories')
    assert focus(a)=='Search categories'
    assert cp.locator('.category-option').evaluate_all('(els)=>els.filter(x=>x.tabIndex===0).length')==1
    cs.fill('Food');a.keyboard.press('ArrowDown');a.keyboard.press('Enter');assert focus(a)=='Expense category: Food'
    cat.focus();a.keyboard.press('Enter');cp.get_by_role('button',name='Create custom category').click()
    entry=a.get_by_label('New category name');entry.fill('All');entry.press('Enter');cp.get_by_role('alert').wait_for();assert entry.input_value()=='All'
    cp.get_by_role('button',name='Cancel').click();assert focus(a)=='Search categories'
    cp.get_by_role('button',name='Create custom category').click();entry.fill('Keyboard fixture');entry.press('Enter');a.get_by_role('button',name='Expense category: Keyboard fixture').wait_for();assert focus(a)=='Expense category: Keyboard fixture'
    # Actual two-tab blocked lock and delayed completion, dismiss and preserve note focus.
    setup_lock(z);cat.focus();a.keyboard.press('Enter');cp.get_by_role('button',name='Create custom category').click();entry.fill('Delayed fixture one');entry.press('Enter');cp.get_by_role('button',name='Add category',exact=True).is_disabled()
    a.get_by_label('Expense note').focus();assert not cp.is_visible();unlock(z)
    a.wait_for_function("JSON.parse(localStorage.getItem('expenseTracker.settings.v1')).customCategories.includes('Delayed fixture one')")
    assert focus(a)=='Expense note' and cat.get_attribute('aria-label')=='Expense category: Keyboard fixture'
    # Reopen before real lock release, new query survives, no late selection/focus theft.
    setup_lock(z);cat.focus();a.keyboard.press('Enter');cp.get_by_role('button',name='Create custom category').click();entry.fill('Delayed fixture two');entry.press('Enter')
    a.get_by_label('Expense note').focus();cat.focus();a.keyboard.press('Enter');cs.fill('Transport');unlock(z)
    a.wait_for_function("JSON.parse(localStorage.getItem('expenseTracker.settings.v1')).customCategories.includes('Delayed fixture two')")
    assert cs.input_value()=='Transport' and focus(a)=='Search categories' and cat.get_attribute('aria-label')=='Expense category: Keyboard fixture'
    cats=a.evaluate("JSON.parse(localStorage.getItem('expenseTracker.settings.v1')).customCategories")
    assert cats.count('Delayed fixture one')==cats.count('Delayed fixture two')==1
    a.keyboard.press('Escape');assert focus(a)=='Expense category: Keyboard fixture'
    print('async category completion, cancellation, stale origin and focus: PASS')
    for w,h in [(320,800),(390,800),(640,800),(1440,900),(390,340)]:
        a.set_viewport_size({'width':w,'height':h});a.goto(base);a.get_by_role('heading',name='Add expense').wait_for();assert a.evaluate('document.documentElement.scrollWidth<=innerWidth')
        currency(a).click();pane.wait_for();check_bounds(pane,a);a.keyboard.press('Escape')
        categories(a).click();cp.wait_for();check_bounds(cp,a);a.keyboard.press('Escape')
        if h>400: contrast(a)
    b.close()
    for w in (320,390):
        b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
        ctx=b.new_context(viewport={'width':w,'height':800},is_mobile=True,has_touch=True);ctx.set_default_timeout(10000);ctx.route('**/*',route)
        a=openpg(ctx);currency(a).tap();pane=a.get_by_role('dialog',name='Choose display currency');pane.wait_for();check_bounds(pane,a);assert focus(a)!='Search currencies'
        pane.get_by_label('Search currencies').tap();pane.get_by_label('Search currencies').fill('USD');pane.locator('[data-currency-option]').tap();assert not pane.is_visible()
        cat=categories(a);cat.tap();cp=a.get_by_role('dialog',name='Choose expense category');cp.wait_for();check_bounds(cp,a);assert focus(a)!='Search categories'
        cp.get_by_role('button',name='Close category picker').tap();cat.focus();a.keyboard.press('Enter');assert focus(a)=='Search categories'
        a.keyboard.press('Escape');b.close()
    print('keyboard, width, contrast, and emulated touch: PASS')
    b.close()
