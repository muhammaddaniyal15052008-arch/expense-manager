import sys,json,os,mimetypes
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
base=sys.argv[1]
mode=sys.argv[2]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH","/tmp/chromium"),args=["--no-sandbox","--disable-dev-shm-usage"])
    c=b.new_context()
    root=Path(sys.argv[3]).resolve()
    def serve(r):
        if not r.request.url.startswith(base): return r.abort()
        path=root/(urlparse(r.request.url).path.lstrip("/") or "index.html")
        if path.is_file(): return r.fulfill(path=path, content_type=mimetypes.guess_type(path)[0] or "application/octet-stream")
        return r.fulfill(status=404,body="missing")
    c.route("**/*",serve)
    a=c.new_page(); z=c.new_page()
    def open_both():
        for pg in (a,z): pg.goto(base); pg.get_by_role("heading",name="Add expense").wait_for()
    def add(pg,amt,name):
        pg.get_by_label("Expense amount").fill(amt)
        pg.get_by_label("Expense note").fill(name)
        pg.get_by_role("button",name="Add expense",exact=True).click()
        pg.get_by_text("Expense added successfully.").wait_for()
    def budget(pg,value):
        pg.get_by_role("button",name="Set budget",exact=True).click()
        pg.get_by_label("Monthly budget amount").fill(value)
        pg.get_by_role("button",name="Save budget").click()
        pg.get_by_role("button",name="Edit budget").wait_for()
    def category(pg,name):
        pg.get_by_role("button",name="Expense category: Food").click()
        pg.get_by_role("button",name="Create custom category").click()
        pg.get_by_label("New category name").fill(name)
        pg.get_by_role("button",name="Add category",exact=True).click()
        pg.get_by_role("button",name="Expense category: "+name).wait_for()
    def records():
        return a.evaluate("JSON.parse(localStorage.getItem('expenses')||'[]')")
    def settings():
        return a.evaluate("JSON.parse(localStorage.getItem('expenseTracker.settings.v1')||'{}')")
    open_both()
    add(a,"19.75","Fixture A"); add(z,"8.25","Fixture B")
    print("records:",[(r["detail"],r["inputExpense"]) for r in records()])
    assert len(records())==(1 if mode=="baseline" else 2)
    budget(a,"100"); category(z,"Fixture category")
    print("settings:",settings())
    assert bool(settings()["budgets"])==(mode!="baseline")
    if mode!="baseline":
        for pg in (a,z):
            pg.reload()
            pg.get_by_text("Fixture A",exact=True).wait_for()
            pg.get_by_text("Fixture B",exact=True).wait_for()
        print("both records and settings retained after reload")
        for width in (320,390,768,1440):
            a.set_viewport_size({"width":width,"height":800})
            assert a.evaluate("document.documentElement.scrollWidth <= innerWidth")
        a.set_viewport_size({"width":390,"height":800})
        a.goto(base+"/#/history")
        with a.expect_download() as dl:
            a.get_by_role("button",name="Full backup").click()
        backup=json.loads(Path(dl.value.path()).read_text())
        text=json.dumps(backup)
        assert "Fixture A" in text and "Fixture B" in text and "Fixture category" in text
        print("320–1440px widths and full backup verified")
        a.goto(base)
        a.set_viewport_size({"width":1440,"height":900})
        # Hold the real browser lock so both submits queue before either writes.
        a.evaluate("""()=>{navigator.locks.request('expenseTracker.guest-write.v1',()=>new Promise(resolve=>window.releaseFixtureLock=resolve));}""")
        a.wait_for_function("typeof window.releaseFixtureLock === 'function'")
        for pg,amt,name in [(a,"2","Concurrent A"),(z,"3","Concurrent B")]:
            pg.get_by_label("Expense amount").fill(amt)
            pg.get_by_label("Expense note").fill(name)
            pg.get_by_role("button",name="Add expense",exact=True).click()
            assert pg.get_by_role("button",name="Add expense",exact=True).is_disabled()
        a.evaluate("window.releaseFixtureLock()")
        for pg in (a,z): pg.get_by_text("Expense added successfully.").wait_for()
        assert len(records())==4 and sum(r["inputExpense"] for r in records())==33
        print("two queued writes both saved (four records, PKR 33)")
        # Edit form retains a captured snapshot while another tab deletes the row.
        for pg in (a,z):
            pg.goto(base+"/#/history")
            pg.get_by_role("button",name="Edit Fixture A",exact=True).wait_for()
        a.get_by_role("button",name="Edit Fixture A",exact=True).click()
        a.get_by_label("Expense amount").fill("500")
        z.get_by_role("button",name="Delete Fixture A",exact=True).click()
        z.get_by_role("button",name="Delete expense",exact=True).click()
        z.get_by_role("button",name="Edit Fixture A",exact=True).wait_for(state="detached")
        a.get_by_role("button",name="Save changes").click()
        a.get_by_text("This record changed in another tab.",exact=False).wait_for()
        assert a.get_by_label("Expense amount").input_value()=="500"
        assert not any(r["detail"]=="Fixture A" for r in records())
        print("stale editor rejected; deleted row not resurrected; draft preserved")
        a.get_by_role("button",name="Cancel",exact=True).click()
        # A confirmed deletion must not silently delete a row edited elsewhere.
        a.get_by_role("button",name="Delete Fixture B",exact=True).click()
        z.get_by_role("button",name="Edit Fixture B",exact=True).click()
        z.get_by_label("Expense amount").fill("9")
        z.get_by_role("button",name="Save changes").click()
        z.get_by_role("button",name="Save changes").wait_for(state="detached")
        a.get_by_role("button",name="Delete expense",exact=True).click()
        a.get_by_text("This record changed in another tab.",exact=False).wait_for()
        assert any(r["detail"]=="Fixture B" and r["inputExpense"]==9 for r in records())
        print("stale deletion rejected after another tab edits the row")
        for pg in (a,z): pg.goto(base);pg.get_by_role("button",name="Edit budget").click()
        a.get_by_label("Monthly budget amount").fill("120")
        z.get_by_label("Monthly budget amount").fill("130")
        a.get_by_role("button",name="Save budget").click()
        a.get_by_role("button",name="Edit budget").wait_for()
        z.get_by_role("button",name="Save budget").click()
        z.get_by_text("This budget changed in another tab.",exact=False).wait_for()
        assert list(settings()["budgets"].values())==[120]
        assert z.get_by_label("Monthly budget amount").input_value()=="130"
        print("stale budget update rejected; category preserved")
        # Corrupt original storage must remain untouched.
        z.evaluate("localStorage.setItem('expenses','BROKEN-FIXTURE')")
        a.get_by_label("Expense amount").fill("44")
        a.get_by_label("Expense note").fill("Uncommitted fixture")
        a.get_by_role("button",name="Add expense",exact=True).click()
        a.get_by_text("Saved expenses could not be read.",exact=False).first.wait_for()
        assert a.get_by_label("Expense amount").input_value()=="44"
        assert a.evaluate("localStorage.getItem('expenses')")=="BROKEN-FIXTURE"
        print("corrupt storage protected; draft retained")
        a.evaluate("localStorage.removeItem('expenses')")
        a.reload();a.get_by_role("heading",name="Add expense").wait_for()
        a.evaluate("Object.defineProperty(navigator,'locks',{value:undefined,configurable:true})")
        a.get_by_label("Expense amount").fill("51")
        a.get_by_role("button",name="Add expense",exact=True).click()
        a.get_by_text("Safe local saving is not supported here.",exact=False).wait_for()
        assert a.get_by_label("Expense amount").input_value()=="51"
        assert records()==[]
        a.evaluate("delete navigator.locks")
        a.evaluate("()=>{Storage.prototype.setItem=function(){throw new DOMException('fixture full','QuotaExceededError')}}")
        a.get_by_role("button",name="Add expense",exact=True).click()
        a.get_by_text("Could not save. Your saved data is unchanged.",exact=False).wait_for()
        assert a.get_by_label("Expense amount").input_value()=="51"
        assert records()==[]
        print("unsupported locking and storage write failures reject save, retain draft")
    b.close()
