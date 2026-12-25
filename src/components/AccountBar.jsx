import {useContext,useState} from 'react'
import {useAccount} from '../context/accountData'
import {ExpenseData} from '../context/expenseData'
import {previewGuestImport} from '../lib/guestImport'
import {useMoney} from '../context/useMoney'
import Icon from './Icon'

function GuestImportReview({onClose}){
  const {workspace,importEntries,syncing}=useContext(ExpenseData)
  const {pkr}=useMoney()
  const [plan,setPlan]=useState(null),[reviewing,setReviewing]=useState(false),[working,setWorking]=useState(false),[progress,setProgress]=useState(''),[error,setError]=useState(''),[result,setResult]=useState(null)
  const review=async()=>{
    setReviewing(true);setError('');setPlan(null);setResult(null)
    try{setPlan(await previewGuestImport(window.localStorage,workspace))}
    catch(err){setError(err.message||'Local guest data could not be reviewed.')}
    finally{setReviewing(false)}
  }
  const confirm=async()=>{
    if(!plan?.entries.length||working||syncing)return
    setWorking(true);setError('');setProgress('')
    try{
      const summary=await importEntries(plan.entries,(done,total)=>setProgress('Processed '+done+' of '+total+' items…'))
      setResult(summary);setPlan(null)
    }catch{setError('The import may be partially complete. Refresh and review again before retrying. Existing cloud records and original guest data are retained.');setPlan(null)}
    finally{setWorking(false)}
  }
  return <section className="panel import-review" aria-label="Review guest import">
    <div className="panel-heading"><div><p className="eyebrow">OPTIONAL MIGRATION</p><h2>Import local guest data</h2></div><button className="icon-button" type="button" aria-label="Close import review" onClick={onClose} disabled={working}><Icon name="close" size={18}/></button></div>
    <p className="subtitle">Review what is stored on this browser before uploading it to your signed-in account. Your existing cloud data will not be overwritten and original guest data stays here.</p>
    {!plan&&!result&&<button className="secondary-button" type="button" disabled={reviewing||working||syncing} onClick={review}>{reviewing?'Reviewing…':'Review this browser’s data'}</button>}
    {error&&<p className="error-text" role="alert">{error}</p>}
    {plan&&<>
      <div className="import-counts"><div><strong>{plan.counts.expenses}</strong><span>New expenses</span></div><div><strong>{plan.counts.categories}</strong><span>Custom categories</span></div><div><strong>{plan.counts.budgets}</strong><span>New budgets</span></div></div>
      <p className="small muted">Expense total to copy: <strong>{pkr(plan.total)}</strong></p>
      {plan.detail.categories.length>0&&<p className="small">Categories: {plan.detail.categories.join(', ')}</p>}
      {plan.detail.months.length>0&&<p className="small">Budget months: {plan.detail.months.join(', ')}</p>}
      {plan.counts.previouslyImported>0&&<p className="small">Already processed: {plan.counts.previouslyImported} (will not be copied again).</p>}
      {plan.counts.conflicts>0&&<p className="small">Existing cloud categories/budgets: {plan.counts.conflicts} (will not be overwritten).</p>}
      {plan.counts.invalid>0&&<p className="small">Unsupported local entries: {plan.counts.invalid} (not imported; local originals remain).</p>}
      <div className="form-actions"><button className="primary-button" type="button" disabled={!plan.entries.length||working||syncing} onClick={confirm}>{working?'Importing…':'Confirm and import'}</button><button className="secondary-button" type="button" onClick={()=>setPlan(null)} disabled={working}>Cancel</button></div>
      {!plan.entries.length&&<p className="muted small">No new supported guest data is available to import.</p>}
    </>}
    {working&&<p role="status" className="muted small">{progress||'Importing a batch…'}</p>}
    {result&&<div className="notice" role="status">Imported {result.expenses} expenses, {result.categories} categories and {result.budgets} budgets. Skipped {result.skipped} previous or conflicting entries. Your original guest data is unchanged.</div>}
    {result&&<button className="text-button" type="button" onClick={review} disabled={syncing}>Review again</button>}
  </section>
}
export default function AccountBar(){
  const account=useAccount(),{cloud,ready,syncing,syncError,refresh}=useContext(ExpenseData)
  const [showImport,setShowImport]=useState(false)
  if(account?.mode==='guest')return <section className="account-bar guest-bar"><div><p className="account-label"><Icon name="lock" size={17}/> Guest workspace</p><p className="muted small">Saved on this browser only. Sign in to create a separate cloud workspace.</p></div><button className="secondary-button" type="button" onClick={account.openAuth}>Sign in or create account</button></section>
  if(!cloud||!account)return null
  return <>
    <section className="account-bar"><div><p className="account-label"><Icon name="lock" size={17}/> Cloud workspace</p><p className="account-email">{account.user?.email||'Signed-in account'}</p><p className="muted small" role="status">{syncing?'Syncing with your private account…':ready?'Cloud workspace loaded':'Waiting to load your cloud workspace'}</p></div>
      <div className="account-actions"><button className="secondary-button" type="button" disabled={syncing||account.signingOut} onClick={()=>void refresh()}>Refresh</button><button className="secondary-button" type="button" disabled={!ready||syncing||account.signingOut} aria-expanded={showImport} onClick={()=>setShowImport(v=>!v)}>{showImport?'Close import':'Review guest data'}</button><button className="text-button danger" type="button" disabled={account.signingOut} onClick={()=>void account.signOut()}>{account.signingOut?'Signing out…':'Sign out'}</button></div>
    </section>
    {account.authError&&<p className="notice warning" role="alert">{account.authError}</p>}
    {syncError&&<p className="notice warning" role="alert">{syncError}</p>}
    {showImport&&ready&&<GuestImportReview onClose={()=>setShowImport(false)}/>}
  </>
}
