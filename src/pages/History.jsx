import {useContext,useState} from 'react'
import {Link} from 'react-router-dom'
import {ExpenseData} from '../context/expenseData'
import {sumExpenses} from '../utils/expenses'
import {filterRecords,expensesCsv,localDate,monthKey} from '../utils/finance'
import {PageHeader,TransactionList,ExpenseForm} from '../components/ExpenseUI'
import {useMoney} from '../context/useMoney'
import CategoryPicker from '../components/CategoryPicker'
import Icon from '../components/Icon'
import BackupExport from '../components/BackupExport'
export default function History(){
  const {addedExpense,categories,deleteExpense,cloud}=useContext(ExpenseData), {money}=useMoney()
  const [search,setSearch]=useState(''),[category,setCategory]=useState(''),[from,setFrom]=useState(''),[to,setTo]=useState(''),[editing,setEditing]=useState(null),[remove,setRemove]=useState(null),[exportError,setExportError]=useState(''),[deleteError,setDeleteError]=useState(''),[deleting,setDeleting]=useState(false)
  const confirmDelete=async()=>{if(!remove||deleting)return;setDeleting(true);setDeleteError('');try{await deleteExpense(remove.id,remove.version);if(editing?.id===remove.id)setEditing(null);setRemove(null)}catch(err){setDeleteError(err?.message||'Expense could not be deleted.')}finally{setDeleting(false)}}
  const invalidRange=from&&to&&from>to
  const records=invalidRange?[]:filterRecords(addedExpense,{category,search,from,to})
  const reset=()=>{setSearch('');setCategory('');setFrom('');setTo('')}
  const exportCsv=()=>{
    if(!records.length)return
    try {
      const blob=new Blob([expensesCsv(records)],{type:'text/csv;charset=utf-8;'})
      const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='expenses-'+localDate()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setExportError('')
    }catch{setExportError('Could not export the file. Try again.')}
  }
  return <>
    <PageHeader eyebrow="YOUR RECORDS" title="Transactions" subtitle="Search, filter, edit and export your spending."><Link to="/" className="primary-button"><Icon name="plus" size={18}/> New expense</Link></PageHeader>
    {editing&&<section className="panel edit-panel"><div className="panel-heading"><div><p className="eyebrow">EDIT TRANSACTION</p><h2>Update expense</h2></div><button className="icon-button" aria-label="Close editor" type="button" onClick={()=>setEditing(null)}><Icon name="close"/></button></div><ExpenseForm key={editing.id} expense={editing} onDone={()=>setEditing(null)}/></section>}
    {remove&&<div className="notice warning confirm-notice" role="alert"><span>Delete “{remove.detail||remove.category}” ({money(remove.inputExpense)})? This cannot be undone.</span><button type="button" className="danger-button" disabled={deleting} onClick={confirmDelete}>{deleting?'Deleting…':'Delete expense'}</button><button type="button" className="text-button" disabled={deleting} onClick={()=>{setRemove(null);setDeleteError('')}}>Cancel</button></div>}
    {deleteError&&<p className="notice warning" role="alert">{deleteError}</p>}
    <section className="panel history-panel">
      <div className="panel-heading"><div><p className="eyebrow">FILTERED OVERVIEW</p><h2>{records.length} transaction{records.length===1?'':'s'}</h2><p className="muted small">Total: <strong className="dark-text">{money(sumExpenses(records))}</strong></p></div><div className="backup-actions"><button className="secondary-button" type="button" disabled={!records.length} onClick={exportCsv}><Icon name="download" size={17}/> Export CSV</button>{!cloud&&<BackupExport/>}</div></div>
      <div className="filters">
        <label className="search-field filter-search"><Icon name="search" size={18}/><input type="search" aria-label="Search transactions" placeholder="Search notes or categories" value={search} onChange={e=>setSearch(e.target.value)}/></label>
        <CategoryPicker label="Filter category" categories={categories} value={category} onChange={setCategory} allowAll/>
        <label className="date-filter">From<input className="input" type="date" aria-label="From date" value={from} onChange={e=>setFrom(e.target.value)}/></label>
        <label className="date-filter">To<input className="input" type="date" aria-label="To date" value={to} onChange={e=>setTo(e.target.value)}/></label>
      </div>
      <div className="filter-quick"><button type="button" className="chip" onClick={()=>{setFrom(monthKey()+'-01');setTo(localDate())}}>This month</button><button type="button" className="chip" onClick={()=>{setFrom(localDate());setTo(localDate())}}>Today</button><button type="button" className="text-button" onClick={reset}>Clear filters</button></div>
      {invalidRange&&<p className="error-text" role="alert">The start date must be before or equal to the end date.</p>}
      {exportError&&<p className="error-text" role="alert">{exportError}</p>}
      <div className="table-header"><span>Expense</span><span>Amount</span><span>Actions</span></div>
      <TransactionList records={records} onEdit={setEditing} onDelete={record=>{setDeleteError('');setRemove(record)}} empty={addedExpense.length?'No transactions match the current filters.':'Add your first expense from Overview.'}/>
    </section>
  </>
}
