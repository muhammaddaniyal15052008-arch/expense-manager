import {useContext,useState} from 'react'
import {useAccount} from '../context/accountData'
import {ExpenseData} from '../context/expenseData'
import {previewGuestImport} from '../lib/guestImport'
import {parseWorkspaceBackup,backupAsStorage,MAX_BACKUP_BYTES} from '../utils/workspaceBackup'
import {useMoney} from '../context/useMoney'
import Icon from './Icon'

function GuestImportReview({onClose}){
  const {workspace,importEntries,syncing,refresh}=useContext(ExpenseData)
  const {pkr}=useMoney()
  const [plan,setPlan]=useState(null),[reviewing,setReviewing]=useState(false),[working,setWorking]=useState(false),[progress,setProgress]=useState(''),[error,setError]=useState(''),[result,setResult]=useState(null),[backup,setBackup]=useState(null),[interrupted,setInterrupted]=useState(false)
  const review=async(selected=null,requireFresh=interrupted)=>{
    setReviewing(true);setError('');setPlan(null);setResult(null);setBackup(selected)
    try{
      const current=requireFresh?await refresh():workspace
      if(!current)throw new Error('Cloud refresh could not be confirmed. Reconnect and review again before retrying; nothing has been re-imported.')
      setPlan(await previewGuestImport(selected?backupAsStorage(selected):window.localStorage,current))
      setInterrupted(false);setProgress('')
    }
    catch(err){if(requireFresh)setInterrupted(true);setError(err.message||'Guest data could not be reviewed.')}
    finally{setReviewing(false)}
  }
  const selectFile=async(e)=>{
    const file=e.target.files?.[0]
    e.target.value=''
    if(!file||reviewing||working||syncing)return
    setReviewing(true);setPlan(null);setResult(null);setError('');if(!interrupted)setBackup(null)
    try{
      if(file.size>MAX_BACKUP_BYTES)throw new Error('Backup file is too large.')
      const selected=parseWorkspaceBackup(await file.text())
      await review(selected)
    }catch(err){setError(err?.message||'Backup file could not be reviewed.');setReviewing(false)}
  }
  const confirm=async()=>{
    if(!plan?.entries.length||working||syncing)return
    setWorking(true);setError('');setProgress('')
    try{
      const summary=await importEntries(plan.entries,(done,total)=>setProgress('Processed '+done+' of '+total+' items…'))
      setResult(summary);setPlan(null)
    }catch{setError('The import may be partially complete. Refresh and review the same source before retrying. Existing cloud records and original guest data are retained.');setPlan(null);setInterrupted(true)}
    finally{setWorking(false)}
  }
  return <section className="panel import-review" aria-label="Review guest import">
    <div className="panel-heading"><div><p className="eyebrow">OPTIONAL MIGRATION</p><h2>Import local guest data</h2></div><button className="icon-button" type="button" aria-label="Close import review" onClick={onClose} disabled={working}><Icon name="close" size={18}/></button></div>
    <p className="subtitle">Review this browser’s local data or choose a full backup file from another browser or the old site. Nothing is uploaded until you confirm. Large backups are copied in batches. Existing cloud records will not be overwritten; originals and the backup file remain unchanged.</p>
    {interrupted&&!working&&<div className="notice warning">
      <p>{progress?progress.replace('Processed ','Last acknowledged: ').replace(' items…',' items.'): 'No batch completion was confirmed yet.'} A later batch may also have completed.</p>
      <button className="secondary-button" type="button" disabled={reviewing||syncing} onClick={()=>review(backup,true)}>{reviewing?'Refreshing…':backup?'Refresh and review this backup':'Refresh and review this browser’s data'}</button>
    </div>}
    {!plan&&!result&&<div className="backup-import-actions">{(!interrupted||backup)&&<button className="secondary-button" type="button" disabled={reviewing||working||syncing} onClick={()=>review(null)}>{reviewing?'Reviewing…':interrupted?'Review this browser instead':'Review this browser’s data'}</button>}<label className="backup-file-label">Choose backup file<input type="file" aria-label="Choose backup file" accept=".json,application/json" disabled={reviewing||working||syncing} onChange={selectFile}/></label></div>}
    {backup&&<p className="small muted">Backup: {backup.expenses.length} expense records · {pkr(backup.totalCents/100)} total · Source: {backup.sourceOrigin}</p>}
    {error&&<p className="error-text" role="alert">{error}</p>}
    {plan&&<>
      <div className="import-counts"><div><strong>{plan.counts.expenses}</strong><span>New expenses</span></div><div><strong>{plan.counts.categories}</strong><span>Custom categories</span></div><div><strong>{plan.counts.budgets}</strong><span>New budgets</span></div></div>
      <p className="small muted">Expense total to copy: <strong>{pkr(plan.total)}</strong></p>
      {plan.detail.categories.length>0&&<p className="small">Categories: {plan.detail.categories.join(', ')}</p>}
      {plan.detail.months.length>0&&<p className="small">Budget months: {plan.detail.months.join(', ')}</p>}
      {plan.counts.previouslyImported>0&&<p className="small">Already processed: {plan.counts.previouslyImported} (will not be copied again).</p>}
      {plan.counts.conflicts>0&&<p className="small">Existing cloud categories/budgets: {plan.counts.conflicts} (will not be overwritten).</p>}
      {plan.counts.invalid>0&&<p className="small">Unsupported local entries: {plan.counts.invalid} (not imported; local originals remain).</p>}
      <div className="form-actions"><button className="primary-button" type="button" disabled={!plan.entries.length||working||syncing} onClick={confirm}>{working?'Importing…':'Confirm and import'}</button><button className="secondary-button" type="button" onClick={()=>{setPlan(null);setBackup(null)}} disabled={working}>Cancel</button></div>
      {!plan.entries.length&&<p className="muted small">No new supported guest data is available to import.</p>}
    </>}
    {working&&<p role="status" className="muted small">{progress||'Importing a batch…'}</p>}
    {result&&<div className="notice" role="status">Imported {result.expenses} expenses, {result.categories} categories and {result.budgets} budgets. Skipped {result.skipped} previous or conflicting entries. Your original guest data and selected backup are unchanged.</div>}
    {result&&<button className="text-button" type="button" onClick={()=>review(backup,true)} disabled={syncing}>Review again</button>}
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
