import {useContext,useRef,useState} from 'react'
import {useMoney} from '../context/useMoney'
import {ExpenseData} from '../context/expenseData'
import {parseExpenseAmount,sumExpenses} from '../utils/expenses'
import {localDate,dateFromInput,dateKey,dateLabel,categoryTotals,dailyTotals} from '../utils/finance'
import CategoryPicker from './CategoryPicker'
import CurrencyPicker from './CurrencyPicker'
import Icon from './Icon'

export function PageHeader({eyebrow,title,subtitle,children}){
  return <header className="page-header"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="subtitle">{subtitle}</p></div><div className={'header-actions '+(children?'has-page-action':'currency-only')}>{children}<CurrencyPicker className="page-currency"/></div></header>
}
export function StatCard({label,value,note,icon,featured=false}){
  return <article className={'stat-card '+(featured?'featured':'')}><div className="stat-label"><span>{label}</span><span className="stat-icon"><Icon name={icon} size={20}/></span></div><div className={'stat-value '+(String(value).length>15?'stat-value-long':'')}>{value}</div><p>{note}</p></article>
}
export function ExpenseForm({expense=null,onDone}){
  const {categories,addCategory,addExpense,editExpense}=useContext(ExpenseData)
  const [amount,setAmount]=useState(expense?String(expense.inputExpense):''),[category,setCategory]=useState(expense?.category||categories[0]),[detail,setDetail]=useState(expense?.detail||''),[date,setDate]=useState(expense?dateKey(expense)||localDate():localDate()),[error,setError]=useState(''),[success,setSuccess]=useState(''),[pending,setPending]=useState(false)
  const pendingEntry=useRef(null)
  const submit=async e=>{
    e.preventDefault()
    if(pending)return
    const value=parseExpenseAmount(amount), parsed=dateFromInput(date)
    if(value===null){setError('Enter a positive amount with up to two decimal places.');return}
    if(!parsed||date>localDate()){setError('Choose a valid expense date up to today.');return}
    if(!category){setError('Choose a category.');return}
    const dateValue=expense&&date===dateKey(expense)
      ?{createdAt:expense.createdAt,date:expense.date,...(Object.hasOwn(expense,'spent_on')?{spent_on:expense.spent_on}:{})}
      :{createdAt:parsed.toISOString(),date:parsed.toLocaleDateString(),spent_on:date}
    const item={inputExpense:value,category,detail:detail.trim(),...dateValue}
    setPending(true);setError('');setSuccess('')
    try{
      if(expense){await editExpense(expense.id,item,expense.version);onDone?.();return}
      const signature=JSON.stringify(item)
      if(pendingEntry.current?.signature!==signature)pendingEntry.current={signature,id:globalThis.crypto?.randomUUID?.()??Date.now()+'-'+Math.random()}
      await addExpense({...item,id:pendingEntry.current.id})
      pendingEntry.current=null
      setAmount('');setDetail('');setDate(localDate());setSuccess('Expense added successfully.')
    }catch(err){setError(err?.message||'Expense could not be saved.')}
    finally{setPending(false)}
  }
  return <form className="expense-form" onSubmit={submit}>
    <label>Amount <span className="muted small">(PKR)</span><span className="amount-input"><span>PKR</span><input name="amount" aria-label="Expense amount" inputMode="decimal" autoComplete="off" placeholder="0.00" disabled={pending} value={amount} onChange={e=>{setAmount(e.target.value);setError('');setSuccess('')}} required/></span></label>
    <div className="form-grid"><div><label className="field-label">Category</label><CategoryPicker label="Expense category" categories={categories} value={category} onChange={setCategory} addCategory={addCategory} disabled={pending}/></div><label>Date<input aria-label="Expense date" type="date" className="input" max={localDate()} disabled={pending} value={date} onChange={e=>setDate(e.target.value)} required/></label></div>
    <label>Note <span className="muted small">(optional)</span><textarea aria-label="Expense note" placeholder="What did you spend on?" className="input note-input" disabled={pending} value={detail} onChange={e=>setDetail(e.target.value)} maxLength={300}/></label>
    {error&&<p role="alert" className="error-text">{error}</p>}{success&&<p role="status" className="success-text">{success}</p>}
    <div className="form-actions"><button type="submit" className="primary-button" disabled={pending}><Icon name={expense?'check':'plus'} size={18}/>{pending?'Saving…':expense?'Save changes':'Add expense'}</button>{expense&&<button type="button" className="secondary-button" onClick={onDone} disabled={pending}>Cancel</button>}</div>
  </form>
}
const categoryIcon={'food':'food','transport':'transport','shopping':'shopping','bills':'bills','education':'education','health':'health','savings':'wallet','entertainment':'chart'}
export function TransactionList({records,onEdit,onDelete,empty='No expenses yet. Add your first expense to get started.'}){
  const {money,pkr,currency}=useMoney()
  if(!records.length)return <div className="empty-state"><span className="empty-icon"><Icon name="wallet" size={28}/></span><strong>No transactions to show</strong><p>{empty}</p></div>
  return <div className="transactions">{records.map(e=><article className="transaction" key={e.id}>
    <span className={'category-icon color-'+(Math.abs([...e.category].reduce((n,c)=>n+c.charCodeAt(0),0))%5)}><Icon name={categoryIcon[e.category.toLowerCase()]||'other'} size={19}/></span>
    <div className="transaction-info"><strong>{e.detail||e.category}</strong><span>{e.category} <i/> {dateLabel(e)}</span></div>
    <div className="transaction-amount"><strong>{money(e.inputExpense)}</strong>{currency!=='PKR'&&<small>{pkr(e.inputExpense)}</small>}</div>
    {(onEdit||onDelete)&&<div className="transaction-actions">{onEdit&&<button type="button" className="icon-button" aria-label={'Edit '+(e.detail||e.category)} onClick={()=>onEdit(e)}><Icon name="edit" size={17}/></button>}{onDelete&&<button type="button" className="icon-button danger" aria-label={'Delete '+(e.detail||e.category)} onClick={()=>onDelete(e)}><Icon name="trash" size={17}/></button>}</div>}
  </article>)}</div>
}
export function SpendingBreakdown({records,limit=8}){
  const {money}=useMoney();const total=sumExpenses(records), groups=categoryTotals(records)
  if(!groups.length)return <div className="empty-state mini"><Icon name="chart" size={25}/><p>Add expenses to see where your money goes.</p></div>
  return <div className="breakdown">{groups.slice(0,limit).map((g,i)=>{
    const pct=total>0?Math.max(0,g.amount/total*100):0
    return <div key={g.category}><div className="breakdown-label"><span><b className={'legend color-'+i%5}/>{g.category}</span><span>{money(g.amount)} <small>{pct.toFixed(0)}%</small></span></div><div className="progress-track"><div className={'progress-fill fill-'+i%5} style={{width:Math.min(100,pct)+'%'}}/></div></div>
  })}</div>
}
export function WeekChart({records}){
  const {money,compactMoney,currency}=useMoney();const days=dailyTotals(records),max=Math.max(1,...days.map(d=>d.amount))
  return <><p className="chart-currency muted small">Amounts in {currency} · rounded chart labels</p><div className="week-chart" aria-label="Daily spending over the last seven days">{days.map(d=><div key={d.key} className="chart-column" aria-label={d.label+': '+money(d.amount)}><span title={money(d.amount)} className="chart-amount">{d.amount?compactMoney(d.amount):'–'}</span><div className="bar-track"><div className="chart-bar" style={{height:(d.amount?Math.max(4,d.amount/max*100):2)+'%'}}/></div><span>{d.label}</span></div>)}</div></>
}
