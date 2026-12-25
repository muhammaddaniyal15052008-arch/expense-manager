import {useContext,useState} from 'react'
import {ExpenseData} from '../context/expenseData'
import {sumExpenses,filterExpensesByPeriod} from '../utils/expenses'
import {recordsInMonth,monthKey,categoryTotals} from '../utils/finance'
import {PageHeader,StatCard,SpendingBreakdown} from './ExpenseUI'
import {useMoney} from '../context/useMoney'
import Icon from './Icon'
export default function TotalExpense(){
  const {addedExpense,budgets}=useContext(ExpenseData), {money,pkr}=useMoney()
  const [period,setPeriod]=useState('monthly'),[month,setMonth]=useState(monthKey())
  const records=period==='monthly'?recordsInMonth(addedExpense,month):filterExpensesByPeriod(addedExpense,period),total=sumExpenses(records)
  const largest=records.length?Math.max(...records.map(e=>e.inputExpense)):0,lowest=records.length?Math.min(...records.map(e=>e.inputExpense)):0
  const top=categoryTotals(records)[0],budget=period==='monthly'?budgets[month]:null
  return <>
    <PageHeader eyebrow="UNDERSTAND YOUR SPENDING" title="Spending insights" subtitle="See where your money goes and make better decisions."/>
    <div className="panel period-panel"><div className="segmented" aria-label="Report period">{[['monthly','Monthly'],['yearly','This year'],['all','All time']].map(([value,label])=><button key={value} type="button" aria-pressed={period===value} className={period===value?'active':''} onClick={()=>setPeriod(value)}>{label}</button>)}</div>{period==='monthly'&&<label className="month-filter"><Icon name="calendar" size={18}/><input className="input" type="month" aria-label="Report month" value={month} onChange={e=>{if(e.target.value)setMonth(e.target.value)}}/></label>}</div>
    <div className="stats-grid"><StatCard label="Total expenses" value={money(total)} note={records.length+' transactions'} icon="wallet" featured/><StatCard label="Average expense" value={money(records.length?total/records.length:0)} note="Per recorded transaction" icon="chart"/><StatCard label="Highest expense" value={money(largest)} note={'Lowest: '+money(lowest)} icon="target"/></div>
    <div className="bottom-grid report-grid"><section className="panel"><div className="panel-heading"><div><p className="eyebrow">CATEGORY BREAKDOWN</p><h2>Where it went</h2></div><span className="soft-icon"><Icon name="chart"/></span></div><SpendingBreakdown records={records} limit={Infinity}/></section>
      <div className="right-stack"><section className="panel"><div className="panel-heading"><div><p className="eyebrow">TOP CATEGORY</p><h2>{top?.category||'No category yet'}</h2></div><span className="soft-icon"><Icon name="wallet"/></span></div><p className="large-value">{money(top?.amount||0)}</p><p className="subtitle">{top&&total>0?(top.amount/total*100).toFixed(1)+'% of selected spending':'Add expenses to get an overview.'}</p></section>
      {period==='monthly'&&<section className="panel"><div className="panel-heading"><div><p className="eyebrow">BUDGET REVIEW</p><h2>Monthly budget</h2></div><span className="soft-icon"><Icon name="target"/></span></div>{budget?<><p className="large-value">{pkr(budget-total)}</p><p className={total>budget?'error-text':'success-text'}>{total>budget?'Over budget':'Remaining in budget'}</p><div className="progress-track"><div className={'progress-fill '+(total>budget?'over-budget':'fill-0')} style={{width:Math.min(100,Math.max(0,total/budget*100))+'%'}}/></div><p className="muted small">Limit: {pkr(budget)}</p></>:<p className="subtitle">No budget is set for this month. Add one from Overview.</p>}</section>}</div>
    </div>
  </>
}
