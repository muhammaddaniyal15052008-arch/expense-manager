import {useContext,useState} from 'react'
import {Link} from 'react-router-dom'
import {ExpenseData} from '../context/expenseData'
import {sumExpenses} from '../utils/expenses'
import {monthKey,recordsInMonth,dateKey,localDate,newestFirst} from '../utils/finance'
import {PageHeader,StatCard,ExpenseForm,TransactionList,WeekChart,SpendingBreakdown} from '../components/ExpenseUI'
import {useMoney} from '../context/useMoney'
import Icon from '../components/Icon'

function BudgetCard({month,spent}){
  const {budgets,budgetVersions,setBudget,removeBudget}=useContext(ExpenseData), {pkr}=useMoney()
  const budget=budgets[month], remaining=budget-spent
  const [editing,setEditing]=useState(false),[value,setValue]=useState(''),[error,setError]=useState(''),[pending,setPending]=useState(false),[editVersion,setEditVersion]=useState(null)
  const save=async e=>{e.preventDefault();if(pending)return;setPending(true);setError('');try{if(!await setBudget(month,value,editVersion)){setError('Enter a valid positive PKR budget.');return}setEditing(false)}catch(err){setError(err?.message||'Budget could not be saved.')}finally{setPending(false)}}
  const remove=async()=>{if(pending||!window.confirm('Remove this month’s budget? Your expenses will not be affected.'))return;setPending(true);setError('');try{await removeBudget(month,budgetVersions?.[month])}catch(err){setError(err?.message||'Budget could not be removed.')}finally{setPending(false)}}
  return <section className="panel budget-panel">
    <div className="panel-heading"><div><p className="eyebrow">SPENDING LIMIT</p><h2>Monthly budget</h2></div><span className="soft-icon"><Icon name="target"/></span></div>
    {budget?<><div className="budget-head"><div><span className="muted small">Spent</span><strong>{pkr(spent)}</strong></div><div className="right"><span className="muted small">Budget</span><strong>{pkr(budget)}</strong></div></div><div className="progress-track budget-progress"><div className={'progress-fill '+(remaining<0?'over-budget':'fill-0')} style={{width:Math.min(100,Math.max(0,spent/budget*100))+'%'}}/></div><p className={remaining<0?'error-text':'success-text'}>{pkr(Math.abs(remaining))} {remaining<0?'over budget':'left to spend'}</p></>:<p className="subtitle budget-copy">Set a monthly limit and track how much you have left.</p>}
    {editing?<form onSubmit={save} className="budget-form"><label className="field-label">Budget amount (PKR)<input aria-label="Monthly budget amount" className="input" inputMode="decimal" placeholder="e.g. 15000" value={value} disabled={pending} onChange={e=>setValue(e.target.value)}/></label>{error&&<p className="error-text" role="alert">{error}</p>}<div className="form-actions"><button className="primary-button" type="submit" disabled={pending}>{pending?'Saving…':'Save budget'}</button><button className="secondary-button" type="button" disabled={pending} onClick={()=>setEditing(false)}>Cancel</button></div></form>:<div className="budget-actions"><button type="button" className="secondary-button" disabled={pending} onClick={()=>{setValue(budget?String(budget):'');setEditVersion(budgetVersions?.[month]??null);setError('');setEditing(true)}}><Icon name={budget?'edit':'plus'} size={16}/>{budget?'Edit budget':'Set budget'}</button>{budget&&<button type="button" className="text-button danger" disabled={pending} onClick={remove}>Remove</button>}</div>}
    {!editing&&error&&<p className="error-text" role="alert">{error}</p>}
  </section>
}
export default function Dashboard(){
  const {addedExpense,budgets}=useContext(ExpenseData), {money,pkr}=useMoney()
  const now=new Date(),month=monthKey(now),recent=newestFirst(addedExpense),monthRecords=recordsInMonth(addedExpense,month),spent=sumExpenses(monthRecords), today=sumExpenses(addedExpense.filter(e=>dateKey(e)===localDate(now))),budget=budgets[month]
  const monthName=now.toLocaleDateString('en',{month:'long',year:'numeric'})
  return <>
    <PageHeader eyebrow="YOUR MONEY • YOUR CONTROL" title="Your spending, simplified." subtitle={monthName+' · A clear picture of your daily expenses.'}/>
    <div className="stats-grid">
      <StatCard label="Spent this month" value={money(spent)} note={monthRecords.length+' transactions in '+monthName} icon="wallet" featured/>
      <StatCard label="Today's spending" value={money(today)} note={now.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'short'})} icon="calendar"/>
      <StatCard label={budget?'Budget balance':'All-time spending'} value={budget?pkr(budget-spent):money(sumExpenses(addedExpense))} note={budget?'Your planned monthly budget (PKR)':addedExpense.length+' total transactions'} icon="target"/>
    </div>
    <div className="dashboard-grid">
      <section className="panel add-panel"><div className="panel-heading"><div><p className="eyebrow">QUICK ENTRY</p><h2>Add expense</h2><p className="muted small">Record today's spending or backdate an expense.</p></div><span className="soft-icon"><Icon name="plus"/></span></div><ExpenseForm/></section>
      <div className="right-stack"><BudgetCard month={month} spent={spent}/><section className="panel trend-panel"><div className="panel-heading"><div><p className="eyebrow">LAST 7 DAYS</p><h2>Spending activity</h2></div><span className="soft-icon"><Icon name="chart"/></span></div><WeekChart records={addedExpense}/></section></div>
    </div>
    <div className="bottom-grid">
      <section className="panel"><div className="panel-heading"><div><p className="eyebrow">RECENT ACTIVITY</p><h2>Recent transactions</h2></div><Link to="/history" className="text-link">View all <Icon name="arrow" size={15}/></Link></div><TransactionList records={recent.slice(0,5)}/></section>
      <section className="panel"><div className="panel-heading"><div><p className="eyebrow">THIS MONTH</p><h2>Top categories</h2></div><Link to="/totalexpense" className="text-link">Insights <Icon name="arrow" size={15}/></Link></div><SpendingBreakdown records={monthRecords} limit={5}/></section>
    </div>
  </>
}
