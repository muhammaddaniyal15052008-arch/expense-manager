"""Browser QA only: Supabase Auth and REST are mocked locally; no hosted sign-in claimed."""
from playwright.sync_api import sync_playwright
import base64,json,time,uuid,os
from urllib.parse import urlparse,parse_qs
from datetime import date
A='11111111-aaaa-4111-8111-111111111111'
B='22222222-bbbb-4222-8222-222222222222'
def b64(value):
    return base64.urlsafe_b64encode(json.dumps(value,separators=(',',':')).encode()).decode().strip('=')
def profile(uid):
    return {'id':uid,'email':'a@example.invalid' if uid==A else 'b@example.invalid','aud':'authenticated','role':'authenticated','email_confirmed_at':'2026-12-25T00:00:00Z','created_at':'2026-12-25T00:00:00Z','app_metadata':{'provider':'email','providers':['email']},'user_metadata':{}}
def jwt(uid):
    return b64({'alg':'HS256','typ':'JWT'})+'.'+b64({'sub':uid,'aud':'authenticated','role':'authenticated','iat':int(time.time()),'exp':int(time.time())+3600})+'.'+b64('fake')
def session(uid):
    return {'access_token':jwt(uid),'refresh_token':'mock-refresh-'+uid,'expires_in':3600,'token_type':'bearer','user':profile(uid)}
def token_user(headers):
    try:
        tok=headers.get('authorization','').split()[-1].split('.')[1]
        return json.loads(base64.urlsafe_b64decode(tok+'='*(-len(tok)%4)))['sub']
    except: return None
db={u:{'expense_records':[], 'expense_categories':[], 'expense_budgets':[], 'expense_import_receipts':[]} for u in [A,B]}
calls=[]
def setup(ctx, failure=None):
    def route(r):
        req=r.request
        url=urlparse(req.url); path=url.path; method=req.method
        headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Expose-Headers':'Content-Range','Access-Control-Allow-Methods':'GET,POST,PATCH,DELETE,OPTIONS','Content-Type':'application/json'}
        def out(body,status=200): r.fulfill(status=status,headers=headers,body=json.dumps(body))
        if method=='OPTIONS': return out({},200)
        payload=req.post_data_json if req.post_data else {}
        calls.append((method,path))
        if path=='/auth/v1/token':
            email=payload.get('email','')
            if payload.get('refresh_token'): uid=payload['refresh_token'].replace('mock-refresh-','')
            else: uid=A if email=='a@example.invalid' else B
            return out(session(uid))
        if path=='/auth/v1/signup': return out(profile(A))
        if path=='/auth/v1/recover' or path=='/auth/v1/resend': return out({})
        if path=='/auth/v1/logout': return out({},200)
        uid=token_user(req.headers)
        if path=='/auth/v1/user':
            return out(profile(uid)) if uid in db else out({'message':'unauthorized'},401)
        if not uid or uid not in db:return out({'message':'unauthorized'},401)
        if path=='/rest/v1/rpc/import_expense_guest_batch':
            if failure and failure('before',req):return out({'message':'synthetic batch failure'},503)
            counts={'expenses':0,'categories':0,'budgets':0,'skipped':0}
            for e in payload['p_entries']:
                if any(k['kind']==e['kind'] and k['source_key']==e['source_key'] for k in db[uid]['expense_import_receipts']):
                    counts['skipped']+=1;continue
                db[uid]['expense_import_receipts'].append({'kind':e['kind'],'source_key':e['source_key'],'user_id':uid})
                if e['kind']=='expense':
                    db[uid]['expense_records'].append({k:e[k] for k in ['amount_cents','category','note','spent_on']}|{'id':str(uuid.uuid4()),'version':1,'user_id':uid})
                    counts['expenses']+=1
                elif e['kind']=='category':
                    db[uid]['expense_categories'].append({'name':e['name'],'name_key':e['name'].lower(),'user_id':uid})
                    counts['categories']+=1
                else:
                    db[uid]['expense_budgets'].append({'month':e['month'],'amount_cents':e['amount_cents'],'version':1,'user_id':uid})
                    counts['budgets']+=1
            if failure and failure('after',req):return r.abort('connectionreset')
            return out(counts)
        table=path.rsplit('/',1)[-1]
        if table not in db[uid]:return out({'message':'not found'},404)
        q=parse_qs(url.query)
        assert 'user_id' not in q or q['user_id']==['eq.'+uid],(uid,q)
        rows=db[uid][table]
        def matches(row):
            for key in ['id','version','month','name_key','user_id']:
                if key in q and q[key][0].startswith('eq.') and str(row.get(key))!=q[key][0][3:]:return False
            return True
        found=[x for x in rows if matches(x)]
        single='application/vnd.pgrst.object' in req.headers.get('accept','')
        if method=='GET':
            if failure and failure('refresh',req):return out({'message':'synthetic refresh failure'},503)
            return out((found[0] if found else None) if single else found)
        if method=='POST':
            if isinstance(payload,list): incoming=payload
            else: incoming=[payload]
            for item in incoming:
                assert item.get('user_id')==uid,(uid,item)
                row=dict(item)
                if table=='expense_records':row|={'version':1}
                elif table=='expense_budgets':row|={'version':1}
                elif table=='expense_categories':row|={'name_key':item['name'].lower()}
                rows.append(row)
            return out(row if single else [row],201)
        if method=='PATCH':
            for row in found:row.update(payload);row['version']+=1
            return out((found[0] if found else None) if single else found)
        if method=='DELETE':
            for row in found:rows.remove(row)
            return out((found[0] if found else None) if single else found)
        return out({'message':'not supported'},405)
    ctx.route('https://expense-dev.example.test/**',route)
    ctx.route('https://api.exchangerate-api.com/**',lambda r:r.fulfill(status=200,content_type='application/json',body=json.dumps({'result':'success','rates':{'PKR':1,'USD':0.0036}})))
if __name__=='__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--single-process','--disable-dev-shm-usage'])
        ctx=browser.new_context(viewport={'width':390,'height':840});setup(ctx);page=ctx.new_page();errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(os.environ.get('QA_URL','http://127.0.0.1:4181'))
        page.get_by_role('heading',name='Welcome back').wait_for()
        for w in [320,360,390,768,1024,1440]:
            page.set_viewport_size({'width':w,'height':840});page.wait_for_timeout(100)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),('auth',w)
        page.set_viewport_size({'width':390,'height':840})
        page.get_by_role('button',name='Create an account').click()
        page.get_by_label('Email address').fill('a@example.invalid')
        page.get_by_label('Password',exact=True).fill('fake-strong-password')
        page.get_by_label('Confirm password').fill('fake-strong-password')
        page.get_by_role('button',name='Create account',exact=True).click()
        page.get_by_text('Check your inbox for a confirmation link.',exact=False).wait_for()
        page.get_by_role('button',name='Back to sign in').click()
        page.get_by_role('button',name='Forgot password?').click()
        page.get_by_label('Email address').fill('a@example.invalid')
        page.get_by_role('button',name='Send reset link').click()
        page.get_by_text('If that email has an account',exact=False).wait_for()
        page.get_by_role('button',name='Back to sign in').click()
        page.get_by_role('button',name='Continue as guest').click()
        page.get_by_text('Guest workspace',exact=True).wait_for()
        page.get_by_label('Expense amount').fill('37.50')
        page.get_by_label('Expense note').fill('Guest private fixture')
        page.get_by_role('button',name='Add expense',exact=True).click()
        page.get_by_text('Expense added successfully.').wait_for()
        saved=page.evaluate("localStorage.getItem('expenses')")
        assert 'Guest private fixture' in saved
        page.get_by_role('button',name='Sign in or create account').click()
        def login(address):
            page.get_by_label('Email address').fill(address)
            page.get_by_label('Password').fill('mock-password')
            page.get_by_role('button',name='Sign in',exact=True).click()
            page.get_by_text('Cloud workspace loaded',exact=True).wait_for(timeout=15000)
        login('a@example.invalid')
        assert 'Guest private fixture' not in page.locator('body').inner_text()
        assert len(db[A]['expense_records'])==0
        page.get_by_label('Expense amount').fill('125.55')
        page.get_by_label('Expense note').fill('A-only cloud expense')
        page.get_by_role('button',name='Add expense',exact=True).click()
        page.get_by_text('Expense added successfully.').wait_for()
        assert len(db[A]['expense_records'])==1
        page.get_by_role('button',name='Set budget').click()
        page.get_by_label('Monthly budget amount').fill('15000')
        page.get_by_role('button',name='Save budget').click()
        page.get_by_text('left to spend',exact=False).wait_for()
        assert db[A]['expense_budgets'][0]['amount_cents']==1500000
        page.get_by_role('button',name='Expense category:',exact=False).click()
        page.get_by_role('button',name='Create custom category').click()
        page.get_by_label('New category name').fill('Mock freelance')
        page.get_by_role('button',name='Add category').click()
        page.get_by_role('button',name='Expense category: Mock freelance').wait_for()
        assert db[A]['expense_categories'][0]['name']=='Mock freelance'
        page.get_by_role('link',name='Transactions').click()
        page.get_by_role('button',name='Edit A-only cloud expense').click()
        page.get_by_label('Expense amount').fill('129.25')
        page.get_by_role('button',name='Save changes').click()
        page.get_by_role('heading',name='Update expense').wait_for(state='hidden')
        assert db[A]['expense_records'][0]['amount_cents']==12925 and db[A]['expense_records'][0]['version']==2
        page.get_by_role('link',name='Overview').click()
        page.get_by_role('button',name='Review guest data').click()
        page.get_by_role('button',name='Review this browser’s data').click()
        page.get_by_text('New expenses',exact=True).wait_for()
        assert len(db[A]['expense_records'])==1
        page.get_by_role('button',name='Confirm and import').click()
        page.get_by_text('Imported 1 expenses',exact=False).wait_for()
        assert len(db[A]['expense_records'])==2
        assert page.evaluate("localStorage.getItem('expenses')")==saved
        page.get_by_role('button',name='Review again').click()
        page.get_by_text('No new supported guest data',exact=False).wait_for()
        assert page.get_by_role('button',name='Confirm and import').is_disabled()
        page.get_by_role('button',name='Close import review').click()
        page.get_by_role('link',name='Transactions').click()
        page.get_by_role('button',name='Delete Guest private fixture').click()
        page.get_by_role('button',name='Delete expense',exact=True).click()
        page.get_by_text('Guest private fixture',exact=True).wait_for(state='hidden')
        assert len(db[A]['expense_records'])==1
        page.get_by_role('link',name='Overview').click()
        page.get_by_role('button',name='Review guest data').click()
        page.get_by_role('button',name='Review this browser’s data').click()
        page.get_by_text('No new supported guest data',exact=False).wait_for()
        assert page.get_by_role('button',name='Confirm and import').is_disabled()
        page.get_by_role('button',name='Close import review').click()
        for w in [320,360,390,768,1024,1440]:
            page.set_viewport_size({'width':w,'height':840})
            page.wait_for_timeout(100)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),('cloud',w,page.evaluate('document.documentElement.scrollWidth'))
        page.screenshot(path='qa/cloud-desktop.png',full_page=True)
        page.reload()
        page.get_by_text('Cloud workspace loaded',exact=True).wait_for(timeout=15000)
        assert page.get_by_text('A-only cloud expense',exact=True).count()>0
        page.get_by_role('button',name='Sign out',exact=True).click()
        page.get_by_role('heading',name='Welcome back').wait_for()
        login('b@example.invalid')
        assert 'A-only cloud expense' not in page.locator('body').inner_text()
        assert 'Guest private fixture' not in page.locator('body').inner_text()
        assert len(db[B]['expense_records'])==0
        page.get_by_role('button',name='Sign out',exact=True).click()
        page.get_by_role('heading',name='Welcome back').wait_for()
        page.get_by_role('button',name='Continue as guest').click()
        page.get_by_text('Guest private fixture',exact=True).wait_for()
        assert 'A-only cloud expense' not in page.locator('body').inner_text()
        assert page.evaluate("localStorage.getItem('expenses')")==saved
        assert not errors,errors
        print('PASS actual compiled UI: auth forms(mock), guest retention, cloud CRUD create, import preview & idempotency, reload, two account separation, logout, 320–1440px')
        print('Mock intercepted requests:',len(calls))
        browser.close()
